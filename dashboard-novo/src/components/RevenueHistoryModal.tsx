import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Pencil, Trash2, Copy, FileDown, Save, XCircle, Loader2, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Props = { open: boolean; onClose: () => void };
type ServiceRow = {
  id: string;
  service_date: string;
  service_type: string;
  vehicle_type: string;
  value: number;
  payment_method: string;
  notes: string | null;
  client_id: string;
  is_permuta: boolean;
  clients?: { id: string; name: string; phone: string } | null;
};

type PeriodFilter = "todos" | "este_mes" | "mes_anterior" | "trimestre" | "ano";
const PERIOD_LABELS: Record<PeriodFilter, string> = {
  todos: "Todos",
  este_mes: "Este mês",
  mes_anterior: "Mês anterior",
  trimestre: "Trimestre",
  ano: "Ano",
};

function getPeriodRange(period: PeriodFilter): { start: string | null; end: string | null } {
  if (period === "todos") return { start: null, end: null };
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const iso = (d: Date) => d.toISOString().split("T")[0];
  switch (period) {
    case "este_mes":     return { start: iso(new Date(cy, cm, 1)), end: null };
    case "mes_anterior": return { start: iso(new Date(cy, cm - 1, 1)), end: iso(new Date(cy, cm, 0)) };
    case "trimestre":    return { start: iso(new Date(cy, cm - 2, 1)), end: null };
    case "ano":          return { start: iso(new Date(cy, 0, 1)), end: null };
  }
}

const fmtBRL = (v: number) => `R$ ${(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDateBR = (s: string) => new Date(s + "T00:00:00").toLocaleDateString("pt-BR");

export default function RevenueHistoryModal({ open, onClose }: Props) {
  const c = useColors();
  const { user } = useAuth();
  const ownerId = user?.id;
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<PeriodFilter>("todos");
  const [methodFilter, setMethodFilter] = useState<string>("todos");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ServiceRow>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Reset internal state when modal closes
  useEffect(() => { if (!open) { setEditingId(null); setConfirmDeleteId(null); setSearch(""); } }, [open]);

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["revenue-history", ownerId],
    queryFn: async () => {
      if (!ownerId) return [];
      const { data, error } = await supabase
        .from("services")
        .select("id, service_date, service_type, vehicle_type, value, payment_method, notes, client_id, is_permuta, clients(id, name, phone)")
        .eq("owner_id", ownerId)
        .order("service_date", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as any) as ServiceRow[];
    },
    enabled: !!ownerId && open,
  });

  const { data: serviceTypes = [] } = useQuery({
    queryKey: ["svc-types-modal", ownerId],
    queryFn: async () => {
      const { data } = await supabase.from("service_types").select("name").or(`owner_id.eq.${ownerId},owner_id.is.null`);
      return (data || []).map((d: any) => d.name as string);
    },
    enabled: !!ownerId && open,
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ["pay-methods-modal", ownerId],
    queryFn: async () => {
      const { data } = await supabase.from("payment_methods").select("name").or(`owner_id.eq.${ownerId},owner_id.is.null`);
      return (data || []).map((d: any) => d.name as string);
    },
    enabled: !!ownerId && open,
  });

  const { data: vehicleTypes = [] } = useQuery({
    queryKey: ["veh-types-modal", ownerId],
    queryFn: async () => {
      const { data } = await supabase.from("vehicle_types").select("name").or(`owner_id.eq.${ownerId},owner_id.is.null`);
      return (data || []).map((d: any) => d.name as string);
    },
    enabled: !!ownerId && open,
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["revenue-history"] });
    qc.invalidateQueries({ queryKey: ["receitas-services"] });
    qc.invalidateQueries({ queryKey: ["services-all"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const updateMut = useMutation({
    mutationFn: async (payload: Partial<ServiceRow> & { id: string }) => {
      const { id, clients, ...patch } = payload as any;
      const { error } = await supabase.from("services").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Receita atualizada"); setEditingId(null); invalidateAll(); },
    onError: (e: any) => toast.error("Erro ao salvar: " + e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Receita excluída"); setConfirmDeleteId(null); invalidateAll(); },
    onError: (e: any) => toast.error("Erro ao excluir: " + e.message),
  });

  const duplicateMut = useMutation({
    mutationFn: async (row: ServiceRow) => {
      const { id, clients, ...rest } = row as any;
      const { error } = await supabase.from("services").insert({ ...rest, service_date: new Date().toISOString().split("T")[0], owner_id: ownerId });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Lançamento duplicado"); invalidateAll(); },
    onError: (e: any) => toast.error("Erro ao duplicar: " + e.message),
  });

  // Filtered list
  const filtered = useMemo(() => {
    const { start, end } = getPeriodRange(period);
    const q = search.trim().toLowerCase();
    return services.filter(s => {
      if (start && s.service_date < start) return false;
      if (end && s.service_date > end) return false;
      if (methodFilter !== "todos" && s.payment_method !== methodFilter) return false;
      if (q && !(s.clients?.name?.toLowerCase().includes(q) || s.clients?.phone?.includes(q) || s.service_type?.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [services, search, period, methodFilter]);

  const totals = useMemo(() => {
    const real = filtered.filter(s => !s.is_permuta);
    const total = real.reduce((sum, s) => sum + Number(s.value || 0), 0);
    const ticket = real.length > 0 ? total / real.length : 0;
    return { total, ticket, count: filtered.length };
  }, [filtered]);

  const startEdit = (row: ServiceRow) => {
    setEditingId(row.id);
    setEditForm({
      service_date: row.service_date,
      service_type: row.service_type,
      vehicle_type: row.vehicle_type,
      value: row.value,
      payment_method: row.payment_method,
      notes: row.notes,
    });
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Histórico de Receitas", 14, 16);
    doc.setFontSize(10);
    doc.text(`${filtered.length} lançamentos | Total: ${fmtBRL(totals.total)} | Ticket médio: ${fmtBRL(totals.ticket)}`, 14, 23);
    autoTable(doc, {
      startY: 28,
      head: [["Data", "Cliente", "Serviço", "Veículo", "Pagamento", "Valor"]],
      body: filtered.map(s => [
        fmtDateBR(s.service_date),
        s.clients?.name || "-",
        s.service_type,
        s.vehicle_type,
        s.payment_method + (s.is_permuta ? " (permuta)" : ""),
        fmtBRL(Number(s.value || 0)),
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [255, 240, 0], textColor: [0, 0, 0] },
    });
    doc.save(`historico-receitas-${new Date().toISOString().split("T")[0]}.pdf`);
    toast.success("PDF exportado");
  };

  const inputStyle: React.CSSProperties = {
    background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textPrimary,
    borderRadius: 8, padding: "6px 10px", fontSize: 12, width: "100%", outline: "none",
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
          onClick={onClose}>
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 20 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col"
            style={{
              background: c.isDark ? "#0a0a0a" : "#fff",
              border: `1px solid ${c.cardBorder}`, borderRadius: 20, boxShadow: c.cardShadow,
            }}>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
              <div>
                <h2 className="text-lg font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Histórico de Receitas</h2>
                <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
                  {totals.count} lançamento{totals.count !== 1 ? "s" : ""} · Total {fmtBRL(totals.total)} · Ticket médio {fmtBRL(totals.ticket)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={exportPDF}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                  style={{ background: c.accentDim, color: c.accent, border: `1px solid ${c.accentBorder}` }}>
                  <FileDown className="w-3.5 h-3.5" /> Exportar PDF
                </button>
                <button onClick={onClose} className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors"
                  style={{ background: c.inputBg, color: c.textSecondary }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="px-6 py-3 flex flex-wrap items-center gap-2" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="flex items-center gap-2 flex-1 min-w-[200px]" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, borderRadius: 10, padding: "8px 12px" }}>
                <Search className="w-4 h-4" style={{ color: c.textMuted }} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente, telefone ou serviço..."
                  className="flex-1 bg-transparent outline-none text-sm" style={{ color: c.textPrimary }} />
              </div>
              <div className="flex items-center gap-1">
                {(Object.entries(PERIOD_LABELS) as [PeriodFilter, string][]).map(([key, label]) => (
                  <button key={key} onClick={() => setPeriod(key)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                    style={{
                      background: period === key ? c.accentDim : "transparent",
                      color: period === key ? c.accent : c.textMuted,
                      border: `1px solid ${period === key ? c.accentBorder : "transparent"}`,
                    }}>{label}</button>
                ))}
              </div>
              <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg outline-none"
                style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textPrimary }}>
                <option value="todos">Todas formas</option>
                {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto px-6 py-3">
              {isLoading ? (
                <div className="flex items-center justify-center py-20 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
                  <span className="text-xs" style={{ color: c.textMuted }}>Carregando...</span>
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                  <p className="text-sm" style={{ color: c.textMuted }}>Nenhuma receita encontrada</p>
                </div>
              ) : (
                <table className="w-full text-xs" style={{ color: c.textPrimary }}>
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Data</th>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Cliente</th>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Serviço</th>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Veículo</th>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Pagamento</th>
                      <th className="text-right py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Valor</th>
                      <th className="text-left py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Obs.</th>
                      <th className="text-right py-2 px-2 font-semibold uppercase tracking-wider" style={{ color: c.textDim, fontSize: 10 }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, i) => {
                      const isEditing = editingId === row.id;
                      return (
                        <motion.tr key={row.id}
                          initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(i * 0.015, 0.3), duration: 0.2 }}
                          style={{ borderBottom: `1px solid ${c.dividerColor}`, background: isEditing ? c.accentDim : "transparent" }}>
                          {isEditing ? (
                            <>
                              <td className="py-2 px-2"><input type="date" value={editForm.service_date || ""} onChange={(e) => setEditForm({ ...editForm, service_date: e.target.value })} style={inputStyle} /></td>
                              <td className="py-2 px-2" style={{ color: c.textSecondary }}>{row.clients?.name || "-"}</td>
                              <td className="py-2 px-2">
                                <select value={editForm.service_type || ""} onChange={(e) => setEditForm({ ...editForm, service_type: e.target.value })} style={inputStyle}>
                                  {serviceTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                              </td>
                              <td className="py-2 px-2">
                                <select value={editForm.vehicle_type || ""} onChange={(e) => setEditForm({ ...editForm, vehicle_type: e.target.value })} style={inputStyle}>
                                  {vehicleTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                              </td>
                              <td className="py-2 px-2">
                                <select value={editForm.payment_method || ""} onChange={(e) => setEditForm({ ...editForm, payment_method: e.target.value })} style={inputStyle}>
                                  {paymentMethods.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                              </td>
                              <td className="py-2 px-2"><input type="number" step="0.01" value={editForm.value ?? ""} onChange={(e) => setEditForm({ ...editForm, value: parseFloat(e.target.value) || 0 })} style={{ ...inputStyle, textAlign: "right" }} /></td>
                              <td className="py-2 px-2"><input type="text" value={editForm.notes || ""} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} style={inputStyle} /></td>
                              <td className="py-2 px-2">
                                <div className="flex items-center justify-end gap-1">
                                  <button onClick={() => updateMut.mutate({ id: row.id, ...editForm })} disabled={updateMut.isPending}
                                    className="p-1.5 rounded-md transition-colors" title="Salvar"
                                    style={{ background: c.accentDim, color: c.accent }}>
                                    {updateMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                  </button>
                                  <button onClick={() => setEditingId(null)} className="p-1.5 rounded-md transition-colors" title="Cancelar"
                                    style={{ background: c.inputBg, color: c.textSecondary }}>
                                    <XCircle className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-3 px-2 font-mono" style={{ color: c.textMuted }}>{fmtDateBR(row.service_date)}</td>
                              <td className="py-3 px-2 font-semibold">{row.clients?.name || "-"}</td>
                              <td className="py-3 px-2" style={{ color: c.textSecondary }}>{row.service_type}</td>
                              <td className="py-3 px-2" style={{ color: c.textSecondary }}>{row.vehicle_type}</td>
                              <td className="py-3 px-2">
                                <span className="px-2 py-0.5 rounded-md font-medium" style={{ background: c.accentDim, color: c.accent }}>{row.payment_method}</span>
                                {row.is_permuta && <span className="ml-1 text-[10px]" style={{ color: c.textMuted }}>(permuta)</span>}
                              </td>
                              <td className="py-3 px-2 text-right font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif" }}>{fmtBRL(Number(row.value || 0))}</td>
                              <td className="py-3 px-2 truncate max-w-[160px]" style={{ color: c.textMuted }} title={row.notes || ""}>{row.notes || "-"}</td>
                              <td className="py-3 px-2">
                                <div className="flex items-center justify-end gap-1">
                                  <button onClick={() => duplicateMut.mutate(row)} className="p-1.5 rounded-md transition-colors" title="Duplicar"
                                    style={{ background: c.inputBg, color: c.textSecondary }}>
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => startEdit(row)} className="p-1.5 rounded-md transition-colors" title="Editar"
                                    style={{ background: c.inputBg, color: c.textSecondary }}>
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button onClick={() => setConfirmDeleteId(row.id)} className="p-1.5 rounded-md transition-colors" title="Excluir"
                                    style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </>
                          )}
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Delete confirmation overlay */}
            <AnimatePresence>
              {confirmDeleteId && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute inset-0 z-10 flex items-center justify-center"
                  style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
                  onClick={() => setConfirmDeleteId(null)}>
                  <motion.div initial={{ scale: 0.94 }} animate={{ scale: 1 }} exit={{ scale: 0.94 }}
                    onClick={(e) => e.stopPropagation()}
                    className="p-6 max-w-md w-full mx-4"
                    style={{ background: c.isDark ? "#0a0a0a" : "#fff", border: `1px solid ${c.cardBorder}`, borderRadius: 16 }}>
                    <h3 className="font-bold text-base mb-2" style={{ color: c.textPrimary }}>Excluir receita?</h3>
                    <p className="text-xs mb-5" style={{ color: c.textMuted }}>Esta ação não pode ser desfeita. O lançamento será removido permanentemente.</p>
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setConfirmDeleteId(null)}
                        className="px-4 py-2 rounded-lg text-xs font-semibold"
                        style={{ background: c.inputBg, color: c.textSecondary }}>Cancelar</button>
                      <button onClick={() => deleteMut.mutate(confirmDeleteId)} disabled={deleteMut.isPending}
                        className="px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2"
                        style={{ background: "#ef4444", color: "#fff" }}>
                        {deleteMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Excluir
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
