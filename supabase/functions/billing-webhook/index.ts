import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Suporta Asaas (Brasil) e Stripe (internacional)
// Documentação Asaas: https://docs.asaas.com/docs/webhooks
// Documentação Stripe: https://docs.stripe.com/webhooks

interface AsaasPaymentEvent {
  event: string;
  payment: {
    id: string;
    customer: string;
    subscription?: string;
    value: number;
    status: string;
    dueDate: string;
    paymentDate?: string;
    invoiceUrl?: string;
    bankSlipUrl?: string;
    billingType: string;
  };
}

interface StripeEvent {
  id: string;
  type: string;
  data: {
    object: Record<string, any>;
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const url = new URL(req.url);
    const provider = url.searchParams.get("provider") || "asaas";

    // Verify webhook signature/auth before parsing body
    if (provider === "asaas") {
      const expected = Deno.env.get("ASAAS_WEBHOOK_TOKEN");
      const provided = req.headers.get("asaas-access-token");
      if (!expected || provided !== expected) {
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else if (provider === "stripe") {
      const expected = Deno.env.get("STRIPE_WEBHOOK_SECRET");
      const sig = req.headers.get("stripe-signature");
      // Minimal guard: require both secret and signature header to be present.
      // Full HMAC verification should be added with the Stripe SDK.
      if (!expected || !sig) {
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const body = await req.json();

    if (provider === "asaas") {
      return await handleAsaas(supabase, body);
    } else if (provider === "stripe") {
      return await handleStripe(supabase, body);
    }

    return new Response(
      JSON.stringify({ error: "Provider não suportado" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Erro no billing webhook:", error);
    return new Response(
      JSON.stringify({ error: "Erro interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function handleAsaas(supabase: any, event: AsaasPaymentEvent) {
  const { event: eventType, payment } = event;

  // Registrar evento
  await supabase.from("subscription_events").insert({
    provider: "asaas",
    event_type: eventType,
    external_id: payment.id,
    external_subscription_id: payment.subscription || null,
    external_customer_id: payment.customer,
    amount: payment.value,
    currency: "BRL",
    payload: event,
  });

  // Buscar subscription pelo external_subscription_id ou external_customer_id
  let subscription = null;

  if (payment.subscription) {
    const { data } = await supabase
      .from("subscriptions")
      .select("*, tenants(id, owner_id)")
      .eq("external_subscription_id", payment.subscription)
      .single();
    subscription = data;
  }

  if (!subscription && payment.customer) {
    const { data } = await supabase
      .from("subscriptions")
      .select("*, tenants(id, owner_id)")
      .eq("external_customer_id", payment.customer)
      .maybeSingle();
    subscription = data;
  }

  if (!subscription) {
    console.log("Subscription não encontrada para:", payment.subscription || payment.customer);
    return new Response(
      JSON.stringify({ received: true, matched: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Processar evento
  switch (eventType) {
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECEIVED": {
      // Pagamento confirmado - ativar subscription
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + 30); // mensal

      await supabase
        .from("subscriptions")
        .update({
          status: "active",
          current_period_start: new Date().toISOString(),
          current_period_end: periodEnd.toISOString(),
        })
        .eq("id", subscription.id);

      // Criar invoice
      await supabase.from("invoices").insert({
        subscription_id: subscription.id,
        tenant_id: subscription.tenant_id,
        amount: payment.value,
        currency: "BRL",
        status: "paid",
        paid_at: payment.paymentDate || new Date().toISOString(),
        external_id: payment.id,
        invoice_url: payment.invoiceUrl || null,
        billing_type: payment.billingType,
      });

      // Reativar tenant se suspenso
      await supabase
        .from("tenants")
        .update({ status: "active" })
        .eq("id", subscription.tenant_id);

      break;
    }

    case "PAYMENT_OVERDUE": {
      // Pagamento atrasado
      await supabase
        .from("subscriptions")
        .update({ status: "past_due" })
        .eq("id", subscription.id);
      break;
    }

    case "PAYMENT_DELETED":
    case "PAYMENT_REFUNDED": {
      // Pagamento cancelado/estornado
      await supabase
        .from("invoices")
        .update({ status: eventType === "PAYMENT_REFUNDED" ? "refunded" : "cancelled" })
        .eq("external_id", payment.id);
      break;
    }

    case "PAYMENT_CREATED": {
      // Nova cobrança criada - registrar invoice pendente
      await supabase.from("invoices").insert({
        subscription_id: subscription.id,
        tenant_id: subscription.tenant_id,
        amount: payment.value,
        currency: "BRL",
        status: "pending",
        due_date: payment.dueDate,
        external_id: payment.id,
        invoice_url: payment.invoiceUrl || payment.bankSlipUrl || null,
        billing_type: payment.billingType,
      });
      break;
    }
  }

  return new Response(
    JSON.stringify({ received: true, matched: true, event: eventType }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

async function handleStripe(supabase: any, event: StripeEvent) {
  const { type: eventType, data } = event;
  const obj = data.object;

  // Registrar evento
  await supabase.from("subscription_events").insert({
    provider: "stripe",
    event_type: eventType,
    external_id: event.id,
    external_subscription_id: obj.subscription || obj.id || null,
    external_customer_id: obj.customer || null,
    amount: obj.amount_total ? obj.amount_total / 100 : obj.amount ? obj.amount / 100 : null,
    currency: obj.currency?.toUpperCase() || "BRL",
    payload: event,
  });

  // Buscar subscription
  const subId = obj.subscription || obj.id;
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("*, tenants(id, owner_id)")
    .eq("external_subscription_id", subId)
    .maybeSingle();

  if (!subscription) {
    return new Response(
      JSON.stringify({ received: true, matched: false }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  switch (eventType) {
    case "invoice.paid": {
      const periodEnd = new Date(obj.period_end * 1000);
      await supabase
        .from("subscriptions")
        .update({
          status: "active",
          current_period_start: new Date(obj.period_start * 1000).toISOString(),
          current_period_end: periodEnd.toISOString(),
        })
        .eq("id", subscription.id);

      await supabase.from("invoices").insert({
        subscription_id: subscription.id,
        tenant_id: subscription.tenant_id,
        amount: obj.amount_paid / 100,
        currency: obj.currency?.toUpperCase() || "BRL",
        status: "paid",
        paid_at: new Date().toISOString(),
        external_id: obj.id,
        invoice_url: obj.hosted_invoice_url || null,
      });

      await supabase
        .from("tenants")
        .update({ status: "active" })
        .eq("id", subscription.tenant_id);
      break;
    }

    case "invoice.payment_failed": {
      await supabase
        .from("subscriptions")
        .update({ status: "past_due" })
        .eq("id", subscription.id);
      break;
    }

    case "customer.subscription.deleted": {
      await supabase
        .from("subscriptions")
        .update({ status: "cancelled" })
        .eq("id", subscription.id);
      break;
    }
  }

  return new Response(
    JSON.stringify({ received: true, matched: true, event: eventType }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}
