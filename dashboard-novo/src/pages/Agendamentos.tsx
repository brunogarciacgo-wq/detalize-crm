import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, Clock, XCircle, Plus, Search,
  CalendarDays, X, Save, Check, Car, Wrench,
  Calendar, Phone, User,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAgendamentos, AgendamentoItem, fetchClientHistory, ClienteHistoryItem } from "../hooks/useResetData";
import { DateRangePicker } from "../components/DateRangePicker";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import NewAppointmentModal from "../components/NewAppointmentModal";

// ── Status map ────────────────────────────────────────────────────────────────
const STATUS_MAP: Record<string, { label: string; dc: string; db: string; lc: string; lb: string; icon: any }> = {
  completed:   { label: "Concluído",    dc: "#d4b800", db: "rgba(255,240,0,0.1)",  lc: "#7a6a00",           lb: "rgba(200,170,0,0.12)", icon: CheckCircle2 },
  in_progress: { label: "Em andamento", dc: "rgba(255,255,255,0.75)", db: "rgba(255,255,255,0.08)", lc: "rgba(20,20,20,0.65)", lb: "rgba(0,0,0,0.06)",  icon: Clock },
  pending:     { label: "Pendente",     dc: "rgba(255,255,255,0.45)", db: "rgba(255,255,255,0.05)", lc: "rgba(20,20,20,0.45)", lb: "rgba(0,0,0,0.04)",  icon: Clock },
  cancelled:   { label: "Cancelado",   dc: "#f87171",                db: "rgba(248,113,113,0.1)", lc: "#c0392b",             lb: "rgba(192,57,43,0.08)", icon: XCircle },
};

const VEHICLE_LABELS: Record<string, string> = {
  tradicional:    "Hatch / Sedã / Utilitário",
  suv:            "SUV / Pickup / Van",
  moto_comum:     "Moto Comum",
  moto_esportiva: "Moto Esportiva",
};
const VEHICLE_OPTIONS = Object.entries(VEHICLE_LABELS);

const STATUS_OPTIONS = [
  { value: "pending",     label: "Pendente" },
  { value: "in_progress", label: "Em andamento" },
  { value: "completed",  label: "Concluído" },
  { value: "cancelled",  label: "Cancelado" },
];

function StatusBadge({ status, isDark }: { status: string; isDark: boolean }) {
  const s = STATUS_MAP[status] || STATUS_MAP.pending;
  const c = isDark ? s.dc : s.lc, b = isDark ? s.db : s.lb;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: b, color: c, border: `1px solid ${c}30` }}>
      <s.icon className="w-3 h-3 flex-shrink-0" />{s.label}
    </span>
  );
}

function GlassCard({ children, style = {}, isDark }: { children: React.ReactNode; style?: React.CSSProperties; isDark: boolean }) {
  return (
    <div style={{
      background: isDark ? "rgba(255,255,255,0.028)" : "#fff",
      border: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"}`,
      borderRadius: 16,
      backdropFilter: isDark ? "blur(24px)" : "none",
      boxShadow: isDark ? "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.4)" : "0 1px 0 rgba(0,0,0,0.04), 0 4px 20px rgba(0,0,0,0.08)",
      ...style,
    }}>
      {children}
    </div>
  );
}

// ── Appointment Drawer ────────────────────────────────────────────────────────
function AppointmentDrawer({
  appt, onClose, onSaved,
}: { appt: AgendamentoItem; onClose: () => void; onSaved: () => void }) {
  const c = useColors();
  const isDark = c.isDark;

  const [form, setForm] = useState({
    date:    appt.rawDate,
    time:    appt.time,
    status:  appt.status,
    value:   String(appt.value ?? 0),
    service: appt.service,
    vehicle: appt.vehicle,
  });
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState("");
  const [history, setHistory] = useState<ClienteHistoryItem[]>([]);

  useEffect(() => {
    if (appt.clientId) fetchClientHistory(appt.clientId).then(setHistory);
  }, [appt.clientId]);

  async function handleSave() {
    if (saving) return;
    setSaving(true); setError("");
    const { error: err } = await supabase
      .from("appointments")
      .update({
        appointment_date: form.date,
        appointment_time: form.time.length === 5 ? form.time + ":00" : form.time,
        status:           form.status,
        work_status:      form.status,
        estimated_value:  parseFloat(form.value) || 0,
        service_type:     form.service,
        vehicle_type:     form.vehicle,
      })
      .eq("id", appt.id);
    setSaving(false);
    if (err) {
      const msg = err.message || "";
      const friendly = /reservado|sobrep|overlap|hor[aá]rio/i.test(msg)
        ? "Esse horário acabou de ser reservado. Escolha outro horário."
        : "Erro ao salvar: " + msg;
      setError(friendly);
      toast.error(friendly);
      return;
    }
    setSaved(true);
    toast.success("Agendamento atualizado");
    onSaved();
    setTimeout(() => { onClose(); }, 700);
  }

  const divider = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
  const sectionTitle: React.CSSProperties = {
    fontSize: 10, fontWeight: 900, textTransform: "uppercase",
    letterSpacing: "0.1em", color: c.accent,
    fontFamily: "'Space Grotesk',sans-serif", marginBottom: 12,
  };
  const inputSt: React.CSSProperties = {
    width: "100%", background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary,
    fontSize: 13, fontFamily: "'Inter',sans-serif", padding: "9px 12px",
    outline: "none", colorScheme: isDark ? "dark" : "light",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted, marginBottom: 4, display: "block",
  };

  const StatusIcon = STATUS_MAP[form.status]?.icon ?? Clock;

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-40"
        style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
        onClick={onClose}
      />

      {/* Drawer */}
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 280 }}
        className="fixed top-0 right-0 h-full z-50 flex flex-col overflow-hidden"
        style={{
          width: "clamp(360px, 40vw, 520px)",
          background: isDark ? "#080808" : "#f8f8f8",
          borderLeft: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)"}`,
          boxShadow: "-20px 0 60px rgba(0,0,0,0.5)",
        }}>

        {/* ── Header ── */}
        <div className="flex-shrink-0 px-6 pt-6 pb-5" style={{ borderBottom: `1px solid ${divider}` }}>
          <div className="flex items-start justify-between">
            {/* Avatar + name */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black flex-shrink-0"
                style={{ background: "linear-gradient(135deg,rgba(255,240,0,0.2) 0%,rgba(255,240,0,0.06) 100%)", border: "1px solid rgba(255,240,0,0.2)", color: "#fff000", fontFamily: "'Space Grotesk',sans-serif" }}>
                {appt.client[0]}
              </div>
              <div>
                <h2 className="font-black text-base leading-tight" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                  {appt.client}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <StatusBadge status={form.status} isDark={isDark} />
                </div>
              </div>
            </div>
            <button onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[
              { label: "Valor",    value: `R$ ${(parseFloat(form.value) || 0).toLocaleString("pt-BR")}`, accent: true },
              { label: "Data",     value: form.date ? new Date(form.date + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "—", accent: false },
              { label: "Horário",  value: form.time || "—", accent: false },
            ].map(s => (
              <div key={s.label} className="rounded-xl px-3 py-2.5"
                style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
                <div className="text-xs font-semibold" style={{ color: s.accent ? c.accent : c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>{s.value}</div>
                <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Agendamento */}
          <section>
            <p style={sectionTitle}>Agendamento</p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label style={labelSt}>Data</label>
                  <input type="date" value={form.date}
                    onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                    style={inputSt} />
                </div>
                <div>
                  <label style={labelSt}>Horário</label>
                  <input type="time" value={form.time}
                    onChange={e => setForm(f => ({ ...f, time: e.target.value }))}
                    style={inputSt} />
                </div>
              </div>

              {/* Status selector */}
              <div>
                <label style={labelSt}>Status</label>
                <div className="flex gap-2 flex-wrap">
                  {STATUS_OPTIONS.map(opt => {
                    const active = form.status === opt.value;
                    const sm = STATUS_MAP[opt.value];
                    return (
                      <motion.button key={opt.value}
                        onClick={() => setForm(f => ({ ...f, status: opt.value }))}
                        whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                        style={{
                          padding: "6px 14px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
                          border: active ? "none" : `1px solid ${c.cardBorder}`,
                          background: active ? (isDark ? sm.db : sm.lb) : "transparent",
                          color: active ? (isDark ? sm.dc : sm.lc) : c.textSecondary,
                          boxShadow: active ? `0 0 0 1px ${isDark ? sm.dc : sm.lc}44` : "none",
                        }}>
                        {opt.label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Serviço */}
          <section>
            <p style={sectionTitle}>Serviço</p>
            <div className="space-y-3">
              <div>
                <label style={labelSt}>Tipo de serviço</label>
                <input type="text" value={form.service}
                  onChange={e => setForm(f => ({ ...f, service: e.target.value }))}
                  style={inputSt} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label style={labelSt}>Veículo</label>
                  <select value={form.vehicle}
                    onChange={e => setForm(f => ({ ...f, vehicle: e.target.value }))}
                    style={{ ...inputSt, cursor: "pointer" }}>
                    {VEHICLE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelSt}>Valor (R$)</label>
                  <input type="number" value={form.value} step="0.01" min="0"
                    onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                    style={inputSt} />
                </div>
              </div>
            </div>
          </section>

          {/* Cliente (readonly) */}
          <section>
            <p style={sectionTitle}>Cliente</p>
            <div className="space-y-2">
              {[
                { icon: User,  label: appt.client, sub: "Nome" },
                { icon: Phone, label: appt.phone || "—", sub: "Telefone" },
              ].map((row, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                  style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${c.cardBorder}` }}>
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{ background: "rgba(255,240,0,0.08)", border: "1px solid rgba(255,240,0,0.14)" }}>
                    <row.icon className="w-3.5 h-3.5" style={{ color: c.accent }} />
                  </div>
                  <div>
                    <div className="text-xs font-semibold" style={{ color: c.textPrimary }}>{row.label}</div>
                    <div className="text-xs" style={{ color: c.textDim }}>{row.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Histórico de serviços do cliente */}
          {history.length > 0 && (
            <section>
              <p style={sectionTitle}>
                Histórico do cliente
                <span className="ml-2 text-xs font-semibold normal-case tracking-normal" style={{ color: c.textDim }}>
                  ({history.length} serviços · R$ {history.reduce((s, h) => s + h.value, 0).toLocaleString("pt-BR")})
                </span>
              </p>
              <div className="space-y-2">
                {history.slice(0, 8).map((s, i) => (
                  <motion.div key={i}
                    initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.04, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl"
                    style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${c.cardBorder}` }}>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                        style={{ background: "rgba(255,240,0,0.1)", border: "1px solid rgba(255,240,0,0.15)" }}>
                        <Wrench className="w-3.5 h-3.5" style={{ color: "#fff000" }} />
                      </div>
                      <div>
                        <div className="text-xs font-semibold" style={{ color: c.textPrimary }}>{s.service}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Calendar className="w-2.5 h-2.5" style={{ color: c.textDim }} />
                          <span className="text-xs" style={{ color: c.textDim }}>{s.date}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-xs font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                      R$ {s.value.toLocaleString("pt-BR")}
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {error && (
            <p style={{ fontSize: 12, color: "#f87171", background: "rgba(248,113,113,0.1)", padding: "8px 12px", borderRadius: 8 }}>
              {error}
            </p>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex-shrink-0 px-6 py-4 flex gap-3" style={{ borderTop: `1px solid ${divider}` }}>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
            Cancelar
          </button>
          <motion.button onClick={handleSave} disabled={saving}
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            style={{
              background: saved ? "rgba(34,197,94,0.15)" : c.accent,
              border: saved ? "1px solid rgba(34,197,94,0.3)" : "none",
              color: saved ? "#22c55e" : "#040404",
            }}>
            <AnimatePresence mode="wait">
              {saved ? (
                <motion.span key="saved" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Salvo!
                </motion.span>
              ) : saving ? (
                <motion.span key="saving" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <motion.span className="w-4 h-4 rounded-full border-2 border-transparent inline-block"
                    style={{ borderTopColor: "#040404" }}
                    animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} />
                  Salvando...
                </motion.span>
              ) : (
                <motion.span key="save" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <Save className="w-4 h-4" /> Salvar alterações
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </motion.div>
    </>
  );
}

// ── Filters ───────────────────────────────────────────────────────────────────
const FILTERS = ["Todos", "Hoje", "Esta semana", "Este mês", "Personalizado"] as const;
type FilterKey = typeof FILTERS[number];

const FILTER_LABELS: Record<FilterKey, string> = {
  "Todos":         "Todos os agendamentos",
  "Hoje":          "Agenda de hoje",
  "Esta semana":   "Agenda da semana",
  "Este mês":      "Agenda do mês",
  "Personalizado": "Período personalizado",
};

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Agendamentos() {
  const c = useColors();
  const [activeFilter, setActiveFilter] = useState<FilterKey>("Hoje");
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [editAppt, setEditAppt] = useState<AgendamentoItem | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showNew, setShowNew] = useState(false);

  const { appointments: allAppts, counts, loading } = useAgendamentos(activeFilter, dateRange, refreshKey);

  const showDate = activeFilter !== "Hoje";

  const filtered = allAppts.filter(a =>
    a.client.toLowerCase().includes(search.toLowerCase()) ||
    a.service.toLowerCase().includes(search.toLowerCase()) ||
    a.vehicle.toLowerCase().includes(search.toLowerCase())
  );

  const kpis = [
    { label: "Total",        value: counts.total,      sub: "agendamentos", icon: CalendarDays },
    { label: "Concluídos",   value: counts.completed,  sub: "finalizados",  icon: CheckCircle2 },
    { label: "Em andamento", value: counts.inProgress, sub: "em execução",  icon: Clock },
    { label: "Pendentes",    value: counts.pending,    sub: "aguardando",   icon: Clock },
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
              style={{ background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff", border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 0 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>
                {loading ? "—" : k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Filter bar */}
      <motion.div variants={up} className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl flex-wrap"
            style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
            {FILTERS.map(f => (
              <motion.button key={f} onClick={() => setActiveFilter(f)}
                className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ border: "none", background: "none" }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                {activeFilter === f && (
                  <motion.div layoutId="appt-pill" className="absolute inset-0 rounded-lg"
                    style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                <span className="relative z-10" style={{ color: activeFilter === f ? "#040404" : c.textSecondary }}>{f}</span>
              </motion.button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
              <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Buscar cliente, serviço..."
                style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 180 }}
                className="placeholder:text-gray-500" />
            </div>
            <motion.button onClick={() => setShowNew(true)}
              whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-3.5 h-3.5" /> Novo agendamento
            </motion.button>
          </div>
        </div>

        <AnimatePresence>
          {activeFilter === "Personalizado" && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              <DateRangePicker value={dateRange} onChange={setDateRange} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>
              {FILTER_LABELS[activeFilter]}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {activeFilter === "Hoje"
                ? new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
                : activeFilter === "Personalizado" && dateRange.start && dateRange.end
                  ? `${new Date(dateRange.start + "T00:00:00").toLocaleDateString("pt-BR")} – ${new Date(dateRange.end + "T00:00:00").toLocaleDateString("pt-BR")}`
                  : `${filtered.length} agendamento${filtered.length !== 1 ? "s" : ""}`}
            </p>
          </div>

          {/* Header cols */}
          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            {showDate && <div className="col-span-2">Data</div>}
            <div className="col-span-1">Hora</div>
            <div className={showDate ? "col-span-2" : "col-span-3"}>Cliente</div>
            <div className={showDate ? "col-span-2" : "col-span-3"}>Serviço</div>
            <div className="col-span-2">Veículo</div>
            <div className="col-span-1 text-right">Valor</div>
            <div className="col-span-2 text-right">Status</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2" style={{ color: c.textMuted }}>
              <motion.span className="w-4 h-4 rounded-full border-2 border-transparent inline-block"
                style={{ borderTopColor: c.accent as string }}
                animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }} />
              Carregando...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <CalendarDays className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum agendamento encontrado</p>
            </div>
          ) : (
            filtered.map((a, i) => (
              <motion.div key={a.id || i}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => setEditAppt(a)}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer group"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>

                {showDate && (
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs font-semibold" style={{ color: c.textSecondary }}>{a.date}</span>
                  </div>
                )}
                <div className="col-span-1 flex flex-col items-start justify-center">
                  <span className="text-xs font-mono font-bold leading-tight" style={{ color: c.accent }}>{a.time}</span>
                  {a.endTime && (
                    <span className="text-[10px] font-mono leading-tight" style={{ color: c.textDim }}>
                      até {a.endTime}
                    </span>
                  )}
                </div>
                <div className={`${showDate ? "col-span-2" : "col-span-3"} flex items-center gap-2 min-w-0`}>
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{a.client[0]}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{a.client}</div>
                    <div className="text-xs truncate" style={{ color: c.textMuted }}>{a.phone}</div>
                  </div>
                </div>
                <div className={`${showDate ? "col-span-2" : "col-span-3"} flex items-center min-w-0`}>
                  <span className="text-xs truncate" style={{ color: c.textSecondary }}>{a.service}</span>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-xs" style={{ color: c.textMuted }}>{VEHICLE_LABELS[a.vehicle] || a.vehicle}</span>
                </div>
                <div className="col-span-1 flex items-center justify-end text-xs font-bold whitespace-nowrap"
                  style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  R$ {(a.value ?? 0).toLocaleString("pt-BR")}
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  <StatusBadge status={a.status} isDark={c.isDark} />
                </div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>

      {/* Appointment Drawer */}
      <AnimatePresence>
        {editAppt && (
          <AppointmentDrawer
            appt={editAppt}
            onClose={() => setEditAppt(null)}
            onSaved={() => { setRefreshKey(k => k + 1); }}
          />
        )}
      </AnimatePresence>

      {/* Novo agendamento manual */}
      <AnimatePresence>
        {showNew && (
          <NewAppointmentModal
            onClose={() => setShowNew(false)}
            onCreated={() => { setRefreshKey(k => k + 1); setShowNew(false); }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
