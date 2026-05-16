import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WhatsAppRequest {
  phone: string;
  template_name: string;
  template_params?: Record<string, string>;
  tenant_id?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Require authenticated caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: { user }, error: authErr } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { phone, template_name, template_params, tenant_id } =
      (await req.json()) as WhatsAppRequest;

    if (!phone || !template_name) {
      return new Response(
        JSON.stringify({ error: "phone e template_name são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Buscar credenciais do WhatsApp do tenant
    let whatsappToken: string | null = null;
    let phoneNumberId: string | null = null;

    if (tenant_id) {
      const { data: config } = await supabase
        .from("tenant_config")
        .select("whatsapp_api_token, whatsapp_phone_number_id")
        .eq("tenant_id", tenant_id)
        .single();

      whatsappToken = config?.whatsapp_api_token;
      phoneNumberId = config?.whatsapp_phone_number_id;
    }

    // Fallback para variáveis de ambiente
    whatsappToken = whatsappToken || Deno.env.get("WHATSAPP_API_TOKEN");
    phoneNumberId = phoneNumberId || Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");

    if (!whatsappToken || !phoneNumberId) {
      return new Response(
        JSON.stringify({ error: "Credenciais do WhatsApp não configuradas" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Formatar número (remover +, espaços, etc)
    const formattedPhone = phone.replace(/\D/g, "");

    // Montar componentes do template
    const components: any[] = [];
    if (template_params) {
      const parameters = Object.values(template_params).map((value) => ({
        type: "text",
        text: value,
      }));

      if (parameters.length > 0) {
        components.push({
          type: "body",
          parameters,
        });
      }
    }

    // Enviar via Meta Cloud API
    const metaResponse = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${whatsappToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: formattedPhone,
          type: "template",
          template: {
            name: template_name,
            language: { code: "pt_BR" },
            components: components.length > 0 ? components : undefined,
          },
        }),
      }
    );

    const metaResult = await metaResponse.json();

    // Registrar no log
    await supabase.from("notification_logs").insert({
      tenant_id,
      type: "whatsapp",
      recipient: formattedPhone,
      template_name,
      status: metaResponse.ok ? "sent" : "failed",
      response: metaResult,
      created_at: new Date().toISOString(),
    });

    if (!metaResponse.ok) {
      console.error("Erro Meta API:", metaResult);
      return new Response(
        JSON.stringify({ error: "Falha ao enviar mensagem", details: metaResult }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message_id: metaResult.messages?.[0]?.id,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Erro:", error);
    return new Response(
      JSON.stringify({ error: "Erro interno do servidor" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
