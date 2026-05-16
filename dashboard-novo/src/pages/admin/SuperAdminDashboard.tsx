import { motion } from "framer-motion";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  Building2, DollarSign, TrendingDown, UserPlus, AlertTriangle,
} from "lucide-react";
import { useColors } from "../../hooks/useColors";

// ── Mock data ────────────────────────────────────────────────────────────────
const GROWTH_DATA = [
  { mes: "Abr/25", tenants: 12 }, { mes: "Mai/25", tenants: 15 }, { mes: "Jun/25", tenants: 18 },
  { mes: "Jul/25", tenants: 22 }, { mes: "Ago/25", tenants: 28 }, { mes: "Set/25", tenants: 31 },
  { mes: "Out/25", tenants: 35 }, { mes: "Nov/25", tenants: 40 }, { mes: "Dez/25", tenants: 44 },
  { mes: "Jan/26", tenants: 48 }, { mes: "Fev/26", tenants: 52 }, { mes: "Mar/26", tenants: 58 },
];

const RECENT_TENANTS = [
  { name: "Auto Brilho SP", plan: "Profissional", date: "02/04/2026", status: "ativo" },
  { name: "Car Detail Premium", plan: "Premium", date: "28/03/2026", status: "ativo" },
  { name: "Estetica Diamante", plan: "Basico", date: "25/03/2026", status: "trial" },
  { name: "Polish Pro Ribeirao", plan: "Profissional", date: "20/03/2026", status: "ativo" },
  { name: "Clean Car Campinas", plan: "Basico", date: "15/03/2026", status: "trial" },
];

const ALERTS = [
  { name: "Shine Auto BH", issue: "Pagamento atrasado ha 5 dias", severity: "high" },
  { name: "Detail Master RJ", issue: "Pagamento atrasado ha 3 dias", severity: "medium" },
  { name: "Auto Prime Curitiba", issue: "Trial expira em 2 dias", severity: "low" },
];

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

// ── Page ─────────────────────────────────────────────────────────────────────
export default function SuperAdminDashboard() {
  const c = useColors();

  const kpis = [
    { label: "Total Tenants", value: "58", sub: "empresas ativas", icon: Building2 },
    { label: "Receita MRR", value: "R$ 8.2k", sub: "recorrente mensal", icon: DollarSign },
    { label: "Churn Rate", value: "3.2%", sub: "ultimos 30 dias", icon: TrendingDown },
    { label: "Novos este mes", value: "6", sub: "abril/2026", icon: UserPlus },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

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

      {/* Growth Chart */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Crescimento de Tenants</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={GROWTH_DATA}>
              <CartesianGrid stroke={c.dividerColor} strokeDasharray="3 3" />
              <XAxis dataKey="mes" tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                return (
                  <div style={{ background: c.isDark ? "#111" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, padding: "8px 12px" }}>
                    <p style={{ color: c.isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)", fontSize: 11, marginBottom: 4 }}>{label}</p>
                    <span style={{ color: c.isDark ? "#fff000" : "#b89a00", fontSize: 13, fontWeight: 700 }}>{payload[0]?.value} tenants</span>
                  </div>
                );
              }} />
              <Line type="monotone" dataKey="tenants" stroke="#fff000" strokeWidth={2.5} dot={{ r: 3, fill: "#fff000" }} />
            </LineChart>
          </ResponsiveContainer>
        </GlassCard>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Tenants */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-sm mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Ultimos Tenants Cadastrados</h3>
            <div className="grid grid-cols-4 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div>Nome</div><div>Plano</div><div>Data</div><div className="text-right">Status</div>
            </div>
            {RECENT_TENANTS.map((t, i) => (
              <motion.div key={t.name}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.03, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-4 gap-2 px-3 py-3 rounded-xl"
                style={{ borderBottom: i < RECENT_TENANTS.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{t.name}</div>
                <div className="text-xs" style={{ color: c.textSecondary }}>{t.plan}</div>
                <div className="text-xs" style={{ color: c.textMuted }}>{t.date}</div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                    style={{
                      background: t.status === "ativo" ? (c.isDark ? "rgba(34,197,94,0.12)" : "rgba(21,128,61,0.1)") : (c.isDark ? "rgba(59,130,246,0.12)" : "rgba(37,99,235,0.1)"),
                      color: t.status === "ativo" ? (c.isDark ? "#22c55e" : "#15803d") : (c.isDark ? "#3b82f6" : "#2563eb"),
                    }}>
                    {t.status === "ativo" ? "Ativo" : "Trial"}
                  </span>
                </div>
              </motion.div>
            ))}
          </GlassCard>
        </motion.div>

        {/* Alerts */}
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4" style={{ color: "#f59e0b" }} />
              <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Alertas</h3>
            </div>
            <div className="space-y-3">
              {ALERTS.map((a, i) => {
                const severityColor = a.severity === "high" ? "#f87171" : a.severity === "medium" ? "#f59e0b" : "#3b82f6";
                return (
                  <motion.div key={a.name}
                    initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + i * 0.05 }}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl"
                    style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: severityColor }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{a.name}</p>
                      <p className="text-xs" style={{ color: c.textMuted }}>{a.issue}</p>
                    </div>
                    <motion.button whileTap={{ scale: 0.95 }}
                      className="px-2 py-1 rounded-lg text-xs font-medium cursor-pointer flex-shrink-0"
                      style={{ background: c.accentDim, border: `1px solid ${c.accentBorder}`, color: c.accent }}>
                      Ver
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          </GlassCard>
        </motion.div>
      </div>
    </motion.div>
  );
}
