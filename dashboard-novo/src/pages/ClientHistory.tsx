import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  DollarSign, Calendar, TrendingUp, Star, Clock, User,
  ArrowLeft, Wrench, Award, CalendarPlus, ChevronRight,
} from "lucide-react";
import { useColors } from "../hooks/useColors";

// ── Types ────────────────────────────────────────────────────────────────────
type Tier = "ouro" | "prata" | "bronze";

interface ServiceRecord {
  id: string;
  date: string;
  service: string;
  value: number;
  professional: string;
  duration: string;
}

interface ClientData {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  tier: Tier;
  totalSpent: number;
  visits: number;
  avgTicket: number;
  lastService: string;
  history: ServiceRecord[];
  monthlyVisits: { month: string; count: number }[];
}

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_CLIENTS: Record<string, ClientData> = {
  "1": {
    id: "1", name: "Gabriel Costa", phone: "(17) 99801-4321", vehicle: "SW4 2024", tier: "ouro",
    totalSpent: 4990, visits: 9, avgTicket: 554, lastService: "23/03/2026",
    history: [
      { id: "h1", date: "23/03/2026", service: "Resetagem Premium SUV",        value: 650,  professional: "Lucas Ferreira",  duration: "6h" },
      { id: "h2", date: "04/02/2026", service: "Vitrificacao de Pintura SUV",  value: 700,  professional: "Thiago Santos",   duration: "6h" },
      { id: "h3", date: "10/01/2026", service: "Resetagem Detalhada Plus SUV", value: 280,  professional: "Lucas Ferreira",  duration: "4h" },
      { id: "h4", date: "15/11/2025", service: "Polimento Tecnico SUV",        value: 750,  professional: "Lucas Ferreira",  duration: "8h" },
      { id: "h5", date: "20/09/2025", service: "Higienizacao de Estofados SUV",value: 400,  professional: "Mateus Oliveira", duration: "4h" },
      { id: "h6", date: "18/08/2025", service: "Resetagem Premium SUV",        value: 650,  professional: "Lucas Ferreira",  duration: "6h" },
      { id: "h7", date: "22/06/2025", service: "Resetagem Detalhada SUV",      value: 210,  professional: "Bruno Costa",     duration: "2h" },
      { id: "h8", date: "30/03/2025", service: "Vitrificacao de Pintura SUV",  value: 700,  professional: "Thiago Santos",   duration: "6h" },
      { id: "h9", date: "10/01/2025", service: "Resetagem Premium SUV",        value: 650,  professional: "Lucas Ferreira",  duration: "6h" },
    ],
    monthlyVisits: [
      { month: "Jan", count: 1 }, { month: "Fev", count: 1 }, { month: "Mar", count: 1 },
      { month: "Abr", count: 0 }, { month: "Mai", count: 0 }, { month: "Jun", count: 1 },
      { month: "Jul", count: 0 }, { month: "Ago", count: 1 }, { month: "Set", count: 1 },
      { month: "Out", count: 0 }, { month: "Nov", count: 1 }, { month: "Dez", count: 0 },
    ],
  },
  "2": {
    id: "2", name: "Ana Paula", phone: "(17) 99802-8765", vehicle: "Corolla Cross 2025", tier: "ouro",
    totalSpent: 8530, visits: 12, avgTicket: 710, lastService: "26/03/2026",
    history: [
      { id: "h1", date: "26/03/2026", service: "Polimento Tecnico",         value: 1100, professional: "Lucas Ferreira",  duration: "8h" },
      { id: "h2", date: "05/02/2026", service: "Resetagem Premium",         value: 550,  professional: "Lucas Ferreira",  duration: "6h" },
      { id: "h3", date: "10/12/2025", service: "Polimento Tecnico",         value: 1100, professional: "Lucas Ferreira",  duration: "8h" },
      { id: "h4", date: "08/10/2025", service: "Vitrificacao de Pintura",   value: 600,  professional: "Thiago Santos",   duration: "6h" },
      { id: "h5", date: "15/08/2025", service: "Polimento Tecnico",         value: 1100, professional: "Lucas Ferreira",  duration: "8h" },
      { id: "h6", date: "20/06/2025", service: "Resetagem Detalhada Plus",  value: 250,  professional: "Bruno Costa",     duration: "4h" },
    ],
    monthlyVisits: [
      { month: "Jan", count: 0 }, { month: "Fev", count: 1 }, { month: "Mar", count: 1 },
      { month: "Abr", count: 0 }, { month: "Mai", count: 0 }, { month: "Jun", count: 1 },
      { month: "Jul", count: 0 }, { month: "Ago", count: 1 }, { month: "Set", count: 0 },
      { month: "Out", count: 1 }, { month: "Nov", count: 0 }, { month: "Dez", count: 1 },
    ],
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────
const tierConfig: Record<Tier, { label: string; dc: string; db: string; lc: string; lb: string }> = {
  ouro:   { label: "Ouro",   dc: "#f5c518", db: "rgba(245,197,24,0.12)", lc: "#9a7800", lb: "rgba(200,150,0,0.12)" },
  prata:  { label: "Prata",  dc: "rgba(200,200,220,0.95)", db: "rgba(200,200,220,0.08)", lc: "rgba(80,80,110,0.8)", lb: "rgba(100,100,130,0.08)" },
  bronze: { label: "Bronze", dc: "#cd7f32", db: "rgba(205,127,50,0.12)", lc: "#7a4800", lb: "rgba(140,80,0,0.1)" },
};

function TierBadge({ tier, isDark }: { tier: Tier; isDark: boolean }) {
  const t = tierConfig[tier];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: isDark ? t.db : t.lb, color: isDark ? t.dc : t.lc, border: `1px solid ${isDark ? t.dc : t.lc}25` }}>
      <Star className="w-2.5 h-2.5 fill-current" />{t.label}
    </span>
  );
}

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
export default function ClientHistory() {
  const c = useColors();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const client = MOCK_CLIENTS[id || "1"] || MOCK_CLIENTS["1"];
  const maxVisit = Math.max(...client.monthlyVisits.map(m => m.count), 1);

  const kpis = [
    { label: "Total investido", value: `R$ ${client.totalSpent.toLocaleString("pt-BR")}`, sub: "historico completo", icon: DollarSign },
    { label: "Visitas",         value: client.visits,                                      sub: "servicos realizados", icon: Calendar },
    { label: "Ticket medio",    value: `R$ ${client.avgTicket.toLocaleString("pt-BR")}`,   sub: "por servico",        icon: TrendingUp },
    { label: "Ultimo servico",  value: client.lastService,                                  sub: "data",               icon: Clock },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Back + Client info */}
      <motion.div variants={up} className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <motion.button onClick={() => navigate(-1)} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
            <ArrowLeft className="w-4 h-4" style={{ color: c.textMuted }} />
          </motion.button>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black"
              style={{ background: "linear-gradient(135deg,rgba(255,240,0,0.2) 0%,rgba(255,240,0,0.06) 100%)", border: "1px solid rgba(255,240,0,0.2)", color: "#fff000", fontFamily: "'Space Grotesk',sans-serif" }}>
              {client.name[0]}
            </div>
            <div>
              <h1 className="text-lg font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                {client.name}
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <TierBadge tier={client.tier} isDark={c.isDark} />
                <span className="text-xs" style={{ color: c.textMuted }}>{client.vehicle}</span>
              </div>
            </div>
          </div>
        </div>
        <motion.button onClick={() => navigate("/dashboard/agendamentos")}
          whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <CalendarPlus className="w-3.5 h-3.5" /> Agendar novamente
        </motion.button>
      </motion.div>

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

      {/* Chart: Monthly visits */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
            Frequencia de Visitas
          </h3>
          <p className="text-xs mb-4" style={{ color: c.textMuted }}>Ultimos 12 meses</p>
          <div className="flex items-end gap-2" style={{ height: 120 }}>
            {client.monthlyVisits.map((m, i) => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: m.count > 0 ? `${(m.count / maxVisit) * 80}px` : 4 }}
                  transition={{ delay: 0.1 + i * 0.04, duration: 0.4, ease: "easeOut" }}
                  className="w-full rounded-t-md"
                  style={{
                    background: m.count > 0 ? (c.accent as string) : (c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"),
                    minHeight: 4,
                    opacity: m.count > 0 ? 1 : 0.4,
                  }} />
                <span className="text-xs" style={{ color: c.textDim, fontSize: 10 }}>{m.month}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </motion.div>

      {/* Timeline */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
            Linha do Tempo
          </h3>
          <p className="text-xs mb-4" style={{ color: c.textMuted }}>{client.history.length} servicos realizados</p>

          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-[15px] top-2 bottom-2 w-px" style={{ background: c.dividerColor }} />

            {client.history.map((s, i) => (
              <motion.div key={s.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.04, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-start gap-4 mb-4 last:mb-0 relative">
                {/* Dot */}
                <div className="w-[30px] h-[30px] rounded-full flex items-center justify-center flex-shrink-0 relative z-10"
                  style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <Wrench className="w-3.5 h-3.5" style={{ color: c.accent }} />
                </div>
                {/* Content */}
                <div className="flex-1 flex items-center justify-between py-2 px-3 rounded-xl"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${c.cardBorder}` }}>
                  <div>
                    <div className="text-xs font-semibold" style={{ color: c.textPrimary }}>{s.service}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs" style={{ color: c.textMuted }}>{s.date}</span>
                      <span className="text-xs" style={{ color: c.textDim }}>|</span>
                      <span className="text-xs flex items-center gap-1" style={{ color: c.textMuted }}>
                        <User className="w-2.5 h-2.5" />{s.professional}
                      </span>
                      <span className="text-xs" style={{ color: c.textDim }}>|</span>
                      <span className="text-xs flex items-center gap-1" style={{ color: c.textMuted }}>
                        <Clock className="w-2.5 h-2.5" />{s.duration}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-black ml-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                    R$ {s.value.toLocaleString("pt-BR")}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
