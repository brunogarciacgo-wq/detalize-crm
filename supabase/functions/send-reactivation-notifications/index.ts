import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Require shared cron secret to prevent mass-notification abuse
  const cronSecret = Deno.env.get('CRON_SECRET');
  const provided = req.headers.get('x-cron-secret');
  if (!cronSecret || provided !== cronSecret) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const portalBaseUrl = Deno.env.get('SITE_URL') || Deno.env.get('SUPABASE_URL')?.replace('.supabase.co', '.lovableproject.com') || '';
    const portalLink = `${portalBaseUrl}/portal`;

    console.log('Starting reactivation notifications check...');

    const { data: settings, error: settingsError } = await supabase
      .from('reactivation_settings')
      .select('*')
      .eq('enabled', true);

    if (settingsError) throw settingsError;

    if (!settings || settings.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No active settings' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let totalFirstNotifications = 0;
    let totalSecondNotifications = 0;

    for (const setting of settings) {
      const { owner_id, first_message_template, second_message_template, first_notification_days, second_notification_days } = setting;

      const { data: clients, error: clientsError } = await supabase
        .from('clients')
        .select('id, name, phone, first_reactivation_sent_at, second_reactivation_sent_at')
        .eq('owner_id', owner_id);

      if (clientsError) { console.error(clientsError); continue; }
      if (!clients || clients.length === 0) continue;

      for (const client of clients) {
        const { data: lastService } = await supabase
          .from('services')
          .select('service_date')
          .eq('client_id', client.id)
          .eq('owner_id', owner_id)
          .order('service_date', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!lastService) continue;

        const lastServiceDate = new Date(lastService.service_date);
        const daysSinceLastService = Math.floor(
          (new Date().getTime() - lastServiceDate.getTime()) / (1000 * 60 * 60 * 24)
        );

        const { data: futureAppointments } = await supabase
          .from('appointments')
          .select('id')
          .eq('client_id', client.id)
          .eq('owner_id', owner_id)
          .gte('appointment_date', new Date().toISOString().split('T')[0])
          .in('status', ['pending', 'confirmed'])
          .limit(1);

        if (futureAppointments && futureAppointments.length > 0) continue;

        if (daysSinceLastService >= first_notification_days && !client.first_reactivation_sent_at) {
          const message = first_message_template.replace('{link}', portalLink);
          const { error: notificationError } = await supabase
            .from('reactivation_notifications')
            .insert({ owner_id, client_id: client.id, message_sent: message, phone: client.phone, status: 'sent', notification_stage: 1 });
          if (notificationError) continue;
          await supabase.from('clients').update({ first_reactivation_sent_at: new Date().toISOString() }).eq('id', client.id);
          totalFirstNotifications++;
        } else if (
          daysSinceLastService >= second_notification_days &&
          client.first_reactivation_sent_at &&
          !client.second_reactivation_sent_at
        ) {
          const firstNotificationDate = new Date(client.first_reactivation_sent_at);
          const { data: appointmentsAfterFirst } = await supabase
            .from('appointments')
            .select('id')
            .eq('client_id', client.id)
            .eq('owner_id', owner_id)
            .gte('created_at', firstNotificationDate.toISOString())
            .limit(1);

          if (appointmentsAfterFirst && appointmentsAfterFirst.length > 0) continue;

          const message = second_message_template.replace('{link}', portalLink);
          const { error: notificationError } = await supabase
            .from('reactivation_notifications')
            .insert({ owner_id, client_id: client.id, message_sent: message, phone: client.phone, status: 'sent', notification_stage: 2 });
          if (notificationError) continue;
          await supabase.from('clients').update({ second_reactivation_sent_at: new Date().toISOString() }).eq('id', client.id);
          totalSecondNotifications++;
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        firstNotificationsSent: totalFirstNotifications,
        secondNotificationsSent: totalSecondNotifications,
        totalNotificationsSent: totalFirstNotifications + totalSecondNotifications
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (error) {
    console.error('Error in send-reactivation-notifications:', error);
    return new Response(
      JSON.stringify({ error: 'Internal error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
