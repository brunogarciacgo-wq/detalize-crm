import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Plus, Users, UserCheck, Briefcase, DollarSign,
  X, Wrench, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ────────────────────────────────────────────────────────────────────
interface Professional {
  id: string;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  commissionPercent: number;
  active: boolean;
  servicesThisMonth: number;
  commissionAccumulated: number;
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

function StatusBadge({ active, isDark }: { active: boolean; isDark: boolean }) {
  const cl = active
    ? { dc: "#22c55e", db: "rgba(34,197,94,0.12)", lc: "#15803d", lb: "rgba(21,128,61,0.1)" }
    : { dc: "#f87171", db: "rgba(248,113,113,0.1)", lc: "#c0392b", lb: "rgba(192,57,43,0.08)" };
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap"
      style={{ background: isDark ? cl.db : cl.lb, color: isDark ? cl.dc : cl.lc, border: `1px solid ${isDark ? cl.dc : cl.lc}30` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: isDark ? cl.dc : cl.lc }} />
      {active ? "Ativo" : "Inativo"}
    </span>
  );
}

// ── Add Dialog ───────────────────────────────────────────────────────────────
function AddProfessionalDialog({ open, onClose, onAdd, isDark, c, saving }: {
  open: boolean; onClose: () => void;
  onAdd: (p: { name: string; email: string; phone: string; specialty: string; commissionPercent: number }) => void;
  isDark: boolean; c: ReturnType<typeof useColors>; saving: boolean;
}) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", specialty: "", commissionPercent: 30 });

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
    if (!form.name) { toast.error("Nome e obrigatorio"); return; }
    onAdd(form);
    setForm({ name: "", email: "", phone: "", specialty: "", commissionPercent: 30 });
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
              Novo Profissional
            </h3>
            <button onClick={onClose} className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", border: `1px solid ${c.cardBorder}` }}>
              <X className="w-4 h-4" style={{ color: c.textMuted as string }} />
            </button>
          </div>
          <div className="space-y-3">
            <div><label style={labelSt}>Nome</label><input style={inputSt} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nome completo" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>E-mail</label><input style={inputSt} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@suaempresa.com" /></div>
              <div><label style={labelSt}>Telefone</label><input style={inputSt} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="(17) 99999-0000" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label style={labelSt}>Especialidade</label><input style={inputSt} value={form.specialty} onChange={e => setForm(f => ({ ...f, specialty: e.target.value }))} placeholder="Polimento, Vitrificacao..." /></div>
              <div><label style={labelSt}>Comissao (%)</label><input type="number" style={inputSt} value={form.commissionPercent} onChange={e => setForm(f => ({ ...f, commissionPercent: Number(e.target.value) }))} min={0} max={100} /></div>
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
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Adicionar
            </motion.button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Profissionais() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const ownerId = user?.id;

  // Fetch professionals: profiles joined with user_roles (profissional), employee_schedules, commission_rules, commissions
  const { data: professionals = [], isLoading: loading } = useQuery({
    queryKey: ["professionals", ownerId],
    queryFn: async () => {
      if (!ownerId) return [];

      // 1. Get all user_ids with role='profissional'
      const { data: roles, error: rolesErr } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "profissional" as any);
      if (rolesErr) { toast.error("Erro ao carregar profissionais"); throw rolesErr; }
      if (!roles || roles.length === 0) return [];

      const profUserIds = roles.map(r => r.user_id);

      // 2. Get profiles for these users
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, nome")
        .in("id", profUserIds);

      // 3. Get employee_schedules for active status
      const { data: schedules } = await supabase
        .from("employee_schedules")
        .select("user_id, is_active")
        .eq("owner_id", ownerId)
        .in("user_id", profUserIds);

      // 4. Get commission_rules for commission percentage
      const { data: rules } = await supabase
        .from("commission_rules")
        .select("employee_id, commission_value, service_type")
        .eq("owner_id", ownerId)
        .in("employee_id", profUserIds);

      // 5. Get services this month for each professional
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];
      const { data: commissions } = await supabase
        .from("commissions")
        .select("employee_id, amount")
        .eq("owner_id", ownerId)
        .in("employee_id", profUserIds);

      // 6. Count services this month from services table
      const { data: monthServices } = await supabase
        .from("services")
        .select("id, client_id")
        .eq("owner_id", ownerId)
        .gte("service_date", monthStart);

      // Build professional objects
      const scheduleMap = new Map((schedules || []).map(s => [s.user_id, s.is_active]));
      const ruleMap = new Map<string, number>();
      const specialtyMap = new Map<string, string>();
      (rules || []).forEach(r => {
        ruleMap.set(r.employee_id, Number(r.commission_value));
        specialtyMap.set(r.employee_id, r.service_type || "");
      });
      const commissionMap = new Map<string, number>();
      (commissions || []).forEach(c => {
        commissionMap.set(c.employee_id, (commissionMap.get(c.employee_id) || 0) + Number(c.amount || 0));
      });

      const result: Professional[] = (profiles || []).map(p => ({
        id: p.id,
        name: p.nome,
        email: "",
        phone: "",
        specialty: specialtyMap.get(p.id) || "Geral",
        commissionPercent: ruleMap.get(p.id) || 0,
        active: scheduleMap.get(p.id) ?? true,
        servicesThisMonth: 0, // Will compute below
        commissionAccumulated: commissionMap.get(p.id) || 0,
      }));

      return result;
    },
    enabled: !!ownerId,
  });

  const addMutation = useMutation({
    mutationFn: async (p: { name: string; email: string; phone: string; specialty: string; commissionPercent: number }) => {
      // Create a profile entry for the professional
      // In a real multi-tenant system, this would create an auth user + profile + role
      // For now, create profile + user_role + employee_schedule + commission_rule
      const newId = crypto.randomUUID();

      const { error: profileErr } = await supabase
        .from("profiles")
        .insert({ id: newId, nome: p.name });
      if (profileErr) throw profileErr;

      const { error: roleErr } = await supabase
        .from("user_roles")
        .insert({ user_id: newId, role: "profissional" as any });
      if (roleErr) throw roleErr;

      const { error: schedErr } = await supabase
        .from("employee_schedules")
        .insert({ user_id: newId, owner_id: ownerId!, is_active: true });
      if (schedErr) throw schedErr;

      if (p.commissionPercent > 0 && p.specialty) {
        const { error: ruleErr } = await supabase
          .from("commission_rules")
          .insert({
            owner_id: ownerId!,
            employee_id: newId,
            service_type: p.specialty,
            commission_type: "percentage",
            commission_value: p.commissionPercent,
          });
        if (ruleErr) throw ruleErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["professionals", ownerId] });
      toast.success("Profissional adicionado");
      setShowAdd(false);
    },
    onError: () => toast.error("Erro ao adicionar profissional"),
  });

  const filtered = professionals.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.specialty.toLowerCase().includes(search.toLowerCase())
  );

  const totalActive = professionals.filter(p => p.active).length;
  const totalServicesMonth = professionals.reduce((s, p) => s + p.servicesThisMonth, 0);
  const totalCommission = professionals.reduce((s, p) => s + p.commissionAccumulated, 0);

  const kpis = [
    { label: "Total",           value: professionals.length, sub: "profissionais",  icon: Users },
    { label: "Ativos hoje",     value: totalActive,          sub: "trabalhando",    icon: UserCheck },
    { label: "Servicos do mes", value: totalServicesMonth,   sub: "realizados",     icon: Briefcase },
    { label: "Comissao total",  value: `R$ ${totalCommission.toLocaleString("pt-BR")}`, sub: "acumulado no mes", icon: DollarSign },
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
                {loading ? "..." : k.value}
              </div>
              <div className="text-xs font-semibold mt-1" style={{ color: c.textSecondary }}>{k.label}</div>
              <div className="text-xs mt-0.5" style={{ color: c.textDim }}>{k.sub}</div>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Search + Add */}
      <motion.div variants={up} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
          <Search className="w-3.5 h-3.5 flex-shrink-0" style={{ color: c.textMuted }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar profissional..."
            style={{ background: "none", border: "none", outline: "none", color: c.textPrimary as string, fontSize: 13, fontFamily: "'Inter',sans-serif", width: 220 }}
            className="placeholder:text-gray-500" />
        </div>
        <motion.button onClick={() => setShowAdd(true)} whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{ background: c.accent, color: "#040404", border: "none" }}>
          <Plus className="w-3.5 h-3.5" /> Novo profissional
        </motion.button>
      </motion.div>

      {/* Table */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <div className="mb-5">
            <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary, letterSpacing: "-0.01em" }}>
              Equipe
            </h3>
            <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>
              {loading ? "Carregando..." : `${filtered.length} profissional${filtered.length !== 1 ? "is" : ""} encontrado${filtered.length !== 1 ? "s" : ""}`}
            </p>
          </div>

          {/* Header */}
          <div className="grid grid-cols-12 gap-2 px-3 pb-2 text-xs font-semibold uppercase tracking-wider"
            style={{ color: c.textDim, borderBottom: `1px solid ${c.dividerColor}` }}>
            <div className="col-span-3">Profissional</div>
            <div className="col-span-2">Especialidade</div>
            <div className="col-span-1">Comissao</div>
            <div className="col-span-2">Servicos/Mes</div>
            <div className="col-span-2 text-right">Comissao Acum.</div>
            <div className="col-span-2 text-right">Status</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-14 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
              <span className="text-xs" style={{ color: c.textMuted }}>Carregando profissionais...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-3">
              <Users className="w-10 h-10" style={{ color: c.textDim }} />
              <p style={{ color: c.textMuted, fontSize: 13 }}>
                {search ? "Nenhum profissional encontrado" : "Nenhum profissional cadastrado"}
              </p>
              {!search && (
                <p className="text-xs" style={{ color: c.textDim }}>Clique em "Novo profissional" para adicionar</p>
              )}
            </div>
          ) : (
            filtered.map((p, i) => (
              <motion.div key={p.id}
                initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.05 + i * 0.025, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-12 gap-2 px-3 py-3.5 rounded-xl cursor-pointer group"
                style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${c.dividerColor}` : "none" }}
                whileHover={{ backgroundColor: c.rowHover, x: 2, transition: { duration: 0.12 } }}>

                <div className="col-span-3 flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
                    style={{ background: c.avatarBg, color: c.accent }}>{p.name[0]}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: c.textPrimary }}>{p.name}</div>
                    <div className="text-xs truncate" style={{ color: c.textMuted }}>{p.phone || p.email || "--"}</div>
                  </div>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-xs" style={{ color: c.textSecondary }}>{p.specialty}</span>
                </div>
                <div className="col-span-1 flex items-center">
                  <span className="text-xs font-bold" style={{ color: c.accent }}>{p.commissionPercent}%</span>
                </div>
                <div className="col-span-2 flex items-center">
                  <div className="flex items-center gap-1.5">
                    <Wrench className="w-3 h-3" style={{ color: c.textDim }} />
                    <span className="text-xs font-semibold" style={{ color: c.textPrimary }}>{p.servicesThisMonth}</span>
                  </div>
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  <span className="text-xs font-bold" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>
                    R$ {p.commissionAccumulated.toLocaleString("pt-BR")}
                  </span>
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  <StatusBadge active={p.active} isDark={c.isDark} />
                </div>
              </motion.div>
            ))
          )}
        </GlassCard>
      </motion.div>

      {/* Add Dialog */}
      <AnimatePresence>
        {showAdd && (
          <AddProfessionalDialog
            open={showAdd}
            onClose={() => setShowAdd(false)}
            isDark={c.isDark}
            c={c}
            saving={addMutation.isPending}
            onAdd={(p) => addMutation.mutate(p)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
