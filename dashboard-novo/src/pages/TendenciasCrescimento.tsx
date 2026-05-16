import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, TrendingDown, Calendar, Zap, Sun, Snowflake, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const MONTH_NAMES_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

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

function heatColor(score: number, isDark: boolean) {
  const colors = isDark
    ? ["rgba(255,240,0,0.05)", "rgba(255,240,0,0.12)", "rgba(255,240,0,0.22)", "rgba(255,240,0,0.35)", "rgba(255,240,0,0.5)", "rgba(255,240,0,0.7)"]
    : ["rgba(200,170,0,0.05)", "rgba(200,170,0,0.1)", "rgba(200,170,0,0.18)", "rgba(200,170,0,0.28)", "rgba(200,170,0,0.4)", "rgba(200,170,0,0.55)"];
  return colors[Math.min(score, colors.length - 1)];
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function TendenciasCrescimento() {
  const c = useColors();
  const { user } = useAuth();

  // Fetch last 12 months of services
  const { data: rawServices, isLoading } = useQuery({
    queryKey: ["tendencias-12m", user?.id],
    queryFn: async () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString().split("T")[0];
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("services")
        .select("id, value, client_id, service_date")
        .eq("owner_id", user!.id)
        .gte("service_date", start)
        .lte("service_date", end);
      if (error) { toast.error("Erro ao carregar tendencias"); throw error; }
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  // Build monthly data
  const monthlyRevenue = useMemo(() => {
    const rows = rawServices ?? [];
    const now = new Date();
    const result: { mes: string; receita: number; servicos: number; clientes: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yy = d.getFullYear();
      const mm = d.getMonth();
      const label = `${MONTH_NAMES_SHORT[mm]}/${String(yy).slice(2)}`;
      const monthRows = rows.filter((r) => {
        const rd = new Date(r.service_date);
        return rd.getFullYear() === yy && rd.getMonth() === mm;
      });
      result.push({
        mes: label,
        receita: monthRows.reduce((s, r) => s + Number(r.value), 0),
        servicos: monthRows.length,
        clientes: new Set(monthRows.map((r) => r.client_id)).size,
      });
    }
    return result;
  }, [rawServices]);

  const growthTable = useMemo(() => {
    return monthlyRevenue.map((m, i) => {
      const prev = i > 0 ? monthlyRevenue[i - 1].receita : null;
      const pct = prev && prev > 0 ? ((m.receita - prev) / prev) * 100 : null;
      return { ...m, variacao: pct };
    });
  }, [monthlyRevenue]);

  const best = useMemo(() => monthlyRevenue.reduce((a, b) => (a.receita > b.receita ? a : b), monthlyRevenue[0] ?? { mes: "—", receita: 0 }), [monthlyRevenue]);
  const worst = useMemo(() => monthlyRevenue.reduce((a, b) => (a.receita < b.receita ? a : b), monthlyRevenue[0] ?? { mes: "—", receita: 0 }), [monthlyRevenue]);

  const lastTwo = monthlyRevenue.slice(-2);
  const growthRate = lastTwo.length === 2 && lastTwo[0].receita > 0
    ? ((lastTwo[1].receita - lastTwo[0].receita) / lastTwo[0].receita * 100).toFixed(1)
    : "0.0";
  const projection = lastTwo.length === 2
    ? Math.round(lastTwo[1].receita * (1 + parseFloat(growthRate) / 100))
    : 0;

  // Seasonality from real data
  const seasonData = useMemo(() => {
    return MONTH_NAMES_SHORT.map((mes, idx) => {
      const monthRows = (rawServices ?? []).filter((r) => new Date(r.service_date).getMonth() === idx);
      const total = monthRows.reduce((s, r) => s + Number(r.value), 0);
      // Normalize to 1-6 score based on relative revenue
      return { mes, total };
    });
  }, [rawServices]);

  const maxSeason = Math.max(...seasonData.map((s) => s.total), 1);
  const season = seasonData.map((s) => ({
    mes: s.mes,
    score: s.total === 0 ? 0 : Math.max(1, Math.round((s.total / maxSeason) * 6)),
  }));

  const insights = useMemo(() => {
    const items: string[] = [];
    if (best.receita > 0) items.push(`${best.mes} teve o melhor faturamento: R$ ${best.receita.toLocaleString("pt-BR")}`);
    if (growthRate !== "0.0") items.push(`Crescimento de ${growthRate}% no ultimo mes`);
    if (worst.receita > 0) items.push(`${worst.mes} foi o mes mais fraco: R$ ${worst.receita.toLocaleString("pt-BR")}`);
    const totalReceita = monthlyRevenue.reduce((s, m) => s + m.receita, 0);
    if (totalReceita > 0) items.push(`Receita total nos 12 meses: R$ ${totalReceita.toLocaleString("pt-BR")}`);
    if (items.length === 0) items.push("Sem dados suficientes para gerar insights");
    return items;
  }, [best, worst, growthRate, monthlyRevenue]);

  const kpis = [
    { label: "Crescimento Mensal", value: `${growthRate}%`, sub: lastTwo.length === 2 ? `${lastTwo[1].mes} vs ${lastTwo[0].mes}` : "—", icon: TrendingUp },
    { label: "Projecao Proximo Mes", value: projection > 0 ? `R$ ${(projection / 1000).toFixed(1)}k` : "—", sub: "estimativa", icon: Zap },
    { label: "Melhor Mes", value: best.mes, sub: best.receita > 0 ? `R$ ${best.receita.toLocaleString("pt-BR")}` : "—", icon: Sun },
    { label: "Pior Mes", value: worst.mes, sub: worst.receita > 0 ? `R$ ${worst.receita.toLocaleString("pt-BR")}` : "—", icon: Snowflake },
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

      {/* Area Chart */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Receita Mensal — Ultimos 12 Meses</h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={monthlyRevenue}>
              <defs>
                <linearGradient id="yellowGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fff000" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#fff000" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
              <Tooltip content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                return (
                  <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                    <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                    <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>R$ {Number(payload[0]?.value).toLocaleString("pt-BR")}</span>
                  </div>
                );
              }} />
              <Area type="monotone" dataKey="receita" stroke="#fff000" strokeWidth={2.5} fill="url(#yellowGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </GlassCard>
      </motion.div>

      {/* Growth Table + Seasonality */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Table */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Crescimento Mes a Mes</h3>
            <div className="grid grid-cols-3 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div>Mes</div><div className="text-right">Receita</div><div className="text-right">Variacao</div>
            </div>
            {growthTable.map((r, i) => (
              <motion.div key={r.mes} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-3 gap-2 px-3 py-3 rounded-xl"
                style={{ borderBottom: i < growthTable.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                <div className="text-xs font-medium" style={{ color: c.textSecondary }}>{r.mes}</div>
                <div className="text-xs font-bold text-right" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  R$ {r.receita.toLocaleString("pt-BR")}
                </div>
                <div className="text-xs font-bold text-right flex items-center justify-end gap-1" style={{
                  color: r.variacao === null ? c.textDim : r.variacao >= 0 ? "#22c55e" : "#f87171",
                }}>
                  {r.variacao === null ? "—" : (
                    <>
                      {r.variacao >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {r.variacao >= 0 ? "+" : ""}{r.variacao.toFixed(1)}%
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </GlassCard>
        </motion.div>

        {/* Seasonality + Insights */}
        <div className="space-y-5">
          <motion.div variants={up}>
            <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
              <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Sazonalidade</h3>
              <div className="grid grid-cols-6 gap-2">
                {season.map((s) => (
                  <div key={s.mes} className="flex flex-col items-center gap-1.5">
                    <div className="w-full aspect-square rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: heatColor(s.score, c.isDark), color: c.isDark ? (s.score >= 4 ? "#fff000" : c.textMuted) : (s.score >= 4 ? "#7a6a00" : c.textMuted) }}>
                      {s.score}
                    </div>
                    <span className="text-xs" style={{ color: c.textDim }}>{s.mes}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-4 text-xs" style={{ color: c.textMuted }}>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded" style={{ background: heatColor(1, c.isDark) }} /> Fraco
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded" style={{ background: heatColor(4, c.isDark) }} /> Bom
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded" style={{ background: heatColor(6, c.isDark) }} /> Excelente
                </div>
              </div>
            </GlassCard>
          </motion.div>

          <motion.div variants={up}>
            <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
              <h3 className="font-bold text-sm mb-3" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Insights</h3>
              <ul className="space-y-2.5">
                {insights.map((t, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.08, duration: 0.35 }}
                    className="flex items-start gap-2 text-xs" style={{ color: c.textSecondary }}>
                    <Zap className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: c.accent }} />
                    {t}
                  </motion.li>
                ))}
              </ul>
            </GlassCard>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
