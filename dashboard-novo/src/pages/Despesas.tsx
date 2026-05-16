import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { TrendingDown, ShoppingBag, Home, Users, Wrench, Megaphone, Plus, X, Pencil, Trash2, Loader2 } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const catIcons: Record<string, any> = { Produtos: ShoppingBag, Aluguel: Home, Funcionários: Users, Equipamentos: Wrench, Marketing: Megaphone };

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

function fmtBRL(v: number) { return `R$ ${v.toLocaleString("pt-BR")}`; }
function fmtDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

// ── Types ───────────────────────────────────────────────────────────────────
interface ExpenseRow {
  id: string;
  categoria: string;
  descricao: string;
  valor: number;
  data: string;
  tipo_despesa: string;
  forma_pagamento: string;
  status: string;
  owner_id: string;
}

interface ExpenseForm {
  categoria: string;
  descricao: string;
  valor: string;
  data: string;
  tipo_despesa: string;
  forma_pagamento: string;
}

const EMPTY_FORM: ExpenseForm = { categoria: "", descricao: "", valor: "", data: new Date().toISOString().split("T")[0], tipo_despesa: "fixa", forma_pagamento: "pix" };

// ── Add/Edit Dialog ─────────────────────────────────────────────────────────
function ExpenseDialog({ open, onClose, onSave, editing, categories, isDark, c, saving }: {
  open: boolean; onClose: () => void; onSave: (form: ExpenseForm) => void;
  editing: ExpenseRow | null; categories: string[];
  isDark: boolean; c: ReturnType<typeof useColors>; saving: boolean;
}) {
  const [form, setForm] = useState<ExpenseForm>(EMPTY_FORM);

  useEffect(() => {
    if (editing) {
      setForm({
        categoria: editing.categoria,
        descricao: editing.descricao,
        valor: String(editing.valor),
        data: editing.data,
        tipo_despesa: editing.tipo_despesa,
        forma_pagamento: editing.forma_pagamento,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [editing, open]);

  const inputSt: React.CSSProperties = {
    width: "100%", background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
    border: `1px solid ${c.inputBorder}`, borderRadius: 10, color: c.textPrimary as string,
    fontSize: 13, fontFamily: "'Inter',sans-serif", padding: "9px 12px", outline: "none",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted as string, marginBottom: 4, display: "block",
  };

  const handleSubmit = () => {
    if (!form.categoria || !form.descricao || !form.valor) {
      toast.error("Preencha todos os campos obrigatorios");
      return;
    }
    onSave(form);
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
          width: "100%", maxWidth: 480,
          background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary as string }}>
              {editing ? "Editar Despesa" : "Nova Despesa"}
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted as string }} />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label style={labelSt}>Categoria</label>
              <select style={{ ...inputSt, cursor: "pointer" }} value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))}>
                <option value="">Selecione...</option>
                {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div><label style={labelSt}>Descricao</label><input style={inputSt} value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Descricao da despesa" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Valor (R$)</label><input type="number" step="0.01" style={inputSt} value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} placeholder="0,00" /></div>
              <div><label style={labelSt}>Data</label><input type="date" style={inputSt} value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}>Tipo</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.tipo_despesa} onChange={e => setForm(f => ({ ...f, tipo_despesa: e.target.value }))}>
                  <option value="fixa">Fixa</option>
                  <option value="variavel">Variavel</option>
                </select>
              </div>
              <div>
                <label style={labelSt}>Pagamento</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.forma_pagamento} onChange={e => setForm(f => ({ ...f, forma_pagamento: e.target.value }))}>
                  <option value="pix">PIX</option>
                  <option value="card">Cartao</option>
                  <option value="dinheiro">Dinheiro</option>
                  <option value="boleto">Boleto</option>
                </select>
              </div>
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary as string }}>
              Cancelar
            </button>
            <motion.button onClick={handleSubmit} disabled={saving} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent as string, color: "#040404", border: "none", opacity: saving ? 0.6 : 1 }}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {editing ? "Salvar" : "Adicionar"}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Despesas() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);

  const ownerId = user?.id;

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data: rawExpenses = [], isLoading: loadingExpenses } = useQuery({
    queryKey: ["expenses", ownerId],
    queryFn: async () => {
      if (!ownerId) return [];
      const { data, error } = await supabase.from("expenses")
        .select("id, categoria, descricao, valor, data, tipo_despesa, forma_pagamento, status, owner_id")
        .eq("owner_id", ownerId)
        .order("data", { ascending: false });
      if (error) { toast.error("Erro ao carregar despesas"); throw error; }
      return (data || []) as ExpenseRow[];
    },
    enabled: !!ownerId,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["expense_categories", ownerId],
    queryFn: async () => {
      if (!ownerId) return [];
      const { data, error } = await supabase.from("expense_categories")
        .select("name")
        .eq("owner_id", ownerId)
        .order("name");
      if (error) { toast.error("Erro ao carregar categorias"); throw error; }
      return (data || []).map((d: any) => d.name as string);
    },
    enabled: !!ownerId,
  });

  // ── Mutations ────────────────────────────────────────────────────────────
  const addMutation = useMutation({
    mutationFn: async (form: ExpenseForm) => {
      const { error } = await supabase.from("expenses").insert({
        owner_id: ownerId!,
        categoria: form.categoria,
        descricao: form.descricao,
        valor: parseFloat(form.valor),
        data: form.data,
        tipo_despesa: form.tipo_despesa,
        forma_pagamento: form.forma_pagamento,
        status: "pago",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses", ownerId] });
      toast.success("Despesa adicionada");
      setShowDialog(false);
    },
    onError: () => toast.error("Erro ao adicionar despesa"),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, form }: { id: string; form: ExpenseForm }) => {
      const { error } = await supabase.from("expenses").update({
        categoria: form.categoria,
        descricao: form.descricao,
        valor: parseFloat(form.valor),
        data: form.data,
        tipo_despesa: form.tipo_despesa,
        forma_pagamento: form.forma_pagamento,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses", ownerId] });
      toast.success("Despesa atualizada");
      setShowDialog(false);
      setEditing(null);
    },
    onError: () => toast.error("Erro ao atualizar despesa"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["expenses", ownerId] });
      toast.success("Despesa removida");
    },
    onError: () => toast.error("Erro ao remover despesa"),
  });

  // ── Derived data ─────────────────────────────────────────────────────────
  const now = new Date();
  const cm = now.getMonth(), cy = now.getFullYear();
  const monthStart = new Date(cy, cm, 1).toISOString().split("T")[0];
  const prevStart  = new Date(cy, cm - 1, 1).toISOString().split("T")[0];
  const prevEnd    = new Date(cy, cm, 0).toISOString().split("T")[0];
  const weekAgo    = new Date(now.getTime() - 7 * 86400000).toISOString().split("T")[0];

  const monthExp = rawExpenses.filter(e => e.data >= monthStart);
  const prevExp  = rawExpenses.filter(e => e.data >= prevStart && e.data <= prevEnd);
  const weekExp  = rawExpenses.filter(e => e.data >= weekAgo);

  const monthTotal = monthExp.reduce((s, e) => s + (e.valor || 0), 0);
  const prevTotal  = prevExp.reduce((s, e) => s + (e.valor || 0), 0);
  const weekTotal  = weekExp.reduce((s, e) => s + (e.valor || 0), 0);

  const cats: Record<string, number> = {};
  monthExp.forEach(e => { cats[e.categoria] = (cats[e.categoria] || 0) + (e.valor || 0); });
  const sortedCats = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const topCat = sortedCats[0] ?? ["--", 0];
  const vsLastMonth = prevTotal > 0 ? Math.round(((monthTotal - prevTotal) / prevTotal) * 100) : 0;

  const categoryData = sortedCats.map(([name, value]) => ({ name, value }));
  const total = categoryData.reduce((s, x) => s + x.value, 0);

  const expenses = rawExpenses.slice(0, 20);

  const monthlyChart = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(cy, cm - (7 - i), 1);
    const s = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
    const tot = rawExpenses.filter(x => x.data >= s && x.data <= e).reduce((sum, x) => sum + (x.valor || 0), 0);
    return { month: MONTHS_PT[d.getMonth()], despesas: tot };
  });

  // Average daily for month
  const daysInMonth = new Date(cy, cm + 1, 0).getDate();
  const daysPassed = Math.min(now.getDate(), daysInMonth);
  const avgDaily = daysPassed > 0 ? Math.round(monthTotal / daysPassed) : 0;

  const loading = loadingExpenses;

  const kpis = [
    { label: "Total do Mes",    value: loading ? "..." : fmtBRL(monthTotal),       sub: now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) },
    { label: "Esta Semana",     value: loading ? "..." : fmtBRL(weekTotal),        sub: "ultimos 7 dias" },
    { label: "Maior Gasto",     value: loading ? "..." : topCat[0],                sub: loading ? "--" : fmtBRL(topCat[1] as number) },
    { label: "vs Mes Anterior", value: loading ? "..." : `${vsLastMonth > 0 ? "+" : ""}${vsLastMonth}%`, sub: "variacao" },
  ];

  const handleSave = (form: ExpenseForm) => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, form });
    } else {
      addMutation.mutate(form);
    }
  };

  const handleEdit = (e: ExpenseRow) => {
    setEditing(e);
    setShowDialog(true);
  };

  const handleDelete = (id: string) => {
    if (confirm("Remover esta despesa?")) {
      deleteMutation.mutate(id);
    }
  };

  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };
  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const item = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* KPIs */}
      <motion.div variants={stag} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <motion.div key={k.label} variants={item}>
            <motion.div whileHover={{ y: -3, transition: { duration: 0.2 } }}
              style={{ background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff", border: `1px solid ${c.cardBorder}`, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "20px" }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                <TrendingDown className="w-5 h-5" style={{ color: i === 3 ? "#f87171" : c.accent }} />
              </div>
              <div className="text-2xl font-black mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 3 ? "#f87171" : c.textPrimary, letterSpacing: "-0.02em" }}>{k.value}</div>
              <div className="text-xs font-semibold" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Charts row */}
      <motion.div variants={up} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Bar chart */}
        <Card isDark={c.isDark} className="lg:col-span-2" style={{ padding: "24px 24px 16px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Despesas Mensais</h3>
          <p className="text-xs mb-5" style={{ color: c.textMuted }}>Evolucao dos ultimos 8 meses</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyChart} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={24}>
              <CartesianGrid stroke={c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"} strokeDasharray="0" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: c.textMuted as string, fontSize: 11, fontFamily: "'Inter',sans-serif" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background: c.isDark ? "#0c0c0c" : "#fff", border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)"}`, borderRadius: 10, fontFamily: "'Inter',sans-serif", fontSize: 12, color: c.textPrimary as string }} itemStyle={{ color: c.isDark ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.7)" }} formatter={(v: any) => [`R$ ${Number(v).toLocaleString("pt-BR")}`, "Despesas"]} cursor={{ fill: c.isDark ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)" }} />
              <Bar dataKey="despesas" radius={[5, 5, 0, 0]} animationBegin={300} animationDuration={900} animationEasing="ease-out">
                {monthlyChart.map((_, i) => (
                  <Cell key={i} fill={i === 7 ? (c.isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)") : (c.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)")} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Categories */}
        <Card isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Por Categoria</h3>
          <p className="text-xs mb-5" style={{ color: c.textMuted }}>Total: R$ {total.toLocaleString("pt-BR")}</p>
          {categoryData.length === 0 && !loading ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2">
              <ShoppingBag className="w-8 h-8" style={{ color: c.textDim }} />
              <p className="text-xs" style={{ color: c.textMuted }}>Nenhuma despesa neste mes</p>
            </div>
          ) : (
            <div className="space-y-3">
              {categoryData.map((d, i) => {
                const CatIcon = catIcons[d.name] || ShoppingBag;
                const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
                return (
                  <div key={d.name}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                          <CatIcon className="w-3.5 h-3.5" style={{ color: c.textMuted }} />
                        </div>
                        <span className="text-xs font-medium" style={{ color: c.textSecondary }}>{d.name}</span>
                      </div>
                      <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>R$ {d.value.toLocaleString("pt-BR")}</span>
                    </div>
                    <div className="w-full rounded-full" style={{ height: 4, background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)" }}>
                      <motion.div className="h-full rounded-full"
                        style={{ background: c.isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }}
                        initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.7, delay: 0.3 + i * 0.08, ease: [0.22, 1, 0.36, 1] }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </motion.div>

      {/* Expenses table */}
      <motion.div variants={up}>
        <Card isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>Despesas Recentes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Ultimos lancamentos registrados</p>
            </div>
            <motion.button
              onClick={() => { setEditing(null); setShowDialog(true); }}
              whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }}
              whileTap={{ scale: 0.97 }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-3.5 h-3.5" /> Nova despesa
            </motion.button>
          </div>

          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-1">Data</div>
            <div className="col-span-2">Categoria</div>
            <div className="col-span-4">Descricao</div>
            <div className="col-span-2">Tipo</div>
            <div className="col-span-2 text-right">Valor</div>
            <div className="col-span-1 text-right">Acoes</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
              <span className="text-xs" style={{ color: c.textMuted }}>Carregando...</span>
            </div>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <TrendingDown className="w-10 h-10" style={{ color: c.textDim }} />
              <p className="text-sm" style={{ color: c.textMuted }}>Nenhuma despesa registrada</p>
              <p className="text-xs" style={{ color: c.textDim }}>Clique em "Nova despesa" para adicionar</p>
            </div>
          ) : (
            expenses.map((e, i) => {
              const EIcon = catIcons[e.categoria] || ShoppingBag;
              return (
                <motion.div key={e.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl group"
                  style={{ borderBottom: i < expenses.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                  whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                  <div className="col-span-1 flex items-center text-xs font-mono" style={{ color: c.textMuted }}>{fmtDate(e.data)}</div>
                  <div className="col-span-2 flex items-center gap-1.5">
                    <EIcon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
                    <span className="text-xs truncate" style={{ color: c.textSecondary }}>{e.categoria}</span>
                  </div>
                  <div className="col-span-4 flex items-center text-xs" style={{ color: c.textPrimary }}>{e.descricao}</div>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs px-2 py-0.5 rounded-lg" style={{
                      background: e.tipo_despesa === "fixa" ? (c.isDark ? "rgba(255,240,0,0.08)" : "rgba(200,180,0,0.08)") : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)"),
                      color: e.tipo_despesa === "fixa" ? c.accent : c.textMuted,
                    }}>
                      {e.tipo_despesa === "fixa" ? "Fixa" : "Variavel"}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center justify-end text-xs font-bold whitespace-nowrap"
                    style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                    R$ {e.valor.toLocaleString("pt-BR")}
                  </div>
                  <div className="col-span-1 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleEdit(e)} className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer"
                      style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: "none" }}>
                      <Pencil className="w-3 h-3" style={{ color: c.textMuted }} />
                    </button>
                    <button onClick={() => handleDelete(e.id)} className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer"
                      style={{ background: "rgba(248,113,113,0.1)", border: "none" }}>
                      <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                    </button>
                  </div>
                </motion.div>
              );
            })
          )}
        </Card>
      </motion.div>

      {/* Dialog */}
      <AnimatePresence>
        {showDialog && (
          <ExpenseDialog
            open={showDialog}
            onClose={() => { setShowDialog(false); setEditing(null); }}
            onSave={handleSave}
            editing={editing}
            categories={categories}
            isDark={c.isDark}
            c={c}
            saving={addMutation.isPending || updateMutation.isPending}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
