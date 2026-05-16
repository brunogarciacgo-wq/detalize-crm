import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock, TrendingUp, Plus, Car, Pencil, Trash2, Loader2, DollarSign, Eye, EyeOff,
  Flame, Star, ToggleLeft, ToggleRight, Image as ImageIcon, Check, ChevronUp, ChevronDown,
  AlertTriangle, ArrowRightLeft
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface VehicleTypeRow {
  id: string;
  name: string;
  active: boolean;
  owner_id: string | null;
  icon: string | null;
  description: string | null;
  display_order: number;
  visible_in_portal: boolean;
}

interface ServiceTypeRow {
  id: string;
  name: string;
  duration_minutes: number;
  vehicle_type: string | null;
  price: number;
  description: string | null;
  active: boolean;
  visible_in_portal: boolean;
  popular: boolean;
  recommended: boolean;
  image_url: string | null;
  owner_id: string | null;
  created_at: string;
}

const fmt = (n: number) =>
  `R$ ${Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Servicos() {
  const c = useColors();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [activeVT, setActiveVT] = useState<string>("");
  const [showVTModal, setShowVTModal] = useState(false);
  const [editingVT, setEditingVT] = useState<VehicleTypeRow | null>(null);
  const [vtForm, setVtForm] = useState({
    name: "", icon: "", description: "",
    active: true, visible_in_portal: true,
  });

  // Smart delete state
  const [deletingVT, setDeletingVT] = useState<VehicleTypeRow | null>(null);
  const [deleteAction, setDeleteAction] = useState<"" | "cascade" | "move">("");
  const [moveTargetVT, setMoveTargetVT] = useState<string>("");

  const [showSvcModal, setShowSvcModal] = useState(false);
  const [editingSvc, setEditingSvc] = useState<ServiceTypeRow | null>(null);
  const [form, setForm] = useState({
    name: "",
    duration_minutes: 60,
    price: 0,
    description: "",
    image_url: "",
    active: true,
    visible_in_portal: true,
    popular: false,
    recommended: false,
  });

  // ── Fetch vehicle types ────────────────────────────────────────────────
  const { data: vehicleTypes = [], isLoading: vtLoading } = useQuery({
    queryKey: ["vehicle-types-admin", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("vehicle_types")
        .select("*")
        .or(`owner_id.eq.${user.id},owner_id.is.null`)
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data || []) as VehicleTypeRow[];
    },
    enabled: !!user,
  });

  // Set first vehicle type as active when loaded
  useMemo(() => {
    if (!activeVT && vehicleTypes.length > 0) setActiveVT(vehicleTypes[0].name);
  }, [vehicleTypes, activeVT]);

  // ── Fetch services ─────────────────────────────────────────────────────
  const { data: serviceTypes = [], isLoading: stLoading } = useQuery({
    queryKey: ["service-types-admin", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await (supabase as any)
        .from("service_types")
        .select("*")
        .eq("owner_id", user.id)
        .order("name");
      if (error) throw error;
      return (data || []) as ServiceTypeRow[];
    },
    enabled: !!user,
  });

  // ── Fetch services history for stats ───────────────────────────────────
  const { data: allServices = [] } = useQuery({
    queryKey: ["services-history", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("services")
        .select("id, service_type, value, vehicle_type")
        .eq("owner_id", user.id);
      if (error) throw error;
      return (data || []) as { id: string; service_type: string; value: number; vehicle_type: string }[];
    },
    enabled: !!user,
  });

  // ── Mutations: vehicle_types ───────────────────────────────────────────
  const saveVT = useMutation({
    mutationFn: async (v: Partial<VehicleTypeRow> & { name: string }) => {
      const payload: any = {
        name: v.name,
        icon: v.icon ?? null,
        description: v.description ?? null,
        active: v.active ?? true,
        visible_in_portal: v.visible_in_portal ?? true,
      };
      if (v.id) {
        const { error } = await (supabase as any).from("vehicle_types")
          .update(payload).eq("id", v.id);
        if (error) throw error;
      } else {
        // Place new at end
        const maxOrder = vehicleTypes.reduce((m, x) => Math.max(m, x.display_order || 0), 0);
        const { error } = await (supabase as any).from("vehicle_types")
          .insert({ ...payload, owner_id: user!.id, display_order: maxOrder + 1 });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicle-types-admin"] });
      toast.success("Tipo de veículo salvo!");
      setShowVTModal(false); setEditingVT(null);
    },
    onError: (e: any) => toast.error(e?.message || "Erro ao salvar veículo."),
  });

  const toggleVTActive = useMutation({
    mutationFn: async (v: VehicleTypeRow) => {
      const { error } = await (supabase as any).from("vehicle_types")
        .update({ active: !v.active }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vehicle-types-admin"] }),
    onError: () => toast.error("Erro ao alterar status."),
  });

  const reorderVT = useMutation({
    mutationFn: async ({ v, dir }: { v: VehicleTypeRow; dir: -1 | 1 }) => {
      const ownVTs = vehicleTypes.filter(x => x.owner_id === user?.id);
      const idx = ownVTs.findIndex(x => x.id === v.id);
      const swap = ownVTs[idx + dir];
      if (!swap) return;
      const a = v.display_order ?? idx + 1;
      const b = swap.display_order ?? idx + 1 + dir;
      // Swap orders
      const { error: e1 } = await (supabase as any).from("vehicle_types")
        .update({ display_order: b }).eq("id", v.id);
      if (e1) throw e1;
      const { error: e2 } = await (supabase as any).from("vehicle_types")
        .update({ display_order: a }).eq("id", swap.id);
      if (e2) throw e2;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vehicle-types-admin"] }),
    onError: () => toast.error("Erro ao reordenar."),
  });

  const deleteVT = useMutation({
    mutationFn: async ({ id, action, target }: { id: string; action: "" | "cascade" | "move"; target?: string }) => {
      const v = vehicleTypes.find(x => x.id === id);
      if (!v) return;
      const linked = serviceTypes.filter(s => s.vehicle_type === v.name);
      if (linked.length > 0) {
        if (action === "move" && target && target !== v.name) {
          const { error: e1 } = await (supabase as any)
            .rpc("reassign_vehicle_type_services", { p_from: v.name, p_to: target });
          if (e1) throw e1;
        } else if (action === "cascade") {
          const { error: e1 } = await (supabase as any).from("service_types")
            .delete().eq("owner_id", user!.id).eq("vehicle_type", v.name);
          if (e1) throw e1;
        } else {
          throw new Error("Existem serviços vinculados. Escolha mover ou excluir junto.");
        }
      }
      const { error } = await (supabase as any).from("vehicle_types").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vehicle-types-admin"] });
      qc.invalidateQueries({ queryKey: ["service-types-admin"] });
      toast.success("Tipo removido.");
      setDeletingVT(null); setDeleteAction(""); setMoveTargetVT("");
    },
    onError: (e: any) => toast.error(e?.message || "Erro ao remover."),
  });

  // ── Mutations: service_types ───────────────────────────────────────────
  const saveSvc = useMutation({
    mutationFn: async (payload: any) => {
      if (editingSvc) {
        const { error } = await (supabase as any).from("service_types")
          .update(payload).eq("id", editingSvc.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("service_types")
          .insert({ ...payload, owner_id: user!.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["service-types-admin"] });
      toast.success("Serviço salvo!");
      closeSvcModal();
    },
    onError: (e: any) => toast.error(e?.message || "Erro ao salvar."),
  });

  const toggleSvcField = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: boolean }) => {
      const { error } = await (supabase as any).from("service_types")
        .update({ [field]: value }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["service-types-admin"] }),
    onError: () => toast.error("Erro ao alterar."),
  });

  const deleteSvc = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("service_types").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["service-types-admin"] });
      toast.success("Serviço removido.");
    },
    onError: () => toast.error("Erro ao remover."),
  });

  // ── Derived ────────────────────────────────────────────────────────────
  const filteredSvcs = useMemo(
    () => serviceTypes.filter(s => !s.vehicle_type || s.vehicle_type === activeVT),
    [serviceTypes, activeVT]
  );

  const allActiveVTs = vehicleTypes.filter(v => v.active);
  const totalSvcs = serviceTypes.length;
  const allPrices = serviceTypes.map(s => Number(s.price) || 0).filter(p => p > 0);
  const minPrice = allPrices.length ? Math.min(...allPrices) : 0;
  const maxPrice = allPrices.length ? Math.max(...allPrices) : 0;
  const avgPrice = allPrices.length ? Math.round(allPrices.reduce((a, b) => a + b, 0) / allPrices.length) : 0;

  const kpis = [
    { label: "Tipos de veículo", value: `${allActiveVTs.length}`, sub: `${vehicleTypes.length} cadastrados` },
    { label: "Serviços ativos", value: `${serviceTypes.filter(s => s.active).length}`, sub: `${totalSvcs} no total` },
    { label: "Menor valor", value: minPrice > 0 ? fmt(minPrice) : "—", sub: "configurado" },
    { label: "Ticket médio", value: avgPrice > 0 ? fmt(avgPrice) : "—", sub: `maior: ${maxPrice > 0 ? fmt(maxPrice) : "—"}` },
  ];

  // ── Modal helpers ──────────────────────────────────────────────────────
  const openSvcAdd = () => {
    setEditingSvc(null);
    setForm({
      name: "", duration_minutes: 60, price: 0, description: "", image_url: "",
      active: true, visible_in_portal: true, popular: false, recommended: false,
    });
    setShowSvcModal(true);
  };
  const openSvcEdit = (s: ServiceTypeRow) => {
    setEditingSvc(s);
    setForm({
      name: s.name, duration_minutes: s.duration_minutes, price: Number(s.price) || 0,
      description: s.description || "", image_url: s.image_url || "",
      active: s.active, visible_in_portal: s.visible_in_portal,
      popular: s.popular, recommended: s.recommended,
    });
    setShowSvcModal(true);
  };
  const closeSvcModal = () => {
    setShowSvcModal(false); setEditingSvc(null);
  };
  const handleSubmitSvc = () => {
    if (!form.name.trim()) { toast.error("Informe o nome."); return; }
    if (!activeVT) { toast.error("Selecione um tipo de veículo primeiro."); return; }
    saveSvc.mutate({
      name: form.name.trim(),
      duration_minutes: Number(form.duration_minutes) || 60,
      price: Number(form.price) || 0,
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      active: form.active,
      visible_in_portal: form.visible_in_portal,
      popular: form.popular,
      recommended: form.recommended,
      vehicle_type: activeVT,
    });
  };

  const openVTAdd = () => {
    setEditingVT(null);
    setVtForm({ name: "", icon: "", description: "", active: true, visible_in_portal: true });
    setShowVTModal(true);
  };
  const openVTEdit = (v: VehicleTypeRow) => {
    setEditingVT(v);
    setVtForm({
      name: v.name,
      icon: v.icon || "",
      description: v.description || "",
      active: v.active,
      visible_in_portal: v.visible_in_portal ?? true,
    });
    setShowVTModal(true);
  };
  const submitVT = () => {
    if (!vtForm.name.trim()) { toast.error("Informe o nome."); return; }
    saveVT.mutate({
      id: editingVT?.id,
      name: vtForm.name.trim(),
      icon: vtForm.icon.trim() || null,
      description: vtForm.description.trim() || null,
      active: vtForm.active,
      visible_in_portal: vtForm.visible_in_portal,
    });
  };

  const requestDeleteVT = (v: VehicleTypeRow) => {
    const linked = serviceTypes.filter(s => s.vehicle_type === v.name).length;
    if (linked === 0) {
      if (confirm(`Tem certeza que deseja excluir "${v.name}"?`)) {
        deleteVT.mutate({ id: v.id, action: "" });
      }
      return;
    }
    setDeletingVT(v);
    setDeleteAction("");
    const fallback = vehicleTypes.find(x => x.id !== v.id && x.owner_id === user?.id);
    setMoveTargetVT(fallback?.name || "");
  };

  const loading = vtLoading || stLoading;

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
      className="px-4 sm:px-6 py-6 space-y-5"
    >
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((k) => (
          <div key={k.label}
            style={{
              background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff",
              border: `1px solid ${c.cardBorder}`,
              borderRadius: 16,
              padding: 16,
              boxShadow: c.cardShadow,
            }}>
            <div className="text-xl sm:text-2xl font-black mb-1"
              style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.02em" }}>
              {k.value}
            </div>
            <div className="text-xs font-semibold" style={{ color: c.textSecondary }}>{k.label}</div>
            <div className="text-[11px] mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ── Vehicle types section ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-bold text-base sm:text-lg" style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>
            Tipos de veículo
          </h3>
          <p className="text-xs" style={{ color: c.textMuted }}>
            Cada veículo tem sua própria lista de serviços e preços
          </p>
        </div>
        <button onClick={openVTAdd}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Plus className="w-3.5 h-3.5" /> Novo veículo
        </button>
      </div>

      {/* Vehicle type tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {vehicleTypes.length === 0 && !vtLoading && (
          <p className="text-sm" style={{ color: c.textMuted }}>Nenhum veículo cadastrado.</p>
        )}
        {vehicleTypes.map((v, idx) => {
          const isActive = activeVT === v.name;
          const isOwn = v.owner_id === user?.id;
          const ownVTs = vehicleTypes.filter(x => x.owner_id === user?.id);
          const ownIdx = ownVTs.findIndex(x => x.id === v.id);
          const canUp = isOwn && ownIdx > 0;
          const canDown = isOwn && ownIdx >= 0 && ownIdx < ownVTs.length - 1;
          return (
            <motion.div
              key={v.id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-1 flex-shrink-0"
            >
              <button
                onClick={() => setActiveVT(v.name)}
                title={v.description || v.name}
                className="flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: isActive ? c.accent : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"),
                  color: isActive ? "#040404" : c.textSecondary,
                  border: `1px solid ${isActive ? "transparent" : c.cardBorder}`,
                  opacity: v.active ? 1 : 0.5,
                  boxShadow: isActive ? `0 0 24px ${c.accent}33` : "none",
                }}>
                {v.icon ? <span className="text-base leading-none">{v.icon}</span> : <Car className="w-3.5 h-3.5" />}
                <span>{v.name}</span>
                {!v.active && <span className="text-[9px] opacity-70">(off)</span>}
                {!v.visible_in_portal && <EyeOff className="w-3 h-3 opacity-70" />}
              </button>
              {isOwn && (
                <div className="flex items-center gap-0.5">
                  <button onClick={() => reorderVT.mutate({ v, dir: -1 })} disabled={!canUp}
                    title="Mover para cima"
                    className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer disabled:opacity-30"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: "none" }}>
                    <ChevronUp className="w-3 h-3" style={{ color: c.textSecondary }} />
                  </button>
                  <button onClick={() => reorderVT.mutate({ v, dir: 1 })} disabled={!canDown}
                    title="Mover para baixo"
                    className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer disabled:opacity-30"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: "none" }}>
                    <ChevronDown className="w-3 h-3" style={{ color: c.textSecondary }} />
                  </button>
                  <button onClick={() => toggleVTActive.mutate(v)}
                    title={v.active ? "Desativar" : "Ativar"}
                    className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: "none" }}>
                    {v.active ? <ToggleRight className="w-3.5 h-3.5" style={{ color: c.accent }} /> : <ToggleLeft className="w-3.5 h-3.5" style={{ color: c.textDim }} />}
                  </button>
                  <button onClick={() => openVTEdit(v)}
                    title="Editar"
                    className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
                    style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: "none" }}>
                    <Pencil className="w-3 h-3" style={{ color: c.textSecondary }} />
                  </button>
                  <button onClick={() => requestDeleteVT(v)}
                    title="Excluir"
                    className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
                    style={{ background: "rgba(248,113,113,0.08)", border: "none" }}>
                    <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                  </button>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* ── Services section ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 pt-3">
        <div>
          <h3 className="font-bold text-base sm:text-lg" style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>
            Serviços de <span style={{ color: c.accent }}>{activeVT || "—"}</span>
          </h3>
          <p className="text-xs" style={{ color: c.textMuted }}>
            {filteredSvcs.length} {filteredSvcs.length === 1 ? "serviço" : "serviços"} cadastrados
          </p>
        </div>
        <button onClick={openSvcAdd}
          disabled={!activeVT}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Plus className="w-3.5 h-3.5" /> Novo serviço
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.03)" }} />
          ))}
        </div>
      ) : filteredSvcs.length === 0 ? (
        <div className="text-center py-12 rounded-2xl" style={{ background: c.isDark ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.02)", border: `1px dashed ${c.cardBorder}` }}>
          <p className="text-sm" style={{ color: c.textMuted }}>
            Nenhum serviço cadastrado para <strong>{activeVT || "este veículo"}</strong>.
          </p>
          <p className="text-xs mt-1" style={{ color: c.textDim }}>Clique em "Novo serviço" para começar.</p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activeVT}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4"
          >
            {filteredSvcs.map((s, i) => {
              const usage = allServices.filter(x => x.service_type === s.name).length;
              return (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: i * 0.04, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  style={{
                    background: c.isDark ? "rgba(255,255,255,0.028)" : "#fff",
                    border: `1px solid ${s.popular ? c.accentBorder : c.cardBorder}`,
                    borderRadius: 16,
                    boxShadow: c.cardShadow,
                    padding: 18,
                    position: "relative",
                    opacity: s.active ? 1 : 0.55,
                  }}
                >
                  {/* Top-right actions */}
                  <div className="absolute top-3 right-3 flex gap-1.5">
                    <button onClick={() => openSvcEdit(s)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                      style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: "none" }}>
                      <Pencil className="w-3 h-3" style={{ color: c.textSecondary }} />
                    </button>
                    <button onClick={() => { if (confirm(`Remover "${s.name}"?`)) deleteSvc.mutate(s.id); }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                      style={{ background: "rgba(248,113,113,0.08)", border: "none" }}>
                      <Trash2 className="w-3 h-3" style={{ color: "#f87171" }} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 mb-2 flex-wrap pr-16">
                    {s.popular && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1"
                        style={{ background: "rgba(255,240,0,0.12)", color: c.accent, border: "1px solid rgba(255,240,0,0.25)" }}>
                        <Flame className="w-2.5 h-2.5" /> Popular
                      </span>
                    )}
                    {s.recommended && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1"
                        style={{ background: "rgba(74,222,128,0.12)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.25)" }}>
                        <Star className="w-2.5 h-2.5" /> Recomendado
                      </span>
                    )}
                    {!s.visible_in_portal && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1"
                        style={{ background: "rgba(255,255,255,0.06)", color: c.textDim }}>
                        <EyeOff className="w-2.5 h-2.5" /> Oculto no portal
                      </span>
                    )}
                  </div>

                  <div className="text-2xl font-black mb-1"
                    style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent, letterSpacing: "-0.02em" }}>
                    {fmt(s.price)}
                  </div>

                  <h4 className="font-bold text-sm mb-1.5"
                    style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                    {s.name}
                  </h4>

                  {s.description && (
                    <p className="text-xs leading-relaxed mb-3" style={{ color: c.textMuted }}>
                      {s.description}
                    </p>
                  )}

                  <div style={{ height: 1, background: c.dividerColor, margin: "10px 0" }} />

                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="flex items-center gap-1.5 text-xs" style={{ color: c.textMuted }}>
                      <Clock className="w-3.5 h-3.5" /> {s.duration_minutes} min
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: c.textSecondary }}>
                      <TrendingUp className="w-3.5 h-3.5" /> {usage} realizados
                    </span>
                  </div>

                  {/* Quick toggles */}
                  <div className="flex items-center gap-2 mt-3">
                    <button onClick={() => toggleSvcField.mutate({ id: s.id, field: "active", value: !s.active })}
                      title={s.active ? "Desativar" : "Ativar"}
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md cursor-pointer"
                      style={{
                        background: s.active ? "rgba(74,222,128,0.1)" : "rgba(255,255,255,0.05)",
                        color: s.active ? "#4ade80" : c.textDim,
                        border: "none",
                      }}>
                      {s.active ? <Check className="w-3 h-3" /> : <ToggleLeft className="w-3 h-3" />}
                      {s.active ? "Ativo" : "Inativo"}
                    </button>
                    <button onClick={() => toggleSvcField.mutate({ id: s.id, field: "visible_in_portal", value: !s.visible_in_portal })}
                      title={s.visible_in_portal ? "Ocultar no portal" : "Mostrar no portal"}
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md cursor-pointer"
                      style={{
                        background: s.visible_in_portal ? "rgba(255,240,0,0.1)" : "rgba(255,255,255,0.05)",
                        color: s.visible_in_portal ? c.accent : c.textDim,
                        border: "none",
                      }}>
                      {s.visible_in_portal ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      Portal
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      )}

      {/* ── Service Add/Edit Modal ── */}
      <AnimatePresence>
        {showSvcModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            onClick={closeSvcModal}>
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
              <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                {editingSvc ? "Editar serviço" : "Novo serviço"}
              </h3>
              <p className="text-xs mb-4" style={{ color: c.textMuted }}>
                Para <strong>{activeVT}</strong>
              </p>

              <div className="space-y-3">
                <Field label="Nome" value={form.name} onChange={v => setForm({ ...form, name: v })} placeholder="Ex: Lavagem Premium" c={c} />
                <Field label="Descrição" value={form.description} onChange={v => setForm({ ...form, description: v })} placeholder="O que está incluso?" textarea c={c} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Preço (R$)" type="number" value={form.price} onChange={v => setForm({ ...form, price: Number(v) })} c={c} icon={DollarSign} />
                  <Field label="Duração (min)" type="number" value={form.duration_minutes} onChange={v => setForm({ ...form, duration_minutes: Number(v) })} c={c} icon={Clock} />
                </div>
                <Field label="URL da imagem (opcional)" value={form.image_url} onChange={v => setForm({ ...form, image_url: v })} placeholder="https://..." c={c} icon={ImageIcon} />

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <ToggleRow label="Ativo" value={form.active} onChange={v => setForm({ ...form, active: v })} c={c} />
                  <ToggleRow label="Visível no portal" value={form.visible_in_portal} onChange={v => setForm({ ...form, visible_in_portal: v })} c={c} />
                  <ToggleRow label="Popular" value={form.popular} onChange={v => setForm({ ...form, popular: v })} c={c} />
                  <ToggleRow label="Recomendado" value={form.recommended} onChange={v => setForm({ ...form, recommended: v })} c={c} />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-5">
                <button onClick={closeSvcModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", color: c.textSecondary, border: `1px solid ${c.cardBorder}` }}>
                  Cancelar
                </button>
                <button onClick={handleSubmitSvc} disabled={saveSvc.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: c.accent, color: "#040404", border: "none" }}>
                  {saveSvc.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  {editingSvc ? "Salvar" : "Adicionar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Vehicle Type Add/Edit Modal ── */}
      <AnimatePresence>
        {showVTModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
            onClick={() => setShowVTModal(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-md max-h-[92vh] overflow-y-auto"
              style={{
                background: c.isDark ? "#0c0c0c" : "#fff",
                border: `1px solid ${c.cardBorder}`,
                borderRadius: 20,
                padding: 22,
              }}>
              <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                {editingVT ? "Editar tipo de veículo" : "Novo tipo de veículo"}
              </h3>
              <div className="space-y-3">
                <Field label="Nome" value={vtForm.name} onChange={(v: string) => setVtForm({ ...vtForm, name: v })} placeholder="Ex: Superbike" c={c} />
                <Field label="Ícone (emoji)" value={vtForm.icon} onChange={(v: string) => setVtForm({ ...vtForm, icon: v })} placeholder="🏍️ 🚗 🚙 🛻 🚐" c={c} />
                <Field label="Descrição" value={vtForm.description} onChange={(v: string) => setVtForm({ ...vtForm, description: v })} placeholder="Breve descrição (opcional)" textarea c={c} />
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <ToggleRow label="Ativo" value={vtForm.active} onChange={(v: boolean) => setVtForm({ ...vtForm, active: v })} c={c} />
                  <ToggleRow label="Visível no portal" value={vtForm.visible_in_portal} onChange={(v: boolean) => setVtForm({ ...vtForm, visible_in_portal: v })} c={c} />
                </div>
                {editingVT && (
                  <p className="text-[11px]" style={{ color: c.textDim }}>
                    Ordem atual: <strong>{editingVT.display_order}</strong> · use as setas ▲▼ na lista para reorganizar.
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 mt-5">
                <button onClick={() => setShowVTModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", color: c.textSecondary, border: `1px solid ${c.cardBorder}` }}>
                  Cancelar
                </button>
                <button onClick={submitVT} disabled={saveVT.isPending}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  style={{ background: c.accent, color: "#040404", border: "none" }}>
                  {saveVT.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                  {editingVT ? "Salvar" : "Adicionar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Smart Delete Modal (when VT has linked services) ── */}
      <AnimatePresence>
        {deletingVT && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(6px)" }}
            onClick={() => setDeletingVT(null)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-md"
              style={{
                background: c.isDark ? "#0c0c0c" : "#fff",
                border: `1px solid ${c.cardBorder}`,
                borderRadius: 20,
                padding: 22,
              }}>
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-5 h-5" style={{ color: "#f87171" }} />
                <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                  Excluir "{deletingVT.name}"?
                </h3>
              </div>
              {(() => {
                const linked = serviceTypes.filter(s => s.vehicle_type === deletingVT.name);
                const others = vehicleTypes.filter(x => x.id !== deletingVT.id && x.owner_id === user?.id && x.active);
                return (
                  <>
                    <p className="text-xs mb-4" style={{ color: c.textMuted }}>
                      Existem <strong>{linked.length}</strong> serviço(s) vinculado(s) a este tipo. Escolha o que fazer:
                    </p>
                    <div className="space-y-2">
                      <button onClick={() => setDeleteAction("move")}
                        className="w-full flex items-start gap-2 p-3 rounded-xl text-left cursor-pointer"
                        style={{
                          background: deleteAction === "move" ? "rgba(255,240,0,0.08)" : (c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"),
                          border: `1px solid ${deleteAction === "move" ? "rgba(255,240,0,0.3)" : c.cardBorder}`,
                        }}>
                        <ArrowRightLeft className="w-4 h-4 mt-0.5" style={{ color: c.accent }} />
                        <div className="flex-1">
                          <div className="text-xs font-bold" style={{ color: c.textPrimary }}>Mover serviços para outro tipo</div>
                          <div className="text-[11px]" style={{ color: c.textMuted }}>Mantém os serviços, apenas troca o tipo de veículo.</div>
                        </div>
                      </button>
                      {deleteAction === "move" && (
                        <select value={moveTargetVT} onChange={e => setMoveTargetVT(e.target.value)}
                          className="w-full text-sm rounded-xl px-3 py-2.5"
                          style={{
                            background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
                            border: `1px solid ${c.cardBorder}`, color: c.textPrimary, outline: "none",
                          }}>
                          <option value="">Selecione o destino…</option>
                          {others.map(o => <option key={o.id} value={o.name}>{o.name}</option>)}
                        </select>
                      )}
                      <button onClick={() => setDeleteAction("cascade")}
                        className="w-full flex items-start gap-2 p-3 rounded-xl text-left cursor-pointer"
                        style={{
                          background: deleteAction === "cascade" ? "rgba(248,113,113,0.1)" : (c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"),
                          border: `1px solid ${deleteAction === "cascade" ? "rgba(248,113,113,0.4)" : c.cardBorder}`,
                        }}>
                        <Trash2 className="w-4 h-4 mt-0.5" style={{ color: "#f87171" }} />
                        <div className="flex-1">
                          <div className="text-xs font-bold" style={{ color: c.textPrimary }}>Excluir junto os serviços</div>
                          <div className="text-[11px]" style={{ color: c.textMuted }}>Remove permanentemente os {linked.length} serviço(s).</div>
                        </div>
                      </button>
                    </div>
                    <div className="flex justify-end gap-2 mt-5">
                      <button onClick={() => setDeletingVT(null)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ background: c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)", color: c.textSecondary, border: `1px solid ${c.cardBorder}` }}>
                        Cancelar
                      </button>
                      <button
                        disabled={
                          deleteVT.isPending ||
                          !deleteAction ||
                          (deleteAction === "move" && !moveTargetVT)
                        }
                        onClick={() => deleteVT.mutate({ id: deletingVT.id, action: deleteAction, target: moveTargetVT })}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                        style={{ background: "#f87171", color: "#fff", border: "none" }}>
                        {deleteVT.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
                        Confirmar exclusão
                      </button>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Small components ─────────────────────────────────────────────────────
function Field({ label, value, onChange, placeholder, type = "text", textarea, icon: Icon, c }: any) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: c.textMuted }}>{label}</label>
      <div className="relative">
        {Icon && <Icon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: c.textDim }} />}
        {textarea ? (
          <textarea
            value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={2}
            className="w-full text-sm rounded-xl px-3 py-2.5 resize-none"
            style={{
              background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
              border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
              color: c.textPrimary, outline: "none",
            }}
          />
        ) : (
          <input
            type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
            className="w-full text-sm rounded-xl py-2.5 px-3"
            style={{
              background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
              border: `1px solid ${c.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
              color: c.textPrimary, outline: "none",
              paddingLeft: Icon ? 36 : 12,
            }}
          />
        )}
      </div>
    </div>
  );
}

function ToggleRow({ label, value, onChange, c }: any) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer"
      style={{
        background: value ? "rgba(255,240,0,0.08)" : (c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"),
        border: `1px solid ${value ? "rgba(255,240,0,0.3)" : c.cardBorder}`,
      }}>
      <span className="text-xs font-semibold" style={{ color: value ? c.accent : c.textSecondary }}>{label}</span>
      {value ? <ToggleRight className="w-4 h-4" style={{ color: c.accent }} /> : <ToggleLeft className="w-4 h-4" style={{ color: c.textDim }} />}
    </button>
  );
}
