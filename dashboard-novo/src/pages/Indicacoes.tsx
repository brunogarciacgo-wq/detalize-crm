import { motion } from "framer-motion";
import {
  Gift, Users, Percent, DollarSign, Star, Clock, CheckCircle2, XCircle, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useMemo } from "react";

// ── Types ───────────────────────────────────────────────────────────────────
type RefStatus = "convertida" | "pendente" | "expirada";

interface Referral {
  id: string;
  indicador: string;
  indicado: string;
  data: string;
  status: RefStatus;
  recompensa: string;
}

// ── Helpers ─────────────────────────────────────────────────────────────────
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

function StatusBadge({ status, isDark }: { status: RefStatus; isDark: boolean }) {
  const map = {
    convertida: { label: "Convertida", dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)", Icon: CheckCircle2 },
    pendente:   { label: "Pendente",   dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#b45309", lb: "rgba(180,83,9,0.1)", Icon: Clock },
    expirada:   { label: "Expirada",   dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)", Icon: XCircle },
  };
  const s = map[status];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <s.Icon className="w-3 h-3" />
      {s.label}
    </span>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function Indicacoes() {
  const c = useColors();
  const { user } = useAuth();

  // Try to fetch referrals table. If table doesn't exist, we handle gracefully.
  const { data: referralsRaw, isLoading, isError } = useQuery({
    queryKey: ["indicacoes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("referrals" as any)
        .select(`
          id,
          referrer_id,
          referred_id,
          status,
          reward,
          created_at,
          referrer:clients!referrals_referrer_id_fkey(name),
          referred:clients!referrals_referred_id_fkey(name)
        `)
        .eq("owner_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) {
        // Table doesn't exist or query error
        if (error.code === "42P01" || error.message?.includes("does not exist")) {
          return [] as any[];
        }
        throw error;
      }
      return data ?? [];
    },
    enabled: !!user?.id,
    retry: false,
  });

  // Fetch referral_settings for program config
  const { data: settingsRaw } = useQuery({
    queryKey: ["referral-settings", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("referral_settings" as any)
        .select("*")
        .eq("owner_id", user!.id)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: !!user?.id,
    retry: false,
  });

  // Fetch average ticket for revenue estimation
  const { data: avgTicket } = useQuery({
    queryKey: ["avg-ticket-indicacoes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("value")
        .eq("owner_id", user!.id);
      if (error || !data?.length) return 0;
      return Math.round(data.reduce((s, r) => s + Number(r.value), 0) / data.length);
    },
    enabled: !!user?.id,
  });

  // Normalize referrals data
  const referrals: Referral[] = useMemo(() => {
    if (!referralsRaw?.length) return [];
    return referralsRaw.map((r: any) => ({
      id: r.id,
      indicador: r.referrer?.name ?? "—",
      indicado: r.referred?.name ?? "—",
      data: r.created_at?.split("T")[0] ?? "",
      status: (r.status ?? "pendente") as RefStatus,
      recompensa: r.reward ?? "—",
    }));
  }, [referralsRaw]);

  const isEmpty = referrals.length === 0;
  const totalIndicacoes = referrals.length;
  const convertidas = referrals.filter(r => r.status === "convertida").length;
  const taxaConversao = totalIndicacoes > 0 ? ((convertidas / totalIndicacoes) * 100).toFixed(0) : "0";
  const receitaGerada = convertidas * (avgTicket ?? 0);

  // Top indicadores
  const topIndicadores = useMemo(() => {
    const count: Record<string, number> = {};
    referrals.forEach(r => { count[r.indicador] = (count[r.indicador] || 0) + 1; });
    return Object.entries(count)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, ct], i) => ({ name, count: ct, ranking: i + 1 }));
  }, [referrals]);

  // Settings defaults
  const rewardText = (settingsRaw as any)?.reward_description ?? "Indique um amigo e ganhe 15% de desconto no proximo servico quando ele realizar o primeiro agendamento.";
  const rules = (settingsRaw as any)?.rules ?? [
    "A indicacao expira em 30 dias",
    "O desconto e valido para qualquer servico",
    "Sem limite de indicacoes por cliente",
    "O indicado tambem ganha 10% no primeiro servico",
  ];

  const kpis = [
    { label: "Total de Indicacoes", value: String(totalIndicacoes), sub: "todas as indicacoes", icon: Users },
    { label: "Convertidas", value: String(convertidas), sub: "viraram clientes", icon: CheckCircle2 },
    { label: "Taxa de Conversao", value: `${taxaConversao}%`, sub: "indicacao -> cliente", icon: Percent },
    { label: "Receita Gerada", value: `R$ ${receitaGerada.toLocaleString("pt-BR")}`, sub: "estimativa", icon: DollarSign },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: c.accent }} />
      </div>
    );
  }

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* KPI Cards */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={itemAnim}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ background: c.cardBg, border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 0 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Table + Ranking + Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Table */}
        <motion.div variants={up} className="lg:col-span-2">
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-4">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Indicacoes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{referrals.length} registros</p>
            </div>

            {isEmpty ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <Gift className="w-8 h-8" style={{ color: c.accent }} />
                </div>
                <h4 className="text-sm font-bold mb-1" style={{ color: c.textPrimary }}>Nenhuma indicacao ainda</h4>
                <p className="text-xs text-center max-w-xs" style={{ color: c.textMuted }}>
                  Quando seus clientes indicarem amigos, as indicacoes aparecerão aqui. Configure o programa de indicacoes para comecar a receber.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
                  style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
                  <div className="col-span-3">Indicador</div>
                  <div className="col-span-3">Indicado</div>
                  <div className="col-span-2">Data</div>
                  <div className="col-span-2">Recompensa</div>
                  <div className="col-span-2 text-right">Status</div>
                </div>

                {referrals.map((r, i) => (
                  <motion.div key={r.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                    style={{ borderBottom: i < referrals.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                    whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                    <div className="col-span-3 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                        style={{ background: c.avatarBg, color: c.accent }}>{r.indicador[0]}</div>
                      <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{r.indicador}</span>
                    </div>
                    <div className="col-span-3 flex items-center">
                      <span className="text-xs" style={{ color: c.textSecondary }}>{r.indicado}</span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-xs" style={{ color: c.textMuted }}>{r.data ? new Date(r.data).toLocaleDateString("pt-BR") : "—"}</span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-xs font-medium" style={{ color: c.textSecondary }}>{r.recompensa}</span>
                    </div>
                    <div className="col-span-2 flex items-center justify-end">
                      <StatusBadge status={r.status} isDark={c.isDark} />
                    </div>
                  </motion.div>
                ))}
              </>
            )}
          </GlassCard>
        </motion.div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Top Indicadores */}
          <motion.div variants={up}>
            <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
              <div className="flex items-center gap-2 mb-3">
                <Star className="w-4 h-4" style={{ color: c.accent }} />
                <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Top Indicadores</h3>
              </div>
              {topIndicadores.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: c.textMuted }}>Sem indicadores ainda</p>
              ) : (
                topIndicadores.map((t, i) => (
                  <motion.div key={t.name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.06, duration: 0.3 }}
                    className="flex items-center justify-between py-2.5"
                    style={{ borderBottom: i < topIndicadores.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                        style={{ background: i === 0 ? c.accent : c.iconBg, color: i === 0 ? "#040404" : c.textSecondary }}>
                        {t.ranking}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{t.name}</span>
                    </div>
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                      {t.count} indicacoes
                    </span>
                  </motion.div>
                ))
              )}
            </GlassCard>
          </motion.div>

          {/* Program Rules */}
          <motion.div variants={up}>
            <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
              <div className="flex items-center gap-2 mb-3">
                <Gift className="w-4 h-4" style={{ color: c.accent }} />
                <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Programa de Indicacao</h3>
              </div>
              <div className="space-y-3">
                <div className="p-3 rounded-xl" style={{ background: c.accentDim, border: `1px solid ${c.accentBorder}` }}>
                  <p className="text-xs font-bold mb-1" style={{ color: c.accent }}>Recompensa</p>
                  <p className="text-xs" style={{ color: c.textSecondary }}>
                    {rewardText}
                  </p>
                </div>
                <div className="space-y-2">
                  {(Array.isArray(rules) ? rules : [
                    "A indicacao expira em 30 dias",
                    "O desconto e valido para qualquer servico",
                    "Sem limite de indicacoes por cliente",
                    "O indicado tambem ganha 10% no primeiro servico",
                  ]).map((rule: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 text-xs" style={{ color: c.textSecondary }}>
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: "#22c55e" }} />
                      {rule}
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
