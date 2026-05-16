import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Pencil, Trash2, Loader2, Sparkles, Package,
  Flame, ToggleLeft, ToggleRight, ArrowRight, Check,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

type Svc = {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  vehicle_type: string | null;
};

type Upsell = {
  id: string;
  trigger_service_id: string;
  offered_service_id: string;
  promo_price: number;
  title: string | null;
  message: string | null;
  banner_url: string | null;
  priority: number;
  active: boolean;
};

type Bundle = {
  id: string;
  parent_service_id: string;
  included_service_id: string;
};

const fmt = (n: number) =>
  `R$ ${Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function UpsellsBundles() {
  const c = useColors();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [tab, setTab] = useState<"upsells" | "bundles">("upsells");

  // ── Services list (shared) ──────────────────────────────────────────────
  const { data: services = [] } = useQuery({
    queryKey: ["svc-types-min", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("service_types")
        .select("id,name,price,duration_minutes,vehicle_type")
        .eq("owner_id", user.id)
        .order("name");
      if (error) throw error;
      return (data || []) as Svc[];
    },
    enabled: !!user,
  });
  const svcMap = useMemo(() => {
    const m: Record<string, Svc> = {};
    services.forEach((s) => (m[s.id] = s));
    return m;
  }, [services]);

  // ── Upsells ─────────────────────────────────────────────────────────────
  const { data: upsells = [], isLoading: loadingUp } = useQuery({
    queryKey: ["upsells-admin", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("service_upsells")
        .select("*")
        .eq("owner_id", user.id)
        .order("priority", { ascending: false });
      if (error) throw error;
      return (data || []) as Upsell[];
    },
    enabled: !!user,
  });

  const [showUpModal, setShowUpModal] = useState(false);
  const [editingUp, setEditingUp] = useState<Upsell | null>(null);
  const [upForm, setUpForm] = useState({
    trigger_service_id: "",
    offered_service_id: "",
    promo_price: 0,
    title: "",
    message: "",
    banner_url: "",
    priority: 0,
    active: true,
  });

  const openUpAdd = () => {
    setEditingUp(null);
    setUpForm({
      trigger_service_id: "",
      offered_service_id: "",
      promo_price: 0,
      title: "Oferta exclusiva online",
      message: "Adicione esse upgrade por um preço especial!",
      banner_url: "",
      priority: 0,
      active: true,
    });
    setShowUpModal(true);
  };
  const openUpEdit = (u: Upsell) => {
    setEditingUp(u);
    setUpForm({
      trigger_service_id: u.trigger_service_id,
      offered_service_id: u.offered_service_id,
      promo_price: Number(u.promo_price) || 0,
      title: u.title || "",
      message: u.message || "",
      banner_url: u.banner_url || "",
      priority: u.priority || 0,
      active: u.active,
    });
    setShowUpModal(true);
  };

  const saveUp = useMutation({
    mutationFn: async () => {
      if (!upForm.trigger_service_id || !upForm.offered_service_id)
        throw new Error("Selecione o serviço gatilho e o ofertado.");
      if (upForm.trigger_service_id === upForm.offered_service_id)
        throw new Error("Gatilho e ofertado devem ser diferentes.");
      const payload: any = {
        trigger_service_id: upForm.trigger_service_id,
        offered_service_id: upForm.offered_service_id,
        promo_price: Number(upForm.promo_price) || 0,
        title: upForm.title.trim() || null,
        message: upForm.message.trim() || null,
        banner_url: upForm.banner_url.trim() || null,
        priority: Number(upForm.priority) || 0,
        active: upForm.active,
      };
      if (editingUp) {
        const { error } = await (supabase as any).from("service_upsells")
          .update(payload).eq("id", editingUp.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("service_upsells")
          .insert({ ...payload, owner_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["upsells-admin"] });
      toast.success("Upsell salvo!");
      setShowUpModal(false);
      setEditingUp(null);
    },
    onError: (e: any) => toast.error(e?.message || "Erro ao salvar upsell."),
  });

  const deleteUp = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("service_upsells").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["upsells-admin"] });
      toast.success("Upsell removido.");
    },
    onError: () => toast.error("Erro ao remover."),
  });

  const toggleUp = useMutation({
    mutationFn: async (u: Upsell) => {
      const { error } = await (supabase as any).from("service_upsells")
        .update({ active: !u.active }).eq("id", u.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["upsells-admin"] }),
  });

  // ── Bundles ─────────────────────────────────────────────────────────────
  const { data: bundles = [], isLoading: loadingBu } = useQuery({
    queryKey: ["bundles-admin", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("service_bundles")
        .select("*")
        .eq("owner_id", user.id);
      if (error) throw error;
      return (data || []) as Bundle[];
    },
    enabled: !!user,
  });

  const [showBuModal, setShowBuModal] = useState(false);
  const [buForm, setBuForm] = useState({
    parent_service_id: "",
    included_service_id: "",
  });

  const openBuAdd = () => {
    setBuForm({ parent_service_id: "", included_service_id: "" });
    setShowBuModal(true);
  };

  const saveBu = useMutation({
    mutationFn: async () => {
      if (!buForm.parent_service_id || !buForm.included_service_id)
        throw new Error("Selecione o serviço pai e o serviço incluso.");
      if (buForm.parent_service_id === buForm.included_service_id)
        throw new Error("Pai e incluso devem ser diferentes.");
      const { error } = await (supabase as any).from("service_bundles").insert({
        parent_service_id: buForm.parent_service_id,
        included_service_id: buForm.included_service_id,
        owner_id: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bundles-admin"] });
      toast.success("Pacote salvo!");
      setShowBuModal(false);
    },
    onError: (e: any) => toast.error(e?.message || "Erro ao salvar pacote."),
  });

  const deleteBu = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("service_bundles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bundles-admin"] });
      toast.success("Removido.");
    },
  });

  const grouped = useMemo(() => {
    const g: Record<string, Bundle[]> = {};
    bundles.forEach((b) => {
      g[b.parent_service_id] = g[b.parent_service_id] || [];
      g[b.parent_service_id].push(b);
    });
    return g;
  }, [bundles]);

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
      className="px-4 sm:px-6 py-6 space-y-5"
    >
      <div>
        <h1 className="text-2xl font-black"
          style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>
          Ofertas & Pacotes
        </h1>
        <p className="text-sm" style={{ color: c.textMuted }}>
          Configure upsells inteligentes e pacotes de serviços inclusos para o portal.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "upsells", label: "Upsells", icon: Sparkles },
          { id: "bundles", label: "Pacotes inclusos", icon: Package },
        ].map((t) => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id as any)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                background: active ? c.accent : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"),
                color: active ? "#040404" : c.textSecondary,
                border: `1px solid ${active ? "transparent" : c.cardBorder}`,
                boxShadow: active ? `0 0 24px ${c.accent}33` : "none",
              }}>
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── UPSELLS ────────────────────────────────────────────────────── */}
      {tab === "upsells" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="font-bold text-base" style={{ color: c.textPrimary }}>
                Upsells configurados
              </h3>
              <p className="text-xs" style={{ color: c.textMuted }}>
                Ao escolher o serviço gatilho, o cliente verá uma oferta para adicionar o serviço ofertado por um preço promocional.
              </p>
            </div>
            <button onClick={openUpAdd}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-3.5 h-3.5" /> Novo upsell
            </button>
          </div>

          {loadingUp ? (
            <div className="h-32 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.03)" }} />
          ) : upsells.length === 0 ? (
            <div className="text-center py-12 rounded-2xl"
              style={{ background: c.isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)", border: `1px dashed ${c.cardBorder}` }}>
              <Sparkles className="w-6 h-6 mx-auto mb-2" style={{ color: c.accent }} />
              <p className="text-sm" style={{ color: c.textMuted }}>
                Nenhum upsell configurado ainda.
              </p>
              <p className="text-[11px] mt-1" style={{ color: c.textDim }}>
                Crie ofertas inteligentes para aumentar seu ticket médio.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {upsells.map((u, i) => {
                const trig = svcMap[u.trigger_service_id];
                const off = svcMap[u.offered_service_id];
                const economia = off ? Math.max(0, Number(off.price) - Number(u.promo_price)) : 0;
                return (
                  <motion.div key={u.id}
                    initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="relative rounded-2xl p-4"
                    style={{
                      background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff",
                      border: `1px solid ${u.active ? c.accentBorder : c.cardBorder}`,
                      boxShadow: c.cardShadow,
                      opacity: u.active ? 1 : 0.55,
                    }}>
                    <div className="absolute top-3 right-3 flex gap-1.5">
                      <button onClick={() => toggleUp.mutate(u)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: "none" }}>
                        {u.active
                          ? <ToggleRight className="w-3.5 h-3.5" style={{ color: c.accent }} />
                          : <ToggleLeft className="w-3.5 h-3.5" style={{ color: c.textDim }} />}
                      </button>
                      <button onClick={() => openUpEdit(u)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: "none" }}>
                        <Pencil className="w-3 h-3" style={{ color: c.textSecondary }} />
                      </button>
                      <button onClick={() => { if (confirm("Remover este upsell?")) deleteUp.mutate(u.id); }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                        style={{ background: "rgba(248,113,113,0.08)", border: "none" }}>
                        <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                      </button>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mb-2"
                      style={{ background: "rgba(255,240,0,0.12)", color: c.accent, border: "1px solid rgba(255,240,0,0.25)" }}>
                      <Flame className="w-2.5 h-2.5" /> Oferta
                    </span>

                    <div className="text-xs mb-2" style={{ color: c.textMuted }}>
                      Quando escolher
                    </div>
                    <div className="font-bold text-sm mb-2" style={{ color: c.textPrimary }}>
                      {trig?.name || "—"}
                      {trig?.vehicle_type && (
                        <span className="ml-2 text-[10px] font-medium" style={{ color: c.textDim }}>
                          ({trig.vehicle_type})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <ArrowRight className="w-3.5 h-3.5" style={{ color: c.accent }} />
                      <div>
                        <div className="text-[10px] uppercase font-bold" style={{ color: c.accent }}>Oferta</div>
                        <div className="font-bold text-sm" style={{ color: c.textPrimary }}>
                          + {off?.name || "—"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-2xl font-black" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif" }}>
                        +{fmt(u.promo_price)}
                      </span>
                      {off && Number(off.price) > Number(u.promo_price) && (
                        <span className="text-xs line-through" style={{ color: c.textDim }}>
                          de {fmt(off.price)}
                        </span>
                      )}
                    </div>
                    {economia > 0 && (
                      <div className="text-[11px] mt-1 font-semibold" style={{ color: "#4ade80" }}>
                        Economia de {fmt(economia)}
                      </div>
                    )}
                    {u.title && (
                      <p className="text-[11px] mt-3 italic" style={{ color: c.textMuted }}>"{u.title}"</p>
                    )}
                    <div className="text-[10px] mt-2" style={{ color: c.textDim }}>
                      Prioridade: <strong>{u.priority}</strong>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── BUNDLES ────────────────────────────────────────────────────── */}
      {tab === "bundles" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="font-bold text-base" style={{ color: c.textPrimary }}>
                Pacotes (serviços inclusos)
              </h3>
              <p className="text-xs" style={{ color: c.textMuted }}>
                Defina que um serviço já inclui outros. Itens inclusos não somam preço nem duração.
              </p>
            </div>
            <button onClick={openBuAdd}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{ background: c.accent, color: "#040404", border: "none" }}>
              <Plus className="w-3.5 h-3.5" /> Novo incluso
            </button>
          </div>

          {loadingBu ? (
            <div className="h-32 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.03)" }} />
          ) : bundles.length === 0 ? (
            <div className="text-center py-12 rounded-2xl"
              style={{ background: c.isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)", border: `1px dashed ${c.cardBorder}` }}>
              <Package className="w-6 h-6 mx-auto mb-2" style={{ color: c.accent }} />
              <p className="text-sm" style={{ color: c.textMuted }}>Nenhum pacote configurado ainda.</p>
              <p className="text-[11px] mt-1" style={{ color: c.textDim }}>
                Ex: "Polimento" inclui "Cristalização" e "Lavagem detalhada".
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(grouped).map(([parentId, items]) => {
                const parent = svcMap[parentId];
                return (
                  <div key={parentId} className="rounded-2xl p-4"
                    style={{
                      background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff",
                      border: `1px solid ${c.cardBorder}`,
                      boxShadow: c.cardShadow,
                    }}>
                    <div className="flex items-center gap-2 mb-3">
                      <Package className="w-4 h-4" style={{ color: c.accent }} />
                      <span className="font-bold text-sm" style={{ color: c.textPrimary }}>
                        {parent?.name || "—"}
                      </span>
                      {parent && (
                        <span className="text-[10px]" style={{ color: c.textDim }}>
                          {fmt(parent.price)} · {parent.duration_minutes} min
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {items.map((b) => {
                        const inc = svcMap[b.included_service_id];
                        return (
                          <div key={b.id} className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg"
                            style={{ background: c.isDark ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)" }}>
                            <div className="flex items-center gap-2 min-w-0">
                              <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#4ade80" }} />
                              <span className="text-xs truncate" style={{ color: c.textPrimary }}>
                                {inc?.name || "—"}
                              </span>
                              {inc && (
                                <span className="text-[10px] flex-shrink-0" style={{ color: c.textDim }}>
                                  ({fmt(inc.price)})
                                </span>
                              )}
                            </div>
                            <button onClick={() => deleteBu.mutate(b.id)}
                              className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer flex-shrink-0"
                              style={{ background: "rgba(248,113,113,0.08)", border: "none" }}>
                              <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Upsell Modal ── */}
      <AnimatePresence>
        {showUpModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            onClick={() => setShowUpModal(false)}>
            <motion.div
              initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
              onClick={e => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto"
              style={{
                background: c.isDark ? "#0c0c0c" : "#fff",
                border: `1px solid ${c.cardBorder}`,
                borderRadius: 20,
                padding: 22,
              }}>
              <h3 className="font-bold text-base mb-4" style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>
                {editingUp ? "Editar upsell" : "Novo upsell"}
              </h3>
              <div className="space-y-3">
                <SelectField label="Serviço gatilho (cliente escolhe este)"
                  value={upForm.trigger_service_id}
                  onChange={(v) => setUpForm({ ...upForm, trigger_service_id: v })}
                  options={services} c={c} />
                <SelectField label="Serviço ofertado (será sugerido)"
                  value={upForm.offered_service_id}
                  onChange={(v) => setUpForm({ ...upForm, offered_service_id: v })}
                  options={services} c={c} />
                <div className="grid grid-cols-2 gap-3">
                  <FieldUp label="Preço promocional (R$)" type="number"
                    value={upForm.promo_price}
                    onChange={(v) => setUpForm({ ...upForm, promo_price: Number(v) })} c={c} />
                  <FieldUp label="Prioridade" type="number"
                    value={upForm.priority}
                    onChange={(v) => setUpForm({ ...upForm, priority: Number(v) })} c={c} />
                </div>
                <FieldUp label="Título da oferta"
                  value={upForm.title}
                  onChange={(v) => setUpForm({ ...upForm, title: v })}
                  placeholder="Ex: Oferta exclusiva online" c={c} />
                <FieldUp label="Mensagem" textarea
                  value={upForm.message}
                  onChange={(v) => setUpForm({ ...upForm, message: v })}
                  placeholder="Ex: Deixe sua moto ainda mais protegida." c={c} />
                <FieldUp label="URL do banner (opcional)"
                  value={upForm.banner_url}
                  onChange={(v) => setUpForm({ ...upForm, banner_url: v })}
                  placeholder="https://..." c={c} />
                <button onClick={() => setUpForm({ ...upForm, active: !upForm.active })}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer"
                  style={{
                    background: upForm.active ? "rgba(255,240,0,0.08)" : (c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"),
                    border: `1px solid ${upForm.active ? "rgba(255,240,0,0.3)" : c.cardBorder}`,
                  }}>
                  <span className="text-xs font-semibold" style={{ color: upForm.active ? c.accent : c.textSecondary }}>
                    {upForm.active ? "Ativo no portal" : "Inativo"}
                  </span>
                  {upForm.active
                    ? <ToggleRight className="w-4 h-4" style={{ color: c.accent }} />
                    : <ToggleLeft className="w-4 h-4" style={{ color: c.textDim }} />}
                </button>
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <button onClick={() => setShowUpModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", color: c.textSecondary, border: `1px solid ${c.cardBorder}` }}>
                  Cancelar
                </button>
                <button onClick={() => saveUp.mutate()} disabled={saveUp.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: c.accent, color: "#040404", border: "none" }}>
                  {saveUp.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  {editingUp ? "Salvar" : "Adicionar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Bundle Modal ── */}
      <AnimatePresence>
        {showBuModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            onClick={() => setShowBuModal(false)}>
            <motion.div
              initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }}
              onClick={e => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto"
              style={{
                background: c.isDark ? "#0c0c0c" : "#fff",
                border: `1px solid ${c.cardBorder}`,
                borderRadius: 20,
                padding: 22,
              }}>
              <h3 className="font-bold text-base mb-1" style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>
                Novo serviço incluso
              </h3>
              <p className="text-xs mb-4" style={{ color: c.textMuted }}>
                O serviço incluso não somará preço nem duração quando o pai for selecionado.
              </p>
              <div className="space-y-3">
                <SelectField label="Serviço pai (já inclui)"
                  value={buForm.parent_service_id}
                  onChange={(v) => setBuForm({ ...buForm, parent_service_id: v })}
                  options={services} c={c} />
                <SelectField label="Serviço incluso (não soma)"
                  value={buForm.included_service_id}
                  onChange={(v) => setBuForm({ ...buForm, included_service_id: v })}
                  options={services} c={c} />
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <button onClick={() => setShowBuModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", color: c.textSecondary, border: `1px solid ${c.cardBorder}` }}>
                  Cancelar
                </button>
                <button onClick={() => saveBu.mutate()} disabled={saveBu.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: c.accent, color: "#040404", border: "none" }}>
                  {saveBu.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  Adicionar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function FieldUp({ label, value, onChange, placeholder, type = "text", textarea, c }: any) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: c.textMuted }}>{label}</label>
      {textarea ? (
        <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={2}
          className="w-full text-sm rounded-xl px-3 py-2.5 resize-none"
          style={{
            background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
            color: c.textPrimary, outline: "none",
          }} />
      ) : (
        <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          className="w-full text-sm rounded-xl py-2.5 px-3"
          style={{
            background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
            color: c.textPrimary, outline: "none",
          }} />
      )}
    </div>
  );
}

function SelectField({ label, value, onChange, options, c }: any) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: c.textMuted }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full text-sm rounded-xl px-3 py-2.5 cursor-pointer"
        style={{
          background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
          border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
          color: c.textPrimary, outline: "none",
        }}>
        <option value="">Selecione…</option>
        {options.map((s: Svc) => (
          <option key={s.id} value={s.id}>
            {s.name}{s.vehicle_type ? ` — ${s.vehicle_type}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
