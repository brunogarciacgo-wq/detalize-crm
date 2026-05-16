import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package, AlertTriangle, Search, Plus, ArrowDownCircle,
  ArrowUpCircle, RefreshCw, DollarSign, X, TrendingDown, Loader2, Pencil, Trash2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface Product {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  category: string | null;
  unit: string | null;
  cost_price: number | null;
  sell_price: number | null;
  current_stock: number;
  min_stock: number;
  is_active: boolean;
}

interface StockMovement {
  id: string;
  product_id: string;
  type: string;
  quantity: number;
  reason: string | null;
  created_at: string;
  products?: { name: string } | null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function getStockStatus(p: Product): { label: string; level: "ok" | "low" | "critical" } {
  if (p.current_stock === 0) return { label: "Critico", level: "critical" };
  if (p.current_stock < p.min_stock) return { label: "Baixo", level: "low" };
  return { label: "OK", level: "ok" };
}

function StockBadge({ level, label, isDark }: { level: "ok" | "low" | "critical"; label: string; isDark: boolean }) {
  const map = {
    ok:       { dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" },
    low:      { dc: "#f59e0b", db: "rgba(245,158,11,0.12)", lc: "#92400e", lb: "rgba(146,64,14,0.1)" },
    critical: { dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" },
  };
  const s = map[level];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? s.db : s.lb, color: isDark ? s.dc : s.lc, border: `1px solid ${isDark ? s.dc : s.lc}30` }}>
      {level === "critical" && <AlertTriangle className="w-2.5 h-2.5" />}
      {label}
    </span>
  );
}

function MovementIcon({ type }: { type: string }) {
  if (type === "entrada") return <ArrowDownCircle className="w-3.5 h-3.5" style={{ color: "#22c55e" }} />;
  if (type === "saida")   return <ArrowUpCircle className="w-3.5 h-3.5" style={{ color: "#f87171" }} />;
  return <RefreshCw className="w-3.5 h-3.5" style={{ color: "#f59e0b" }} />;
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

// ── Product Dialog ──────────────────────────────────────────────────────────
function ProductDialog({ open, onClose, isDark, c, product, onSubmit }: {
  open: boolean; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
  product: Product | null; onSubmit: (data: Record<string, unknown>) => void;
}) {
  const [form, setForm] = useState(() => product ? {
    name: product.name, description: product.description ?? "", sku: product.sku ?? "",
    category: product.category ?? "", unit: product.unit ?? "un",
    sell_price: String(product.sell_price ?? ""), cost_price: String(product.cost_price ?? ""),
    min_stock: String(product.min_stock), current_stock: String(product.current_stock),
  } : {
    name: "", description: "", sku: "", category: "", unit: "un",
    sell_price: "", cost_price: "", min_stock: "0", current_stock: "0",
  });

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
          width: "100%", maxWidth: 520, background: isDark ? "#0a0a0a" : "#fff",
          border: `1px solid ${c.cardBorder}`, borderRadius: 20,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)", padding: 24,
        }}>
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
              {product ? "Editar Produto" : "Novo Produto"}
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Nome</label><input style={inputSt} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nome do produto" /></div>
              <div><label style={labelSt}>SKU</label><input style={inputSt} value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} placeholder="CER-001" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Categoria</label><input style={inputSt} value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} placeholder="Ceras" /></div>
              <div><label style={labelSt}>Unidade</label><input style={inputSt} value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} placeholder="un" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Preco Venda (R$)</label><input type="number" step="0.01" style={inputSt} value={form.sell_price} onChange={e => setForm(f => ({ ...f, sell_price: e.target.value }))} /></div>
              <div><label style={labelSt}>Preco Custo (R$)</label><input type="number" step="0.01" style={inputSt} value={form.cost_price} onChange={e => setForm(f => ({ ...f, cost_price: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Estoque Atual</label><input type="number" style={inputSt} value={form.current_stock} onChange={e => setForm(f => ({ ...f, current_stock: e.target.value }))} /></div>
              <div><label style={labelSt}>Estoque Minimo</label><input type="number" style={inputSt} value={form.min_stock} onChange={e => setForm(f => ({ ...f, min_stock: e.target.value }))} /></div>
            </div>
            <div><label style={labelSt}>Descricao</label><input style={inputSt} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Descricao do produto" /></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button
              onClick={() => onSubmit({
                name: form.name, description: form.description || null, sku: form.sku || null,
                category: form.category || null, unit: form.unit || "un",
                sell_price: parseFloat(form.sell_price) || 0, cost_price: parseFloat(form.cost_price) || 0,
                current_stock: parseInt(form.current_stock) || 0, min_stock: parseInt(form.min_stock) || 0,
              })}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Package className="w-4 h-4" /> {product ? "Salvar" : "Criar Produto"}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Movement Dialog ─────────────────────────────────────────────────────────
function MovementDialog({ open, onClose, isDark, c, products, onSubmit }: {
  open: boolean; onClose: () => void; isDark: boolean; c: ReturnType<typeof useColors>;
  products: Product[]; onSubmit: (data: { product_id: string; type: string; quantity: number; reason: string }) => void;
}) {
  const [form, setForm] = useState({ product_id: "", type: "entrada", quantity: "1", reason: "" });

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
            <h3 className="font-black text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Nova Movimentacao</h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted }} />
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label style={labelSt}>Produto</label>
              <select style={{ ...inputSt, cursor: "pointer" }} value={form.product_id} onChange={e => setForm(f => ({ ...f, product_id: e.target.value }))}>
                <option value="">Selecione...</option>
                {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={labelSt}>Tipo</label>
                <select style={{ ...inputSt, cursor: "pointer" }} value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="entrada">Entrada</option>
                  <option value="saida">Saida</option>
                  <option value="ajuste">Ajuste</option>
                </select>
              </div>
              <div><label style={labelSt}>Quantidade</label><input type="number" style={inputSt} value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} /></div>
            </div>
            <div><label style={labelSt}>Motivo</label><input style={inputSt} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} placeholder="Motivo da movimentacao" /></div>
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}`, color: c.textSecondary }}>
              Cancelar
            </button>
            <motion.button
              onClick={() => {
                if (!form.product_id) { toast.error("Selecione um produto"); return; }
                onSubmit({ product_id: form.product_id, type: form.type, quantity: parseInt(form.quantity) || 0, reason: form.reason });
              }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold cursor-pointer flex items-center justify-center gap-2"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <RefreshCw className="w-4 h-4" /> Registrar
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Estoque() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"products" | "movements">("products");
  const [search, setSearch] = useState("");
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showMovementDialog, setShowMovementDialog] = useState(false);

  // ── Fetch products ──────────────────────────────────────────────────────
  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: ["products", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("owner_id", user!.id)
        .order("name");
      if (error) throw error;
      return (data ?? []) as Product[];
    },
    enabled: !!user?.id,
  });

  // ── Fetch movements ─────────────────────────────────────────────────────
  const { data: movements = [], isLoading: movementsLoading } = useQuery({
    queryKey: ["stock_movements", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_movements")
        .select("*, products(name)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as StockMovement[];
    },
    enabled: !!user?.id,
  });

  // ── Create/Update product mutation ──────────────────────────────────────
  const productMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      if (editingProduct) {
        const { error } = await supabase.from("products").update(data).eq("id", editingProduct.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("products").insert({ ...data, owner_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setShowProductDialog(false);
      setEditingProduct(null);
      toast.success(editingProduct ? "Produto atualizado" : "Produto criado");
    },
    onError: () => toast.error("Erro ao salvar produto"),
  });

  // ── Delete product mutation ─────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Produto excluido");
    },
    onError: () => toast.error("Erro ao excluir produto"),
  });

  // ── Movement mutation ───────────────────────────────────────────────────
  const movementMutation = useMutation({
    mutationFn: async (data: { product_id: string; type: string; quantity: number; reason: string }) => {
      const { error: mvError } = await supabase.from("stock_movements").insert({
        product_id: data.product_id, type: data.type,
        quantity: data.quantity, reason: data.reason || null,
        created_by: user!.id,
      });
      if (mvError) throw mvError;
      // Update product stock
      const product = products.find(p => p.id === data.product_id);
      if (product) {
        let newStock = product.current_stock;
        if (data.type === "entrada") newStock += data.quantity;
        else if (data.type === "saida") newStock -= data.quantity;
        else newStock = data.quantity; // ajuste = set to value
        const { error: upError } = await supabase.from("products").update({ current_stock: Math.max(0, newStock) }).eq("id", data.product_id);
        if (upError) throw upError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["stock_movements"] });
      setShowMovementDialog(false);
      toast.success("Movimentacao registrada");
    },
    onError: () => toast.error("Erro ao registrar movimentacao"),
  });

  // ── Filtered data ───────────────────────────────────────────────────────
  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.sku ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (p.category ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const filteredMovements = movements.filter(m =>
    (m.products?.name ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (m.reason ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalProducts = products.length;
  const stockValue = products.reduce((s, p) => s + (p.current_stock * (p.cost_price ?? 0)), 0);
  const lowStockCount = products.filter(p => p.current_stock < p.min_stock).length;
  const criticalCount = products.filter(p => p.current_stock === 0).length;

  const kpis = [
    { label: "Total produtos", value: totalProducts, sub: "cadastrados", icon: Package },
    { label: "Valor em estoque", value: `R$ ${stockValue.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, sub: "custo total", icon: DollarSign },
    { label: "Estoque baixo", value: lowStockCount, sub: "abaixo do minimo", icon: TrendingDown },
    { label: "Critico", value: criticalCount, sub: "zerados", icon: AlertTriangle },
  ];

  const TABS = [
    { key: "products" as const, label: "Produtos" },
    { key: "movements" as const, label: "Movimentacoes" },
  ];

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const isLoading = tab === "products" ? productsLoading : movementsLoading;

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
                  <k.icon className="w-5 h-5" style={{ color: i >= 2 ? "#f59e0b" : c.accent }} />
                </div>
              </div>
              <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: i === 0 ? c.accent : i >= 2 ? "#f59e0b" : c.textPrimary, letterSpacing: "-0.02em" }}>
                {k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Tabs + search */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl"
          style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
          {TABS.map(t => (
            <motion.button key={t.key} onClick={() => { setTab(t.key); setSearch(""); }}
              className="relative px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              style={{ border: "none", background: "none" }}
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
              {tab === t.key && (
                <motion.div layoutId="est-pill" className="absolute inset-0 rounded-lg"
                  style={{ background: c.accent }} transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <span className="relative z-10" style={{ color: tab === t.key ? "#040404" : c.textSecondary }}>{t.label}</span>
            </motion.button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
            <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..."
              style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 180 }}
              className="placeholder:text-gray-500" />
          </div>
          <motion.button
            onClick={() => { if (tab === "products") { setEditingProduct(null); setShowProductDialog(true); } else { setShowMovementDialog(true); } }}
            whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: c.accent, color: "#040404", border: "none" }}>
            <Plus className="w-3.5 h-3.5" /> {tab === "products" ? "Novo produto" : "Nova movimentacao"}
          </motion.button>
        </div>
      </motion.div>

      {/* Content */}
      <motion.div variants={up}>
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: c.textMuted }} />
          </div>
        ) : tab === "products" ? (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-5">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Produtos em Estoque</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{filteredProducts.length} produto{filteredProducts.length !== 1 ? "s" : ""}</p>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-3">Produto</div>
              <div className="col-span-1">SKU</div>
              <div className="col-span-2">Categoria</div>
              <div className="col-span-1 text-right">Estoque</div>
              <div className="col-span-1 text-right">Minimo</div>
              <div className="col-span-1 text-right">Preco</div>
              <div className="col-span-1 text-right">Status</div>
              <div className="col-span-2 text-right">Acoes</div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <Package className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhum produto encontrado</p>
              </div>
            ) : (
              filteredProducts.map((p, i) => {
                const st = getStockStatus(p);
                return (
                  <motion.div key={p.id}
                    initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer"
                    style={{ borderBottom: i < filteredProducts.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                    whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                    <div className="col-span-3 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                        <Package className="w-3.5 h-3.5" style={{ color: c.accent }} />
                      </div>
                      <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{p.name}</span>
                    </div>
                    <div className="col-span-1 flex items-center">
                      <span className="text-xs font-mono" style={{ color: c.textMuted }}>{p.sku ?? "—"}</span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-xs" style={{ color: c.textSecondary }}>{p.category ?? "—"}</span>
                    </div>
                    <div className="col-span-1 flex items-center justify-end">
                      <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: st.level === "ok" ? c.textPrimary : st.level === "low" ? "#f59e0b" : "#f87171" }}>
                        {p.current_stock}
                      </span>
                    </div>
                    <div className="col-span-1 flex items-center justify-end">
                      <span className="text-xs" style={{ color: c.textDim }}>{p.min_stock}</span>
                    </div>
                    <div className="col-span-1 flex items-center justify-end">
                      <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                        R$ {(p.sell_price ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="col-span-1 flex items-center justify-end">
                      <StockBadge level={st.level} label={st.label} isDark={c.isDark} />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                        onClick={() => { setEditingProduct(p); setShowProductDialog(true); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                        <Pencil className="w-3 h-3" style={{ color: c.textMuted }} />
                      </motion.button>
                      <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                        onClick={() => { if (confirm("Excluir este produto?")) deleteMutation.mutate(p.id); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}>
                        <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                      </motion.button>
                    </div>
                  </motion.div>
                );
              })
            )}
          </GlassCard>
        ) : (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="mb-5">
              <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Movimentacoes</h3>
              <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>{filteredMovements.length} registro{filteredMovements.length !== 1 ? "s" : ""}</p>
            </div>

            <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
              <div className="col-span-2">Data</div>
              <div className="col-span-1">Tipo</div>
              <div className="col-span-3">Produto</div>
              <div className="col-span-1 text-right">Qtd</div>
              <div className="col-span-5">Motivo</div>
            </div>

            {filteredMovements.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <RefreshCw className="w-10 h-10" style={{ color: c.textDim }} />
                <p style={{ color: c.textMuted, fontSize: 13 }}>Nenhuma movimentacao encontrada</p>
              </div>
            ) : (
              filteredMovements.map((m, i) => (
                <motion.div key={m.id}
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl"
                  style={{ borderBottom: i < filteredMovements.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                  whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>
                  <div className="col-span-2 flex items-center">
                    <span className="text-xs" style={{ color: c.textSecondary }}>
                      {new Date(m.created_at).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                  <div className="col-span-1 flex items-center gap-1">
                    <MovementIcon type={m.type} />
                    <span className="text-xs font-semibold capitalize" style={{ color: m.type === "entrada" ? "#22c55e" : m.type === "saida" ? "#f87171" : "#f59e0b" }}>
                      {m.type}
                    </span>
                  </div>
                  <div className="col-span-3 flex items-center">
                    <span className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{m.products?.name ?? "—"}</span>
                  </div>
                  <div className="col-span-1 flex items-center justify-end">
                    <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: m.type === "entrada" ? "#22c55e" : m.type === "saida" ? "#f87171" : "#f59e0b" }}>
                      {m.type === "entrada" ? "+" : m.type === "saida" ? "-" : ""}{Math.abs(m.quantity)}
                    </span>
                  </div>
                  <div className="col-span-5 flex items-center">
                    <span className="text-xs" style={{ color: c.textMuted }}>{m.reason ?? "—"}</span>
                  </div>
                </motion.div>
              ))
            )}
          </GlassCard>
        )}
      </motion.div>

      {/* Dialogs */}
      <AnimatePresence>
        {showProductDialog && (
          <ProductDialog open={showProductDialog} onClose={() => { setShowProductDialog(false); setEditingProduct(null); }}
            isDark={c.isDark} c={c} product={editingProduct}
            onSubmit={data => productMutation.mutate(data)} />
        )}
        {showMovementDialog && (
          <MovementDialog open={showMovementDialog} onClose={() => setShowMovementDialog(false)}
            isDark={c.isDark} c={c} products={products}
            onSubmit={data => movementMutation.mutate(data)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
