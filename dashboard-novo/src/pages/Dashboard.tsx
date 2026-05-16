import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell,
} from "recharts";
import {
  DollarSign, Users, CalendarCheck, TrendingUp,
  ArrowUpRight, ArrowDownRight, CheckCircle2, Clock, XCircle,
  ChevronRight,
} from "lucide-react";
import { Calendar } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useDashboardData, DashboardPeriod, CustomDateRange } from "../hooks/useResetData";
import { DateRangePicker } from "../components/DateRangePicker";
import { Lembretes24h } from "../components/Lembretes24h";

// ── Animated counter ────────────────────────────────────────────────────────
function useCountUp(target: number, duration = 1100, delay = 0) {
  const [value, setValue] = useState(0);
  const raf = useRef<number>(0);
  useEffect(() => {
    if (target === 0) { setValue(0); return; }
    const t = setTimeout(() => {
      const s = performance.now();
      const from = 0;
      const tick = (now: number) => {
        const p = Math.min((now - s) / duration, 1);
        setValue(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    }, delay);
    return () => { clearTimeout(t); cancelAnimationFrame(raf.current); };
  }, [target, duration, delay]);
  return value;
}

function KpiValue({ n, fmt, delay = 0 }: { n: number; fmt: (v: number) => string; delay?: number }) {
  return <>{fmt(useCountUp(n, 1100, delay))}</>;
}

// (dados carregados via useDashboardData)

// ── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status, isDark }: { status: string; isDark: boolean }) {
  const map: Record<string, { label: string; dc: string; db: string; dbd: string; lc: string; lb: string; lbd: string; icon: any }> = {
    completed:   { label: "Concluído",    dc: "#d4b800", db: "rgba(255,240,0,0.1)",  dbd: "rgba(255,240,0,0.2)",  lc: "#7a6a00",         lb: "rgba(200,170,0,0.12)", lbd: "rgba(180,140,0,0.25)", icon: CheckCircle2 },
    in_progress: { label: "Em andamento", dc: "rgba(255,255,255,0.75)", db: "rgba(255,255,255,0.08)", dbd: "rgba(255,255,255,0.12)", lc: "rgba(20,20,20,0.65)", lb: "rgba(0,0,0,0.06)",    lbd: "rgba(0,0,0,0.12)",    icon: Clock },
    pending:     { label: "Pendente",     dc: "rgba(255,255,255,0.45)", db: "rgba(255,255,255,0.05)", dbd: "rgba(255,255,255,0.08)", lc: "rgba(20,20,20,0.45)", lb: "rgba(0,0,0,0.04)",    lbd: "rgba(0,0,0,0.08)",    icon: Clock },
    cancelled:   { label: "Cancelado",   dc: "#f87171",                db: "rgba(248,113,113,0.1)", dbd: "rgba(248,113,113,0.2)", lc: "#c0392b",             lb: "rgba(192,57,43,0.08)", lbd: "rgba(192,57,43,0.2)", icon: XCircle },
  };
  const s = map[status] || map.pending;
  const c = isDark ? s.dc : s.lc, b = isDark ? s.db : s.lb, bd = isDark ? s.dbd : s.lbd;
  return (
    <motion.span initial={{ opacity: 0, scale: 0.82 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: b, color: c, border: `1px solid ${bd}` }}>
      <s.icon className="w-3 h-3 flex-shrink-0" />{s.label}
    </motion.span>
  );
}

// ── Glass card ───────────────────────────────────────────────────────────────
function Card({ children, className = "", style = {}, isDark = true, hover = false, glow = false }:
  { children: React.ReactNode; className?: string; style?: React.CSSProperties; isDark?: boolean; hover?: boolean; glow?: boolean }) {
  const [h, setH] = useState(false);
  const bs = h && glow
    ? isDark ? "0 0 0 1px rgba(255,240,0,0.15), 0 8px 40px rgba(0,0,0,0.5)" : "0 2px 8px rgba(0,0,0,0.06), 0 12px 32px rgba(0,0,0,0.1), 0 0 0 1px rgba(200,170,0,0.18)"
    : isDark ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)" : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)";
  return (
    <motion.div className={className} whileHover={hover ? { y: -3, transition: { duration: 0.22 } } : undefined}
      onHoverStart={() => setH(true)} onHoverEnd={() => setH(false)}
      style={{
        background: isDark ? "rgba(255,255,255,0.028)" : "#fff",
        border: `1px solid ${h && glow ? (isDark ? "rgba(255,240,0,0.14)" : "rgba(200,170,0,0.22)") : (isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)")}`,
        borderRadius: 16, backdropFilter: isDark ? "blur(24px)" : "none", boxShadow: bs,
        transition: "border-color 0.25s, box-shadow 0.3s, transform 0.22s",
        ...style,
      }}>
      {children}
    </motion.div>
  );
}

// ── Tooltips ─────────────────────────────────────────────────────────────────
function RevTip({ active, payload, label, isDark }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: isDark ? "rgba(10,10,10,0.95)" : "rgba(255,255,255,0.98)", border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 12, padding: "10px 14px", fontFamily: "'Inter', sans-serif", backdropFilter: "blur(12px)" }}>
      <p style={{ color: isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 6 }}>{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color || p.stroke, display: "inline-block" }} />
          <span style={{ color: isDark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.6)", fontSize: 12 }}>{p.dataKey === "receita" ? "Receita" : "Meta"}:</span>
          <span style={{ color: isDark ? "#fff" : "#0a0a0a", fontSize: 12, fontWeight: 600 }}>R$ {Number(p.value).toLocaleString("pt-BR")}</span>
        </div>
      ))}
    </div>
  );
}
function BarTip({ active, payload, label, isDark }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: isDark ? "rgba(10,10,10,0.95)" : "rgba(255,255,255,0.98)", border: `1px solid ${isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px", fontFamily: "'Inter', sans-serif" }}>
      <p style={{ color: isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
      <span style={{ color: isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>{payload[0]?.value} serviços</span>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
const PERIOD_OPTIONS: { key: DashboardPeriod; label: string; sub: string }[] = [
  { key: "semana",    label: "Esta semana",  sub: "vs semana anterior" },
  { key: "mes",       label: "Este mês",     sub: "vs mês anterior"   },
  { key: "trimestre", label: "3 meses",      sub: "vs trimestre ant." },
  { key: "ano",       label: "Este ano",     sub: "vs ano anterior"   },
  { key: "tudo",      label: "Todo período", sub: "histórico completo" },
  { key: "custom",    label: "Personalizado", sub: "período selecionado" },
];

export default function Dashboard() {
  const c = useColors();
  const [period, setPeriod] = useState<DashboardPeriod>("mes");
  const [customRange, setCustomRange] = useState<CustomDateRange>({ start: "", end: "" });
  const { data, loading } = useDashboardData(period, period === "custom" ? customRange : undefined);
  const currentPeriodOpt = PERIOD_OPTIONS.find(p => p.key === period) ?? PERIOD_OPTIONS[1];

  const revenueData   = data?.revenueChart ?? [];
  const weeklyData    = data?.weeklyChart ?? [];
  const recentServices = data?.recentServices ?? [];
  const topServices   = data?.topServices ?? [];
  const maxRev = topServices.length > 0 ? Math.max(...topServices.map((x) => x.revenue)) : 1;

  function fmtChange(cur: number, prev: number, isAbs = false): { text: string; pos: boolean } {
    if (isAbs) {
      const diff = cur - prev;
      return { text: (diff >= 0 ? "+" : "") + diff.toLocaleString("pt-BR"), pos: diff >= 0 };
    }
    if (!prev) return { text: "—", pos: true };
    const pct = ((cur - prev) / prev) * 100;
    return { text: (pct >= 0 ? "+" : "") + pct.toFixed(1).replace(".", ",") + "%", pos: pct >= 0 };
  }

  const revChange  = fmtChange(data?.kpiRevenue ?? 0, data?.prevRevenue ?? 0);
  const cliChange  = fmtChange(data?.kpiClients ?? 0, data?.prevClients ?? 0, true);
  const apptChange = fmtChange(data?.kpiAppointments ?? 0, data?.prevAppointments ?? 0, true);

  const periodSub = currentPeriodOpt.sub;
  const kpis = [
    { label: "Receita",         n: data?.kpiRevenue ?? 0,      fmt: (v: number) => `R$ ${v.toLocaleString("pt-BR")}`, change: revChange.text,  pos: revChange.pos,  icon: DollarSign,    sub: periodSub },
    { label: "Clientes Ativos", n: data?.kpiClients ?? 0,      fmt: (v: number) => v.toLocaleString("pt-BR"),          change: cliChange.text,  pos: cliChange.pos,  icon: Users,         sub: "total cadastrados" },
    { label: "Agendamentos",    n: data?.kpiAppointments ?? 0,  fmt: (v: number) => v.toLocaleString("pt-BR"),          change: apptChange.text, pos: apptChange.pos, icon: CalendarCheck, sub: currentPeriodOpt.label.toLowerCase() },
    { label: "Ticket Médio",    n: data?.kpiAvgTicket ?? 0,    fmt: (v: number) => `R$ ${v.toLocaleString("pt-BR")}`, change: "—",             pos: true,           icon: TrendingUp,    sub: "por serviço" },
  ];

  const todayAppts     = data?.todayCount ?? 0;
  const completedToday = data?.completedTodayCount ?? 0;
  const todayRevenue   = data?.todayRevenue ?? 0;

  const pageAnim = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.09 } } };
  const up = { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };
  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const item = { hidden: { opacity: 0, y: 20, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div variants={pageAnim} initial="hidden" animate="show" className="px-6 py-6 space-y-5">

      {/* Welcome banner */}
      <motion.div variants={up}>
        <Card isDark={c.isDark} style={{
          padding: "22px 28px", position: "relative", overflow: "hidden",
          background: c.isDark ? "linear-gradient(120deg,rgba(255,240,0,0.07) 0%,rgba(20,20,20,0.6) 60%,rgba(255,255,255,0.01) 100%)" : "linear-gradient(120deg,rgba(255,220,0,0.12) 0%,rgba(255,255,255,0.9) 60%,rgba(255,245,200,0.5) 100%)",
          border: `1px solid ${c.isDark ? "rgba(255,240,0,0.12)" : "rgba(255,200,0,0.22)"}`,
        }}>
          {/* Glow radial */}
          <div style={{ position: "absolute", top: -60, right: -60, width: 200, height: 200, background: "radial-gradient(circle,rgba(255,240,0,0.08) 0%,transparent 70%)", pointerEvents: "none" }} />
          {/* Fotos de carros com opacidade bem baixa */}
          {[
            { src: "/IMG_8460.jpg", right: 0,   top: 0,    w: 220, h: "100%", rotate: 0 },
            { src: "/IMG_9375.jpg", right: 215,  top: 0,    w: 160, h: "100%", rotate: 0 },
            { src: "/IMG_4391.jpg", right: 370,  top: 0,    w: 130, h: "100%", rotate: 0 },
          ].map((p, i) => (
            <div key={i} style={{
              position: "absolute", right: p.right, top: p.top,
              width: p.w, height: p.h,
              overflow: "hidden", pointerEvents: "none",
              maskImage: i === 2
                ? "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.6) 60%)"
                : "linear-gradient(to left, transparent 0%, rgba(0,0,0,0.5) 100%)",
              WebkitMaskImage: i === 2
                ? "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.6) 60%)"
                : "linear-gradient(to left, transparent 0%, rgba(0,0,0,0.5) 100%)",
            }}>
              <img src={p.src} alt="" style={{
                width: "100%", height: "100%", objectFit: "cover",
                opacity: 0.1,
                filter: "grayscale(30%) brightness(0.7)",
              }} />
            </div>
          ))}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>
                {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
              </p>
              <h2 className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                Bom dia, Admin! 👋
              </h2>
              <p className="text-sm mt-1.5" style={{ color: c.textMuted }}>
                Você tem <span style={{ color: c.accent, fontWeight: 700 }}>{loading ? "..." : `${todayAppts} agendamento${todayAppts !== 1 ? "s" : ""}`}</span> para hoje.
              </p>
            </div>
            <div className="hidden md:flex gap-8 text-center">
              <div>
                <div className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent, letterSpacing: "-0.02em" }}>
                  {loading ? "..." : `R$ ${todayRevenue.toLocaleString("pt-BR")}`}
                </div>
                <div className="text-xs mt-0.5" style={{ color: c.textMuted }}>Receita de hoje</div>
              </div>
              <div style={{ width: 1, background: c.dividerColor, alignSelf: "stretch" }} />
              <div>
                <div className="text-2xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                  {loading ? "..." : `${completedToday}/${todayAppts}`}
                </div>
                <div className="text-xs mt-0.5" style={{ color: c.textMuted }}>Concluídos hoje</div>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Lembretes 24h - WhatsApp semi-automático */}
      <motion.div variants={up}>
        <Lembretes24h isDark={c.isDark} />
      </motion.div>

      {/* Period filter */}
      <motion.div variants={up} className="space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl flex-wrap"
            style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
            {PERIOD_OPTIONS.map(opt => (
              <motion.button key={opt.key} onClick={() => setPeriod(opt.key)}
                className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                style={{ border: "none", background: "none" }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                {period === opt.key && (
                  <motion.div layoutId="period-pill" className="absolute inset-0 rounded-lg"
                    style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                {opt.key === "custom" && (
                  <Calendar className="w-3 h-3 relative z-10 flex-shrink-0"
                    style={{ color: period === "custom" ? "#040404" : c.textSecondary }} />
                )}
                <span className="relative z-10" style={{ color: period === opt.key ? "#040404" : c.textSecondary }}>
                  {opt.label}
                </span>
              </motion.button>
            ))}
          </div>
          {loading && (
            <div className="flex items-center gap-2 text-xs" style={{ color: c.textMuted }}>
              <motion.span className="w-3.5 h-3.5 rounded-full border-2 border-transparent inline-block"
                style={{ borderTopColor: c.accent as string }}
                animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
              Carregando...
            </div>
          )}
        </div>

        {/* Custom date range picker */}
        {period === "custom" && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <DateRangePicker value={customRange} onChange={setCustomRange} />
          </motion.div>
        )}
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={item}>
            <Card isDark={c.isDark} hover glow style={{ padding: "20px" }}>
              <div className="flex items-start justify-between mb-4">
                <motion.div className="w-10 h-10 rounded-xl flex items-center justify-center" whileHover={{ scale: 1.08 }}
                  style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </motion.div>
                <span className="inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: k.pos ? c.accentDim : "rgba(248,113,113,0.08)", color: k.pos ? c.accent : "#f87171" }}>
                  {k.pos ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}{k.change}
                </span>
              </div>
              <div className="text-2xl font-black mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                <KpiValue n={k.n} fmt={k.fmt} delay={i * 80} />
              </div>
              <div className="text-xs font-medium" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      {/* Charts row */}
      <motion.div variants={up} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Area chart */}
        <Card isDark={c.isDark} className="lg:col-span-2" style={{ padding: "24px 24px 16px" }}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Receita Mensal</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Últimos 8 meses vs meta</p>
            </div>
            <div className="flex items-center gap-4 text-xs" style={{ color: c.textSecondary }}>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 rounded-full inline-block" style={{ background: "#fff000", boxShadow: c.isDark ? "0 0 6px rgba(255,240,0,0.6)" : "none" }} />Receita
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-px inline-block border-t-2 border-dashed" style={{ borderColor: c.isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)" }} />Meta
              </span>
            </div>
          </div>
          <div style={{ filter: c.isDark ? "drop-shadow(0 0 8px rgba(255,240,0,0.28))" : "none", transition: "filter 0.3s" }}>
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={revenueData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff000" stopOpacity={c.isDark ? 0.22 : 0.18} />
                    <stop offset="55%" stopColor="#fff000" stopOpacity={c.isDark ? 0.06 : 0.04} />
                    <stop offset="100%" stopColor="#fff000" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c.isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"} stopOpacity={1} />
                    <stop offset="100%" stopColor={c.isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)"} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<RevTip isDark={c.isDark} />} />
                <Area type="monotone" dataKey="meta" stroke={c.isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)"} strokeWidth={1.5} fill="url(#mg)" fillOpacity={0.5} dot={false} strokeDasharray="5 3" />
                <Area type="monotone" dataKey="receita" stroke="#fff000" strokeWidth={2.5} fill="url(#rg)" fillOpacity={1} dot={false} activeDot={{ r: 5, fill: "#fff000", stroke: c.isDark ? "#040404" : "#fff", strokeWidth: 2.5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Bar chart */}
        <Card isDark={c.isDark} style={{ padding: "24px 24px 16px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Serviços / Semana</h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Semana atual</p>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={weeklyData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barSize={20}>
              <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
              <Tooltip content={<BarTip isDark={c.isDark} />} cursor={{ fill: c.isDark ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)" }} />
              <Bar dataKey="s" radius={[5, 5, 0, 0]} animationBegin={300} animationDuration={900} animationEasing="ease-out">
                {weeklyData.map((_, i) => (
                  <Cell key={i} fill={i === 5 ? "#fff000" : (c.isDark ? "rgba(255,240,0,0.18)" : "rgba(200,170,0,0.22)")} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </motion.div>

      {/* Bottom row */}
      <motion.div variants={up} className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-4">
        {/* Recent services */}
        <Card isDark={c.isDark} className="lg:col-span-2" style={{ padding: "24px" }}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Serviços Recentes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Hoje, {new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</p>
            </div>
            <motion.button className="flex items-center gap-1 text-xs font-semibold cursor-pointer"
              style={{ color: c.accent, background: "none", border: "none" }} whileHover={{ x: 2 }} transition={{ duration: 0.15 }}>
              Ver todos <ChevronRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
          <div>
            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-3">Cliente</div><div className="col-span-3">Serviço</div>
              <div className="col-span-2">Veículo</div><div className="col-span-2 text-right">Valor</div><div className="col-span-2 text-right">Status</div>
            </div>
            {recentServices.map((s, i) => (
              <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.35 + i * 0.06, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3 rounded-xl cursor-pointer"
                style={{ borderBottom: i < recentServices.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 3, transition: { duration: 0.15 } }}>
                <div className="col-span-3 flex items-center gap-2.5 min-w-0">
                  <motion.div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                    style={{ background: c.avatarBg, color: c.accent }} whileHover={{ scale: 1.1 }}>
                    {s.client[0]}
                  </motion.div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{s.client.split(" ")[0]}</div>
                    <div className="text-xs" style={{ color: c.textMuted }}>{s.time}</div>
                  </div>
                </div>
                <div className="col-span-3 flex items-center text-xs min-w-0" style={{ color: c.textSecondary }}><span className="truncate">{s.service}</span></div>
                <div className="col-span-2 flex items-center text-xs min-w-0" style={{ color: c.textMuted }}><span className="truncate">{s.vehicle}</span></div>
                <div className="col-span-2 flex items-center justify-end text-xs font-semibold whitespace-nowrap"
                  style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  R$ {s.value.toLocaleString("pt-BR")}
                </div>
                <div className="col-span-2 flex items-center justify-end"><StatusBadge status={s.status} isDark={c.isDark} /></div>
              </motion.div>
            ))}
          </div>
        </Card>

        {/* Top services */}
        <Card isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Top Serviços</h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Por receita — este mês</p>
          </div>
          <div className="space-y-4">
            {topServices.map((s, i) => {
              const pct = (s.revenue / maxRev) * 100;
              return (
                <motion.div key={s.name} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.07, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="cursor-pointer" whileHover={{ x: 2, transition: { duration: 0.15 } }}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ background: i === 0 ? c.iconBg : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"), color: i === 0 ? c.accent : c.textMuted, border: i === 0 ? `1px solid ${c.iconBorder}` : "none" }}>
                        {i + 1}
                      </span>
                      <span className="text-xs font-semibold truncate" style={{ color: i === 0 ? c.textPrimary : c.textSecondary }}>{s.name}</span>
                    </div>
                    <span className="text-xs font-bold ml-2 flex-shrink-0" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                      R$ {(s.revenue / 1000).toFixed(1)}k
                    </span>
                  </div>
                  <div className="w-full rounded-full overflow-hidden relative" style={{ height: i === 0 ? 5 : 4, background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)" }}>
                    <motion.div className="h-full rounded-full"
                      style={{ background: i === 0 ? "#fff000" : i === 1 ? (c.isDark ? "rgba(255,240,0,0.45)" : "rgba(180,140,0,0.35)") : (c.isDark ? "rgba(255,240,0,0.22)" : "rgba(180,140,0,0.18)"), boxShadow: i === 0 && c.isDark ? "0 0 8px rgba(255,240,0,0.55)" : "none" }}
                      initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.85, delay: 0.5 + i * 0.08, ease: [0.22, 1, 0.36, 1] }} />
                    {i === 0 && c.isDark && (
                      <motion.div style={{ position: "absolute", top: 0, height: "100%", width: "38%", background: "linear-gradient(90deg,transparent,rgba(255,255,255,0.65),transparent)", borderRadius: 999, pointerEvents: "none" }}
                        animate={{ left: ["-38%", "110%"] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 1.6, repeatDelay: 2 }} />
                    )}
                  </div>
                  <div className="mt-1 text-xs" style={{ color: c.textDim }}>{s.count} serviços realizados</div>
                </motion.div>
              );
            })}
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
