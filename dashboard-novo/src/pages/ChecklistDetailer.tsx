import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckSquare, Square, Clock, CheckCircle2, AlertCircle,
  Calendar, User, Car, Wrench, ChevronDown, ChevronUp,
  Loader2, Plus, X, Trash2, DollarSign, PlayCircle, PauseCircle,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface ChecklistTemplate {
  id: string;
  owner_id: string;
  service_type: string;
  title: string;
  items: string[];
  sort_order: number | null;
  created_at: string;
}

interface AppointmentRow {
  id: string;
  client_id: string;
  service_type: string;
  vehicle_type: string;
  appointment_date: string;
  appointment_time: string;
  estimated_value: number;
  payment_method: string;
  work_status: string;
  status: string;
  clients?: { name: string; phone: string } | null;
}

interface ChecklistProgress {
  id: string;
  appointment_id: string;
  checklist_id: string;
  completed_items: string[];
  completed_by: string | null;
  completed_at: string | null;
}

type WorkStatus = "pending" | "in_progress" | "completed";

const STATUS_CONFIG: Record<WorkStatus, { label: string; color: string; bg: string; border: string; icon: typeof Clock }> = {
  pending:     { label: "Pendente",     color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.35)", icon: Clock },
  in_progress: { label: "Em andamento", color: "#3b82f6", bg: "rgba(59,130,246,0.12)", border: "rgba(59,130,246,0.35)", icon: PlayCircle },
  completed:   { label: "Concluído",    color: "#22c55e", bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.35)",  icon: CheckCircle2 },
};

const BRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ── GlassCard ────────────────────────────────────────────────────────────────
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

function StatusBadge({ status }: { status: WorkStatus }) {
  const s = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      <s.icon className="w-3 h-3" />{s.label}
    </span>
  );
}

// ── Status changer (segmented) ───────────────────────────────────────────────
function StatusChanger({ current, onChange, disabled, isDark }: {
  current: WorkStatus; onChange: (s: WorkStatus) => void; disabled?: boolean; isDark: boolean;
}) {
  const options: WorkStatus[] = ["pending", "in_progress", "completed"];
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl"
      style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)"}` }}>
      {options.map(opt => {
        const cfg = STATUS_CONFIG[opt];
        const active = current === opt;
        return (
          <motion.button
            key={opt}
            disabled={disabled}
            onClick={(e) => { e.stopPropagation(); onChange(opt); }}
            whileHover={{ scale: disabled ? 1 : 1.04 }}
            whileTap={{ scale: disabled ? 1 : 0.96 }}
            className="relative px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer flex items-center gap-1"
            style={{
              border: "none",
              background: active ? cfg.bg : "transparent",
              color: active ? cfg.color : (isDark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.55)"),
              boxShadow: active ? `inset 0 0 0 1px ${cfg.border}` : "none",
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <cfg.icon className="w-3 h-3" />
            {cfg.label}
          </motion.button>
        );
      })}
    </div>
  );
}

// ── Template Dialog ──────────────────────────────────────────────────────────
function TemplateDialog({ open, onClose, isDark, c, template, onSubmit }: {
  open: boolean; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
  template: ChecklistTemplate | null;
  onSubmit: (data: { title: string; service_type: string; items: string[] }) => void;
}) {
  const [form, setForm] = useState(() => template
    ? { title: template.title, service_type: template.service_type, items: [...template.items] }
    : { title: "", service_type: "", items: [""] }
  );

  const inputSt: React.CSSProperties = {
    width: "100%", background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary,
    fontSize: 13, fontFamily: "'Inter',sans-serif", padding: "9px 12px", outline: "none",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted, marginBottom: 4, display: "block",
  };

  if (!open) return null;

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-40" style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
        onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div style={{
          width: "100%", maxWidth: 520, maxHeight: "80vh", overflowY: "auto",
          background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              {template ? "Editar Template" : "Novo Template"}
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label style={labelSt}>Título</label><input style={inputSt} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Ex: Lavagem Completa" /></div>
              <div><label style={labelSt}>Tipo de Serviço</label><input style={inputSt} value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))} placeholder="Ex: Lavagem" /></div>
            </div>
            <div>
              <label style={labelSt}>Itens do Checklist</label>
              <div className="space-y-2">
                {form.items.map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input style={inputSt} value={item}
                      onChange={e => {
                        const items = [...form.items];
                        items[i] = e.target.value;
                        setForm(f => ({ ...f, items }));
                      }}
                      placeholder={`Item ${i + 1}`} />
                    {form.items.length > 1 && (
                      <button onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, j) => j !== i) }))}
                        className="w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer flex-shrink-0"
                        style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                        <Trash2 className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                      </button>
                    )}
                  </div>
                ))}
                <motion.button onClick={() => setForm(f => ({ ...f, items: [...f.items, ""] }))}
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                  style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textSecondary }}>
                  <Plus className="w-3 h-3" /> Adicionar item
                </motion.button>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button
              onClick={() => {
                const items = form.items.filter(i => i.trim());
                if (!form.title || !form.service_type || items.length === 0) { toast.error("Preencha todos os campos"); return; }
                onSubmit({ title: form.title, service_type: form.service_type, items });
              }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <CheckSquare className="w-4 h-4" /> {template ? "Salvar" : "Criar Template"}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Service Card ─────────────────────────────────────────────────────────────
function AppointmentCard({ appt, checklist, progress, isDark, c, onToggle, onStatusChange, statusUpdating }: {
  appt: AppointmentRow;
  checklist: ChecklistTemplate | null;
  progress: ChecklistProgress | null;
  isDark: boolean;
  c: ReturnType<typeof useColors>;
  onToggle: (apptId: string, checklistId: string, item: string, currentItems: string[]) => void;
  onStatusChange: (apptId: string, status: WorkStatus) => void;
  statusUpdating: boolean;
}) {
  const [expanded, setExpanded] = useState(appt.work_status === "in_progress");
  const items = checklist?.items ?? [];
  const completedItems = progress?.completed_items ?? [];
  const checked = completedItems.length;
  const total = items.length;
  const progressPct = total > 0 ? (checked / total) * 100 : 0;
  const ws = (appt.work_status || "pending") as WorkStatus;

  return (
    <GlassCard isDark={isDark} style={{ padding: 18, marginBottom: 12 }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
            <Wrench className="w-5 h-5" style={{ color: c.accent }} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                {appt.clients?.name ?? "Cliente"}
              </span>
              <StatusBadge status={ws} />
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap text-xs" style={{ color: c.textMuted }}>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{appt.appointment_time?.slice(0,5)}</span>
              <span style={{ color: c.textDim }}>•</span>
              <span style={{ color: c.textSecondary }}>{appt.service_type}</span>
              <span style={{ color: c.textDim }}>•</span>
              <span className="flex items-center gap-1"><Car className="w-3 h-3" />{appt.vehicle_type}</span>
              <span style={{ color: c.textDim }}>•</span>
              <span className="flex items-center gap-1 font-semibold" style={{ color: c.accent }}>
                <DollarSign className="w-3 h-3" />{BRL(Number(appt.estimated_value || 0))}
              </span>
              <span style={{ color: c.textDim }}>•</span>
              <span>{appt.payment_method}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <StatusChanger
            current={ws}
            onChange={(s) => onStatusChange(appt.id, s)}
            disabled={statusUpdating}
            isDark={isDark}
          />
          {checklist && (
            <button onClick={() => setExpanded(!expanded)} className="text-right cursor-pointer flex items-center gap-2">
              <div>
                <div className="text-xs font-bold tabular-nums" style={{ color: c.textPrimary }}>{checked}/{total}</div>
                <div className="text-[10px]" style={{ color: c.textDim }}>itens</div>
              </div>
              {expanded ? <ChevronUp className="w-4 h-4" style={{ color: c.textMuted }} /> : <ChevronDown className="w-4 h-4" style={{ color: c.textMuted }} />}
            </button>
          )}
        </div>
      </div>

      {checklist && (
        <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }}>
          <motion.div className="h-full rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            style={{ background: progressPct === 100 ? "#22c55e" : (c.accent as string) }} />
        </div>
      )}

      <AnimatePresence>
        {expanded && checklist && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden">
            <div className="mt-4 space-y-1.5">
              {items.map((item, i) => {
                const isChecked = completedItems.includes(item);
                return (
                  <motion.div key={`${item}-${i}`}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03, duration: 0.2 }}
                    onClick={() => onToggle(appt.id, checklist.id, item, completedItems)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer"
                    style={{ background: isChecked ? (isDark ? "rgba(34,197,94,0.06)" : "rgba(21,128,61,0.04)") : "transparent" }}
                    whileHover={{ backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }}>
                    <motion.div animate={{ scale: isChecked ? [1, 1.2, 1] : 1 }} transition={{ duration: 0.2 }}>
                      {isChecked
                        ? <CheckSquare className="w-4 h-4" style={{ color: "#22c55e" }} />
                        : <Square className="w-4 h-4" style={{ color: c.textDim }} />}
                    </motion.div>
                    <span className="text-xs font-medium" style={{
                      color: isChecked ? (isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.35)") : c.textPrimary,
                      textDecoration: isChecked ? "line-through" : "none",
                    }}>
                      {item}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
        {expanded && !checklist && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="mt-3 p-3 rounded-xl text-xs"
            style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", color: c.textMuted }}>
            Nenhum template de checklist para "{appt.service_type}". Crie um na aba Templates.
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────────────────
function CardSkeleton({ isDark }: { isDark: boolean }) {
  return (
    <div className="animate-pulse rounded-2xl p-5 mb-3"
      style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"}` }}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }} />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-1/3 rounded" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }} />
          <div className="h-2 w-2/3 rounded" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }} />
        </div>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ChecklistDetailer() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"active" | "templates">("active");
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ChecklistTemplate | null>(null);

  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD local

  // ── Templates ──────────────────────────────────────────────────────────
  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ["service_checklists", user?.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("service_checklists")
        .select("*")
        .eq("owner_id", user!.id)
        .order("sort_order", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as ChecklistTemplate[];
    },
    enabled: !!user?.id,
  });

  // ── Today's appointments ───────────────────────────────────────────────
  const { data: appointments = [], isLoading: apptsLoading } = useQuery({
    queryKey: ["checklist_appointments", user?.id, today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("id, client_id, service_type, vehicle_type, appointment_date, appointment_time, estimated_value, payment_method, work_status, status, clients(name, phone)")
        .eq("owner_id", user!.id)
        .eq("appointment_date", today)
        .order("appointment_time", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as AppointmentRow[];
    },
    enabled: !!user?.id,
  });

  // ── Progress ───────────────────────────────────────────────────────────
  const apptIds = useMemo(() => appointments.map(a => a.id), [appointments]);
  const { data: progressList = [] } = useQuery({
    queryKey: ["checklist_progress", apptIds],
    queryFn: async () => {
      if (apptIds.length === 0) return [];
      const { data, error } = await (supabase as any)
        .from("service_checklist_progress")
        .select("*")
        .in("appointment_id", apptIds);
      if (error) throw error;
      return (data ?? []) as ChecklistProgress[];
    },
    enabled: apptIds.length > 0,
  });

  // ── Realtime subscriptions ─────────────────────────────────────────────
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel("checklist-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => {
        queryClient.invalidateQueries({ queryKey: ["checklist_appointments"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "service_checklist_progress" }, () => {
        queryClient.invalidateQueries({ queryKey: ["checklist_progress"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "service_checklists" }, () => {
        queryClient.invalidateQueries({ queryKey: ["service_checklists"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, queryClient]);

  // ── Mutations ──────────────────────────────────────────────────────────
  const templateMutation = useMutation({
    mutationFn: async (data: { title: string; service_type: string; items: string[] }) => {
      if (editingTemplate) {
        const { error } = await (supabase as any).from("service_checklists")
          .update({ title: data.title, service_type: data.service_type, items: data.items })
          .eq("id", editingTemplate.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("service_checklists")
          .insert({ owner_id: user!.id, title: data.title, service_type: data.service_type, items: data.items });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service_checklists"] });
      setShowTemplateDialog(false);
      setEditingTemplate(null);
      toast.success(editingTemplate ? "Template atualizado" : "Template criado");
    },
    onError: () => toast.error("Erro ao salvar template"),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("service_checklists").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["service_checklists"] });
      toast.success("Template excluído");
    },
    onError: () => toast.error("Erro ao excluir template"),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ apptId, status }: { apptId: string; status: WorkStatus }) => {
      const { error } = await supabase.from("appointments")
        .update({ work_status: status } as any)
        .eq("id", apptId);
      if (error) throw error;
    },
    onMutate: async ({ apptId, status }) => {
      await queryClient.cancelQueries({ queryKey: ["checklist_appointments"] });
      const prev = queryClient.getQueryData<AppointmentRow[]>(["checklist_appointments", user?.id, today]);
      queryClient.setQueryData<AppointmentRow[]>(["checklist_appointments", user?.id, today],
        old => (old ?? []).map(a => a.id === apptId ? { ...a, work_status: status } : a));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["checklist_appointments", user?.id, today], ctx.prev);
      toast.error("Erro ao atualizar status");
    },
    onSuccess: () => toast.success("Status atualizado"),
  });

  const toggleItemMutation = useMutation({
    mutationFn: async ({ apptId, checklistId, item, currentItems }: {
      apptId: string; checklistId: string; item: string; currentItems: string[];
    }) => {
      const isCompleted = currentItems.includes(item);
      const newItems = isCompleted
        ? currentItems.filter(i => i !== item)
        : [...currentItems, item];

      const existing = progressList.find(p => p.appointment_id === apptId && p.checklist_id === checklistId);
      if (existing) {
        const { error } = await (supabase as any).from("service_checklist_progress")
          .update({ completed_items: newItems, completed_by: user!.id, completed_at: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("service_checklist_progress")
          .insert({ owner_id: user!.id, appointment_id: apptId, checklist_id: checklistId, completed_items: newItems, completed_by: user!.id, completed_at: new Date().toISOString() });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["checklist_progress"] }),
    onError: () => toast.error("Erro ao atualizar checklist"),
  });

  // ── Derived ────────────────────────────────────────────────────────────
  const getChecklistForType = (serviceType: string) =>
    templates.find(t => t.service_type.toLowerCase() === serviceType.toLowerCase()) ?? null;
  const getProgress = (apptId: string, checklistId: string) =>
    progressList.find(p => p.appointment_id === apptId && p.checklist_id === checklistId) ?? null;

  const total = appointments.length;
  const completed = appointments.filter(a => a.work_status === "completed").length;
  const inProgress = appointments.filter(a => a.work_status === "in_progress").length;
  const pending = appointments.filter(a => (a.work_status ?? "pending") === "pending").length;

  const kpis = [
    { label: "Agendamentos", value: total,      sub: "hoje",        icon: Calendar,    accent: true },
    { label: "Concluídos",   value: completed,  sub: "finalizados", icon: CheckCircle2, color: "#22c55e" },
    { label: "Em andamento", value: inProgress, sub: "em execução", icon: PlayCircle,   color: "#3b82f6" },
    { label: "Pendentes",    value: pending,    sub: "aguardando",  icon: Clock,        color: "#f59e0b" },
  ];

  const TABS = [
    { key: "active" as const, label: "Serviços do Dia" },
    { key: "templates" as const, label: "Templates" },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } } };

  const isLoading = tab === "active" ? apptsLoading : templatesLoading;

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-4 sm:px-6 py-6 space-y-5">

      {/* KPI Cards */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((k) => (
          <motion.div key={k.label} variants={itemAnim}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ background: c.cardBg, border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: 18 }}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                  <k.icon className="w-5 h-5" style={{ color: k.color ?? c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black tabular-nums" style={{ fontFamily: "'Space Grotesk',sans-serif", color: k.accent ? c.accent : (k.color ?? c.textPrimary), letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Tabs */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1 p-1 rounded-xl mb-2"
            style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
            {TABS.map(t => (
              <motion.button key={t.key} onClick={() => setTab(t.key)}
                className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ border: "none", background: "none" }}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                {tab === t.key && (
                  <motion.div layoutId="ck-pill" className="absolute inset-0 rounded-lg"
                    style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
                )}
                <span className="relative z-10" style={{ color: tab === t.key ? "#040404" : c.textSecondary }}>{t.label}</span>
              </motion.button>
            ))}
          </div>
          {tab === "active" && (
            <p className="text-xs" style={{ color: c.textMuted }}>
              {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </p>
          )}
        </div>
        {tab === "templates" && (
          <motion.button onClick={() => { setEditingTemplate(null); setShowTemplateDialog(true); }}
            whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: c.accent, color: "#040404", border: "none" }}>
            <Plus className="w-3.5 h-3.5" /> Novo Template
          </motion.button>
        )}
      </motion.div>

      {/* Content */}
      <motion.div variants={up}>
        {isLoading ? (
          <div>
            {[0,1,2].map(i => <CardSkeleton key={i} isDark={c.isDark} />)}
          </div>
        ) : tab === "active" ? (
          <div>
            {appointments.length === 0 ? (
              <GlassCard isDark={c.isDark} style={{ padding: 48 }}>
                <div className="flex flex-col items-center justify-center gap-3">
                  <CheckSquare className="w-10 h-10" style={{ color: c.textDim }} />
                  <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum agendamento para hoje</p>
                </div>
              </GlassCard>
            ) : (
              appointments.map((appt, i) => {
                const checklist = getChecklistForType(appt.service_type);
                const progress = checklist ? getProgress(appt.id, checklist.id) : null;
                return (
                  <motion.div key={appt.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 + i * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                    <AppointmentCard
                      appt={appt} checklist={checklist} progress={progress}
                      isDark={c.isDark} c={c}
                      onToggle={(aId, cId, item, items) => toggleItemMutation.mutate({ apptId: aId, checklistId: cId, item, currentItems: items })}
                      onStatusChange={(aId, s) => statusMutation.mutate({ apptId: aId, status: s })}
                      statusUpdating={statusMutation.isPending}
                    />
                  </motion.div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {templates.length === 0 ? (
              <GlassCard isDark={c.isDark} style={{ padding: 48 }}>
                <div className="flex flex-col items-center justify-center gap-3">
                  <CheckSquare className="w-10 h-10" style={{ color: c.textDim }} />
                  <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum template criado</p>
                </div>
              </GlassCard>
            ) : (
              templates.map((tpl, i) => (
                <motion.div key={tpl.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 + i * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                  <GlassCard isDark={c.isDark} style={{ padding: 18 }}>
                    <div className="flex items-center justify-between mb-3 gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                          <CheckSquare className="w-5 h-5" style={{ color: c.accent }} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{tpl.title}</p>
                          <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{tpl.service_type} • {tpl.items.length} itens</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={() => { setEditingTemplate(tpl); setShowTemplateDialog(true); }}
                          className="text-xs font-semibold cursor-pointer px-3 py-1.5 rounded-lg"
                          style={{ color: c.accent, background: c.accentDim, border: `1px solid ${c.accentBorder}` }}>
                          Editar
                        </motion.button>
                        <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                          onClick={() => { if (confirm("Excluir este template?")) deleteTemplateMutation.mutate(tpl.id); }}
                          className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                          style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                          <Trash2 className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                        </motion.button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.items.map((item, j) => (
                        <span key={j} className="text-xs px-2 py-1 rounded-lg"
                          style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textSecondary }}>
                          {item}
                        </span>
                      ))}
                    </div>
                  </GlassCard>
                </motion.div>
              ))
            )}
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {showTemplateDialog && (
          <TemplateDialog open={showTemplateDialog} onClose={() => { setShowTemplateDialog(false); setEditingTemplate(null); }}
            isDark={c.isDark} c={c} template={editingTemplate}
            onSubmit={data => templateMutation.mutate(data)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
