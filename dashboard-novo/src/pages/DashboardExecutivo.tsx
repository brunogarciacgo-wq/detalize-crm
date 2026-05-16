import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  DollarSign, TrendingUp, Percent, Target, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const PIE_COLORS = ["#fff000", "#3b82f6", "#8b5cf6", "#f87171"];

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

function ChartTooltip({ active, payload, label, isDark }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: isDark ? "#111" : "#fff", border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px", fontFamily: "'Inter',sans-serif" }}>
      <p style={{ color: isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2 mb-0.5">
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color || p.stroke }} />
          <span style={{ color: isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)", fontSize: 12 }}>
            {p.dataKey === "receita" ? "Receita" : "Despesas"}:
          </span>
          <span style={{ color: isDark ? "#fff" : "#0a0a0a", fontSize: 12, fontWeight: 600 }}>
            R$ {Number(p.value).toLocaleString("pt-BR")}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function DashboardExecutivo() {
  const c = useColors();
  const { user } = useAuth();

  // ── Fetch services (revenue) for last 12 months ──
  const twelveMonthsAgo = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 12);
    return d.toISOString().split("T")[0];
  }, []);

  const { data: services = [], isLoading: loadingServices } = useQuery({
    queryKey: ["exec-services", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("services")
        .select("id, service_date, service_type, value, vehicle_type, payment_method")
        .eq("owner_id", user.id)
        .gte("service_date", twelveMonthsAgo)
        .order("service_date", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: expenses = [], isLoading: loadingExpenses } = useQuery({
    queryKey: ["exec-expenses", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("expenses")
        .select("id, data, valor, categoria")
        .eq("owner_id", user.id)
        .gte("data", twelveMonthsAgo)
        .order("data", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["exec-clients", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("clients")
        .select("id, created_at")
        .eq("owner_id", user.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ["exec-appointments", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const todayStr = new Date().toISOString().split("T")[0];
      const weekEnd = new Date();
      weekEnd.setDate(weekEnd.getDate() + 7);
      const weekEndStr = weekEnd.toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("appointments")
        .select("id, appointment_date, status")
        .eq("owner_id", user.id)
        .gte("appointment_date", todayStr)
        .lte("appointment_date", weekEndStr);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // ── Calculate metrics ──
  const totalReceita = services.reduce((s, sv) => s + Number(sv.value || 0), 0);
  const totalDespesas = expenses.reduce((s, e) => s + Number(e.valor || 0), 0);
  const lucro = totalReceita - totalDespesas;
  const margem = totalReceita > 0 ? ((lucro / totalReceita) * 100).toFixed(1) : "0.0";
  const roi = totalDespesas > 0 ? ((lucro / totalDespesas) * 100).toFixed(0) : "0";

  const metaMensal = 50000;
  const now = new Date();
  const currentMonthServices = services.filter(s => {
    const d = new Date(s.service_date + "T00:00:00");
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const receitaAtual = currentMonthServices.reduce((s, sv) => s + Number(sv.value || 0), 0);
  const metaPercent = Math.min((receitaAtual / metaMensal) * 100, 100);

  // ── Monthly data for line chart ──
  const monthlyData = useMemo(() => {
    const months: { mes: string; receita: number; despesas: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const y = d.getFullYear();
      const m = d.getMonth();
      const label = `${MONTHS_PT[m]}/${String(y).slice(2)}`;
      const rev = services
        .filter(s => { const sd = new Date(s.service_date + "T00:00:00"); return sd.getMonth() === m && sd.getFullYear() === y; })
        .reduce((s, sv) => s + Number(sv.value || 0), 0);
      const exp = expenses
        .filter(e => { const ed = new Date(e.data + "T00:00:00"); return ed.getMonth() === m && ed.getFullYear() === y; })
        .reduce((s, e) => s + Number(e.valor || 0), 0);
      months.push({ mes: label, receita: rev, despesas: exp });
    }
    return months;
  }, [services, expenses]);

  // ── Top services ──
  const topServices = useMemo(() => {
    const byType = new Map<string, number>();
    for (const s of services) {
      byType.set(s.service_type, (byType.get(s.service_type) || 0) + Number(s.value || 0));
    }
    return Array.from(byType.entries())
      .map(([servico, receita]) => ({ servico, receita }))
      .sort((a, b) => b.receita - a.receita)
      .slice(0, 5);
  }, [services]);

  // ── Vehicle distribution ──
  const vehicleDist = useMemo(() => {
    const typeMap: Record<string, string> = {
      "tradicional": "Sedan/Hatch",
      "suv": "SUV/Pickup",
      "moto_comum": "Moto Comum",
      "moto_esportiva": "Moto Esportiva",
    };
    const counts = new Map<string, number>();
    for (const s of services) {
      const label = typeMap[s.vehicle_type] || s.vehicle_type || "Outros";
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    const total = services.length || 1;
    return Array.from(counts.entries()).map(([tipo, count]) => ({
      tipo,
      value: Math.round((count / total) * 100),
    }));
  }, [services]);

  // ── Summary table (last 5 months) ──
  const summaryTable = useMemo(() => {
    return monthlyData.slice(-5).map(m => ({
      mes: m.mes,
      receita: m.receita,
      despesas: m.despesas,
      lucro: m.receita - m.despesas,
      margem: m.receita > 0 ? Number(((m.receita - m.despesas) / m.receita * 100).toFixed(1)) : 0,
    }));
  }, [monthlyData]);

  const kpis = [
    { label: "Receita Total", value: `R$ ${(totalReceita / 1000).toFixed(0)}k`, sub: "ultimos 12 meses", icon: DollarSign },
    { label: "Lucro Liquido", value: `R$ ${(lucro / 1000).toFixed(0)}k`, sub: "acumulado", icon: TrendingUp },
    { label: "Margem de Lucro", value: `${margem}%`, sub: "media do periodo", icon: Percent },
    { label: "ROI", value: `${roi}%`, sub: "retorno sobre investimento", icon: Target },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const isLoading = loadingServices || loadingExpenses;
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

      {/* Meta Card */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Meta Mensal</h3>
              <p className="text-xs" style={{ color: c.textMuted }}>R$ {receitaAtual.toLocaleString("pt-BR")} de R$ {metaMensal.toLocaleString("pt-BR")}</p>
            </div>
            <span className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>{metaPercent.toFixed(0)}%</span>
          </div>
          <div style={{ height: 8, borderRadius: 4, background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", overflow: "hidden" }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${metaPercent}%` }} transition={{ duration: 1.2, ease: "easeOut" }}
              style={{ height: "100%", borderRadius: 4, background: "linear-gradient(90deg, #fff000, #ccb800)" }} />
          </div>
        </GlassCard>
      </motion.div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Receita vs Despesas Line */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Receita vs Despesas</h3>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={monthlyData}>
                <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
                <XAxis dataKey="mes" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                <Tooltip content={<ChartTooltip isDark={c.isDark} />} />
                <Line type="monotone" dataKey="receita" stroke="#fff000" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="despesas" stroke="#f87171" strokeWidth={2} dot={false} strokeDasharray="5 5" />
              </LineChart>
            </ResponsiveContainer>
          </GlassCard>
        </motion.div>

        {/* Top 5 Servicos Bar */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Top 5 Servicos por Receita</h3>
            {topServices.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[260px] gap-3">
                <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum servico registrado</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={topServices} layout="vertical">
                  <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                  <YAxis dataKey="servico" type="category" tick={{ fill: c.textSecondary, fontSize: 11 }} axisLine={false} tickLine={false} width={100} />
                  <Tooltip content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                        <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                        <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>R$ {Number(payload[0]?.value).toLocaleString("pt-BR")}</span>
                      </div>
                    );
                  }} />
                  <Bar dataKey="receita" fill="#fff000" radius={[0, 6, 6, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </GlassCard>
        </motion.div>
      </div>

      {/* Pie + Table Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pie */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Distribuicao por Tipo de Veiculo</h3>
            {vehicleDist.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[260px] gap-3">
                <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum dado disponivel</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={vehicleDist} dataKey="value" nameKey="tipo" cx="50%" cy="50%" outerRadius={90} innerRadius={50}
                    stroke="none" label={({ tipo, percent }) => `${tipo} ${(percent * 100).toFixed(0)}%`}>
                    {vehicleDist.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={({ active, payload }: any) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                        <span style={{ color: c.isDark ? "#fff" : "#0a0a0a", fontSize: 13, fontWeight: 600 }}>{payload[0]?.name}: {payload[0]?.value}%</span>
                      </div>
                    );
                  }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </GlassCard>
        </motion.div>

        {/* Summary Table */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Resumo dos Ultimos Meses</h3>
            <div className="overflow-x-auto">
              <div className="grid grid-cols-5 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
                style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
                <div>Mes</div><div className="text-right">Receita</div><div className="text-right">Despesas</div><div className="text-right">Lucro</div><div className="text-right">Margem</div>
              </div>
              {summaryTable.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum dado no periodo</p>
                </div>
              ) : (
                summaryTable.map((r, i) => (
                  <motion.div key={r.mes} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.03, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-5 gap-2 px-3 py-3 rounded-xl"
                    style={{ borderBottom: i < summaryTable.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                    <div className="text-xs font-medium" style={{ color: c.textSecondary }}>{r.mes}</div>
                    <div className="text-xs font-bold text-right" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>R$ {r.receita.toLocaleString("pt-BR")}</div>
                    <div className="text-xs font-semibold text-right" style={{ fontFamily: "'Space Grotesk',sans-serif", color: "#f87171" }}>R$ {r.despesas.toLocaleString("pt-BR")}</div>
                    <div className="text-xs font-bold text-right" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>R$ {r.lucro.toLocaleString("pt-BR")}</div>
                    <div className="text-xs font-bold text-right" style={{ fontFamily: "'Space Grotesk',sans-serif", color: "#22c55e" }}>{r.margem}%</div>
                  </motion.div>
                ))
              )}
            </div>
          </GlassCard>
        </motion.div>
      </div>
    </motion.div>
  );
}
