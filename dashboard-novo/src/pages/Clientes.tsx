import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Plus, Star, Users, TrendingUp, Award,
  X, Phone, Car, Calendar, DollarSign, Edit3, Check,
  ChevronRight, MessageCircle, Clock, Wrench
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useClientes, fetchClientHistory, type ClienteHistoryItem } from "../hooks/useResetData";

type Tier = "ouro" | "prata" | "bronze";

interface Client {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  lastService: string;
  total: number;
  tier: Tier;
  visits: number;
  email?: string;
  cpf?: string;
  address?: string;
  vehicleYear?: string;
  vehiclePlate?: string;
  notes?: string;
  instagram?: string | null;
  google_review?: boolean | null;
}

// (histórico carregado via fetchClientHistory do Supabase)
const _unused = {
  "Gabriel Costa": [
    { service: "Resetagem Premium SUV",        date: "23/03/2026", value: 650,  duration: "6h" },
    { service: "Vitrificação de Pintura SUV",  date: "04/02/2026", value: 700,  duration: "6h" },
    { service: "Resetagem Detalhada Plus SUV", date: "10/01/2026", value: 280,  duration: "4h" },
    { service: "Polimento Técnico SUV",        date: "15/11/2025", value: 750,  duration: "8h" },
    { service: "Higienização de Estofados SUV",date: "20/09/2025", value: 400,  duration: "4h" },
    { service: "Resetagem Premium SUV",        date: "18/08/2025", value: 650,  duration: "6h" },
    { service: "Resetagem Detalhada SUV",      date: "22/06/2025", value: 210,  duration: "2h" },
    { service: "Vitrificação de Pintura SUV",  date: "30/03/2025", value: 700,  duration: "6h" },
    { service: "Resetagem Premium SUV",        date: "10/01/2025", value: 650,  duration: "6h" },
  ],
  "Fernanda Lima": [
    { service: "Resetagem Detalhada Plus",     date: "26/03/2026", value: 250,  duration: "4h" },
    { service: "Higienização de Estofados",    date: "05/02/2026", value: 400,  duration: "4h" },
    { service: "Resetagem Premium",            date: "18/12/2025", value: 550,  duration: "6h" },
    { service: "Resetagem Detalhada",          date: "10/10/2025", value: 180,  duration: "2h" },
    { service: "Resetagem Detalhada Plus",     date: "12/08/2025", value: 250,  duration: "4h" },
    { service: "Resetagem Detalhada",          date: "20/05/2025", value: 180,  duration: "2h" },
    { service: "Resetagem Premium",            date: "01/03/2025", value: 550,  duration: "6h" },
    { service: "Resetagem Detalhada",          date: "10/01/2025", value: 180,  duration: "2h" },
    { service: "Vitrificação de Pintura",      date: "14/10/2024", value: 600,  duration: "6h" },
  ],
  "Rafael Martins": [
    { service: "Resetagem Moto Esportiva",     date: "19/03/2026", value: 350,  duration: "3h" },
    { service: "Detalhamento Moto Esportiva",  date: "10/01/2026", value: 120,  duration: "1.5h" },
    { service: "Resetagem Moto Esportiva",     date: "05/10/2025", value: 350,  duration: "3h" },
    { service: "Detalhamento Moto Esportiva",  date: "15/07/2025", value: 120,  duration: "1.5h" },
    { service: "Resetagem Moto Esportiva",     date: "20/03/2025", value: 350,  duration: "3h" },
  ],
  "Ana Paula": [
    { service: "Polimento Técnico",            date: "26/03/2026", value: 1100, duration: "8h" },
    { service: "Resetagem Premium",            date: "05/02/2026", value: 550,  duration: "6h" },
    { service: "Polimento Técnico",            date: "10/12/2025", value: 1100, duration: "8h" },
    { service: "Vitrificação de Pintura",      date: "08/10/2025", value: 600,  duration: "6h" },
    { service: "Polimento Técnico",            date: "15/08/2025", value: 1100, duration: "8h" },
    { service: "Resetagem Detalhada Plus",     date: "20/06/2025", value: 250,  duration: "4h" },
    { service: "Polimento Técnico",            date: "12/04/2025", value: 1100, duration: "8h" },
    { service: "Higienização de Estofados",    date: "18/02/2025", value: 400,  duration: "4h" },
    { service: "Polimento Técnico",            date: "20/11/2024", value: 1100, duration: "8h" },
    { service: "Resetagem Premium",            date: "25/08/2024", value: 550,  duration: "6h" },
    { service: "Polimento Técnico",            date: "10/06/2024", value: 1100, duration: "8h" },
    { service: "Resetagem Detalhada",          date: "01/04/2024", value: 180,  duration: "2h" },
  ],
  "Marcos Vieira": [
    { service: "Resetagem Premium SUV",        date: "26/03/2026", value: 650,  duration: "6h" },
    { service: "Higienização de Estofados SUV",date: "10/02/2026", value: 400,  duration: "4h" },
    { service: "Resetagem Detalhada Plus SUV", date: "15/12/2025", value: 280,  duration: "4h" },
    { service: "Resetagem Premium SUV",        date: "20/09/2025", value: 650,  duration: "6h" },
    { service: "Resetagem Detalhada SUV",      date: "05/07/2025", value: 210,  duration: "2h" },
    { service: "Resetagem Detalhada Plus SUV", date: "10/04/2025", value: 280,  duration: "4h" },
    { service: "Resetagem Premium SUV",        date: "15/01/2025", value: 650,  duration: "6h" },
    { service: "Resetagem Detalhada SUV",      date: "08/10/2024", value: 210,  duration: "2h" },
    { service: "Resetagem Detalhada Plus SUV", date: "20/07/2024", value: 280,  duration: "4h" },
    { service: "Resetagem Premium SUV",        date: "05/04/2024", value: 650,  duration: "6h" },
    { service: "Resetagem Detalhada SUV",      date: "10/01/2024", value: 210,  duration: "2h" },
    { service: "Higienização de Estofados SUV",date: "12/10/2023", value: 400,  duration: "4h" },
  ],
  "Joana Silva": [
    { service: "Resetagem Detalhada",          date: "21/03/2026", value: 180,  duration: "2h" },
    { service: "Resetagem Detalhada Plus",     date: "05/11/2025", value: 250,  duration: "4h" },
    { service: "Resetagem Detalhada",          date: "10/07/2025", value: 180,  duration: "2h" },
    { service: "Resetagem Detalhada Plus",     date: "14/03/2025", value: 250,  duration: "4h" },
  ],
  "Carlos Mendes": [
    { service: "Resetagem Detalhada",          date: "12/03/2026", value: 180,  duration: "2h" },
    { service: "Resetagem Detalhada",          date: "20/09/2025", value: 180,  duration: "2h" },
    { service: "Resetagem Detalhada Plus",     date: "10/05/2025", value: 250,  duration: "4h" },
  ],
  "Patricia Rocha": [
    { service: "Vitrificação de Pintura",      date: "25/03/2026", value: 600,  duration: "6h" },
    { service: "Polimento Técnico",            date: "20/01/2026", value: 1100, duration: "8h" },
    { service: "Resetagem Premium",            date: "05/11/2025", value: 550,  duration: "6h" },
    { service: "Vitrificação de Pintura",      date: "10/08/2025", value: 600,  duration: "6h" },
    { service: "Polimento Técnico",            date: "15/05/2025", value: 1100, duration: "8h" },
    { service: "Resetagem Premium",            date: "20/02/2025", value: 550,  duration: "6h" },
    { service: "Higienização de Estofados",    date: "10/11/2024", value: 400,  duration: "4h" },
    { service: "Vitrificação de Pintura",      date: "25/07/2024", value: 600,  duration: "6h" },
    { service: "Polimento Técnico",            date: "01/04/2024", value: 1100, duration: "8h" },
    { service: "Resetagem Detalhada Plus",     date: "20/12/2023", value: 250,  duration: "4h" },
    { service: "Resetagem Premium",            date: "05/09/2023", value: 550,  duration: "6h" },
    { service: "Resetagem Detalhada",          date: "14/06/2023", value: 180,  duration: "2h" },
  ],
  "Eduardo Nunes": [
    { service: "Polimento Técnico SUV",        date: "22/03/2026", value: 1300, duration: "8h" },
    { service: "Resetagem Premium SUV",        date: "10/02/2026", value: 650,  duration: "6h" },
    { service: "Vitrificação de Pintura SUV",  date: "15/12/2025", value: 700,  duration: "6h" },
    { service: "Polimento Técnico SUV",        date: "20/09/2025", value: 1300, duration: "8h" },
    { service: "Resetagem Premium SUV",        date: "05/07/2025", value: 650,  duration: "6h" },
    { service: "Higienização de Estofados SUV",date: "18/04/2025", value: 400,  duration: "4h" },
    { service: "Polimento Técnico SUV",        date: "10/01/2025", value: 1300, duration: "8h" },
    { service: "Resetagem Premium SUV",        date: "15/09/2024", value: 650,  duration: "6h" },
    { service: "Vitrificação de Pintura SUV",  date: "20/06/2024", value: 700,  duration: "6h" },
    { service: "Polimento Técnico SUV",        date: "05/03/2024", value: 1300, duration: "8h" },
    { service: "Resetagem Detalhada Plus SUV", date: "10/11/2023", value: 280,  duration: "4h" },
    { service: "Resetagem Premium SUV",        date: "25/07/2023", value: 650,  duration: "6h" },
    { service: "Polimento Técnico SUV",        date: "01/04/2023", value: 1300, duration: "8h" },
    { service: "Resetagem Detalhada SUV",      date: "10/01/2023", value: 210,  duration: "2h" },
  ],
  "Camila Torres": [
    { service: "Resetagem Premium",            date: "24/03/2026", value: 550,  duration: "6h" },
    { service: "Resetagem Detalhada Plus",     date: "08/01/2026", value: 250,  duration: "4h" },
    { service: "Higienização de Estofados",    date: "15/10/2025", value: 400,  duration: "4h" },
    { service: "Resetagem Premium",            date: "20/07/2025", value: 550,  duration: "6h" },
    { service: "Resetagem Detalhada Plus",     date: "25/04/2025", value: 250,  duration: "4h" },
    { service: "Resetagem Detalhada",          date: "10/01/2025", value: 180,  duration: "2h" },
  ],
}; // fim _unused

const tierConfig: Record<Tier, { label: string; dc: string; db: string; lc: string; lb: string; accent: string }> = {
  ouro:   { label: "Ouro",   dc: "#f5c518", db: "rgba(245,197,24,0.12)",  lc: "#9a7800", lb: "rgba(200,150,0,0.12)",  accent: "#f5c518" },
  prata:  { label: "Prata",  dc: "rgba(200,200,220,0.95)", db: "rgba(200,200,220,0.08)", lc: "rgba(80,80,110,0.8)", lb: "rgba(100,100,130,0.08)", accent: "#c8c8dc" },
  bronze: { label: "Bronze", dc: "#cd7f32", db: "rgba(205,127,50,0.12)",  lc: "#7a4800", lb: "rgba(140,80,0,0.1)",   accent: "#cd7f32" },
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

// ──── Edit field ─────────────────────────────────────────────────────────────
function EditField({ label, value, icon: Icon, onChange, isDark, c }: {
  label: string; value: string; icon: React.ElementType;
  onChange: (v: string) => void; isDark: boolean; c: ReturnType<typeof useColors>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const confirm = () => { onChange(draft); setEditing(false); };
  const cancel = () => { setDraft(value); setEditing(false); };

  return (
    <div className="space-y-1">
      <label className="text-xs font-semibold uppercase tracking-wider" style={{ color: c.textDim }}>{label}</label>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-xl"
          style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.inputBorder}` }}>
          <Icon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.accent }} />
          {editing ? (
            <input autoFocus value={draft} onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") confirm(); if (e.key === "Escape") cancel(); }}
              className="flex-1 text-sm font-medium outline-none bg-transparent"
              style={{ color: c.textPrimary, fontFamily: "'Inter',sans-serif" }} />
          ) : (
            <span className="flex-1 text-sm font-medium" style={{ color: c.textPrimary }}>{value || "—"}</span>
          )}
        </div>
        {editing ? (
          <div className="flex gap-1">
            <button onClick={confirm}
              className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              style={{ background: "rgba(255,240,0,0.15)", border: "1px solid rgba(255,240,0,0.3)" }}>
              <Check className="w-3.5 h-3.5" style={{ color: "#fff000" }} />
            </button>
            <button onClick={cancel}
              className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
            </button>
          </div>
        ) : (
          <button onClick={() => setEditing(true)}
            className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
            <Edit3 className="w-3 h-3" style={{ color: c.textMuted }} />
          </button>
        )}
      </div>
    </div>
  );
}

// ──── Client Drawer ──────────────────────────────────────────────────────────
function ClientDrawer({ client, onClose, isDark, c }: {
  client: Client; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
}) {
  const [edited, setEdited] = useState<Client>({ ...client });
  const [saved, setSaved] = useState(false);
  const t = tierConfig[edited.tier];
  const [history, setHistory] = useState<ClienteHistoryItem[]>([]);

  useEffect(() => {
    fetchClientHistory(client.id).then(setHistory);
  }, [client.id]);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => { setSaved(false); }, 2000);
  };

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

        {/* Header */}
        <div className="flex-shrink-0 px-6 pt-6 pb-5"
          style={{ borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}` }}>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {/* Avatar */}
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-black flex-shrink-0"
                style={{
                  background: `linear-gradient(135deg, rgba(255,240,0,0.2) 0%, rgba(255,240,0,0.06) 100%)`,
                  border: "1px solid rgba(255,240,0,0.2)",
                  color: "#fff000",
                  fontFamily: "'Space Grotesk',sans-serif",
                }}>
                {edited.name[0]}
              </div>
              <div>
                <h2 className="font-black text-base leading-tight" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
                  {edited.name}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <TierBadge tier={edited.tier} isDark={isDark} />
                  <span className="text-xs" style={{ color: c.textDim }}>{edited.visits} visitas</span>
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
              { label: "Total gasto", value: `R$ ${edited.total.toLocaleString("pt-BR")}`, accent: true },
              { label: "Visitas",     value: `${edited.visits}x`,                          accent: false },
              { label: "Últ. serviço",value: edited.lastService,                            accent: false },
            ].map(s => (
              <div key={s.label} className="rounded-xl px-3 py-2.5"
                style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
                <div className="text-xs font-semibold" style={{ color: s.accent ? c.accent : c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>{s.value}</div>
                <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Dados pessoais */}
          <section>
            <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
              Dados pessoais
            </h3>
            <div className="space-y-3 group">
              <EditField label="Nome completo" value={edited.name}    icon={Users}    isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, name: v }))} />
              <EditField label="Telefone"       value={edited.phone}   icon={Phone}    isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, phone: v }))} />
              <EditField label="E-mail"         value={edited.email ?? ""} icon={MessageCircle} isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, email: v }))} />
              <EditField label="CPF"            value={edited.cpf ?? ""}   icon={Award}    isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, cpf: v }))} />
              <EditField label="Endereço"       value={edited.address ?? ""} icon={ChevronRight} isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, address: v }))} />
            </div>
          </section>

          {/* Veículo */}
          <section>
            <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
              Veículo
            </h3>
            <div className="space-y-3 group">
              <EditField label="Modelo"   value={edited.vehicle}            icon={Car}      isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, vehicle: v }))} />
              <EditField label="Ano"      value={edited.vehicleYear ?? ""}  icon={Calendar} isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, vehicleYear: v }))} />
              <EditField label="Placa"    value={edited.vehiclePlate ?? ""} icon={Wrench}   isDark={isDark} c={c} onChange={v => setEdited(p => ({ ...p, vehiclePlate: v }))} />
            </div>
          </section>

          {/* Tier */}
          <section>
            <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
              Categoria
            </h3>
            <div className="flex gap-2">
              {(["ouro","prata","bronze"] as Tier[]).map(tier => {
                const tc = tierConfig[tier];
                const active = edited.tier === tier;
                return (
                  <button key={tier} onClick={() => setEdited(p => ({ ...p, tier }))}
                    className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-all"
                    style={{
                      background: active ? (isDark ? tc.db : tc.lb) : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"),
                      border: active ? `1px solid ${tc.accent}55` : `1px solid ${c.cardBorder}`,
                      color: active ? (isDark ? tc.dc : tc.lc) : c.textMuted,
                      transform: active ? "scale(1.02)" : "scale(1)",
                    }}>
                    ⭐ {tc.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Observações */}
          <section>
            <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
              Observações
            </h3>
            <textarea value={edited.notes ?? ""} onChange={e => setEdited(p => ({ ...p, notes: e.target.value }))}
              placeholder="Adicione observações sobre o cliente..."
              rows={3}
              className="w-full text-sm rounded-xl px-3 py-2.5 resize-none outline-none"
              style={{
                background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                border: `1px solid ${c.inputBorder}`, color: c.textPrimary,
                fontFamily: "'Inter',sans-serif", lineHeight: 1.6,
              }} />
          </section>

          {/* Histórico de serviços */}
          <section>
            <h3 className="text-xs font-black uppercase tracking-widest mb-3" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
              Histórico de serviços
              <span className="ml-2 text-xs font-semibold normal-case tracking-normal" style={{ color: c.textDim }}>
                ({history.length} registros · R$ {history.reduce((s,h) => s+h.value, 0).toLocaleString("pt-BR")} total)
              </span>
            </h3>
            <div className="space-y-2">
              {history.map((s, i) => (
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
                        <Clock className="w-2.5 h-2.5 ml-1" style={{ color: c.textDim }} />
                        <span className="text-xs" style={{ color: c.textDim }}>{s.duration}</span>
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
        </div>

        {/* Footer actions */}
        <div className="flex-shrink-0 px-6 py-4 flex gap-3"
          style={{ borderTop: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"}` }}>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
            Cancelar
          </button>
          <motion.button onClick={handleSave}
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
            style={{ background: saved ? "rgba(34,197,94,0.15)" : c.accent, border: saved ? "1px solid rgba(34,197,94,0.3)" : "none", color: saved ? "#22c55e" : "#040404" }}>
            <AnimatePresence mode="wait">
              {saved ? (
                <motion.span key="saved" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Salvo!
                </motion.span>
              ) : (
                <motion.span key="save" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4" /> Salvar alterações
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </motion.div>
    </>
  );
}

// ──── Main Page ──────────────────────────────────────────────────────────────
export default function Clientes() {
  const c = useColors();
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("Todos");
  const [selected, setSelected] = useState<Client | null>(null);

  const { clients: rawClients, loading } = useClientes();
  const clients = rawClients as Client[];

  const totalLTV = clients.length > 0 ? Math.round(clients.reduce((s, cl) => s + cl.total, 0) / clients.length) : 0;
  const ativos = clients.filter(cl => cl.visits > 0).length;

  const kpis = [
    { label: "Total de Clientes", value: loading ? "..." : String(clients.length), sub: "cadastrados", icon: Users },
    { label: "Clientes Ouro",     value: loading ? "..." : String(clients.filter(c => c.tier === "ouro").length), sub: "top clientes", icon: Plus },
    { label: "Clientes Ativos",   value: loading ? "..." : String(ativos), sub: "fizeram serviço", icon: TrendingUp },
    { label: "LTV Médio",         value: loading ? "..." : `R$ ${totalLTV.toLocaleString("pt-BR")}`, sub: "por cliente", icon: Award },
  ];

  const filtered = clients.filter(cl => {
    const matchSearch = cl.name.toLowerCase().includes(search.toLowerCase()) || cl.vehicle.toLowerCase().includes(search.toLowerCase());
    const matchTier = tierFilter === "Todos" || cl.tier === tierFilter.toLowerCase();
    return matchSearch && matchTier;
  });

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const item = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up   = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <>
      <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
        className="px-6 py-6 space-y-5">

        {/* KPIs */}
        <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((k, i) => (
            <motion.div key={k.label} variants={item}>
              <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
                style={{ background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff", border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: c.accent }} />
                </div>
                <div className="text-2xl font-black mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 3 ? c.accent : c.textPrimary, letterSpacing: "-0.02em" }}>{k.value}</div>
                <div className="text-xs font-semibold" style={{ color: c.textSecondary }}>{k.label}</div>
                <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
              </motion.div>
            </motion.div>
          ))}
        </motion.div>

        {/* Search + Filter */}
        <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {["Todos", "Ouro", "Prata", "Bronze"].map((t) => (
              <button key={t} onClick={() => setTierFilter(t)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ background: tierFilter === t ? c.accent : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"), color: tierFilter === t ? "#040404" : c.textSecondary, border: `1px solid ${tierFilter === t ? "transparent" : c.cardBorder}` }}>
                {t}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
              <Search className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente ou veículo..."
                style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 220 }} />
            </div>
            <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-3.5 h-3.5" /> Novo cliente
            </button>
          </div>
        </motion.div>

        {/* Clients Table */}
        <motion.div variants={up}>
          <Card isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-5">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Lista de Clientes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{filtered.length} clientes encontrados · Clique em um cliente para editar</p>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-3">Cliente</div>
              <div className="col-span-2">Contato</div>
              <div className="col-span-2">Veículo</div>
              <div className="col-span-2">Último serviço</div>
              <div className="col-span-1">Visitas</div>
              <div className="col-span-1 text-right">Total gasto</div>
              <div className="col-span-1 text-right">Tier</div>
            </div>

            {filtered.map((cl, i) => (
              <motion.div key={cl.name}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}
                onClick={() => setSelected(cl)}>
                <div className="col-span-3 flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{cl.name[0]}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{cl.name}</div>
                    <div className="text-xs flex items-center gap-1 mt-0.5" style={{ color: c.textDim }}>
                      <ChevronRight className="w-2.5 h-2.5" /> ver detalhes
                    </div>
                  </div>
                </div>
                <div className="col-span-2 flex items-center text-xs" style={{ color: c.textMuted }}>{cl.phone}</div>
                <div className="col-span-2 flex items-center text-xs" style={{ color: c.textSecondary }}>{cl.vehicle} {cl.vehicleYear}</div>
                <div className="col-span-2 flex items-center text-xs" style={{ color: c.textMuted }}>{cl.lastService}</div>
                <div className="col-span-1 flex items-center text-xs font-semibold" style={{ color: c.textSecondary }}>{cl.visits}x</div>
                <div className="col-span-1 flex items-center justify-end text-xs font-bold whitespace-nowrap"
                  style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  R$ {cl.total.toLocaleString("pt-BR")}
                </div>
                <div className="col-span-1 flex items-center justify-end"><TierBadge tier={cl.tier} isDark={c.isDark} /></div>
              </motion.div>
            ))}
          </Card>
        </motion.div>
      </motion.div>

      {/* Client drawer (portal-like fixed positioning) */}
      <AnimatePresence>
        {selected && (
          <ClientDrawer
            key={selected.name}
            client={selected}
            onClose={() => setSelected(null)}
            isDark={c.isDark}
            c={c}
          />
        )}
      </AnimatePresence>
    </>
  );
}
