import { useState } from "react";
import { motion } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Download, Loader2 } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

type PeriodFilter = "mes" | "trimestre" | "ano";

function Card({ children, style = {}, isDark = true, className = "" }:
  { children: React.ReactNode; style?: React.CSSProperties; isDark?: boolean; className?: string }) {
  return (
    <div className={className} style={{
      background: isDark ? "rgba(255,255,255,0.028)" : "#fff",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"}`,
      borderRadius: 16, backdropFilter: isDark ? "blur(24px)" : "none",
      boxShadow: isDark ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)" : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)",
      ...style,
    }}>{children}</div>
  );
}

function getPeriodBounds(period: PeriodFilter) {
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const iso = (d: Date) => d.toISOString().split("T")[0];

  if (period === "mes") {
    const periodStart = iso(new Date(cy, cm, 1));
    const prevStart   = iso(new Date(cy, cm - 1, 1));
    const prevEnd     = iso(new Date(cy, cm, 0));
    return { periodStart, periodEnd: null, prevStart, prevEnd, label: MONTHS_PT[cm] + " " + cy };
  }
  if (period === "trimestre") {
    const periodStart = iso(new Date(cy, cm - 2, 1));
    const prevStart   = iso(new Date(cy, cm - 5, 1));
    const prevEnd     = iso(new Date(cy, cm - 2, 0));
    return { periodStart, periodEnd: null, prevStart, prevEnd, label: `Trimestre ${MONTHS_PT[cm-2]}-${MONTHS_PT[cm]} ${cy}` };
  }
  // ano
  const periodStart = iso(new Date(cy, 0, 1));
  const prevStart   = iso(new Date(cy - 1, 0, 1));
  const prevEnd     = iso(new Date(cy - 1, 11, 31));
  return { periodStart, periodEnd: null, prevStart, prevEnd, label: `Ano ${cy}` };
}

export default function Relatorios() {
  const c = useColors();
  const { user } = useAuth();
  const [period, setPeriod] = useState<PeriodFilter>("mes");

  const bounds = getPeriodBounds(period);

  // ── Fetch services ─────────────────────────────────────────────────────
  const { data: allServices = [], isLoading: svcLoading } = useQuery({
    queryKey: ["report-services", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("services")
        .select("service_date, service_type, value, vehicle_type")
        .eq("owner_id", user.id)
        .order("service_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  // ── Fetch expenses ────────────────────────────────────────────────────
  const { data: allExpenses = [], isLoading: expLoading } = useQuery({
    queryKey: ["report-expenses", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("expenses")
        .select("data, categoria, valor")
        .eq("owner_id", user.id)
        .order("data", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const loading = svcLoading || expLoading;

  // ── Compute period data ───────────────────────────────────────────────
  const periodSvcs = allServices.filter(s =>
    s.service_date >= bounds.periodStart &&
    (bounds.periodEnd === null || s.service_date <= bounds.periodEnd)
  );
  const prevSvcs = allServices.filter(s => s.service_date >= bounds.prevStart && s.service_date <= bounds.prevEnd);

  const periodExp = allExpenses.filter(e =>
    e.data >= bounds.periodStart &&
    (bounds.periodEnd === null || e.data <= bounds.periodEnd)
  );
  const prevExp = allExpenses.filter(e => e.data >= bounds.prevStart && e.data <= bounds.prevEnd);

  const totalReceitas = periodSvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);
  const prevReceitas  = prevSvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);
  const totalDespesas = periodExp.reduce((s, e) => s + (e.valor || 0), 0);
  const prevDespesas  = prevExp.reduce((s, e) => s + (e.valor || 0), 0);
  const lucro         = totalReceitas - totalDespesas;
  const prevLucro     = prevReceitas - prevDespesas;
  const margem        = totalReceitas > 0 ? Math.round((lucro / totalReceitas) * 100) : 0;
  const prevMargem    = prevReceitas > 0 ? Math.round((prevLucro / prevReceitas) * 100) : 0;

  const pctChange = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? "+100%" : "0%";
    const pct = Math.round(((curr - prev) / Math.abs(prev)) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
  };

  const avgTicket = periodSvcs.length > 0 ? Math.round(totalReceitas / periodSvcs.length) : 0;
  const prevAvgTicket = prevSvcs.length > 0 ? Math.round(prevReceitas / prevSvcs.length) : 0;

  const metrics = [
    { label: "Receita Total",   value: `R$ ${totalReceitas.toLocaleString("pt-BR")}`, vs: pctChange(totalReceitas, prevReceitas) + " vs anterior",   positive: totalReceitas >= prevReceitas },
    { label: "Despesas",        value: `R$ ${totalDespesas.toLocaleString("pt-BR")}`, vs: pctChange(totalDespesas, prevDespesas) + " vs anterior",   positive: totalDespesas <= prevDespesas },
    { label: "Lucro",           value: `R$ ${lucro.toLocaleString("pt-BR")}`,         vs: pctChange(lucro, prevLucro) + " vs anterior",             positive: lucro >= prevLucro },
    { label: "Margem",          value: `${margem}%`,                                  vs: `anterior: ${prevMargem}%`,                                positive: margem >= prevMargem },
    { label: "Servicos",        value: `${periodSvcs.length}`,                        vs: `anterior: ${prevSvcs.length}`,                            positive: periodSvcs.length >= prevSvcs.length },
    { label: "Ticket Medio",    value: `R$ ${avgTicket}`,                             vs: `anterior: R$ ${prevAvgTicket}`,                           positive: avgTicket >= prevAvgTicket },
  ];

  // ── Revenue chart — last 6 months, atual vs anterior ──────────────────
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const comparison = Array.from({ length: 6 }, (_, i) => {
    const monthIdx = cm - (5 - i);
    const d = new Date(cy, monthIdx, 1);
    const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
    const atual = allServices.filter(a => a.service_date >= s && a.service_date <= e)
      .reduce((sum, a) => sum + (Number(a.value) || 0), 0);

    // Same month previous year
    const dPrev = new Date(d.getFullYear() - 1, d.getMonth(), 1);
    const sPrev = new Date(dPrev.getFullYear(), dPrev.getMonth(), 1).toISOString().split("T")[0];
    const ePrev = new Date(dPrev.getFullYear(), dPrev.getMonth() + 1, 0).toISOString().split("T")[0];
    const anterior = allServices.filter(a => a.service_date >= sPrev && a.service_date <= ePrev)
      .reduce((sum, a) => sum + (Number(a.value) || 0), 0);

    return { month: MONTHS_PT[d.getMonth()], atual, anterior };
  });

  // ── Top services by type ──────────────────────────────────────────────
  const svcMap: Record<string, { atual: number; anterior: number }> = {};
  periodSvcs.forEach(s => {
    if (!svcMap[s.service_type]) svcMap[s.service_type] = { atual: 0, anterior: 0 };
    svcMap[s.service_type].atual++;
  });
  prevSvcs.forEach(s => {
    if (!svcMap[s.service_type]) svcMap[s.service_type] = { atual: 0, anterior: 0 };
    svcMap[s.service_type].anterior++;
  });
  const servicePerf = Object.entries(svcMap)
    .sort((a, b) => b[1].atual - a[1].atual)
    .slice(0, 5)
    .map(([name, v]) => ({
      name: name.length > 12 ? name.substring(0, 10) + "..." : name,
      atual: v.atual,
      anterior: v.anterior,
    }));

  // ── Insights (auto-generated) ─────────────────────────────────────────
  const insights: { type: "positive" | "negative"; icon: any; title: string; desc: string }[] = [];
  if (totalReceitas > prevReceitas) {
    insights.push({ type: "positive", icon: TrendingUp, title: "Receita em crescimento", desc: `Receita cresceu ${pctChange(totalReceitas, prevReceitas)} comparado ao periodo anterior.` });
  } else if (totalReceitas < prevReceitas) {
    insights.push({ type: "negative", icon: TrendingDown, title: "Receita em queda", desc: `Receita caiu ${pctChange(totalReceitas, prevReceitas)} comparado ao periodo anterior.` });
  }
  if (margem > prevMargem) {
    insights.push({ type: "positive", icon: TrendingUp, title: "Margem melhorou", desc: `Margem subiu de ${prevMargem}% para ${margem}%.` });
  }
  if (totalDespesas > prevDespesas * 1.2) {
    insights.push({ type: "negative", icon: TrendingDown, title: "Despesas aumentaram", desc: `Despesas cresceram ${pctChange(totalDespesas, prevDespesas)} — verifique gastos.` });
  }
  if (periodSvcs.length > prevSvcs.length) {
    insights.push({ type: "positive", icon: TrendingUp, title: "Mais servicos realizados", desc: `${periodSvcs.length} servicos vs ${prevSvcs.length} no periodo anterior.` });
  }
  if (insights.length === 0) {
    insights.push({ type: "positive", icon: TrendingUp, title: "Periodo estavel", desc: "Indicadores se mantiveram estaveis comparados ao periodo anterior." });
  }

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const item = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Header */}
      <motion.div variants={up} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-bold text-lg" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>
            Relatorio — {bounds.label}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Comparativo com periodo anterior</p>
        </div>
        <div className="flex items-center gap-2">
          {(["mes", "trimestre", "ano"] as PeriodFilter[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{
                background: period === p ? c.accent : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"),
                color: period === p ? "#040404" : c.textSecondary,
                border: `1px solid ${period === p ? "transparent" : c.cardBorder}`,
              }}
            >
              {p === "mes" ? "Este mes" : p === "trimestre" ? "Trimestre" : "Ano"}
            </button>
          ))}
          <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: c.accentDim, color: c.accent, border: `1px solid ${c.accentBorder}` }}>
            <Download className="w-3.5 h-3.5" /> Exportar PDF
          </button>
        </div>
      </motion.div>

      {/* Metrics grid */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className="h-28 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.03)" }} />
          ))}
        </div>
      ) : (
        <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {metrics.map((m) => (
            <motion.div key={m.label} variants={item}>
              <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
                style={{ background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff", border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold" style={{ color: c.textSecondary }}>{m.label}</span>
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ background: m.positive ? c.accentDim : "rgba(248,113,113,0.08)", color: m.positive ? c.accent : "#f87171" }}>
                    {m.positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  </span>
                </div>
                <div className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: m.positive ? c.textPrimary : "#f87171", letterSpacing: "-0.02em" }}>{m.value}</div>
                <div className="text-xs mt-1" style={{ color: c.textDim }}>{m.vs}</div>
              </motion.div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Charts row */}
      {!loading && (
        <motion.div variants={up} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Revenue comparison */}
          <Card isDark={c.isDark} style={{ padding: "24px 24px 16px" }}>
            <h3 className="font-bold text-sm mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Receita — Atual vs Anterior</h3>
            <div className="flex items-center gap-4 text-xs mb-5" style={{ color: c.textSecondary }}>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded-full inline-block" style={{ background: "#fff000" }} />Atual</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 rounded-full border-t-2 border-dashed inline-block" style={{ borderColor: c.isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)", height: 0 }} />Anterior</span>
            </div>
            <div style={{ filter: c.isDark ? "drop-shadow(0 0 6px rgba(255,240,0,0.2))" : "none" }}>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={comparison} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{ background: c.isDark ? "#0c0c0c" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, fontFamily: "'Inter',sans-serif", fontSize: 12 }} formatter={(v: any, name: string) => [`R$ ${Number(v).toLocaleString("pt-BR")}`, name === "atual" ? "Atual" : "Anterior"]} />
                  <Line type="monotone" dataKey="anterior" stroke={c.isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)"} strokeWidth={1.5} dot={false} strokeDasharray="4 3" />
                  <Line type="monotone" dataKey="atual" stroke="#fff000" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: "#fff000", stroke: c.isDark ? "#040404" : "#fff", strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Service performance */}
          <Card isDark={c.isDark} style={{ padding: "24px 24px 16px" }}>
            <h3 className="font-bold text-sm mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Servicos — Atual vs Anterior</h3>
            <div className="flex items-center gap-4 text-xs mb-5" style={{ color: c.textSecondary }}>
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ background: "#fff000" }} />Atual</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm inline-block" style={{ background: c.isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)" }} />Anterior</span>
            </div>
            {servicePerf.length === 0 ? (
              <div className="flex items-center justify-center h-[200px]">
                <p className="text-xs" style={{ color: c.textMuted }}>Sem dados de servicos no periodo.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={servicePerf} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barSize={10} barCategoryGap="30%">
                  <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: c.textMuted as string, fontSize: 10, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: c.isDark ? "#0c0c0c" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, fontFamily: "'Inter',sans-serif", fontSize: 12 }} cursor={{ fill: c.isDark ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)" }} />
                  <Bar dataKey="anterior" fill={c.isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)"} radius={[3, 3, 0, 0]} animationBegin={400} animationDuration={800} />
                  <Bar dataKey="atual" fill="#fff000" radius={[3, 3, 0, 0]} animationBegin={300} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
        </motion.div>
      )}

      {/* Insights */}
      {!loading && (
        <motion.div variants={up}>
          <Card isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Insights do Periodo</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.map((ins, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.06, duration: 0.4 }}
                  className="flex items-start gap-3 p-4 rounded-xl"
                  style={{ background: ins.type === "positive" ? c.accentDim : "rgba(248,113,113,0.06)", border: `1px solid ${ins.type === "positive" ? c.accentBorder : "rgba(248,113,113,0.15)"}` }}>
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ background: ins.type === "positive" ? c.iconBg : "rgba(248,113,113,0.1)" }}>
                    <ins.icon className="w-3.5 h-3.5" style={{ color: ins.type === "positive" ? c.accent : "#f87171" }} />
                  </div>
                  <div>
                    <div className="text-xs font-bold mb-0.5" style={{ color: c.textPrimary }}>{ins.title}</div>
                    <div className="text-xs" style={{ color: c.textMuted }}>{ins.desc}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );
}
