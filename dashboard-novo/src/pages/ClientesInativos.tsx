import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  UserX, DollarSign, TrendingDown, ShieldAlert, Search,
  Phone, Calendar, MessageCircle, CalendarPlus, Car,
  Clock, Filter,
} from "lucide-react";
import { useColors } from "../hooks/useColors";

// ── Types ────────────────────────────────────────────────────────────────────
interface InactiveClient {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  lastService: string;
  lastServiceDate: string;
  daysSinceReturn: number;
  totalHistoric: number;
}

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_INACTIVE: InactiveClient[] = [
  { id: "10", name: "Pedro Henrique",  phone: "17999811234", vehicle: "Civic 2022",       lastService: "Resetagem Detalhada",       lastServiceDate: "15/01/2026", daysSinceReturn: 81,  totalHistoric: 1200 },
  { id: "11", name: "Juliana Alves",   phone: "17999822345", vehicle: "Onix 2023",        lastService: "Higienizacao de Estofados", lastServiceDate: "20/12/2025", daysSinceReturn: 107, totalHistoric: 850 },
  { id: "12", name: "Ricardo Gomes",   phone: "17999833456", vehicle: "Hilux 2024",       lastService: "Polimento Tecnico SUV",     lastServiceDate: "10/11/2025", daysSinceReturn: 147, totalHistoric: 3800 },
  { id: "13", name: "Carla Moreira",   phone: "17999844567", vehicle: "T-Cross 2023",     lastService: "Resetagem Premium",         lastServiceDate: "05/02/2026", daysSinceReturn: 60,  totalHistoric: 2200 },
  { id: "14", name: "Fabio Augusto",   phone: "17999855678", vehicle: "Compass 2024",     lastService: "Vitrificacao de Pintura",   lastServiceDate: "18/01/2026", daysSinceReturn: 78,  totalHistoric: 4500 },
  { id: "15", name: "Renata Silva",    phone: "17999866789", vehicle: "Tracker 2023",     lastService: "Resetagem Detalhada Plus",  lastServiceDate: "01/12/2025", daysSinceReturn: 126, totalHistoric: 980 },
  { id: "16", name: "Andre Nascimento",phone: "17999877890", vehicle: "Creta 2022",       lastService: "Resetagem Detalhada",       lastServiceDate: "25/09/2025", daysSinceReturn: 193, totalHistoric: 1650 },
  { id: "17", name: "Beatriz Costa",   phone: "17999888901", vehicle: "HB20S 2024",       lastService: "Higienizacao de Estofados", lastServiceDate: "10/02/2026", daysSinceReturn: 55,  totalHistoric: 750 },
  { id: "18", name: "Marcelo Prado",   phone: "17999899012", vehicle: "Amarok V6 2023",   lastService: "Polimento Tecnico SUV",     lastServiceDate: "20/10/2025", daysSinceReturn: 168, totalHistoric: 5200 },
  { id: "19", name: "Natalia Ferreira",phone: "17999800123", vehicle: "Kicks 2023",       lastService: "Resetagem Premium",         lastServiceDate: "15/11/2025", daysSinceReturn: 142, totalHistoric: 1800 },
  { id: "20", name: "Paulo Roberto",   phone: "17999801234", vehicle: "Corolla 2022",     lastService: "Resetagem Detalhada Plus",  lastServiceDate: "08/03/2026", daysSinceReturn: 29,  totalHistoric: 430 },
];

const PERIOD_FILTERS = [
  { label: "30+ dias",  value: 30 },
  { label: "60+ dias",  value: 60 },
  { label: "90+ dias",  value: 90 },
  { label: "120+ dias", value: 120 },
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

function DaysBadge({ days, isDark }: { days: number; isDark: boolean }) {
  const level = days >= 120 ? "critical" : days >= 90 ? "warning" : days >= 60 ? "moderate" : "mild";
  const map = {
    mild:     { dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    moderate: { dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#92400e", lb: "rgba(146,64,14,0.1)" },
    warning:  { dc: "#f97316", db: "rgba(249,115,22,0.12)", lc: "#9a3412", lb: "rgba(154,52,18,0.1)" },
    critical: { dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
  };
  const s = map[level];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <Clock className="w-2.5 h-2.5" />{days}d
    </span>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ClientesInativos() {
  const c = useColors();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [minDays, setMinDays] = useState(60);

  const filtered = MOCK_INACTIVE
    .filter(cl => cl.daysSinceReturn >= minDays)
    .filter(cl =>
      cl.name.toLowerCase().includes(search.toLowerCase()) ||
      cl.vehicle.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => b.daysSinceReturn - a.daysSinceReturn);

  const totalInactive = filtered.length;
  const potentialRevenue = filtered.reduce((s, cl) => s + cl.totalHistoric, 0);
  const avgDays = filtered.length > 0 ? Math.round(filtered.reduce((s, cl) => s + cl.daysSinceReturn, 0) / filtered.length) : 0;
  const retentionRate = Math.round(((MOCK_INACTIVE.length - totalInactive) / MOCK_INACTIVE.length) * 100);

  const kpis = [
    { label: "Inativos",          value: totalInactive,                                              sub: `${minDays}+ dias sem retorno`,       icon: UserX },
    { label: "Receita potencial", value: `R$ ${potentialRevenue.toLocaleString("pt-BR")}`,           sub: "historico acumulado",                 icon: DollarSign },
    { label: "Media sem retorno", value: `${avgDays} dias`,                                          sub: "tempo medio de inatividade",         icon: TrendingDown },
    { label: "Taxa de retencao",  value: `${retentionRate}%`,                                        sub: "clientes que retornam",              icon: ShieldAlert },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const openWhatsApp = (phone: string, name: string) => {
    const msg = encodeURIComponent(`Oi ${name}! Tudo bem? Faz um tempo que voce nao aparece na Reset Estetica. Temos novidades e servicos especiais esperando por voce! Que tal agendar um horario? 🚗✨`);
    window.open(`https://wa.me/55${phone}?text=${msg}`, "_blank");
  };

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
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: i === 0 ? "rgba(248,113,113,0.1)" : c.iconBg, border: `1px solid ${i === 0 ? "rgba(248,113,113,0.2)" : c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: i === 0 ? "#f87171" : c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 0 ? "#f87171" : i === 1 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Filters */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
          {PERIOD_FILTERS.map(f => (
            <motion.button key={f.value} onClick={() => setMinDays(f.value)}
              className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ border: "none", background: "none" }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
              {minDays === f.value && (
                <motion.div layoutId="inact-pill" className="absolute inset-0 rounded-lg"
                  style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <span className="relative z-10" style={{ color: minDays === f.value ? "#040404" : c.textSecondary }}>{f.label}</span>
            </motion.button>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
          <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente..."
            style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 200 }}
            className="placeholder:text-gray-500" />
        </div>
      </motion.div>

      {/* Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Clientes Inativos
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {filtered.length} cliente{filtered.length !== 1 ? "s" : ""} sem retorno ha {minDays}+ dias
            </p>
          </div>

          {/* Header */}
          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-2">Cliente</div>
            <div className="col-span-2">Ultimo Servico</div>
            <div className="col-span-1">Data</div>
            <div className="col-span-1">Dias</div>
            <div className="col-span-2">Veiculo</div>
            <div className="col-span-1 text-right">Historico</div>
            <div className="col-span-3 text-right">Acoes</div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <UserX className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum cliente inativo neste periodo</p>
            </div>
          ) : (
            filtered.map((cl, i) => (
              <motion.div key={cl.id}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>

                <div className="col-span-2 flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{cl.name[0]}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{cl.name}</div>
                    <div className="text-xs truncate flex items-center gap-1" style={{ color: c.textMuted }}>
                      <Phone className="w-2.5 h-2.5" />{cl.phone.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3")}
                    </div>
                  </div>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-xs truncate" style={{ color: c.textSecondary }}>{cl.lastService}</span>
                </div>
                <div className="col-span-1 flex items-center">
                  <span className="text-xs" style={{ color: c.textMuted }}>{cl.lastServiceDate}</span>
                </div>
                <div className="col-span-1 flex items-center">
                  <DaysBadge days={cl.daysSinceReturn} isDark={c.isDark} />
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-xs flex items-center gap-1" style={{ color: c.textMuted }}>
                    <Car className="w-3 h-3" />{cl.vehicle}
                  </span>
                </div>
                <div className="col-span-1 flex items-center justify-end">
                  <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                    R$ {cl.totalHistoric.toLocaleString("pt-BR")}
                  </span>
                </div>
                <div className="col-span-3 flex items-center justify-end gap-2">
                  <motion.button onClick={() => openWhatsApp(cl.phone, cl.name.split(" ")[0])}
                    whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ background: "rgba(37,211,102,0.12)", border: "1px solid rgba(37,211,102,0.25)", color: "#25d366" }}>
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </motion.button>
                  <motion.button onClick={() => navigate("/dashboard/agendamentos")}
                    whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ background: c.isDark ? "rgba(255,240,0,0.1)" : "rgba(200,170,0,0.1)", border: `1px solid ${c.accentBorder}`, color: c.accent }}>
                    <CalendarPlus className="w-3 h-3" /> Agendar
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
