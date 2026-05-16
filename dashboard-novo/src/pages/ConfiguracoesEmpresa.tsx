import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Building2, Clock, Bell, Plug, Save, ToggleLeft, ToggleRight,
  CheckCircle2, XCircle, Calendar, Phone, Mail, MapPin, FileText, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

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

function Toggle({ on, onToggle, isDark }: { on: boolean; onToggle: () => void; isDark: boolean }) {
  return (
    <motion.button onClick={onToggle} whileTap={{ scale: 0.95 }} className="cursor-pointer"
      style={{ background: "none", border: "none", padding: 0 }}>
      {on ? <ToggleRight className="w-7 h-7" style={{ color: "#22c55e" }} /> : <ToggleLeft className="w-7 h-7" style={{ color: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }} />}
    </motion.button>
  );
}

const TABS = [
  { id: "dados", label: "Dados da Empresa", icon: Building2 },
  { id: "horarios", label: "Horarios", icon: Clock },
  { id: "notificacoes", label: "Notificacoes", icon: Bell },
  { id: "integracoes", label: "Integracoes", icon: Plug },
];

const DAYS = ["Segunda", "Terca", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"];

const INTEGRATIONS = [
  { name: "Google Calendar", desc: "Sincronize agendamentos", connected: true, color: "#4285f4" },
  { name: "WhatsApp Business", desc: "Envie lembretes automaticos", connected: false, color: "#25d366" },
  { name: "Instagram", desc: "Conecte seu perfil", connected: false, color: "#e1306c" },
  { name: "Google Meu Negocio", desc: "Gerencie sua presenca online", connected: false, color: "#4285f4" },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ConfiguracoesEmpresa() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("dados");

  // ── Fetch company_settings ──
  const { data: companySettings, isLoading } = useQuery({
    queryKey: ["company-settings", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from("company_settings")
        .select("*")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // ── Form state for company data ──
  const [companyName, setCompanyName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (companySettings) {
      setCompanyName(companySettings.company_name || "");
      setCnpj(companySettings.cnpj || "");
      setAddress(companySettings.address || "");
      setPhone(companySettings.phone || "");
    }
    if (user?.email) {
      setEmail(user.email);
    }
  }, [companySettings, user]);

  // ── Save mutation ──
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("Nao autenticado");
      if (companySettings?.id) {
        const { error } = await supabase
          .from("company_settings")
          .update({
            company_name: companyName,
            cnpj,
            address,
            phone,
            updated_at: new Date().toISOString(),
          })
          .eq("id", companySettings.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("company_settings")
          .insert({
            owner_id: user.id,
            company_name: companyName,
            cnpj,
            address,
            phone,
          });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
      toast.success("Dados salvos com sucesso!");
    },
    onError: (err: any) => {
      toast.error("Erro ao salvar: " + (err.message || "Tente novamente"));
    },
  });

  // ── Notification state (local, connected to tenant_config) ──
  const [notifications, setNotifications] = useState({
    whatsLembrete: true, whatsConfirmacao: true, whatsMarketing: false,
    emailLembrete: true, emailConfirmacao: true, emailMarketing: true,
    pushLembrete: false, pushConfirmacao: true, pushMarketing: false,
  });

  // ── Schedule state ──
  const [schedule, setSchedule] = useState(
    DAYS.map((d, i) => ({ day: d, open: i < 6, start: "08:00", end: i === 5 ? "12:00" : "18:00" }))
  );

  const inputSt: React.CSSProperties = {
    width: "100%", background: c.inputBg, border: `1px solid ${c.inputBorder}`,
    borderRadius: 10, color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif",
    padding: "10px 12px", outline: "none",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: c.textMuted, marginBottom: 4, display: "block",
  };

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

      {/* Tabs */}
      <motion.div variants={up} className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map(tab => (
          <motion.button key={tab.id} onClick={() => setActiveTab(tab.id)} whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              background: activeTab === tab.id ? c.accentDim : c.inputBg,
              border: `1px solid ${activeTab === tab.id ? c.accentBorder : c.inputBorder}`,
              color: activeTab === tab.id ? c.accent : c.textSecondary,
            }}>
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </motion.button>
        ))}
      </motion.div>

      {/* Dados da Empresa */}
      {activeTab === "dados" && (
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-base mb-5" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Dados da Empresa</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div><label style={labelSt}>Nome da empresa</label><input style={inputSt} value={companyName} onChange={e => setCompanyName(e.target.value)} /></div>
                <div><label style={labelSt}>CNPJ</label><input style={inputSt} value={cnpj} onChange={e => setCnpj(e.target.value)} /></div>
              </div>
              <div><label style={labelSt}>Endereco</label><input style={inputSt} value={address} onChange={e => setAddress(e.target.value)} /></div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div><label style={labelSt}>Telefone</label><input style={inputSt} value={phone} onChange={e => setPhone(e.target.value)} /></div>
                <div><label style={labelSt}>E-mail</label><input style={inputSt} value={email} onChange={e => setEmail(e.target.value)} /></div>
                <div><label style={labelSt}>Logo</label>
                  <div className="flex items-center gap-3 px-3 py-2 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: c.accentDim }}>
                      <FileText className="w-4 h-4" style={{ color: c.accent }} />
                    </div>
                    <span className="text-xs" style={{ color: c.textMuted }}>
                      {companySettings?.logo_url ? companySettings.logo_url.split("/").pop() : "Sem logo"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <motion.button
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-50"
                  style={{ background: c.accent, color: "#040404", border: "none" }}>
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saveMutation.isPending ? "Salvando..." : "Salvar"}
                </motion.button>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      )}

      {/* Horarios */}
      {activeTab === "horarios" && (
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-base mb-5" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Horarios de Funcionamento</h3>
            <div className="space-y-3">
              {schedule.map((s, i) => (
                <div key={s.day} className="flex items-center gap-4 px-4 py-3 rounded-xl"
                  style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, opacity: s.open ? 1 : 0.5 }}>
                  <Toggle on={s.open} onToggle={() => setSchedule(prev => prev.map((p, j) => j === i ? { ...p, open: !p.open } : p))} isDark={c.isDark} />
                  <span className="text-sm font-semibold w-24" style={{ color: c.textPrimary }}>{s.day}</span>
                  {s.open ? (
                    <div className="flex items-center gap-2">
                      <input type="time" value={s.start} onChange={e => setSchedule(prev => prev.map((p, j) => j === i ? { ...p, start: e.target.value } : p))}
                        style={{ ...inputSt, width: 120 }} />
                      <span style={{ color: c.textMuted, fontSize: 12 }}>ate</span>
                      <input type="time" value={s.end} onChange={e => setSchedule(prev => prev.map((p, j) => j === i ? { ...p, end: e.target.value } : p))}
                        style={{ ...inputSt, width: 120 }} />
                    </div>
                  ) : (
                    <span className="text-xs" style={{ color: c.textMuted }}>Fechado</span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-4">
              <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: c.accent, color: "#040404", border: "none" }}>
                <Save className="w-4 h-4" /> Salvar Horarios
              </motion.button>
            </div>
          </GlassCard>
        </motion.div>
      )}

      {/* Notificacoes */}
      {activeTab === "notificacoes" && (
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-base mb-5" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Notificacoes</h3>
            {[
              { group: "WhatsApp", items: [
                { key: "whatsLembrete", label: "Lembrete de agendamento" },
                { key: "whatsConfirmacao", label: "Confirmacao de servico" },
                { key: "whatsMarketing", label: "Promocoes e marketing" },
              ]},
              { group: "E-mail", items: [
                { key: "emailLembrete", label: "Lembrete de agendamento" },
                { key: "emailConfirmacao", label: "Confirmacao de servico" },
                { key: "emailMarketing", label: "Newsletter e promocoes" },
              ]},
              { group: "Push", items: [
                { key: "pushLembrete", label: "Lembrete de agendamento" },
                { key: "pushConfirmacao", label: "Confirmacao de servico" },
                { key: "pushMarketing", label: "Ofertas especiais" },
              ]},
            ].map(group => (
              <div key={group.group} className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: c.textMuted }}>{group.group}</p>
                <div className="space-y-2">
                  {group.items.map(item => (
                    <div key={item.key} className="flex items-center justify-between px-4 py-2.5 rounded-xl"
                      style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                      <span className="text-sm" style={{ color: c.textPrimary }}>{item.label}</span>
                      <Toggle on={notifications[item.key as keyof typeof notifications]} onToggle={() => setNotifications(prev => ({ ...prev, [item.key]: !prev[item.key as keyof typeof prev] }))} isDark={c.isDark} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </GlassCard>
        </motion.div>
      )}

      {/* Integracoes */}
      {activeTab === "integracoes" && (
        <motion.div variants={up}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <h3 className="font-bold text-base mb-5" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Integracoes</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {INTEGRATIONS.map(int => (
                <div key={int.name} className="flex items-center gap-4 px-4 py-4 rounded-xl"
                  style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${int.color}20` }}>
                    <Plug className="w-5 h-5" style={{ color: int.color }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>{int.name}</p>
                    <p className="text-xs" style={{ color: c.textMuted }}>{int.desc}</p>
                  </div>
                  {int.connected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{ background: c.isDark ? "rgba(34,197,94,0.12)" : "rgba(21,128,61,0.1)", color: c.isDark ? "#22c55e" : "#15803d" }}>
                      <CheckCircle2 className="w-3 h-3" /> Conectado
                    </span>
                  ) : (
                    <motion.button whileTap={{ scale: 0.95 }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ background: c.accentDim, border: `1px solid ${c.accentBorder}`, color: c.accent }}>
                      Conectar
                    </motion.button>
                  )}
                </div>
              ))}
            </div>
          </GlassCard>
        </motion.div>
      )}
    </motion.div>
  );
}
