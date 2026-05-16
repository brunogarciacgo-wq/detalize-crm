import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Clock, LogIn, Coffee, UtensilsCrossed, LogOut,
  CheckCircle2, AlertCircle, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface PunchRecord {
  id: string;
  type: "entrada" | "saida_almoco" | "retorno_almoco" | "saida";
  time: string;
  status: "registrado" | "pendente";
}

type WorkStatus = "nao_iniciado" | "trabalhando" | "intervalo" | "encerrado";

// ── Helpers ──────────────────────────────────────────────────────────────────
function GlassCard({ children, style = {}, isDark }: { children: React.ReactNode; style?: React.CSSProperties; isDark: boolean }) {
  return (
    <div style={{
      background: isDark ? "rgba(255,255,255,0.028)" : "#fff",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"}`,
      borderRadius: 16, backdropFilter: isDark ? "blur(24px)" : "none",
      boxShadow: isDark ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)" : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)",
      ...style,
    }}>{children}</div>
  );
}

function StatusBadge({ status, isDark }: { status: WorkStatus; isDark: boolean }) {
  const map: Record<WorkStatus, { label: string; dc: string; db: string; lc: string; lb: string }> = {
    nao_iniciado: { label: "Aguardando", dc: "#a3a3a3", db: "rgba(163,163,163,0.12)", lc: "#737373", lb: "rgba(115,115,115,0.1)" },
    trabalhando:  { label: "Trabalhando", dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    intervalo:    { label: "Intervalo", dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#b45309", lb: "rgba(180,83,9,0.1)" },
    encerrado:    { label: "Encerrado", dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
  };
  const s = map[status];
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <span className="w-2 h-2 rounded-full" style={{ background: isDark ? s.dc : s.lc }} />
      {s.label}
    </span>
  );
}

const PUNCH_CONFIG = [
  { type: "entrada" as const, label: "Entrada", icon: LogIn },
  { type: "saida_almoco" as const, label: "Saida Almoco", icon: Coffee },
  { type: "retorno_almoco" as const, label: "Retorno Almoco", icon: UtensilsCrossed },
  { type: "saida" as const, label: "Saida", icon: LogOut },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function RegistroPonto() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];

  // ── Fetch today's time_records for current user ──
  const { data: todayRecords = [], isLoading } = useQuery({
    queryKey: ["my-time-records-today", user?.id, todayStr],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("time_records")
        .select("id, record_type, record_time, status")
        .eq("user_id", user.id)
        .eq("record_date", todayStr)
        .order("record_time", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // ── Transform DB records into PunchRecord[] ──
  const records: PunchRecord[] = todayRecords.map(r => ({
    id: r.id,
    type: r.record_type as PunchRecord["type"],
    time: new Date(r.record_time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    status: "registrado" as const,
  }));

  // ── Mutation to register ponto ──
  const punchMutation = useMutation({
    mutationFn: async (type: PunchRecord["type"]) => {
      if (!user?.id) throw new Error("Usuario nao autenticado");
      const { error } = await supabase.from("time_records").insert({
        user_id: user.id,
        owner_id: user.id,
        record_date: todayStr,
        record_type: type,
        record_time: new Date().toISOString(),
        status: "normal",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-time-records-today"] });
      toast.success("Ponto registrado com sucesso!");
    },
    onError: (err: any) => {
      toast.error("Erro ao registrar ponto: " + (err.message || "Tente novamente"));
    },
  });

  const getWorkStatus = (): WorkStatus => {
    const types = records.map(r => r.type);
    if (types.includes("saida")) return "encerrado";
    if (types.includes("saida_almoco") && !types.includes("retorno_almoco")) return "intervalo";
    if (types.includes("entrada")) return "trabalhando";
    return "nao_iniciado";
  };

  const isPunched = (type: PunchRecord["type"]) => records.some(r => r.type === type);
  const getPunchTime = (type: PunchRecord["type"]) => records.find(r => r.type === type)?.time;

  const handlePunch = (type: PunchRecord["type"]) => {
    if (isPunched(type) || punchMutation.isPending) return;
    punchMutation.mutate(type);
  };

  const workStatus = getWorkStatus();
  const dateStr = currentTime.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Clock + Status */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "32px", textAlign: "center" }}>
          <p className="text-xs uppercase tracking-widest mb-2" style={{ color: c.textMuted }}>{dateStr}</p>
          <div className="text-6xl font-black mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent, letterSpacing: "-0.03em" }}>
            {currentTime.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </div>
          <StatusBadge status={workStatus} isDark={c.isDark} />
        </GlassCard>
      </motion.div>

      {/* Punch Buttons */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {PUNCH_CONFIG.map((btn) => {
          const punched = isPunched(btn.type);
          const punchTime = getPunchTime(btn.type);
          const isDisabled = punched || punchMutation.isPending || (btn.type === "saida_almoco" && !isPunched("entrada")) ||
            (btn.type === "retorno_almoco" && !isPunched("saida_almoco")) ||
            (btn.type === "saida" && !isPunched("entrada"));
          return (
            <motion.div key={btn.type} variants={itemAnim}>
              <motion.button
                onClick={() => handlePunch(btn.type)}
                disabled={isDisabled}
                whileHover={!isDisabled ? { y: -3, transition: { duration: 0.2 } } : {}}
                whileTap={!isDisabled ? { scale: 0.97 } : {}}
                className="w-full text-left cursor-pointer disabled:cursor-not-allowed"
                style={{
                  background: punched ? c.accentDim : c.cardBg,
                  border: `1px solid ${punched ? c.accentBorder : c.cardBorder}`,
                  borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px",
                  opacity: isDisabled && !punched ? 0.4 : 1,
                }}>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ background: punched ? c.accentDim : c.iconBg, border: `1px solid ${punched ? c.accentBorder : c.iconBorder}` }}>
                    {punched ? <CheckCircle2 className="w-5 h-5" style={{ color: "#22c55e" }} /> : <btn.icon className="w-5 h-5" style={{ color: c.accent }} />}
                  </div>
                </div>
                <div className="text-sm font-bold" style={{ color: c.textPrimary }}>{btn.label}</div>
                {punched ? (
                  <div className="text-lg font-black mt-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>{punchTime}</div>
                ) : (
                  <div className="text-xs mt-1" style={{ color: c.textMuted }}>
                    {punchMutation.isPending ? "Registrando..." : "Aguardando registro"}
                  </div>
                )}
              </motion.button>
            </motion.div>
          );
        })}
      </motion.div>

      {/* History Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Registros de Hoje
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {records.length} registro{records.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div>Tipo</div>
            <div>Horario</div>
            <div className="text-right">Status</div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-14">
              <Loader2 className="w-8 h-8 animate-spin" style={{ color: c.accent }} />
            </div>
          ) : records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Clock className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum registro hoje</p>
            </div>
          ) : (
            records.map((r, i) => (
              <motion.div key={r.id}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-3 gap-2 px-3 py-3.5 rounded-xl"
                style={{ borderBottom: i < records.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                <div className="text-xs font-semibold capitalize" style={{ color: c.textPrimary }}>
                  {r.type.replace(/_/g, " ")}
                </div>
                <div className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                  {r.time}
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                    style={{ background: c.isDark ? "rgba(34,197,94,0.12)" : "rgba(21,128,61,0.1)", color: c.isDark ? "#22c55e" : "#15803d" }}>
                    <CheckCircle2 className="w-3 h-3" /> Registrado
                  </span>
                </div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
