import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText, DollarSign, Clock, XCircle, Plus, Search, X, Settings,
  CheckCircle2, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────────────
interface Invoice {
  id: string;
  tenant_id: string | null;
  subscription_id: string | null;
  amount: number;
  currency: string | null;
  status: string;
  due_date: string | null;
  paid_at: string | null;
  external_id: string | null;
  invoice_url: string | null;
  billing_type: string | null;
  description: string | null;
  created_at: string;
}

interface CompanySettings {
  id: string;
  company_name: string;
  cnpj: string | null;
  address: string | null;
  phone: string | null;
}

interface Client {
  id: string;
  name: string;
  phone: string;
}

// ── Helpers ─────────────────────────────────────────────────────────────────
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

function StatusBadge({ status, isDark }: { status: string; isDark: boolean }) {
  const map: Record<string, { label: string; dc: string; db: string; lc: string; lb: string }> = {
    paid:      { label: "Emitida",   dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    pending:   { label: "Pendente",  dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#b45309", lb: "rgba(180,83,9,0.1)" },
    cancelled: { label: "Cancelada", dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
    overdue:   { label: "Vencida",   dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
  };
  const s = map[status] ?? map.pending;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: isDark ? s.dc : s.lc }} />
      {s.label}
    </span>
  );
}

// ── Emit Dialog ─────────────────────────────────────────────────────────────
function EmitDialog({ open, onClose, isDark, c, clients, companySettings, onSubmit }: {
  open: boolean; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
  clients: Client[]; companySettings: CompanySettings | null;
  onSubmit: (data: { description: string; amount: number; billing_type: string }) => void;
}) {
  const [form, setForm] = useState({ client_id: "", description: "", amount: "", billing_type: "nf-e" });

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
          width: "100%", maxWidth: 520,
          background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              Emitir NF-e
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}>Cliente</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                  <option value="">Selecione...</option>
                  {clients.map(cl => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                </select>
              </div>
              <div><label style={labelSt}>Valor (R$)</label><input type="number" step="0.01" style={inputSt} value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0,00" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>CNPJ Emitente</label><input style={inputSt} value={companySettings?.cnpj ?? ""} readOnly /></div>
              <div>
                <label style={labelSt}>Tipo</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.billing_type} onChange={e => setForm(f => ({ ...f, billing_type: e.target.value }))}>
                  <option value="nf-e">NF-e</option>
                  <option value="nfs-e">NFS-e</option>
                  <option value="recibo">Recibo</option>
                </select>
              </div>
            </div>
            <div><label style={labelSt}>Descricao do servico</label><input style={inputSt} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Descricao detalhada para NF..." /></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button
              onClick={() => {
                if (!form.description || !form.amount) { toast.error("Preencha descricao e valor"); return; }
                onSubmit({ description: form.description, amount: parseFloat(form.amount), billing_type: form.billing_type });
              }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <FileText className="w-4 h-4" /> Emitir NF-e
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function NotaFiscal() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | string>("all");
  const [showEmit, setShowEmit] = useState(false);

  // ── Fetch invoices ──────────────────────────────────────────────────────
  const { data: invoices = [], isLoading: invoicesLoading } = useQuery({
    queryKey: ["invoices", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Invoice[];
    },
    enabled: !!user?.id,
  });

  // ── Fetch clients (for emit dialog) ─────────────────────────────────────
  const { data: clients = [] } = useQuery({
    queryKey: ["clients_for_nf", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, phone")
        .eq("owner_id", user!.id)
        .order("name");
      if (error) throw error;
      return (data ?? []) as Client[];
    },
    enabled: !!user?.id,
  });

  // ── Fetch company settings ──────────────────────────────────────────────
  const { data: companySettings } = useQuery({
    queryKey: ["company_settings", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("id, company_name, cnpj, address, phone")
        .eq("owner_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data as CompanySettings | null;
    },
    enabled: !!user?.id,
  });

  // ── Create invoice mutation ─────────────────────────────────────────────
  const createInvoiceMutation = useMutation({
    mutationFn: async (data: { description: string; amount: number; billing_type: string }) => {
      // Try edge function first, fallback to direct insert
      try {
        const { data: result, error } = await supabase.functions.invoke("nota-fiscal", {
          body: { description: data.description, amount: data.amount, billing_type: data.billing_type },
        });
        if (error) throw error;
        return result;
      } catch {
        // Fallback: direct insert
        const { error } = await supabase.from("invoices").insert({
          amount: data.amount,
          description: data.description,
          billing_type: data.billing_type,
          status: "pending",
          currency: "BRL",
          due_date: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      setShowEmit(false);
      toast.success("NF-e registrada com sucesso");
    },
    onError: () => toast.error("Erro ao emitir NF-e"),
  });

  // ── Filtered data ───────────────────────────────────────────────────────
  const filtered = invoices.filter(nf => {
    const matchSearch = (nf.description ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (nf.external_id ?? "").includes(search);
    const matchStatus = filterStatus === "all" || nf.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const paidCount = invoices.filter(n => n.status === "paid").length;
  const valorTotal = invoices.filter(n => n.status === "paid").reduce((s, n) => s + n.amount, 0);
  const pendingCount = invoices.filter(n => n.status === "pending").length;
  const cancelledCount = invoices.filter(n => n.status === "cancelled").length;

  const kpis = [
    { label: "NFs Emitidas", value: String(paidCount), sub: "pagas", icon: CheckCircle2 },
    { label: "Valor Faturado", value: `R$ ${valorTotal.toLocaleString("pt-BR")}`, sub: "total emitido", icon: DollarSign },
    { label: "Pendentes", value: String(pendingCount), sub: "aguardando", icon: Clock },
    { label: "Canceladas", value: String(cancelledCount), sub: "total", icon: XCircle },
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

      {/* Search + Filters + Emit */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
            <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar NF ou descricao..."
              style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 180 }}
              className="placeholder:text-gray-500" />
          </div>
          <div className="flex items-center gap-1">
            {(["all", "paid", "pending", "cancelled"] as const).map(s => (
              <button key={s} onClick={() => setFilterStatus(s)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                style={{
                  background: filterStatus === s ? c.accentDim : "transparent",
                  color: filterStatus === s ? c.accent : c.textMuted,
                  border: `1px solid ${filterStatus === s ? c.accentBorder : "transparent"}`,
                }}>
                {s === "all" ? "Todas" : s === "paid" ? "Emitidas" : s === "pending" ? "Pendentes" : "Canceladas"}
              </button>
            ))}
          </div>
        </div>
        <motion.button onClick={() => setShowEmit(true)} whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Plus className="w-3.5 h-3.5" /> Emitir NF-e
        </motion.button>
      </motion.div>

      {/* Table */}
      <motion.div variants={up}>
        {invoicesLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: c.textMuted }} />
          </div>
        ) : (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-4">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Notas Fiscais</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{filtered.length} nota{filtered.length !== 1 ? "s" : ""}</p>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-2">ID</div>
              <div className="col-span-2">Data</div>
              <div className="col-span-3">Descricao</div>
              <div className="col-span-1">Tipo</div>
              <div className="col-span-2 text-right">Valor</div>
              <div className="col-span-2 text-right">Status</div>
            </div>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <FileText className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhuma nota fiscal encontrada</p>
              </div>
            ) : (
              filtered.map((nf, i) => (
                <motion.div key={nf.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer"
                  style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                  whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs font-bold font-mono" style={{ color: c.accent }}>
                      {nf.external_id ?? nf.id.slice(0, 8)}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>
                      {new Date(nf.created_at).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                  <div className="col-span-3 flex items-center">
                    <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>
                      {nf.description ?? "—"}
                    </span>
                  </div>
                  <div className="col-span-1 flex items-center">
                    <span className="text-xs" style={{ color: c.textMuted }}>
                      {(nf.billing_type ?? "nf-e").toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                      R$ {nf.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <StatusBadge status={nf.status} isDark={c.isDark} />
                  </div>
                </motion.div>
              ))
            )}
          </GlassCard>
        )}
      </motion.div>

      {/* Fiscal Config Card */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "20px" }}>
          <div className="flex items-center gap-2 mb-3">
            <Settings className="w-4 h-4" style={{ color: c.accent }} />
            <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Configuracao Fiscal</h3>
          </div>
          {companySettings ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "CNPJ", value: companySettings.cnpj ?? "Nao configurado" },
                { label: "Razao Social", value: companySettings.company_name },
                { label: "Telefone", value: companySettings.phone ?? "—" },
                { label: "Endereco", value: companySettings.address ?? "—" },
              ].map(f => (
                <div key={f.label}>
                  <div className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: c.textDim }}>{f.label}</div>
                  <div className="text-sm font-medium" style={{ color: c.textPrimary }}>{f.value}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs" style={{ color: c.textMuted }}>Configuracao fiscal nao encontrada. Configure em Ajustes.</p>
          )}
        </GlassCard>
      </motion.div>

      {/* Emit Dialog */}
      <AnimatePresence>
        {showEmit && (
          <EmitDialog open={showEmit} onClose={() => setShowEmit(false)} isDark={c.isDark} c={c}
            clients={clients} companySettings={companySettings ?? null}
            onSubmit={data => createInvoiceMutation.mutate(data)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
