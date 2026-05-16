import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Palette, Type, Image, RotateCcw, Save, Eye,
  DollarSign, Users, CalendarClock, TrendingUp, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useTenant } from "@/hooks/useTenant";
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

const FONT_OPTIONS = [
  "Inter", "Space Grotesk", "Poppins", "Roboto", "Montserrat", "Nunito",
];

const DEFAULT_PRIMARY = "#fff000";
const DEFAULT_SECONDARY = "#040404";
const DEFAULT_FONT = "Inter";

// ── Page ─────────────────────────────────────────────────────────────────────
export default function IdentidadeVisual() {
  const c = useColors();
  const queryClient = useQueryClient();
  const { tenant, config, loading } = useTenant();

  const [primaryColor, setPrimaryColor] = useState(DEFAULT_PRIMARY);
  const [accentColor, setAccentColor] = useState(DEFAULT_SECONDARY);
  const [selectedFont, setSelectedFont] = useState(DEFAULT_FONT);
  const [brandName, setBrandName] = useState("Minha Estética");

  // Sync from DB config when loaded
  useEffect(() => {
    if (config) {
      setPrimaryColor(config.primary_color || DEFAULT_PRIMARY);
      setAccentColor(config.secondary_color || DEFAULT_SECONDARY);
      setSelectedFont(config.font_family || DEFAULT_FONT);
      setBrandName(config.brand_name || "Minha Estética");
    }
  }, [config]);

  // ── Save mutation ─────────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!tenant || !config) throw new Error("Tenant nao encontrado");
      const { error } = await (supabase as any)
        .from("tenant_config")
        .update({
          primary_color: primaryColor,
          secondary_color: accentColor,
          font_family: selectedFont,
          brand_name: brandName,
        })
        .eq("id", config.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-config"] });
      toast.success("Identidade visual salva!");
    },
    onError: () => toast.error("Erro ao salvar identidade visual."),
  });

  const resetToDefault = () => {
    setPrimaryColor(DEFAULT_PRIMARY);
    setAccentColor(DEFAULT_SECONDARY);
    setSelectedFont(DEFAULT_FONT);
    setBrandName(config?.brand_name || "Minha Estética");
  };

  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  const previewKpis = [
    { icon: DollarSign, label: "Receita", value: "R$ 44k" },
    { icon: Users, label: "Clientes", value: "128" },
    { icon: CalendarClock, label: "Agendamentos", value: "34" },
    { icon: TrendingUp, label: "Crescimento", value: "+12%" },
  ];

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: c.accent }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Settings Column */}
          <div className="space-y-5">
            {/* Brand Name */}
            <motion.div variants={up}>
              <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
                <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Nome da Marca</h3>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                  <input
                    value={brandName}
                    onChange={e => setBrandName(e.target.value)}
                    className="flex-1 text-sm font-semibold"
                    style={{ background: "none", border: "none", outline: "none", color: c.textPrimary, fontFamily: "'Inter',sans-serif" }}
                    placeholder="Nome da marca"
                  />
                </div>
              </GlassCard>
            </motion.div>

            {/* Color Pickers */}
            <motion.div variants={up}>
              <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
                <h3 className="font-bold text-base mb-5" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Cores</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                    <div className="flex items-center gap-3">
                      <Palette className="w-4 h-4" style={{ color: c.accent }} />
                      <div>
                        <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>Cor Primaria</p>
                        <p className="text-xs" style={{ color: c.textMuted, fontFamily: "'Space Grotesk',sans-serif" }}>{primaryColor}</p>
                      </div>
                    </div>
                    <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
                      style={{ width: 36, height: 36, border: "none", borderRadius: 8, cursor: "pointer", background: "none" }} />
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                    <div className="flex items-center gap-3">
                      <Palette className="w-4 h-4" style={{ color: c.textSecondary }} />
                      <div>
                        <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>Cor de Acento</p>
                        <p className="text-xs" style={{ color: c.textMuted, fontFamily: "'Space Grotesk',sans-serif" }}>{accentColor}</p>
                      </div>
                    </div>
                    <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)}
                      style={{ width: 36, height: 36, border: "none", borderRadius: 8, cursor: "pointer", background: "none" }} />
                  </div>
                </div>
              </GlassCard>
            </motion.div>

            {/* Logo Upload */}
            <motion.div variants={up}>
              <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
                <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Logo</h3>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl flex items-center justify-center overflow-hidden" style={{ background: c.accentDim, border: `1px solid ${c.accentBorder}` }}>
                    {config?.logo_url ? (
                      <img src={config.logo_url} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Image className="w-6 h-6" style={{ color: c.accent }} />
                    )}
                  </div>
                  <div>
                    <motion.button whileTap={{ scale: 0.95 }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textPrimary }}>
                      Upload nova logo
                    </motion.button>
                    <p className="text-xs mt-1" style={{ color: c.textMuted }}>PNG ou SVG, max 2MB</p>
                  </div>
                </div>
              </GlassCard>
            </motion.div>

            {/* Font Selector */}
            <motion.div variants={up}>
              <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
                <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Tipografia</h3>
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                  <Type className="w-4 h-4" style={{ color: c.accent }} />
                  <select value={selectedFont} onChange={e => setSelectedFont(e.target.value)}
                    style={{ flex: 1, background: "none", border: "none", outline: "none", color: c.textPrimary, fontSize: 13, fontFamily: `'${selectedFont}',sans-serif` }}>
                    {FONT_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div className="mt-3 px-4 py-3 rounded-xl" style={{ background: c.inputBg }}>
                  <p className="text-lg font-bold" style={{ fontFamily: `'${selectedFont}',sans-serif`, color: c.textPrimary }}>
                    Aa Bb Cc 123
                  </p>
                  <p className="text-xs mt-1" style={{ fontFamily: `'${selectedFont}',sans-serif`, color: c.textMuted }}>
                    {brandName} — Preview da fonte selecionada
                  </p>
                </div>
              </GlassCard>
            </motion.div>

            {/* Actions */}
            <motion.div variants={up} className="flex gap-3">
              <motion.button onClick={resetToDefault} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}`, color: c.textSecondary }}>
                <RotateCcw className="w-4 h-4" /> Resetar para padrao
              </motion.button>
              <motion.button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                whileHover={{ scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" }}
                whileTap={{ scale: 0.97 }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                style={{ background: c.accent, color: "#040404", border: "none" }}>
                {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saveMutation.isPending ? "Salvando..." : "Salvar Identidade"}
              </motion.button>
            </motion.div>
          </div>

          {/* Preview Column */}
          <motion.div variants={up}>
            <GlassCard isDark={c.isDark} style={{ padding: "24px", position: "sticky", top: 24 }}>
              <div className="flex items-center gap-2 mb-5">
                <Eye className="w-4 h-4" style={{ color: c.textMuted }} />
                <h3 className="font-bold text-sm" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Preview</h3>
              </div>

              {/* Mini Dashboard Preview */}
              <div style={{ background: accentColor, borderRadius: 14, padding: 20, border: `1px solid rgba(255,255,255,0.06)` }}>
                {/* Header */}
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-6 h-6 rounded-full" style={{ background: primaryColor }} />
                  <span style={{ color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: `'${selectedFont}',sans-serif` }}>{brandName}</span>
                </div>

                {/* Mini KPIs */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {previewKpis.map(k => (
                    <div key={k.label} style={{ background: "rgba(255,255,255,0.06)", borderRadius: 10, padding: "10px 12px", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <k.icon className="w-3 h-3 mb-1" style={{ color: primaryColor }} />
                      <div style={{ fontSize: 16, fontWeight: 800, color: "#fff", fontFamily: "'Space Grotesk',sans-serif" }}>{k.value}</div>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.45)", fontFamily: `'${selectedFont}',sans-serif` }}>{k.label}</div>
                    </div>
                  ))}
                </div>

                {/* Mini Button */}
                <div className="px-4 py-2 rounded-lg text-center text-xs font-bold" style={{ background: primaryColor, color: accentColor }}>
                  Novo Agendamento
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
