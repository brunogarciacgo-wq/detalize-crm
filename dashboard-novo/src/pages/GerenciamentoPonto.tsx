import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Clock, AlertTriangle, Timer, Search, Filter,
  X, Check, Edit3, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface PontoRecord {
  id: string;
  name: string;
  user_id: string;
  date: string;
  entrada: string;
  saidaAlmoco: string;
  retornoAlmoco: string;
  saida: string;
  totalHoras: string;
  status: "regular" | "atraso" | "falta";
}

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

function PontoBadge({ status, isDark }: { status: PontoRecord["status"]; isDark: boolean }) {
  const map = {
    regular: { label: "Regular", dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    atraso:  { label: "Atraso",  dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#b45309", lb: "rgba(180,83,9,0.1)" },
    falta:   { label: "Falta",   dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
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

function fmtTime(ts: string | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function calcHours(entrada: string | null, saida: string | null, saidaAlmoco: string | null, retornoAlmoco: string | null): string {
  if (!entrada) return "0h00";
  const end = saida ? new Date(saida) : new Date();
  const start = new Date(entrada);
  let totalMs = end.getTime() - start.getTime();
  if (saidaAlmoco && retornoAlmoco) {
    totalMs -= new Date(retornoAlmoco).getTime() - new Date(saidaAlmoco).getTime();
  }
  if (totalMs < 0) return "0h00";
  const hours = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  return `${hours}h${String(mins).padStart(2, "0")}`;
}

// ── Adjust Dialog ────────────────────────────────────────────────────────────
function AdjustDialog({ open, onClose, record, isDark, c, onSave }: {
  open: boolean; onClose: () => void; record: PontoRecord | null;
  isDark: boolean; c: ReturnType<typeof useColors>; onSave: (r: PontoRecord, values: Record<string, string>, motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  if (!open || !record) return null;
  const inputSt: React.CSSProperties = {
    width: "100%", background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary,
    fontSize: 13, fontFamily: "'Inter',sans-serif", padding: "9px 12px", outline: "none",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted, marginBottom: 4, display: "block",
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-40" style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
        onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div style={{
          width: "100%", maxWidth: 440,
          background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Ajustar Ponto — {record.name}
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Entrada</label><input style={inputSt} defaultValue={record.entrada} /></div>
              <div><label style={labelSt}>Saida Almoco</label><input style={inputSt} defaultValue={record.saidaAlmoco} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Retorno Almoco</label><input style={inputSt} defaultValue={record.retornoAlmoco} /></div>
              <div><label style={labelSt}>Saida</label><input style={inputSt} defaultValue={record.saida} /></div>
            </div>
            <div><label style={labelSt}>Motivo do ajuste</label><input style={inputSt} placeholder="Descreva o motivo..." value={motivo} onChange={e => setMotivo(e.target.value)} /></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button onClick={onClose} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Check className="w-4 h-4" /> Salvar Ajuste
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function GerenciamentoPonto() {
  const c = useColors();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"todos" | "regular" | "atraso" | "falta">("todos");
  const [adjustRecord, setAdjustRecord] = useState<PontoRecord | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  // ── Fetch time_records joined with profiles ──
  const { data: rawRecords = [], isLoading } = useQuery({
    queryKey: ["time-records-management", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("time_records")
        .select("id, user_id, record_date, record_type, record_time, status, minutes_late")
        .eq("owner_id", user.id)
        .order("record_date", { ascending: false })
        .order("record_time", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles-for-ponto", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase.from("profiles").select("id, nome");
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // ── Transform raw records into grouped PontoRecord[] ──
  const records: PontoRecord[] = (() => {
    const profileMap = new Map(profiles.map(p => [p.id, p.nome]));
    const grouped = new Map<string, any[]>();
    for (const r of rawRecords) {
      const key = `${r.user_id}_${r.record_date}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(r);
    }
    const result: PontoRecord[] = [];
    for (const [key, recs] of grouped) {
      const [userId, date] = key.split("_");
      const name = profileMap.get(userId) || "Funcionario";
      const entrada = recs.find((r: any) => r.record_type === "entrada");
      const saidaAlmoco = recs.find((r: any) => r.record_type === "saida_almoco");
      const retornoAlmoco = recs.find((r: any) => r.record_type === "retorno_almoco");
      const saida = recs.find((r: any) => r.record_type === "saida");
      const hasAtraso = recs.some((r: any) => r.status === "atraso" || (r.minutes_late && r.minutes_late > 0));
      const isFalta = !entrada;
      const status: PontoRecord["status"] = isFalta ? "falta" : hasAtraso ? "atraso" : "regular";
      result.push({
        id: recs[0].id,
        name,
        user_id: userId,
        date,
        entrada: fmtTime(entrada?.record_time),
        saidaAlmoco: fmtTime(saidaAlmoco?.record_time),
        retornoAlmoco: fmtTime(retornoAlmoco?.record_time),
        saida: fmtTime(saida?.record_time),
        totalHoras: calcHours(
          entrada?.record_time || null,
          saida?.record_time || null,
          saidaAlmoco?.record_time || null,
          retornoAlmoco?.record_time || null
        ),
        status,
      });
    }
    return result;
  })();

  const filtered = records.filter(r => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "todos" || r.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const presentesToday = new Set(records.filter(r => r.date === todayStr && r.status !== "falta").map(r => r.user_id)).size;
  const totalHorasHoje = records.filter(r => r.date === todayStr).reduce((s, r) => {
    const h = parseInt(r.totalHoras) || 0;
    return s + h;
  }, 0);
  const atrasosNoMes = records.filter(r => {
    const d = new Date(r.date + "T00:00:00");
    const now = new Date();
    return r.status === "atraso" && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const kpis = [
    { label: "Presentes hoje", value: presentesToday, sub: "funcionarios", icon: Users },
    { label: "Horas trabalhadas", value: `${totalHorasHoje}h`, sub: "hoje", icon: Clock },
    { label: "Atrasos no mes", value: atrasosNoMes, sub: "ocorrencias", icon: AlertTriangle },
    { label: "Banco de horas", value: "—", sub: "saldo geral", icon: Timer },
  ];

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

      {/* Search + Filters */}
      <motion.div variants={up} className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
          <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar funcionario..."
            style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 200 }}
            className="placeholder:text-gray-500" />
        </div>
        {(["todos", "regular", "atraso", "falta"] as const).map(s => (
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
              Registros de Ponto
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {filtered.length} registro{filtered.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-2">Funcionario</div>
            <div className="col-span-1">Data</div>
            <div className="col-span-1">Entrada</div>
            <div className="col-span-1">S. Almoco</div>
            <div className="col-span-1">Retorno</div>
            <div className="col-span-1">Saida</div>
            <div className="col-span-1">Total</div>
            <div className="col-span-2 text-center">Status</div>
            <div className="col-span-2 text-right">Acao</div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Users className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum registro de ponto encontrado</p>
            </div>
          ) : (
            filtered.map((r, i) => (
              <motion.div key={r.id + r.date}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3 rounded-xl items-center"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
              >
                <div className="col-span-2 flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{r.name[0]}</div>
                  <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{r.name}</span>
                </div>
                <div className="col-span-1 text-xs" style={{ color: c.textSecondary }}>{fmtDate(r.date)}</div>
                <div className="col-span-1 text-xs font-mono" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{r.entrada}</div>
                <div className="col-span-1 text-xs font-mono" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{r.saidaAlmoco}</div>
                <div className="col-span-1 text-xs font-mono" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{r.retornoAlmoco}</div>
                <div className="col-span-1 text-xs font-mono" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{r.saida}</div>
                <div className="col-span-1 text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>{r.totalHoras}</div>
                <div className="col-span-2 text-center"><PontoBadge status={r.status} isDark={c.isDark} /></div>
                <div className="col-span-2 text-right">
                  <motion.button onClick={() => setAdjustRecord(r)} whileTap={{ scale: 0.95 }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer"
                    style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textSecondary }}>
                    <Edit3 className="w-3 h-3" /> Ajustar
                  </motion.button>
                </div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>

      <AnimatePresence>
        {adjustRecord && (
          <AdjustDialog open={!!adjustRecord} onClose={() => setAdjustRecord(null)} record={adjustRecord} isDark={c.isDark} c={c} onSave={() => {}} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
