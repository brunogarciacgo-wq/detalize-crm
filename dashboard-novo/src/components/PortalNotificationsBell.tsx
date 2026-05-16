import { useEffect, useRef, useState } from "react";
import { Bell, Sparkles, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Link } from "react-router-dom";

interface Props {
  isDark: boolean;
  btnBg: string;
  btnBorder: string;
  iconColor: string;
}

export default function PortalNotificationsBell({ isDark, btnBg, btnBorder, iconColor }: Props) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { data: items = [] } = useQuery({
    queryKey: ["portal-notifications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("id, appointment_date, appointment_time, service_type, estimated_value, seen_by_admin, created_at, client_id")
        .eq("source", "portal")
        .order("created_at", { ascending: false })
        .limit(20);
      if (!data) return [];
      // fetch client names
      const ids = [...new Set(data.map((d: any) => d.client_id))];
      const { data: clients } = await supabase.from("clients").select("id, name, phone").in("id", ids);
      const map = new Map((clients || []).map((c: any) => [c.id, c]));
      return data.map((a: any) => ({ ...a, client: map.get(a.client_id) }));
    },
    refetchOnWindowFocus: false,
  });

  const unread = items.filter((i: any) => !i.seen_by_admin).length;

  // Realtime subscription
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("portal-appointments")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "appointments", filter: `owner_id=eq.${user.id}` },
        (payload) => {
          const row: any = payload.new;
          if (row.source !== "portal") return;
          queryClient.invalidateQueries({ queryKey: ["portal-notifications", user.id] });
          queryClient.invalidateQueries({ queryKey: ["appointments"] });
          toast.success("🎉 Novo agendamento online!", {
            description: `${row.service_type} · ${row.appointment_date}`,
            duration: 6000,
          });
          try { audioRef.current?.play().catch(() => {}); } catch {}
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, queryClient]);

  const markAllSeen = async () => {
    await supabase.rpc("mark_portal_appointments_seen" as any);
    queryClient.invalidateQueries({ queryKey: ["portal-notifications", user?.id] });
  };

  return (
    <div className="relative">
      {/* Soft chime — small data-uri tone */}
      <audio ref={audioRef} preload="auto"
        src="data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=" />

      <button
        onClick={() => { setOpen(o => !o); if (unread > 0) setTimeout(markAllSeen, 1500); }}
        className="relative w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors"
        style={{ background: btnBg, border: `1px solid ${btnBorder}` }}
        title="Agendamentos online"
      >
        <Bell className="w-4 h-4" style={{ color: iconColor }} />
        {unread > 0 && (
          <motion.span
            initial={{ scale: 0 }} animate={{ scale: 1 }}
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center text-[10px] font-bold"
            style={{ background: "#fff000", color: "#040404" }}
          >
            {unread}
          </motion.span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              className="absolute right-0 mt-2 w-[360px] max-h-[480px] rounded-2xl overflow-hidden z-50 flex flex-col"
              style={{
                background: isDark ? "rgba(15,15,15,0.98)" : "#fff",
                border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)"}`,
                boxShadow: "0 20px 50px rgba(0,0,0,0.4)",
                backdropFilter: "blur(24px)",
              }}
            >
              <div className="px-4 py-3 flex items-center justify-between"
                style={{ borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}` }}>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" style={{ color: "#fff000" }} />
                  <p className="text-sm font-bold" style={{ color: isDark ? "#fff" : "#0a0a0a" }}>
                    Agendamentos online
                  </p>
                </div>
                <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-white/5">
                  <X className="w-4 h-4" style={{ color: iconColor }} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {items.length === 0 ? (
                  <p className="text-center text-xs py-12" style={{ color: isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)" }}>
                    Nenhum agendamento online ainda.
                  </p>
                ) : (
                  items.map((it: any) => (
                    <Link
                      key={it.id}
                      to="/dashboard/agendamentos"
                      onClick={() => setOpen(false)}
                      className="block px-4 py-3 transition-colors hover:bg-white/[0.03]"
                      style={{ borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"}` }}
                    >
                      <div className="flex items-start gap-3">
                        {!it.seen_by_admin && (
                          <span className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: "#fff000" }} />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate" style={{ color: isDark ? "#fff" : "#0a0a0a" }}>
                            {it.client?.name || "Cliente"}
                          </p>
                          <p className="text-xs truncate" style={{ color: isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)" }}>
                            {it.service_type}
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: isDark ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.35)" }}>
                            {format(new Date(it.appointment_date), "dd/MM", { locale: ptBR })} · {String(it.appointment_time).slice(0,5)} · R$ {Number(it.estimated_value).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
