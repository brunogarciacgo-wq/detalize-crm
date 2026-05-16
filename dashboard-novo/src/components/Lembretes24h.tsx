import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, Bell, Check, Copy, RotateCcw } from "lucide-react";
import { motion } from "framer-motion";
import { format, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import { useCompanySettings } from "../hooks/useResetData";

type Appt = {
  id: string;
  appointment_date: string;
  appointment_time: string;
  service_type: string;
  estimated_value: number;
  payment_method: string | null;
  notes: string | null;
  reminder_sent?: boolean;
  reminder_sent_at?: string | null;
  whatsapp_notification_sent?: boolean;
  clients: { name: string; phone: string } | null;
  vehicles: { brand: string; model: string; plate: string } | null;
};

export function Lembretes24h({ isDark = true }: { isDark?: boolean }) {
  const [items, setItems] = useState<Appt[]>([]);
  const [loading, setLoading] = useState(true);
  const { settings } = useCompanySettings();

  function openWhatsAppReminder(phone: string, message: string) {
    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone) return null;
    const finalPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;
    const encodedMessage = encodeURIComponent(message);
    const url = `https://wa.me/${finalPhone}?text=${encodedMessage}`;

    window.open(url, "_blank", "noopener,noreferrer");
    return url;
  }

  const fetchData = async () => {
    setLoading(true);
    const tomorrow = format(addDays(new Date(), 1), "yyyy-MM-dd");
    const { data } = await supabase
      .from("appointments")
      .select(
        "id, appointment_date, appointment_time, service_type, estimated_value, payment_method, notes, reminder_sent, reminder_sent_at, whatsapp_notification_sent, clients(name, phone), vehicles(brand, model, plate)"
      )
      .eq("appointment_date", tomorrow)
      .in("status", ["pending", "confirmed"])
      .order("appointment_time", { ascending: true });
    setItems((data as any) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const buildMsg = (a: Appt) => {
    const t = a.appointment_time?.slice(0, 5) || "";
    const dataStr = format(addDays(new Date(), 1), "dd/MM/yyyy");
    const veic = a.vehicles ? `${a.vehicles.brand} ${a.vehicles.model}`.trim() : "—";
    const placa = a.vehicles?.plate || "—";
    const valor = (a.estimated_value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const pgto = a.payment_method || "A definir";
    const nome = a.clients?.name || "—";
    return (
      `Olá ${nome.split(" ")[0]}! Lembrete do seu agendamento na ${settings.company_name} ✨\n\n` +
      `👤 ${nome}\n` +
      `🚘 ${veic} (${placa})\n` +
      `🛠 ${a.service_type}\n` +
      `📅 ${dataStr} às ${t}\n` +
      `💳 ${pgto}\n` +
      `💰 Total: ${valor}\n\n` +
      `Estamos te esperando! 🚀`
    );
  };

  const markSent = async (a: Appt, msg: string) => {
    const sentAt = new Date().toISOString();
    const { error } = await supabase.from("appointments")
      .update({
        reminder_sent: true,
        reminder_sent_at: sentAt,
        reminder_channel: "whatsapp",
        reminder_message: msg,
        whatsapp_notification_sent: true,
        whatsapp_notification_sent_at: sentAt,
      } as any)
      .eq("id", a.id);

    if (error) {
      toast.error("WhatsApp aberto, mas não foi possível salvar o status do lembrete.");
      return false;
    }

    setItems((prev) => prev.map((x) =>
      x.id === a.id ? { ...x, reminder_sent: true, reminder_sent_at: sentAt, whatsapp_notification_sent: true } : x
    ));
    return true;
  };

  const sendReminder = async (a: Appt) => {
    const msg = buildMsg(a);
    const url = openWhatsAppReminder(a.clients?.phone || "", msg);
    if (!url) {
      toast.error("Cliente sem WhatsApp cadastrado");
      return;
    }

    const saved = await markSent(a, msg);
    if (!saved) return;

    toast.success("WhatsApp aberto em nova aba. O CRM permanece aberto aqui.");
  };

  const copyMessage = async (a: Appt) => {
    const msg = buildMsg(a);
    try {
      await navigator.clipboard.writeText(msg);
      toast.success("Mensagem copiada!");
    } catch {
      toast.error("Não foi possível copiar. Selecione e copie manualmente.");
    }
  };

  const isSent = (a: Appt) => Boolean(a.reminder_sent);
  const pending = items.filter((i) => !isSent(i));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl p-5"
      style={{
        background: isDark ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.9)",
        border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(37,211,102,0.15)" }}>
            <Bell className="w-4 h-4" style={{ color: "#25D366" }} />
          </div>
          <div>
            <h3 className={`font-semibold ${isDark ? "text-white" : "text-zinc-900"}`}>Lembretes 24h</h3>
            <p className={`text-xs ${isDark ? "text-white/50" : "text-zinc-500"}`}>
              {pending.length} pendente{pending.length !== 1 ? "s" : ""} · {items.length} amanhã
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <p className={`text-sm ${isDark ? "text-white/40" : "text-zinc-400"}`}>Carregando...</p>
      ) : items.length === 0 ? (
        <p className={`text-sm ${isDark ? "text-white/40" : "text-zinc-400"}`}>Nenhum agendamento para amanhã.</p>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {items.map((a) => {
            const sent = isSent(a);
            return (
              <div key={a.id} className="flex items-center justify-between gap-2 p-3 rounded-xl"
                style={{ background: isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)" }}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-zinc-900"}`}>
                      {a.appointment_time?.slice(0, 5)}
                    </span>
                    <span className={`text-sm truncate ${isDark ? "text-white/80" : "text-zinc-700"}`}>
                      {a.clients?.name || "—"}
                    </span>
                  </div>
                  <p className={`text-xs truncate ${isDark ? "text-white/50" : "text-zinc-500"}`}>
                    {a.service_type}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    onClick={() => copyMessage(a)}
                    title="Copiar mensagem"
                    aria-label="Copiar mensagem"
                    className={`inline-flex items-center justify-center gap-1.5 h-8 px-2 rounded-lg transition hover:scale-105 ${
                      isDark ? "bg-white/5 hover:bg-white/10 text-white/70" : "bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                    }`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-xs">Copiar mensagem</span>
                  </button>

                  {sent ? (
                    <>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs"
                        style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e" }}>
                        <Check className="w-3 h-3" /> Enviado
                      </span>
                      <button onClick={() => sendReminder(a)}
                        title="Reenviar"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition hover:scale-105"
                        style={{ background: "rgba(255,240,0,0.15)", color: "#fff000" }}>
                        <RotateCcw className="w-3 h-3" /> Reenviar
                      </button>
                    </>
                  ) : (
                    <button onClick={() => sendReminder(a)}
                      title="Enviar lembrete"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition hover:scale-105"
                      style={{ background: "#25D366", color: "#0a0a0a" }}>
                      <MessageCircle className="w-3.5 h-3.5" />
                      Enviar lembrete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
