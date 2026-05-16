import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Building2, User, Bell, Link2, Save, Camera, Crown, Loader2 } from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useCompanySettings } from "../hooks/useResetData";
import { useTenant } from "@/hooks/useTenant";
import { toast } from "sonner";

const tabs = [
  { id: "empresa",       label: "Empresa",       icon: Building2 },
  { id: "perfil",        label: "Perfil",         icon: User },
  { id: "notificacoes",  label: "Notificacoes",   icon: Bell },
  { id: "integracoes",   label: "Integracoes",    icon: Link2 },
];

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

function Field({ label, value, onChange, type = "text", isDark, c, half = false, disabled = false }: any) {
  return (
    <div className={half ? "col-span-1" : "col-span-2"}>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: c.textMuted }}>{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
        className="w-full text-sm rounded-xl px-3 py-2.5"
        style={{
          background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
          border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"}`,
          color: disabled ? c.textDim : c.textPrimary,
          fontFamily: "'Inter',sans-serif",
          outline: "none",
          transition: "border-color 0.2s",
          opacity: disabled ? 0.6 : 1,
        }}
        onFocus={e => { if (!disabled) e.target.style.borderColor = c.accentBorder; }}
        onBlur={e => { e.target.style.borderColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.09)"; }}
      />
    </div>
  );
}

function Toggle({ label, desc, value, isDark, c }: any) {
  const [on, setOn] = useState(value);
  return (
    <div className="flex items-center justify-between py-3" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
      <div>
        <div className="text-sm font-semibold" style={{ color: c.textPrimary }}>{label}</div>
        <div className="text-xs mt-0.5" style={{ color: c.textMuted }}>{desc}</div>
      </div>
      <button onClick={() => setOn(!on)} className="relative w-10 h-6 rounded-full transition-all duration-200 cursor-pointer flex-shrink-0"
        style={{ background: on ? c.accent : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.12)"), border: "none" }}>
        <motion.span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full"
          style={{ background: on ? "#040404" : (isDark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.3)") }}
          animate={{ x: on ? 16 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
      </button>
    </div>
  );
}

function fmtSubscriptionStatus(status: string): { label: string; color: string } {
  switch (status) {
    case "active":   return { label: "Ativo", color: "#22c55e" };
    case "trialing": return { label: "Periodo de teste", color: "#fff000" };
    case "past_due": return { label: "Pagamento pendente", color: "#f59e0b" };
    case "cancelled": return { label: "Cancelado", color: "#f87171" };
    default: return { label: status, color: "#888" };
  }
}

export default function Configuracoes() {
  const c = useColors();
  const [activeTab, setActiveTab] = useState("empresa");
  const { settings, userEmail, loading, saving, saveSettings } = useCompanySettings();
  const { subscription, loading: tenantLoading } = useTenant();

  // Local editable state for empresa tab
  const [companyName, setCompanyName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  // Extra fields (local only, not in DB yet)
  const [email, setEmail] = useState("contato@suaempresa.com.br");
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("18:00");
  const [instagram, setInstagram] = useState("@suaempresa");
  const [website, setWebsite] = useState("www.suaempresa.com.br");

  useEffect(() => {
    if (!loading) {
      setCompanyName(settings.company_name);
      setCnpj(settings.cnpj);
      setPhone(settings.phone);
      setAddress(settings.address);
    }
  }, [loading, settings]);

  const handleSaveEmpresa = async () => {
    const ok = await saveSettings({ company_name: companyName, cnpj, phone, address });
    if (ok) toast.success("Configuracoes salvas!");
    else toast.error("Erro ao salvar. Tente novamente.");
  };

  // Subscription info
  const planName = (subscription as any)?.plans?.name || (subscription as any)?.plan?.name || "Sem plano";
  const planSlug = (subscription as any)?.plans?.slug || (subscription as any)?.plan?.slug || "";
  const subStatus = subscription ? fmtSubscriptionStatus(subscription.status) : null;
  const trialEnd = subscription?.trial_end ? new Date(subscription.trial_end).toLocaleDateString("pt-BR") : null;
  const periodEnd = subscription?.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString("pt-BR") : null;

  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Tabs */}
      <motion.div variants={up}>
        <div className="flex items-center gap-1 p-1 rounded-xl w-fit"
          style={{ background: c.isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", border: `1px solid ${c.cardBorder}` }}>
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{
                background: activeTab === t.id ? c.accent : "transparent",
                color: activeTab === t.id ? "#040404" : c.textSecondary,
                border: "none",
              }}>
              <t.icon className="w-3.5 h-3.5" />{t.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Tab content */}
      <motion.div variants={up}>
        {activeTab === "empresa" && (
          <div className="space-y-5">
            <Card isDark={c.isDark} style={{ padding: "28px" }}>
              <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Dados da Empresa</h3>
              <p className="text-xs mb-6" style={{ color: c.textMuted }}>Informacoes exibidas para clientes e documentos fiscais</p>
              {loading ? (
                <div className="space-y-3">
                  {[1,2,3,4].map(i => <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />)}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Nome da empresa"    value={companyName} onChange={setCompanyName} isDark={c.isDark} c={c} />
                  <Field label="CNPJ"               value={cnpj}        onChange={setCnpj}        isDark={c.isDark} c={c} half />
                  <Field label="Telefone principal" value={phone}       onChange={setPhone}       isDark={c.isDark} c={c} half />
                  <Field label="E-mail de contato"  value={email}       onChange={setEmail}       isDark={c.isDark} c={c} />
                  <Field label="Endereco"           value={address}     onChange={setAddress}     isDark={c.isDark} c={c} />
                  <Field label="Abre as"   value={openTime}  onChange={setOpenTime}  type="time" isDark={c.isDark} c={c} half />
                  <Field label="Fecha as"  value={closeTime} onChange={setCloseTime} type="time" isDark={c.isDark} c={c} half />
                  <Field label="Instagram" value={instagram} onChange={setInstagram} isDark={c.isDark} c={c} half />
                  <Field label="Website"   value={website}   onChange={setWebsite}   isDark={c.isDark} c={c} half />
                </div>
              )}
              <div className="flex justify-end mt-6">
                <button onClick={handleSaveEmpresa} disabled={saving}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                  style={{ background: saving ? "rgba(255,240,0,0.5)" : c.accent, color: "#040404", border: "none" }}>
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <Save className="w-4 h-4" /> {saving ? "Salvando..." : "Salvar alteracoes"}
                </button>
              </div>
            </Card>

            {/* Subscription / Plan Info */}
            <Card isDark={c.isDark} style={{ padding: "28px" }}>
              <div className="flex items-center gap-2 mb-1">
                <Crown className="w-4 h-4" style={{ color: c.accent }} />
                <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Plano Atual</h3>
              </div>
              <p className="text-xs mb-5" style={{ color: c.textMuted }}>Informacoes da sua assinatura</p>
              {tenantLoading ? (
                <div className="h-16 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />
              ) : subscription ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: c.isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${c.dividerColor}` }}>
                    <div>
                      <div className="text-lg font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{planName}</div>
                      <div className="text-xs mt-0.5" style={{ color: c.textMuted }}>
                        Ciclo: {subscription.billing_cycle === "monthly" ? "Mensal" : "Anual"}
                        {periodEnd && ` — Vence em ${periodEnd}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {subStatus && (
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold" style={{ background: `${subStatus.color}18`, color: subStatus.color, border: `1px solid ${subStatus.color}30` }}>
                          {subStatus.label}
                        </span>
                      )}
                    </div>
                  </div>
                  {trialEnd && subscription.status === "trialing" && (
                    <p className="text-xs" style={{ color: c.textMuted }}>
                      Periodo de teste termina em {trialEnd}.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm" style={{ color: c.textMuted }}>Nenhuma assinatura ativa encontrada.</p>
              )}
            </Card>
          </div>
        )}

        {activeTab === "perfil" && (
          <Card isDark={c.isDark} style={{ padding: "28px" }}>
            <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Perfil do Administrador</h3>
            <p className="text-xs mb-6" style={{ color: c.textMuted }}>Suas informacoes pessoais de acesso</p>
            <div className="flex items-center gap-4 mb-6">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black"
                  style={{ background: "#fff000", color: "#040404", fontFamily: "'Space Grotesk',sans-serif" }}>
                  {userEmail.charAt(0).toUpperCase() || "A"}
                </div>
                <button className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ background: c.isDark ? "#1a1a1a" : "#f0f0ea", border: `2px solid ${c.accent}` }}>
                  <Camera className="w-3 h-3" style={{ color: c.accent }} />
                </button>
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: c.textPrimary }}>{userEmail.split("@")[0] || "Admin"}</div>
                <div className="text-xs mt-0.5" style={{ color: c.textMuted }}>{userEmail}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Nome / usuario"  value={userEmail.split("@")[0] || ""} onChange={() => {}} isDark={c.isDark} c={c} half disabled />
              <Field label="E-mail"          value={userEmail}                     onChange={() => {}} isDark={c.isDark} c={c} half disabled />
              <Field label="Nova senha"      value=""  type="password" isDark={c.isDark} c={c} half onChange={() => {}} />
              <Field label="Confirmar senha" value=""  type="password" isDark={c.isDark} c={c} half onChange={() => {}} />
            </div>
            <div className="flex justify-end mt-6">
              <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: c.accent, color: "#040404", border: "none" }}>
                <Save className="w-4 h-4" /> Salvar perfil
              </button>
            </div>
          </Card>
        )}

        {activeTab === "notificacoes" && (
          <Card isDark={c.isDark} style={{ padding: "28px" }}>
            <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Preferencias de Notificacao</h3>
            <p className="text-xs mb-6" style={{ color: c.textMuted }}>Controle quando e como voce recebe alertas</p>
            <div>
              {[
                { label: "Novo agendamento",       desc: "Alertar quando um cliente agendar online",     value: true  },
                { label: "Agendamento cancelado",  desc: "Notificar cancelamentos com mais de 2h",       value: true  },
                { label: "Pagamento recebido",     desc: "Confirmar recebimento via PIX ou cartao",      value: true  },
                { label: "Lembrete diario",        desc: "Resumo da agenda as 7h30 todo dia util",       value: false },
                { label: "Relatorio semanal",      desc: "Receber resumo financeiro toda segunda-feira", value: true  },
                { label: "Avaliacoes de clientes", desc: "Notificar quando receber nova avaliacao",      value: false },
                { label: "Estoque baixo",          desc: "Alertar quando produtos estiverem acabando",   value: true  },
              ].map((n, i) => <Toggle key={i} {...n} isDark={c.isDark} c={c} />)}
            </div>
          </Card>
        )}

        {activeTab === "integracoes" && (
          <Card isDark={c.isDark} style={{ padding: "28px" }}>
            <h3 className="font-bold text-base mb-1" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Integracoes</h3>
            <p className="text-xs mb-6" style={{ color: c.textMuted }}>Conecte o sistema com ferramentas externas</p>
            <div className="space-y-3">
              {[
                { name: "WhatsApp Business", desc: "Enviar confirmacoes e lembretes automaticos", connected: true,  icon: "💬" },
                { name: "Google Calendar",   desc: "Sincronizar agenda com Google Calendar",        connected: false, icon: "📅" },
                { name: "Mercado Pago",      desc: "Processar pagamentos online e PIX",             connected: true,  icon: "💳" },
                { name: "Instagram",         desc: "Publicar posts automaticos de avaliacoes",      connected: false, icon: "📸" },
                { name: "Google Meu Negocio",desc: "Sincronizar avaliacoes e horarios",             connected: false, icon: "🗺️" },
              ].map((int, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
                  className="flex items-center justify-between p-4 rounded-xl"
                  style={{ background: c.isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${c.dividerColor}` }}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg"
                      style={{ background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }}>{int.icon}</div>
                    <div>
                      <div className="text-sm font-semibold" style={{ color: c.textPrimary }}>{int.name}</div>
                      <div className="text-xs" style={{ color: c.textMuted }}>{int.desc}</div>
                    </div>
                  </div>
                  <button className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      background: int.connected ? c.accentDim : (c.isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"),
                      color: int.connected ? c.accent : c.textSecondary,
                      border: `1px solid ${int.connected ? c.accentBorder : c.cardBorder}`,
                    }}>
                    {int.connected ? "Conectado" : "Conectar"}
                  </button>
                </motion.div>
              ))}
            </div>
          </Card>
        )}
      </motion.div>
    </motion.div>
  );
}
