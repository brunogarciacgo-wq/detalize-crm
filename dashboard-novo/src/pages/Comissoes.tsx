import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign, Percent, Clock, CheckCircle2, Search,
  Plus, TrendingUp, Filter, X, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface CommissionRule {
  id: string;
  owner_id: string;
  employee_id: string | null;
  service_type: string | null;
  commission_type: string;
  commission_value: number;
  is_active: boolean;
  created_at: string;
  profiles?: { nome: string } | null;
}

interface Commission {
  id: string;
  owner_id: string;
  employee_id: string;
  service_id: string | null;
  rule_id: string | null;
  amount: number;
  status: string;
  paid_at: string | null;
  created_at: string;
  profiles?: { nome: string } | null;
  services?: { service_type: string; value: number; service_date: string } | null;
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

function PaymentStatusBadge({ status, isDark }: { status: string; isDark: boolean }) {
  const isPaid = status === "paid";
  const map = {
    paid:    { dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)", label: "Pago", icon: CheckCircle2 },
    pending: { dc: "rgba(255,255,255,0.45)", db: "rgba(255,255,255,0.05)", lc: "rgba(20,20,20,0.45)", lb: "rgba(0,0,0,0.04)", label: "Pendente", icon: Clock },
  };
  const s = isPaid ? map.paid : map.pending;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      <s.icon className="w-3 h-3 flex-shrink-0" />{s.label}
    </span>
  );
}

// ── Add Rule Dialog ─────────────────────────────────────────────────────────
function RuleDialog({ open, onClose, isDark, c, onSubmit }: {
  open: boolean; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
  onSubmit: (data: { service_type: string; commission_type: string; commission_value: number }) => void;
}) {
  const [form, setForm] = useState({ service_type: "", commission_type: "percentage", commission_value: "" });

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
          width: "100%", maxWidth: 440, background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Nova Regra de Comissao</h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div><label style={labelSt}>Tipo de Servico</label><input style={inputSt} value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))} placeholder="Ex: Vitrificacao, Polimento..." /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}>Tipo</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.commission_type} onChange={e => setForm(f => ({ ...f, commission_type: e.target.value }))}>
                  <option value="percentage">Percentual (%)</option>
                  <option value="fixed">Valor Fixo (R$)</option>
                </select>
              </div>
              <div><label style={labelSt}>Valor</label><input type="number" step="0.01" style={inputSt} value={form.commission_value} onChange={e => setForm(f => ({ ...f, commission_value: e.target.value }))} placeholder={form.commission_type === "percentage" ? "35" : "60"} /></div>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button
              onClick={() => {
                if (!form.service_type || !form.commission_value) { toast.error("Preencha todos os campos"); return; }
                onSubmit({ service_type: form.service_type, commission_type: form.commission_type, commission_value: parseFloat(form.commission_value) });
              }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-4 h-4" /> Criar Regra
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Comissoes() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"rules" | "history">("rules");
  const [search, setSearch] = useState("");
  const [showRuleDialog, setShowRuleDialog] = useState(false);

  // ── Fetch commission rules ──────────────────────────────────────────────
  const { data: rules = [], isLoading: rulesLoading } = useQuery({
    queryKey: ["commission_rules", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("commission_rules")
        .select("*, profiles:employee_id(nome)")
        .eq("owner_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as CommissionRule[];
    },
    enabled: !!user?.id,
  });

  // ── Fetch commissions (payment history) ─────────────────────────────────
  const { data: commissions = [], isLoading: commissionsLoading } = useQuery({
    queryKey: ["commissions", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("commissions")
        .select("*, profiles:employee_id(nome), services(service_type, value, service_date)")
        .eq("owner_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Commission[];
    },
    enabled: !!user?.id,
  });

  // ── Create rule mutation ────────────────────────────────────────────────
  const createRuleMutation = useMutation({
    mutationFn: async (data: { service_type: string; commission_type: string; commission_value: number }) => {
      const { error } = await supabase.from("commission_rules").insert({
        owner_id: user!.id,
        service_type: data.service_type,
        commission_type: data.commission_type,
        commission_value: data.commission_value,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commission_rules"] });
      setShowRuleDialog(false);
      toast.success("Regra criada com sucesso");
    },
    onError: () => toast.error("Erro ao criar regra"),
  });

  // ── Toggle rule active mutation ─────────────────────────────────────────
  const toggleRuleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("commission_rules").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commission_rules"] });
      toast.success("Regra atualizada");
    },
    onError: () => toast.error("Erro ao atualizar regra"),
  });

  // ── Derived data ────────────────────────────────────────────────────────
  const filteredCommissions = commissions.filter(p =>
    (p.profiles?.nome ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (p.services?.service_type ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalPaid = commissions.filter(p => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const totalPending = commissions.filter(p => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const maxCommission = commissions.length > 0 ? Math.max(...commissions.map(p => p.amount)) : 0;

  const kpis = [
    { label: "Pago no mes",     value: `R$ ${totalPaid.toLocaleString("pt-BR")}`,    sub: "comissoes pagas",     icon: DollarSign },
    { label: "Pendente",        value: `R$ ${totalPending.toLocaleString("pt-BR")}`,  sub: "aguardando pagamento", icon: Clock },
    { label: "Maior comissao",  value: `R$ ${maxCommission.toLocaleString("pt-BR")}`, sub: "individual",          icon: TrendingUp },
    { label: "Regras ativas",   value: rules.filter(r => r.is_active).length,          sub: "configuradas",        icon: Percent },
  ];

  const TABS = [
    { key: "rules" as const, label: "Regras de Comissao" },
    { key: "history" as const, label: "Historico de Pagamentos" },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const isLoading = tab === "rules" ? rulesLoading : commissionsLoading;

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

      {/* Tabs + filters */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
          {TABS.map(t => (
            <motion.button key={t.key} onClick={() => setTab(t.key)}
              className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ border: "none", background: "none" }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
              {tab === t.key && (
                <motion.div layoutId="com-pill" className="absolute inset-0 rounded-lg"
                  style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <span className="relative z-10" style={{ color: tab === t.key ? "#040404" : c.textSecondary }}>{t.label}</span>
            </motion.button>
          ))}
        </div>

        {tab === "history" && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
              <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..."
                style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 160 }}
                className="placeholder:text-gray-500" />
            </div>
          </div>
        )}
      </motion.div>

      {/* Content */}
      <motion.div variants={up}>
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: c.textMuted }} />
          </div>
        ) : tab === "rules" ? (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Regras de Comissao</h3>
                <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{rules.length} regras configuradas</p>
              </div>
              <motion.button onClick={() => setShowRuleDialog(true)}
                whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                style={{ background: c.accent, color: "#040404", border: "none" }}>
                <Plus className="w-3.5 h-3.5" /> Nova regra
              </motion.button>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-3">Servico</div>
              <div className="col-span-2">Funcionario</div>
              <div className="col-span-2">Tipo</div>
              <div className="col-span-2">Valor</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-2 text-right">Acao</div>
            </div>

            {rules.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <Percent className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhuma regra configurada</p>
              </div>
            ) : (
              rules.map((r, i) => (
                <motion.div key={r.id}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                  style={{ borderBottom: i < rules.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}>
                  <div className="col-span-3 flex items-center">
                    <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{r.service_type ?? "Todos"}</span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>{r.profiles?.nome ?? "Todos"}</span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{ background: c.isDark ? "rgba(255,240,0,0.08)" : "rgba(200,170,0,0.08)", color: c.accent }}>
                      {r.commission_type === "percentage" ? <Percent className="w-2.5 h-2.5" /> : <DollarSign className="w-2.5 h-2.5" />}
                      {r.commission_type === "percentage" ? "Percentual" : "Fixo"}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                      {r.commission_type === "percentage" ? `${r.commission_value}%` : `R$ ${r.commission_value}`}
                    </span>
                  </div>
                  <div className="col-span-1 flex items-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        background: r.is_active ? (c.isDark ? "rgba(34,197,94,0.12)" : "rgba(21,128,61,0.1)") : (c.isDark ? "rgba(248,113,113,0.1)" : "rgba(192,57,43,0.08)"),
                        color: r.is_active ? (c.isDark ? "#22c55e" : "#15803d") : (c.isDark ? "#f87171" : "#c0392b"),
                      }}>
                      {r.is_active ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                      onClick={() => toggleRuleMutation.mutate({ id: r.id, is_active: !r.is_active })}
                      className="text-xs font-semibold cursor-pointer" style={{ color: c.textMuted, background: "none", border: "none" }}>
                      {r.is_active ? "Desativar" : "Ativar"}
                    </motion.button>
                  </div>
                </motion.div>
              ))
            )}
          </GlassCard>
        ) : (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-5">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Historico de Pagamentos</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{filteredCommissions.length} registros</p>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-2">Data</div>
              <div className="col-span-2">Profissional</div>
              <div className="col-span-3">Servico</div>
              <div className="col-span-2 text-right">Valor Bruto</div>
              <div className="col-span-2 text-right">Comissao</div>
              <div className="col-span-1 text-right">Status</div>
            </div>

            {filteredCommissions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <DollarSign className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum registro encontrado</p>
              </div>
            ) : (
              filteredCommissions.map((p, i) => (
                <motion.div key={p.id}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                  style={{ borderBottom: i < filteredCommissions.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                  whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>
                      {p.services?.service_date
                        ? new Date(p.services.service_date).toLocaleDateString("pt-BR")
                        : new Date(p.created_at).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                      style={{ background: c.avatarBg, color: c.accent }}>
                      {(p.profiles?.nome ?? "?")[0]}
                    </div>
                    <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>
                      {p.profiles?.nome ?? "—"}
                    </span>
                  </div>
                  <div className="col-span-3 flex items-center">
                    <span className="text-xs truncate" style={{ color: c.textSecondary }}>
                      {p.services?.service_type ?? "—"}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <span className="text-xs" style={{ color: c.textSecondary }}>
                      {p.services?.value ? `R$ ${p.services.value.toLocaleString("pt-BR")}` : "—"}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                      R$ {p.amount.toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <div className="col-span-1 flex items-center justify-end">
                    <PaymentStatusBadge status={p.status} isDark={c.isDark} />
                  </div>
                </motion.div>
              ))
            )}
          </GlassCard>
        )}
      </motion.div>

      {/* Rule Dialog */}
      <AnimatePresence>
        {showRuleDialog && (
          <RuleDialog open={showRuleDialog} onClose={() => setShowRuleDialog(false)}
            isDark={c.isDark} c={c} onSubmit={data => createRuleMutation.mutate(data)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
