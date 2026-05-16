import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};

// Focus NFe endpoints - Barretos-SP uses nfsen (layout nacional)
const FOCUS_NFE_HOMOLOGACAO = "https://homologacao.focusnfe.com.br";
const FOCUS_NFE_PRODUCAO = "https://api.focusnfe.com.br";
const IBGE_BARRETOS = 3505500;

interface NFSePayload {
  service_id: string;
  client_name: string;
  client_document: string; // CPF or CNPJ
  client_email?: string;
  client_phone?: string;
  client_address?: {
    logradouro: string;
    numero: string;
    complemento?: string;
    bairro: string;
    cep: string;
    codigo_municipio?: number;
  };
  service_description: string;
  valor: number;
  aliquota_iss?: number;
}

function getFocusHeaders(token: string) {
  return {
    Authorization: `Basic ${btoa(token + ":")}`,
    "Content-Type": "application/json",
  };
}

function getBaseUrl(ambiente: string): string {
  return ambiente === "producao" ? FOCUS_NFE_PRODUCAO : FOCUS_NFE_HOMOLOGACAO;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get auth user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Nao autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Token invalido" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get tenant config for fiscal settings
    const { data: tenantMember } = await supabase
      .from("tenant_members")
      .select("tenant_id")
      .eq("user_id", user.id)
      .single();

    const tenantId = tenantMember?.tenant_id;

    // Get company settings for CNPJ, razao social, etc.
    const { data: companySettings } = await supabase
      .from("company_settings")
      .select("*")
      .eq("owner_id", user.id)
      .single();

    // Focus NFe token - from env or tenant_config
    const focusToken = Deno.env.get("FOCUS_NFE_TOKEN") || "";
    const ambiente = Deno.env.get("FOCUS_NFE_AMBIENTE") || "homologacao";

    if (!focusToken) {
      return new Response(
        JSON.stringify({ error: "Token Focus NFe nao configurado. Configure em variaveis de ambiente." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const baseUrl = getBaseUrl(ambiente);
    const headers = getFocusHeaders(focusToken);
    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);

    // Route: POST /nota-fiscal (emit NFS-e)
    if (req.method === "POST" && pathParts.length <= 2) {
      const body: NFSePayload = await req.json();

      if (!body.service_id || !body.client_document || !body.valor || !body.service_description) {
        return new Response(
          JSON.stringify({ error: "Campos obrigatorios: service_id, client_document, valor, service_description" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Create invoice record first
      const { data: invoice, error: invoiceError } = await supabase
        .from("invoices")
        .insert({
          tenant_id: tenantId,
          amount: body.valor,
          status: "pending",
          due_date: new Date().toISOString(),
          external_invoice_id: null,
        })
        .select()
        .single();

      if (invoiceError) {
        return new Response(
          JSON.stringify({ error: "Erro ao criar registro de NF-e", details: invoiceError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Reference for Focus NFe (unique per invoice)
      const ref = invoice.id.replace(/-/g, "").substring(0, 32);

      // Determine if CPF or CNPJ
      const docClean = body.client_document.replace(/\D/g, "");
      const isCnpj = docClean.length > 11;

      // Build NFS-e payload for Barretos (layout nacional - nfsen)
      const nfseBody: Record<string, unknown> = {
        data_emissao: new Date().toISOString(),
        data_competencia: new Date().toISOString().split("T")[0],
        codigo_municipio_emissora: IBGE_BARRETOS,
        cnpj_prestador: companySettings?.cnpj?.replace(/\D/g, "") || "",
        inscricao_municipal_prestador: companySettings?.inscricao_municipal || "",
        codigo_opcao_simples_nacional: 3,
        regime_especial_tributacao: 0,
        razao_social_tomador: body.client_name,
        codigo_municipio_tomador: body.client_address?.codigo_municipio || IBGE_BARRETOS,
        codigo_municipio_prestacao: IBGE_BARRETOS,
        descricao_servico: body.service_description,
        valor_servico: body.valor,
        percentual_aliquota_relativa_municipio: body.aliquota_iss || 3.0,
        tributacao_iss: 1,
        tipo_retencao_iss: 1,
        indicador_total_tributacao: "0",
      };

      // Add client document
      if (isCnpj) {
        nfseBody.cnpj_tomador = docClean;
      } else {
        nfseBody.cpf_tomador = docClean;
      }

      // Add optional client address
      if (body.client_address) {
        nfseBody.cep_tomador = body.client_address.cep?.replace(/\D/g, "") || "";
        nfseBody.logradouro_tomador = body.client_address.logradouro || "";
        nfseBody.numero_tomador = body.client_address.numero || "S/N";
        nfseBody.complemento_tomador = body.client_address.complemento || "";
        nfseBody.bairro_tomador = body.client_address.bairro || "";
      }

      if (body.client_email) {
        nfseBody.email_tomador = body.client_email;
      }
      if (body.client_phone) {
        nfseBody.telefone_tomador = body.client_phone.replace(/\D/g, "");
      }

      // Call Focus NFe API
      const focusResponse = await fetch(`${baseUrl}/v2/nfsen?ref=${ref}`, {
        method: "POST",
        headers,
        body: JSON.stringify(nfseBody),
      });

      const focusData = await focusResponse.json();

      if (!focusResponse.ok && focusResponse.status !== 202) {
        // Update invoice as failed
        await supabase
          .from("invoices")
          .update({
            status: "failed",
            external_invoice_id: `REF-${ref}`,
          })
          .eq("id", invoice.id);

        return new Response(
          JSON.stringify({
            error: "Erro ao emitir NFS-e na Focus NFe",
            details: focusData,
            ref,
          }),
          { status: focusResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update invoice with Focus NFe reference
      await supabase
        .from("invoices")
        .update({
          external_invoice_id: `NFSE-${ref}`,
          status: "pending", // processando_autorizacao
        })
        .eq("id", invoice.id);

      return new Response(
        JSON.stringify({
          success: true,
          invoice_id: invoice.id,
          ref,
          focus_status: focusData.status || "processando_autorizacao",
          message: "NFS-e enviada para processamento",
        }),
        { status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Route: GET /nota-fiscal?ref=XXX (check status)
    if (req.method === "GET") {
      const ref = url.searchParams.get("ref");
      const invoiceId = url.searchParams.get("invoice_id");

      if (!ref && !invoiceId) {
        return new Response(
          JSON.stringify({ error: "Informe ref ou invoice_id" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let actualRef = ref;

      // If invoice_id provided, get ref from DB
      if (invoiceId && !ref) {
        const { data: inv } = await supabase
          .from("invoices")
          .select("external_invoice_id")
          .eq("id", invoiceId)
          .single();

        if (inv?.external_invoice_id) {
          actualRef = inv.external_invoice_id.replace("NFSE-", "");
        }
      }

      if (!actualRef) {
        return new Response(
          JSON.stringify({ error: "Referencia nao encontrada" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Poll Focus NFe
      const focusResponse = await fetch(`${baseUrl}/v2/nfsen/${actualRef}`, {
        method: "GET",
        headers,
      });

      const focusData = await focusResponse.json();

      // Update local DB based on status
      if (focusData.status === "autorizado") {
        const updateData: Record<string, unknown> = {
          status: "paid",
          external_payment_url: focusData.caminho_pdf_nfse || null,
        };

        if (invoiceId) {
          await supabase.from("invoices").update(updateData).eq("id", invoiceId);
        } else {
          await supabase
            .from("invoices")
            .update(updateData)
            .eq("external_invoice_id", `NFSE-${actualRef}`);
        }
      } else if (focusData.status === "erro_autorizacao") {
        if (invoiceId) {
          await supabase.from("invoices").update({ status: "failed" }).eq("id", invoiceId);
        } else {
          await supabase
            .from("invoices")
            .update({ status: "failed" })
            .eq("external_invoice_id", `NFSE-${actualRef}`);
        }
      }

      return new Response(
        JSON.stringify({
          ref: actualRef,
          status: focusData.status,
          numero: focusData.numero || null,
          serie: focusData.serie || null,
          pdf_url: focusData.caminho_pdf_nfse || null,
          xml_url: focusData.caminho_xml_nota_fiscal || null,
          erros: focusData.erros || null,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Route: DELETE /nota-fiscal?ref=XXX (cancel NFS-e)
    if (req.method === "DELETE") {
      const ref = url.searchParams.get("ref");
      if (!ref) {
        return new Response(
          JSON.stringify({ error: "Informe ref para cancelar" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const focusResponse = await fetch(`${baseUrl}/v2/nfsen/${ref}`, {
        method: "DELETE",
        headers,
      });

      const focusData = await focusResponse.json();

      if (focusResponse.ok || focusResponse.status === 200) {
        await supabase
          .from("invoices")
          .update({ status: "cancelled" })
          .eq("external_invoice_id", `NFSE-${ref}`);
      }

      return new Response(
        JSON.stringify({
          ref,
          status: focusData.status || "cancelamento_solicitado",
          message: "Cancelamento solicitado",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Metodo nao suportado" }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Erro interno", details: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
