import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe, Copy, CheckCircle2, Eye, Calendar, History,
  Award, ToggleLeft, ToggleRight, Palette, Type, ExternalLink, Loader2,
  ExternalLink as OpenIcon, Share2, QrCode, X, UserCheck,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { useTenant } from "../hooks/useTenant";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
      {on ? (
        <ToggleRight className="w-8 h-8" style={{ color: "#22c55e" }} />
      ) : (
        <ToggleLeft className="w-8 h-8" style={{ color: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }} />
      )}
    </motion.button>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function ClientPortal() {
  const c = useColors();
  const { user } = useAuth();
  const { tenant, config, loading: isLoading } = useTenant();
  const queryClient = useQueryClient();

  const features = (config?.features || {}) as Record<string, boolean>;

  const [portalActive, setPortalActive] = useState(true);
  const [copied, setCopied] = useState(false);
  const [sections, setSections] = useState({
    agendamento: features.online_booking ?? true,
    historico: true,
    fidelidade: features.loyalty_program ?? false,
  });
  const [welcomeText, setWelcomeText] = useState(
    config?.welcome_message || "Bem-vindo ao portal! Agende seu proximo servico online."
  );

  // ── Sync from DB ──
  useEffect(() => {
    if (config) {
      setWelcomeText(config.welcome_message || "Bem-vindo ao portal! Agende seu proximo servico online.");
      setSections({
        agendamento: features.online_booking ?? true,
        historico: true,
        fidelidade: features.loyalty_program ?? false,
      });
    }
  }, [config]);

  // Fetch real slug from company_settings (source used by /portal/:slug/agendar)
  const { data: companySlug } = useQuery({
    queryKey: ["company-slug", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("company_settings")
        .select("slug")
        .eq("owner_id", user.id)
        .maybeSingle();
      return (data as any)?.slug ?? null;
    },
    enabled: !!user,
  });

  const slug = companySlug || (tenant as any)?.slug || "minha-estetica";
  // Sempre usar o dominio publico publicado (nunca o preview do Lovable)
  const PUBLIC_DOMAIN = "https://auto-detail-log.lovable.app";
  const origin = PUBLIC_DOMAIN;
  const portalFullUrl = `${origin}/portal/${slug}/agendar`;
  const portalUrl = portalFullUrl.replace(/^https?:\/\//, "");
  const [qrOpen, setQrOpen] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(portalFullUrl);
    setCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenPortal = () => {
    window.open(portalFullUrl, "_blank", "noopener,noreferrer");
  };

  const handleShareWhatsApp = () => {
    const msg = `Agende seu proximo servico online: ${portalFullUrl}`;
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ── Mutation to update tenant_config features ──
  const updateFeatureMutation = useMutation({
    mutationFn: async (updatedFeatures: Record<string, boolean>) => {
      if (!config?.id) throw new Error("Configuracao nao encontrada");
      const newFeatures = { ...features, ...updatedFeatures };
      const { error } = await supabase
        .from("tenant_config")
        .update({ features: newFeatures, updated_at: new Date().toISOString() })
        .eq("id", config.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-config"] });
      toast.success("Configuracao atualizada!");
    },
    onError: (err: any) => {
      toast.error("Erro ao salvar: " + (err.message || "Tente novamente"));
    },
  });

  // ── Mutation to update welcome message ──
  const updateWelcomeMutation = useMutation({
    mutationFn: async (msg: string) => {
      if (!config?.id) throw new Error("Configuracao nao encontrada");
      const { error } = await supabase
        .from("tenant_config")
        .update({ welcome_message: msg, updated_at: new Date().toISOString() })
        .eq("id", config.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-config"] });
    },
  });

  const toggleSection = (key: keyof typeof sections) => {
    const newVal = !sections[key];
    setSections(prev => ({ ...prev, [key]: newVal }));
    // Persist relevant features
    const featureMap: Record<string, string> = {
      agendamento: "online_booking",
      fidelidade: "loyalty_program",
    };
    if (featureMap[key] && config?.id) {
      updateFeatureMutation.mutate({ [featureMap[key]]: newVal });
    }
  };

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const sectionItems = [
    { key: "agendamento" as const, label: "Agendamento Online", desc: "Clientes podem agendar servicos pelo portal", icon: Calendar },
    { key: "historico" as const, label: "Historico de Servicos", desc: "Visualizacao dos servicos realizados", icon: History },
    { key: "fidelidade" as const, label: "Programa de Fidelidade", desc: "Pontos e recompensas para clientes frequentes", icon: Award },
  ];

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

      {/* Portal Status + URL */}
      <motion.div variants={stag} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <motion.div variants={itemAnim}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-base" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Portal do Cliente</h3>
                <p className="text-xs mt-0.5" style={{ color: c.textMuted }}>Ative ou desative o portal externo</p>
              </div>
              <Toggle on={portalActive} onToggle={() => setPortalActive(!portalActive)} isDark={c.isDark} />
            </div>
            <a
              href={portalFullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl hover:opacity-80 transition-opacity"
              style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, textDecoration: "none" }}
            >
              <Globe className="w-4 h-4 flex-shrink-0" style={{ color: c.accent }} />
              <span className="text-sm flex-1 truncate" style={{ color: c.accent, fontFamily: "'Space Grotesk',sans-serif", textDecoration: "underline" }}>{portalUrl}</span>
              <ExternalLink className="w-4 h-4 flex-shrink-0" style={{ color: c.textMuted }} />
            </a>

            {/* Action buttons */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
              {[
                { label: "Abrir Portal", icon: OpenIcon, onClick: handleOpenPortal, primary: true },
                { label: copied ? "Copiado!" : "Copiar Link", icon: copied ? CheckCircle2 : Copy, onClick: handleCopy },
                { label: "WhatsApp", icon: Share2, onClick: handleShareWhatsApp },
                { label: "QR Code", icon: QrCode, onClick: () => setQrOpen(true) },
              ].map((b) => (
                <motion.button
                  key={b.label}
                  onClick={b.onClick}
                  whileTap={{ scale: 0.96 }}
                  whileHover={{ y: -1 }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    background: b.primary ? c.accent : c.inputBg,
                    border: `1px solid ${b.primary ? c.accent : c.inputBorder}`,
                    color: b.primary ? (c.isDark ? "#040404" : "#fff") : c.textPrimary,
                  }}
                >
                  <b.icon className="w-3.5 h-3.5" />
                  {b.label}
                </motion.button>
              ))}
            </div>

            <div className="flex items-center justify-between mt-3">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold`}
              style={{
                background: portalActive ? (c.isDark ? "rgba(34,197,94,0.12)" : "rgba(21,128,61,0.1)") : (c.isDark ? "rgba(248,113,113,0.1)" : "rgba(192,57,43,0.08)"),
                color: portalActive ? (c.isDark ? "#22c55e" : "#15803d") : (c.isDark ? "#f87171" : "#c0392b"),
              }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: portalActive ? "#22c55e" : "#f87171" }} />
              {portalActive ? "Portal ativo" : "Portal desativado"}
            </span>
            <button
              onClick={handleOpenPortal}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={{ color: c.accent, background: "none", border: "none" }}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Visualizar como cliente
            </button>
            </div>
          </GlassCard>
        </motion.div>

        {/* Preview */}
        <motion.div variants={itemAnim}>
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Preview do Portal</h3>
              <Eye className="w-4 h-4" style={{ color: c.textMuted }} />
            </div>
            <div style={{ background: config?.secondary_color || "#040404", borderRadius: 12, padding: 20, border: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded-full" style={{ background: config?.primary_color || "#fff000" }} />
                <span style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>{config?.brand_name || "Sua Empresa"}</span>
              </div>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 11, marginBottom: 12 }}>{welcomeText}</p>
              <div className="flex gap-2">
                <button onClick={handleOpenPortal} className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer" style={{ background: config?.primary_color || "#fff000", color: "#040404", border: "none" }}>Agendar</button>
                <div className="px-3 py-1.5 rounded-lg text-xs" style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.08)" }}>Meus Servicos</div>
              </div>
            </div>
          </GlassCard>
        </motion.div>
      </motion.div>

      {/* Personalization */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Personalizacao</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 px-3 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                <Palette className="w-4 h-4" style={{ color: c.accent }} />
                <div className="flex-1">
                  <p className="text-xs font-semibold" style={{ color: c.textPrimary }}>Cor primaria</p>
                  <p className="text-xs" style={{ color: c.textMuted }}>{config?.primary_color || "#fff000"}</p>
                </div>
                <div className="w-6 h-6 rounded-full" style={{ background: config?.primary_color || "#fff000", border: "2px solid rgba(255,255,255,0.1)" }} />
              </div>
              <div className="flex items-center gap-3 px-3 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                <Type className="w-4 h-4" style={{ color: c.accent }} />
                <div className="flex-1">
                  <p className="text-xs font-semibold" style={{ color: c.textPrimary }}>Logo</p>
                  <p className="text-xs" style={{ color: c.textMuted }}>
                    {config?.logo_url ? config.logo_url.split("/").pop() : "Sem logo"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-3 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                <ExternalLink className="w-4 h-4" style={{ color: c.accent }} />
                <div className="flex-1">
                  <p className="text-xs font-semibold" style={{ color: c.textPrimary }}>Dominio</p>
                  <p className="text-xs" style={{ color: c.textMuted }}>{portalUrl}</p>
                </div>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider block mb-2" style={{ color: c.textMuted }}>Texto de boas-vindas</label>
              <textarea
                value={welcomeText}
                onChange={e => setWelcomeText(e.target.value)}
                onBlur={() => {
                  if (config?.id && welcomeText !== config.welcome_message) {
                    updateWelcomeMutation.mutate(welcomeText);
                  }
                }}
                rows={2}
                style={{
                  width: "100%", background: c.inputBg, border: `1px solid ${c.inputBorder}`,
                  borderRadius: 10, color: c.textPrimary, fontSize: 13, fontFamily: "'Inter',sans-serif",
                  padding: "10px 12px", outline: "none", resize: "none",
                }}
              />
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Sections */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Secoes do Portal</h3>
          <div className="space-y-3">
            {sectionItems.map(s => (
              <div key={s.key} className="flex items-center justify-between px-4 py-3 rounded-xl"
                style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: c.iconBg, border: `1px solid ${c.iconBorder}` }}>
                    <s.icon className="w-4 h-4" style={{ color: c.accent }} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>{s.label}</p>
                    <p className="text-xs" style={{ color: c.textMuted }}>{s.desc}</p>
                  </div>
                </div>
                <Toggle on={sections[s.key]} onToggle={() => toggleSection(s.key)} isDark={c.isDark} />
              </div>
            ))}
          </div>
        </GlassCard>
      </motion.div>

      {/* QR Code Modal */}
      <AnimatePresence>
        {qrOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setQrOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative rounded-2xl p-6 max-w-sm w-full"
              style={{ background: c.isDark ? "#0a0a0a" : "#fff", border: `1px solid ${c.inputBorder}` }}
            >
              <button onClick={() => setQrOpen(false)} className="absolute top-3 right-3 cursor-pointer" style={{ background: "none", border: "none" }}>
                <X className="w-5 h-5" style={{ color: c.textMuted }} />
              </button>
              <h3 className="font-bold text-base mb-1" style={{ color: c.textPrimary, fontFamily: "'Space Grotesk',sans-serif" }}>QR Code do Portal</h3>
              <p className="text-xs mb-4" style={{ color: c.textMuted }}>Escaneie para abrir a página de agendamento</p>
              <div className="flex justify-center bg-white p-4 rounded-xl">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(portalFullUrl)}`}
                  alt="QR Code"
                  width={280}
                  height={280}
                />
              </div>
              <p className="text-xs text-center mt-3 break-all" style={{ color: c.textMuted }}>{portalUrl}</p>
              <button
                onClick={handleCopy}
                className="w-full mt-3 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ background: c.accent, color: c.isDark ? "#040404" : "#fff", border: "none" }}
              >
                {copied ? "Link copiado!" : "Copiar link"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
