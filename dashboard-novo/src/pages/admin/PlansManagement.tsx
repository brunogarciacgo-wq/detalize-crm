import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, DollarSign, Users, BarChart3, CreditCard,
  ToggleLeft, ToggleRight, Edit3, X, Check,
} from "lucide-react";
import { useColors } from "../../hooks/useColors";

// ── Types ────────────────────────────────────────────────────────────────────
interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
  activeSubscribers: number;
  revenue: number;
  active: boolean;
}

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_PLANS: Plan[] = [
  { id: "1", name: "Basico",        price: 97,  features: ["2 profissionais", "Agendamentos", "Dashboard basico", "Suporte email"],                       activeSubscribers: 18, revenue: 1746, active: true },
  { id: "2", name: "Profissional",  price: 197, features: ["10 profissionais", "Chat", "Portal cliente", "Relatorios avancados", "Suporte prioritario"], activeSubscribers: 28, revenue: 5516, active: true },
  { id: "3", name: "Premium",       price: 397, features: ["Ilimitado", "API", "Multi-unidades", "Suporte 24/7", "Gerente de conta"],                     activeSubscribers: 12, revenue: 4764, active: true },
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
export default function PlansManagement() {
  const c = useColors();
  const [plans, setPlans] = useState(MOCK_PLANS);
  const [showAdd, setShowAdd] = useState(false);

  const totalPlans = plans.length;
  const totalPaid = plans.reduce((s, p) => s + p.activeSubscribers, 0);
  const totalMRR = plans.reduce((s, p) => s + p.revenue, 0);

  const kpis = [
    { label: "Total de planos", value: String(totalPlans), sub: "configurados", icon: BarChart3 },
    { label: "Assinantes pagos", value: String(totalPaid), sub: "ativos", icon: Users },
    { label: "MRR", value: `R$ ${(totalMRR / 1000).toFixed(1)}k`, sub: "receita recorrente", icon: DollarSign },
  ];

  const togglePlan = (id: string) => {
    setPlans(prev => prev.map(p => p.id === id ? { ...p, active: !p.active } : p));
  };

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* KPI Cards */}
      <motion.div variants={stag} className="grid grid-cols-3 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={itemAnim}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ background: c.cardBg, border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 2 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Add Button */}
      <motion.div variants={up} className="flex justify-end">
        <motion.button onClick={() => setShowAdd(true)} whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Plus className="w-3.5 h-3.5" /> Novo Plano
        </motion.button>
      </motion.div>

      {/* Plans Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Planos</h3>

          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-2">Nome</div>
            <div className="col-span-1">Preco</div>
            <div className="col-span-3">Features</div>
            <div className="col-span-2">Assinantes</div>
            <div className="col-span-2">Receita</div>
            <div className="col-span-2 text-right">Acoes</div>
          </div>

          {plans.map((p, i) => (
            <motion.div key={p.id}
              initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 + i * 0.03, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-12 gap-2 px-3 py-4 rounded-xl items-center"
              style={{ borderBottom: i < plans.length - 1 ? `1px solid ${c.dividerColor}` : "none", opacity: p.active ? 1 : 0.5 }}>
              <div className="col-span-2">
                <span className="text-sm font-bold" style={{ color: c.textPrimary }}>{p.name}</span>
              </div>
              <div className="col-span-1">
                <span className="text-sm font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                  R$ {p.price}
                </span>
              </div>
              <div className="col-span-3 flex flex-wrap gap-1">
                {p.features.slice(0, 3).map(f => (
                  <span key={f} className="text-xs px-1.5 py-0.5 rounded"
                    style={{ background: c.inputBg, color: c.textSecondary }}>
                    {f}
                  </span>
                ))}
                {p.features.length > 3 && (
                  <span className="text-xs" style={{ color: c.textMuted }}>+{p.features.length - 3}</span>
                )}
              </div>
              <div className="col-span-2">
                <span className="text-sm font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  {p.activeSubscribers}
                </span>
                <span className="text-xs ml-1" style={{ color: c.textMuted }}>ativos</span>
              </div>
              <div className="col-span-2">
                <span className="text-sm font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: "#22c55e" }}>
                  R$ {p.revenue.toLocaleString("pt-BR")}
                </span>
              </div>
              <div className="col-span-2 flex items-center justify-end gap-2">
                <motion.button whileTap={{ scale: 0.9 }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }} title="Editar">
                  <Edit3 className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
                </motion.button>
                <motion.button onClick={() => togglePlan(p.id)} whileTap={{ scale: 0.9 }} className="cursor-pointer"
                  style={{ background: "none", border: "none", padding: 0 }}>
                  {p.active ? <ToggleRight className="w-7 h-7" style={{ color: "#22c55e" }} /> : <ToggleLeft className="w-7 h-7" style={{ color: c.isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }} />}
                </motion.button>
              </div>
            </motion.div>
          ))}
        </GlassCard>
      </motion.div>

      {/* Add Plan Dialog */}
      <AnimatePresence>
        {showAdd && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40" style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
              onClick={() => setShowAdd(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div style={{
                width: "100%", maxWidth: 440,
                background: c.isDark ? "#0a0a0a" : "#fff",
                border: `1px solid ${c.cardBorder}`, borderRadius: 20,
                boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
              }}>
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Novo Plano</h3>
                  <button onClick={() => setShowAdd(false)} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
                    <X className="w-4 h-4" style={{ color: c.textMuted }} />
                  </button>
                </div>
                <div className="space-y-3">
                  {[
                    { label: "Nome do plano", placeholder: "Ex: Enterprise" },
                    { label: "Preco mensal (R$)", placeholder: "497" },
                    { label: "Features (separar por virgula)", placeholder: "Ilimitado, API, Multi-unidades..." },
                  ].map(field => (
                    <div key={field.label}>
                      <label className="text-xs font-semibold uppercase tracking-wider block mb-1" style={{ color: c.textMuted }}>{field.label}</label>
                      <input placeholder={field.placeholder}
                        style={{ width: "100%", background: c.inputBg, border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary, fontSize: 13, padding: "9px 12px", outline: "none" }} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 mt-6">
                  <button onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
                    Cancelar
                  </button>
                  <motion.button onClick={() => setShowAdd(false)} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
                    style={{ background: c.accent, color: "#040404", border: "none" }}>
                    <Plus className="w-4 h-4" /> Criar Plano
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
