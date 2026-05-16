import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AppointmentNotificationRequest {
  appointmentId: string;
  type: "confirmation" | "reminder";
}

// Validation function for UUID format
function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Require authenticated caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: { user }, error: authErr } = await supabaseClient.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    
    // Validate appointmentId exists and is a string
    if (!body.appointmentId || typeof body.appointmentId !== 'string') {
      console.error("Invalid appointmentId:", body.appointmentId);
      return new Response(
        JSON.stringify({ error: "Invalid appointmentId" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      );
    }
    
    // Validate UUID format
    if (!validateUUID(body.appointmentId)) {
      console.error("Invalid UUID format:", body.appointmentId);
      return new Response(
        JSON.stringify({ error: "Invalid UUID format" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      );
    }
    
    // Validate notification type
    if (!body.type || !['confirmation', 'reminder'].includes(body.type)) {
      console.error("Invalid notification type:", body.type);
      return new Response(
        JSON.stringify({ error: "Invalid notification type. Must be 'confirmation' or 'reminder'" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        }
      );
    }
    
    const { appointmentId, type } = body as AppointmentNotificationRequest;

    // Fetch appointment details with client info
    const { data: appointment, error: appointmentError } = await supabaseClient
      .from("appointments")
      .select(`
        *,
        clients (name, phone),
        vehicles (brand, model, plate)
      `)
      .eq("id", appointmentId)
      .single();

    if (appointmentError || !appointment) {
      throw new Error("Appointment not found");
    }

    // Authorization: ensure caller owns this appointment
    if (appointment.owner_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Format appointment date and time
    const appointmentDate = new Date(appointment.appointment_date);
    const formattedDate = appointmentDate.toLocaleDateString("pt-BR");
    const formattedTime = appointment.appointment_time.slice(0, 5);

    // Fetch company settings to get company name
    const { data: companySettings } = await supabaseClient
      .from("company_settings")
      .select("company_name")
      .eq("owner_id", appointment.owner_id)
      .maybeSingle();
    const companyName = companySettings?.company_name || "Sua Estética";

    // Build notification message
    let message = "";
    if (type === "confirmation") {
      message = `🚗 *${companyName}*\n\n`;
      message += `Olá ${appointment.clients.name}! 👋\n\n`;
      message += `✅ Seu agendamento foi confirmado!\n\n`;
      message += `📅 Data: ${formattedDate}\n`;
      message += `⏰ Horário: ${formattedTime}\n`;
      message += `🛠️ Serviço: ${appointment.service_type}\n`;
      if (appointment.vehicles) {
        message += `🚙 Veículo: ${appointment.vehicles.brand} ${appointment.vehicles.model} (${appointment.vehicles.plate})\n`;
      }
      message += `\n📍 Te esperamos!\n`;
      message += `\nPara remarcar ou cancelar, entre em contato conosco.`;
    } else if (type === "reminder") {
      message = `🚗 *Lembrete - ${companyName}*\n\n`;
      message += `Olá ${appointment.clients.name}! 👋\n\n`;
      message += `⏰ Lembrando que você tem um agendamento hoje:\n\n`;
      message += `📅 Data: ${formattedDate}\n`;
      message += `⏰ Horário: ${formattedTime}\n`;
      message += `🛠️ Serviço: ${appointment.service_type}\n`;
      message += `\n📍 Nos vemos em breve!\n`;
      message += `\nQualquer dúvida, estamos à disposição.`;
    }

    // Get admin WhatsApp from system settings
    const { data: settings } = await supabaseClient
      .from("system_settings")
      .select("admin_whatsapp")
      .single();

    const adminWhatsApp = settings?.admin_whatsapp || "";

    // Log notification
    await supabaseClient.from("notification_logs").insert({
      appointment_id: appointmentId,
      recipient_type: "client",
      recipient_phone: appointment.clients.phone,
      message: message,
      status: "sent",
    });

    // Send notification to admin about new appointment (if confirmation)
    if (type === "confirmation") {
      const adminMessage = `🔔 *Novo Agendamento*\n\n`;
      const adminNotification = 
        adminMessage +
        `👤 Cliente: ${appointment.clients.name}\n` +
        `📞 Telefone: ${appointment.clients.phone}\n` +
        `📅 Data: ${formattedDate}\n` +
        `⏰ Horário: ${formattedTime}\n` +
        `🛠️ Serviço: ${appointment.service_type}\n` +
        (appointment.vehicles ? `🚙 Veículo: ${appointment.vehicles.brand} ${appointment.vehicles.model}\n` : "") +
        (appointment.notes ? `📝 Obs: ${appointment.notes}\n` : "");

      await supabaseClient.from("notification_logs").insert({
        appointment_id: appointmentId,
        recipient_type: "admin",
        recipient_phone: adminWhatsApp,
        message: adminNotification,
        status: "sent",
      });
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Notifications sent successfully",
        clientMessage: message 
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error sending notifications:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
