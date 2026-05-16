import { useState } from "react";
import { motion } from "framer-motion";
import RevenueHistoryModal from "../components/RevenueHistoryModal";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { CheckCircle2, DollarSign, TrendingUp, Clock, Loader2 } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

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

function fmtBRL(v: number) { return `R$ ${v.toLocaleString("pt-BR")}`; }
function fmtDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}
function fmtPayMethod(m: string): string {
  if (m === "pix") return "PIX";
  if (m === "card") return "Cartao";
  if (m === "local") return "Dinheiro";
  return m;
}

type PeriodFilter = "este_mes" | "mes_anterior" | "trimestre" | "ano";

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  este_mes: "Este mes",
  mes_anterior: "Mes anterior",
  trimestre: "Trimestre",
  ano: "Ano",
};

function getPeriodRange(period: PeriodFilter): { start: string; end: string | null } {
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const iso = (d: Date) => d.toISOString().split("T")[0];

  switch (period) {
    case "este_mes":
      return { start: iso(new Date(cy, cm, 1)), end: null };
    case "mes_anterior":
      return { start: iso(new Date(cy, cm - 1, 1)), end: iso(new Date(cy, cm, 0)) };
    case "trimestre":
      return { start: iso(new Date(cy, cm - 2, 1)), end: null };
    case "ano":
      return { start: iso(new Date(cy, 0, 1)), end: null };
  }
}

export default function Receitas() {
  const c = useColors();
  const { user } = useAuth();
  const ownerId = user?.id;
  const [period, setPeriod] = useState<PeriodFilter>("este_mes");
  const [historyOpen, setHistoryOpen] = useState(false);

  const { data: allServices = [], isLoading: loading } = useQuery({
    queryKey: ["receitas-services", ownerId],
    queryFn: async () => {
      if (!ownerId) return [];
      const { data, error } = await supabase.from("services")
        .select("id, service_date, service_type, value, payment_method, vehicle_type, client_id, clients(name)")
        .eq("owner_id", ownerId)
        .order("service_date", { ascending: false });
      if (error) { toast.error("Erro ao carregar receitas"); throw error; }
      return data || [];
    },
    enabled: !!ownerId,
  });

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ["receitas-pending", ownerId],
    queryFn: async () => {
      if (!ownerId) return 0;
      const { count, error } = await supabase.from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", ownerId)
        .eq("status", "pending");
      if (error) return 0;
      return count || 0;
    },
    enabled: !!ownerId,
  });

  // ── Derived data ─────────────────────────────────────────────────────────
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const todayStr   = now.toISOString().split("T")[0];
  const monthStart = new Date(cy, cm, 1).toISOString().split("T")[0];
  const weekAgo    = new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0];

  const monthRev = allServices.filter(a => a.service_date >= monthStart).reduce((s, a) => s + (Number(a.value) || 0), 0);
  const weekRev  = allServices.filter(a => a.service_date >= weekAgo).reduce((s, a) => s + (Number(a.value) || 0), 0);
  const todayRev = allServices.filter(a => a.service_date === todayStr).reduce((s, a) => s + (Number(a.value) || 0), 0);

  const totalForRate = allServices.length + pendingCount;
  const rate = totalForRate > 0 ? Math.round((allServices.length / totalForRate) * 100) : 100;

  // Period-filtered services for table + summary
  const { start: pStart, end: pEnd } = getPeriodRange(period);
  const periodSvcs = allServices.filter(s =>
    s.service_date >= pStart && (pEnd === null || s.service_date <= pEnd)
  );
  const periodRevenue = periodSvcs.reduce((s, a) => s + (Number(a.value) || 0), 0);
  const periodCount = periodSvcs.length;
  const avgTicket = periodCount > 0 ? Math.round(periodRevenue / periodCount) : 0;

  // Payments list (period-filtered)
  const payments = periodSvcs.slice(0, 20).map(a => ({
    date: fmtDate(a.service_date),
    client: (a.clients as any)?.name || "Cliente",
    service: a.service_type,
    value: Number(a.value) || 0,
    method: fmtPayMethod(a.payment_method),
    status: "paid" as const,
  }));

  // Revenue chart (last 8 months)
  const revenueData = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(cy, cm - (7 - i), 1);
    const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
    const rev = allServices.filter(a => a.service_date >= s && a.service_date <= e)
      .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
    return { month: MONTHS_PT[d.getMonth()], receita: rev };
  });

  // Payment method breakdown
  const methodCounts: Record<string, number> = {};
  allServices.forEach(a => {
    const m = fmtPayMethod(a.payment_method);
    methodCounts[m] = (methodCounts[m] || 0) + 1;
  });
  const totalPay = Object.values(methodCounts).reduce((s, v) => s + v, 0);
  const colors: Record<string, string> = { PIX: "#fff000", Cartao: "rgba(255,240,0,0.45)", Dinheiro: "rgba(255,240,0,0.2)" };
  const methodData = Object.entries(methodCounts).map(([name, count]) => ({
    name,
    value: totalPay > 0 ? Math.round((count / totalPay) * 100) : 0,
    color: colors[name] || "#888",
  }));

  const todayLabel = now.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const kpis = [
    { label: "Receita do Mes",  value: loading ? "..." : fmtBRL(monthRev),  sub: now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }), icon: DollarSign,   accent: true },
    { label: "Esta Semana",     value: loading ? "..." : fmtBRL(weekRev),   sub: "ultimos 7 dias",  icon: TrendingUp,   accent: false },
    { label: "Hoje",            value: loading ? "..." : fmtBRL(todayRev),  sub: todayLabel,         icon: DollarSign,   accent: false },
    { label: "Taxa Recebimento",value: loading ? "..." : `${rate}%`,        sub: "pagamentos ok",   icon: CheckCircle2, accent: false },
  ];

  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };
  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const item = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* KPIs */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={item}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              onClick={() => setHistoryOpen(true)}
              title="Ver histórico de receitas"
              style={{ cursor: "pointer", background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff", border: `1px solid ${k.accent ? c.accentBorder : c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                <k.icon className="w-5 h-5" style={{ color: c.accent }} />
              </div>
              <div className="text-2xl font-black mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: k.accent ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>{k.value}</div>
              <div className="text-xs font-semibold" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Charts row */}
      <motion.div variants={up} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Area chart */}
        <Card isDark={c.isDark} className="lg:col-span-2" style={{ padding: "24px 24px 16px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Receita Mensal</h3>
          <p className="text-xs mb-5" style={{ color: c.textMuted }}>Evolucao dos ultimos 8 meses</p>
          <div style={{ filter: c.isDark ? "drop-shadow(0 0 8px rgba(255,240,0,0.28))" : "none" }}>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={revenueData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="rg2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff000" stopOpacity={c.isDark ? 0.22 : 0.15} />
                    <stop offset="100%" stopColor="#fff000" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ background: c.isDark ? "#0c0c0c" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, fontFamily: "'Inter',sans-serif", fontSize: 12 }} itemStyle={{ color: c.isDark ? "#fff000" : "#b89a00" }} formatter={(v: any) => [`R$ ${Number(v).toLocaleString("pt-BR")}`, "Receita"]} />
                <Area type="monotone" dataKey="receita" stroke="#fff000" strokeWidth={2.5} fill="url(#rg2)" dot={false} activeDot={{ r: 5, fill: "#fff000", stroke: c.isDark ? "#040404" : "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Payment methods */}
        <Card isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Formas de Pagamento</h3>
          <p className="text-xs mb-4" style={{ color: c.textMuted }}>Distribuicao este mes</p>
          {methodData.length === 0 && !loading ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <DollarSign className="w-8 h-8" style={{ color: c.textDim }} />
              <p className="text-xs" style={{ color: c.textMuted }}>Sem dados de pagamento</p>
            </div>
          ) : (
            <>
              <div className="flex justify-center">
                <PieChart width={150} height={150}>
                  <Pie data={methodData} cx={75} cy={75} innerRadius={45} outerRadius={70} dataKey="value" strokeWidth={0}>
                    {methodData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                </PieChart>
              </div>
              <div className="space-y-2 mt-2">
                {methodData.map((m) => (
                  <div key={m.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: m.color }} />
                      <span className="text-xs" style={{ color: c.textSecondary }}>{m.name}</span>
                    </div>
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{m.value}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </motion.div>

      {/* Payments table */}
      <motion.div variants={up}>
        <Card isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Pagamentos Recentes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
                {periodCount} servico{periodCount !== 1 ? "s" : ""} | Ticket medio: {fmtBRL(avgTicket)} | Total: {fmtBRL(periodRevenue)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {(Object.entries(PERIOD_LABELS) as [PeriodFilter, string][]).map(([key, label]) => (
                <button key={key} onClick={() => setPeriod(key)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    background: period === key ? (c.isDark ? "rgba(255,240,0,0.12)" : "rgba(200,180,0,0.1)") : "transparent",
                    color: period === key ? c.accent : c.textMuted,
                    border: `1px solid ${period === key ? c.accentBorder : "transparent"}`,
                  }}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-1">Data</div>
            <div className="col-span-3">Cliente</div>
            <div className="col-span-4">Servico</div>
            <div className="col-span-2">Forma</div>
            <div className="col-span-1 text-right">Valor</div>
            <div className="col-span-1 text-right">Status</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
              <span className="text-xs" style={{ color: c.textMuted }}>Carregando...</span>
            </div>
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
              <p className="text-sm" style={{ color: c.textMuted }}>Nenhuma receita no periodo</p>
            </div>
          ) : (
            payments.map((p, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer"
                style={{ borderBottom: i < payments.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                <div className="col-span-1 flex items-center text-xs font-mono" style={{ color: c.textMuted }}>{p.date}</div>
                <div className="col-span-3 flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold" style={{ background: c.avatarBg, color: c.accent }}>{p.client[0]}</div>
                  <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{p.client}</span>
                </div>
                <div className="col-span-4 flex items-center text-xs truncate" style={{ color: c.textSecondary }}>{p.service}</div>
                <div className="col-span-2 flex items-center">
                  <span className="text-xs px-2 py-0.5 rounded-lg font-medium"
                    style={{ background: c.accentDim, color: c.accent }}>{p.method}</span>
                </div>
                <div className="col-span-1 flex items-center justify-end text-xs font-bold whitespace-nowrap"
                  style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  R$ {p.value.toLocaleString("pt-BR")}
                </div>
                <div className="col-span-1 flex items-center justify-end">
                  {p.status === "paid"
                    ? <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "rgba(255,240,0,0.1)", color: c.isDark ? "#d4b800" : "#7a6a00" }}><CheckCircle2 className="w-3 h-3" />Pago</span>
                    : <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)", color: c.textMuted }}><Clock className="w-3 h-3" />Pendente</span>
                  }
                </div>
              </motion.div>
            ))
          )}
        </Card>
      </motion.div>
      <RevenueHistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </motion.div>
  );
}
