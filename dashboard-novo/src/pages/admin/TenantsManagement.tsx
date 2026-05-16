import { useState } from "react";
import { motion } from "framer-motion";
import {
  Search, Filter, Building2, MoreHorizontal, Eye, Pause, Play,
} from "lucide-react";
import { useColors } from "../../hooks/useColors";

// ── Types ────────────────────────────────────────────────────────────────────
interface Tenant {
  id: string;
  name: string;
  email: string;
  plan: "Basico" | "Profissional" | "Premium";
  status: "ativo" | "suspenso" | "trial";
  createdAt: string;
  lastLogin: string;
}

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_TENANTS: Tenant[] = [
  { id: "1", name: "Reset Estetica",       email: "admin@resetestetica.com.br",  plan: "Premium",       status: "ativo",    createdAt: "15/01/2025", lastLogin: "06/04/2026" },
  { id: "2", name: "Auto Brilho SP",       email: "contato@autobrilho.com.br",   plan: "Profissional",  status: "ativo",    createdAt: "02/04/2026", lastLogin: "05/04/2026" },
  { id: "3", name: "Car Detail Premium",   email: "admin@cardetail.com.br",      plan: "Premium",       status: "ativo",    createdAt: "28/03/2026", lastLogin: "04/04/2026" },
  { id: "4", name: "Estetica Diamante",    email: "diamante@email.com",          plan: "Basico",        status: "trial",    createdAt: "25/03/2026", lastLogin: "03/04/2026" },
  { id: "5", name: "Polish Pro Ribeirao",  email: "contato@polishpro.com.br",    plan: "Profissional",  status: "ativo",    createdAt: "20/03/2026", lastLogin: "06/04/2026" },
  { id: "6", name: "Clean Car Campinas",   email: "admin@cleancar.com.br",       plan: "Basico",        status: "trial",    createdAt: "15/03/2026", lastLogin: "01/04/2026" },
  { id: "7", name: "Shine Auto BH",        email: "shine@autobh.com.br",         plan: "Profissional",  status: "suspenso", createdAt: "10/02/2026", lastLogin: "20/03/2026" },
  { id: "8", name: "Detail Master RJ",     email: "master@detailrj.com.br",      plan: "Basico",        status: "suspenso", createdAt: "05/01/2026", lastLogin: "15/03/2026" },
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

function StatusBadge({ status, isDark }: { status: Tenant["status"]; isDark: boolean }) {
  const map = {
    ativo:    { label: "Ativo",    dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    trial:    { label: "Trial",    dc: "#3b82f6", db: "rgba(59,130,246,0.12)", lc: "#2563eb", lb: "rgba(37,99,235,0.1)" },
    suspenso: { label: "Suspenso", dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
  };
  const s = map[status];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: isDark ? s.dc : s.lc }} />
      {s.label}
    </span>
  );
}

function PlanBadge({ plan, isDark }: { plan: Tenant["plan"]; isDark: boolean }) {
  const colors: Record<string, string> = { Basico: "#a3a3a3", Profissional: "#3b82f6", Premium: "#fff000" };
  const cl = colors[plan];
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ background: `${cl}15`, color: cl, border: `1px solid ${cl}30` }}>
      {plan}
    </span>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function TenantsManagement() {
  const c = useColors();
  const [search, setSearch] = useState("");
  const [filterPlan, setFilterPlan] = useState<"todos" | Tenant["plan"]>("todos");
  const [filterStatus, setFilterStatus] = useState<"todos" | Tenant["status"]>("todos");

  const filtered = MOCK_TENANTS.filter(t => {
    const matchSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.email.toLowerCase().includes(search.toLowerCase());
    const matchPlan = filterPlan === "todos" || t.plan === filterPlan;
    const matchStatus = filterStatus === "todos" || t.status === filterStatus;
    return matchSearch && matchPlan && matchStatus;
  });

  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Search + Filters */}
      <motion.div variants={up} className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
          <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome ou email..."
            style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 240 }}
            className="placeholder:text-gray-500" />
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
          <Filter className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
          <select value={filterPlan} onChange={e => setFilterPlan(e.target.value as any)}
            style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13 }}>
            <option value="todos">Todos planos</option>
            <option value="Basico">Basico</option>
            <option value="Profissional">Profissional</option>
            <option value="Premium">Premium</option>
          </select>
        </div>
        {(["todos", "ativo", "trial", "suspenso"] as const).map(s => (
          <motion.button key={s} onClick={() => setFilterStatus(s)} whileTap={{ scale: 0.95 }}
            className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer capitalize"
            style={{
              background: filterStatus === s ? c.accentDim : c.inputBg,
              border: `1px solid ${filterStatus === s ? c.accentBorder : c.inputBorder}`,
              color: filterStatus === s ? c.accent : c.textSecondary,
            }}>
            {s}
          </motion.button>
        ))}
      </motion.div>

      {/* Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Tenants
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {filtered.length} tenant{filtered.length !== 1 ? "s" : ""} encontrado{filtered.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-3">Empresa</div>
            <div className="col-span-2">Plano</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-2">Criado em</div>
            <div className="col-span-2">Ultimo login</div>
            <div className="col-span-2 text-right">Acoes</div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Building2 className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum tenant encontrado</p>
            </div>
          ) : (
            filtered.map((t, i) => (
              <motion.div key={t.id}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl items-center"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover }}>
                <div className="col-span-3 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                      style={{ background: c.avatarBg, color: c.accent }}>{t.name[0]}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{t.name}</div>
                      <div className="text-xs truncate" style={{ color: c.textMuted }}>{t.email}</div>
                    </div>
                  </div>
                </div>
                <div className="col-span-2"><PlanBadge plan={t.plan} isDark={c.isDark} /></div>
                <div className="col-span-1"><StatusBadge status={t.status} isDark={c.isDark} /></div>
                <div className="col-span-2 text-xs" style={{ color: c.textSecondary }}>{t.createdAt}</div>
                <div className="col-span-2 text-xs" style={{ color: c.textSecondary }}>{t.lastLogin}</div>
                <div className="col-span-2 flex items-center justify-end gap-1">
                  <motion.button whileTap={{ scale: 0.9 }} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }} title="Ver detalhes">
                    <Eye className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.9 }} className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}
                    title={t.status === "suspenso" ? "Ativar" : "Suspender"}>
                    {t.status === "suspenso" ? <Play className="w-3.5 h-3.5" style={{ color: "#22c55e" }} /> : <Pause className="w-3.5 h-3.5" style={{ color: "#f59e0b" }} />}
                  </motion.button>
                </div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
