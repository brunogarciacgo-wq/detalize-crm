import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  ArrowUpRight, ArrowDownRight, DollarSign, Users, CalendarCheck,
  Receipt, TrendingUp, ArrowLeftRight, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────────────
type Period = "month" | "quarter" | "year";

interface PeriodRange {
  currentStart: string;
  currentEnd: string;
  prevStart: string;
  prevEnd: string;
}

function getPeriodRange(period: Period): PeriodRange {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-indexed

  if (period === "month") {
    const currentStart = new Date(y, m, 1).toISOString().split("T")[0];
    const currentEnd = new Date(y, m + 1, 0).toISOString().split("T")[0];
    const prevStart = new Date(y, m - 1, 1).toISOString().split("T")[0];
    const prevEnd = new Date(y, m, 0).toISOString().split("T")[0];
    return { currentStart, currentEnd, prevStart, prevEnd };
  }
  if (period === "quarter") {
    const q = Math.floor(m / 3);
    const currentStart = new Date(y, q * 3, 1).toISOString().split("T")[0];
    const currentEnd = new Date(y, (q + 1) * 3, 0).toISOString().split("T")[0];
    const prevStart = new Date(y, (q - 1) * 3, 1).toISOString().split("T")[0];
    const prevEnd = new Date(y, q * 3, 0).toISOString().split("T")[0];
    return { currentStart, currentEnd, prevStart, prevEnd };
  }
  // year
  const currentStart = new Date(y, 0, 1).toISOString().split("T")[0];
  const currentEnd = new Date(y, 11, 31).toISOString().split("T")[0];
  const prevStart = new Date(y - 1, 0, 1).toISOString().split("T")[0];
  const prevEnd = new Date(y - 1, 11, 31).toISOString().split("T")[0];
  return { currentStart, currentEnd, prevStart, prevEnd };
}

const PERIOD_LABELS: Record<Period, { label: string; sub: string }> = {
  month: { label: "Este mes vs Anterior", sub: "" },
  quarter: { label: "Este trimestre vs Anterior", sub: "" },
  year: { label: "Este ano vs Anterior", sub: "" },
};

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

function fmtBRL(v: number) {
  return v >= 1000 ? `R$ ${(v / 1000).toFixed(1)}k` : `R$ ${v.toLocaleString("pt-BR")}`;
}

function variation(curr: number, prev: number) {
  if (prev === 0) return { pct: 0, up: true };
  const pct = ((curr - prev) / prev) * 100;
  return { pct: Math.abs(pct), up: pct >= 0 };
}

const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// ── Page ────────────────────────────────────────────────────────────────────
export default function Comparativos() {
  const c = useColors();
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("month");
  const range = getPeriodRange(period);

  // Fetch current period services
  const { data: currentServices, isLoading: loadingCurrent } = useQuery({
    queryKey: ["comparativos-current", period, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("id, value, client_id, service_date")
        .eq("owner_id", user!.id)
        .gte("service_date", range.currentStart)
        .lte("service_date", range.currentEnd);
      if (error) { toast.error("Erro ao carregar dados do periodo atual"); throw error; }
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  // Fetch previous period services
  const { data: prevServices, isLoading: loadingPrev } = useQuery({
    queryKey: ["comparativos-prev", period, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("services")
        .select("id, value, client_id, service_date")
        .eq("owner_id", user!.id)
        .gte("service_date", range.prevStart)
        .lte("service_date", range.prevEnd);
      if (error) { toast.error("Erro ao carregar dados do periodo anterior"); throw error; }
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  // Fetch last 6 months for bar chart
  const { data: last6Months } = useQuery({
    queryKey: ["comparativos-chart", user?.id],
    queryFn: async () => {
      const now = new Date();
      const start12 = new Date(now.getFullYear(), now.getMonth() - 11, 1).toISOString().split("T")[0];
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
      const { data, error } = await supabase
        .from("services")
        .select("value, service_date")
        .eq("owner_id", user!.id)
        .gte("service_date", start12)
        .lte("service_date", end);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  const isLoading = loadingCurrent || loadingPrev;

  // Compute comparison data
  const compData = useMemo(() => {
    const curr = currentServices ?? [];
    const prev = prevServices ?? [];
    const currReceita = curr.reduce((s, r) => s + Number(r.value), 0);
    const prevReceita = prev.reduce((s, r) => s + Number(r.value), 0);
    const currClients = new Set(curr.map((r) => r.client_id)).size;
    const prevClients = new Set(prev.map((r) => r.client_id)).size;
    const currTicket = curr.length > 0 ? currReceita / curr.length : 0;
    const prevTicket = prev.length > 0 ? prevReceita / prev.length : 0;
    return {
      receita: [currReceita, prevReceita] as [number, number],
      clientesNovos: [currClients, prevClients] as [number, number],
      agendamentos: [curr.length, prev.length] as [number, number],
      ticketMedio: [Math.round(currTicket), Math.round(prevTicket)] as [number, number],
    };
  }, [currentServices, prevServices]);

  // Build chart data: last 6 months current vs same month previous year
  const chartData = useMemo(() => {
    const rows = last6Months ?? [];
    const now = new Date();
    const result: { mes: string; atual: number; anterior: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const yy = d.getFullYear();
      const mm = d.getMonth();
      const label = `${MONTH_NAMES[mm]}/${String(yy).slice(2)}`;
      const atual = rows
        .filter((r) => { const rd = new Date(r.service_date); return rd.getFullYear() === yy && rd.getMonth() === mm; })
        .reduce((s, r) => s + Number(r.value), 0);
      const anterior = rows
        .filter((r) => { const rd = new Date(r.service_date); return rd.getFullYear() === yy - 1 && rd.getMonth() === mm; })
        .reduce((s, r) => s + Number(r.value), 0);
      result.push({ mes: label, atual, anterior });
    }
    return result;
  }, [last6Months]);

  const cards = [
    { label: "Receita", curr: compData.receita[0], prev: compData.receita[1], fmt: fmtBRL, icon: DollarSign },
    { label: "Clientes", curr: compData.clientesNovos[0], prev: compData.clientesNovos[1], fmt: (v: number) => String(v), icon: Users },
    { label: "Servicos", curr: compData.agendamentos[0], prev: compData.agendamentos[1], fmt: (v: number) => String(v), icon: CalendarCheck },
    { label: "Ticket Medio", curr: compData.ticketMedio[0], prev: compData.ticketMedio[1], fmt: (v: number) => `R$ ${v}`, icon: ArrowLeftRight },
  ];

  const overallVar = variation(compData.receita[0], compData.receita[1]);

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

      {/* Period Selector */}
      <motion.div variants={up} className="flex flex-wrap items-center gap-2">
        {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
          <motion.button key={p} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={() => setPeriod(p)}
            className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              background: period === p ? c.accent : c.inputBg,
              color: period === p ? "#040404" : c.textSecondary,
              border: `1px solid ${period === p ? c.accent : c.inputBorder}`,
            }}>
            {PERIOD_LABELS[p].label}
          </motion.button>
        ))}
        {/* Trend Badge */}
        <span className="ml-auto px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1"
          style={{
            background: overallVar.up ? "rgba(34,197,94,0.12)" : "rgba(248,113,113,0.12)",
            color: overallVar.up ? "#22c55e" : "#f87171",
            border: `1px solid ${overallVar.up ? "rgba(34,197,94,0.25)" : "rgba(248,113,113,0.25)"}`,
          }}>
          {overallVar.up ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          {overallVar.up ? "Crescendo" : "Em queda"} {overallVar.pct.toFixed(1)}%
        </span>
      </motion.div>

      {/* Comparison Cards */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((k) => {
          const v = variation(k.curr, k.prev);
          return (
            <motion.div key={k.label} variants={itemAnim}>
              <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
                style={{ background: c.cardBg, border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                    <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                  </div>
                  <span className="flex items-center gap-0.5 text-xs font-bold" style={{ color: v.up ? "#22c55e" : "#f87171" }}>
                    {v.up ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                    {v.pct.toFixed(1)}%
                  </span>
                </div>
                <div className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                  {k.fmt(k.curr)}
                </div>
                <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
                <div className="text-xs mt-0.5" style={{ color: c.textDim }}>
                  Anterior: {k.fmt(k.prev)}
                </div>
              </motion.div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Grouped Bar Chart */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Comparacao Mes a Mes</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData}>
              <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
              <Tooltip content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                return (
                  <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                    <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                    {payload.map((p: any) => (
                      <div key={p.dataKey} className="flex items-center gap-2 mb-0.5">
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: p.fill }} />
                        <span style={{ color: c.isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)", fontSize: 12 }}>{p.dataKey === "atual" ? "Atual" : "Anterior"}:</span>
                        <span style={{ color: c.isDark ? "#fff" : "#0a0a0a", fontSize: 12, fontWeight: 600 }}>R$ {Number(p.value).toLocaleString("pt-BR")}</span>
                      </div>
                    ))}
                  </div>
                );
              }} />
              <Bar dataKey="atual" fill="#fff000" radius={[6, 6, 0, 0]} barSize={18} />
              <Bar dataKey="anterior" fill="rgba(255,255,255,0.15)" radius={[6, 6, 0, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
