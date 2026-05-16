import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Require shared cron secret to prevent abuse
  const cronSecret = Deno.env.get("CRON_SECRET");
  const provided = req.headers.get("x-cron-secret");
  if (!cronSecret || provided !== cronSecret) {
    return new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: overdueSubscriptions, error } = await supabase
      .from("subscriptions")
      .select("id, tenant_id, status, current_period_end")
      .eq("status", "past_due")
      .lt("current_period_end", sevenDaysAgo.toISOString());

    if (error) throw error;

    let suspended = 0;
    for (const sub of overdueSubscriptions || []) {
      await supabase.from("subscriptions").update({ status: "suspended" }).eq("id", sub.id);
      await supabase.from("tenants").update({ status: "suspended" }).eq("id", sub.tenant_id);
      suspended++;
    }

    const now = new Date().toISOString();
    const { data: expiredTrials } = await supabase
      .from("subscriptions")
      .select("id, tenant_id, trial_end")
      .eq("status", "trialing")
      .lt("trial_end", now);

    let trialsExpired = 0;
    for (const trial of expiredTrials || []) {
      await supabase.from("subscriptions").update({ status: "past_due" }).eq("id", trial.id);
      trialsExpired++;
    }

    return new Response(
      JSON.stringify({ success: true, suspended, trials_expired: trialsExpired, checked_at: new Date().toISOString() }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Erro ao verificar subscriptions:", error);
    return new Response(
      JSON.stringify({ error: "Erro interno" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
