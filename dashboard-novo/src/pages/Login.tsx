import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, ArrowRight, LayoutDashboard, Calendar, Users, ClipboardList, Wallet, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Detalize CRM — Login
 * Textos centralizados em CONTENT para facilitar futura edição via painel admin / white-label.
 */
const CONTENT = {
  brandName: "Detalize CRM",
  logoSrc: "/detalize-logo.png",
  topTag: "CRM PARA ESTÉTICA AUTOMOTIVA",
  heroTitlePre: "O melhor",
  heroTitleHighlight: "CRM",
  heroTitlePost: "para o seu negócio",
  heroSubtitle:
    "Organize clientes, agendamentos, ordens de serviço e financeiro em um só lugar.",
  stats: [
    { value: "500+", label: "Clientes ativos" },
    { value: "4.9★", label: "Avaliação média" },
    { value: "6",    label: "Módulos integrados" },
    { value: "98%",  label: "Satisfação" },
  ],
  footer: "Detalize CRM — O sistema completo para gestão da sua estética automotiva.",
};

// Mock screens renderizadas em CSS — depois trocar por prints reais do CRM
const SCREENS = [
  { key: "dash",    title: "Dashboard",         icon: LayoutDashboard },
  { key: "agenda",  title: "Agenda",            icon: Calendar },
  { key: "clients", title: "Clientes",          icon: Users },
  { key: "os",      title: "Ordens de serviço", icon: ClipboardList },
  { key: "fin",     title: "Financeiro",        icon: Wallet },
  { key: "rep",     title: "Relatórios",        icon: BarChart3 },
];

type Mode = "login" | "signup";

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);

  // Auto-advance carousel
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % SCREENS.length), 3800);
    return () => clearInterval(t);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null); setInfo(null);

    if (mode === "login") {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) { setError("E-mail ou senha incorretos."); setLoading(false); }
      else navigate("/dashboard");
      return;
    }

    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres."); setLoading(false); return;
    }

    const { data, error: signUpErr } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: { user_type: "profissional" },
      },
    });

    if (signUpErr) {
      const msg = signUpErr.message?.toLowerCase() ?? "";
      if (msg.includes("already") || msg.includes("registered")) {
        setError("Este e-mail já tem cadastro. Faça login ou recupere sua senha.");
        setMode("login");
      } else setError(signUpErr.message || "Não foi possível criar a conta.");
      setLoading(false); return;
    }

    if (data.session) {
      const { error: bootErr } = await supabase.rpc("bootstrap_professional_account", { p_email: email });
      if (bootErr) console.error("bootstrap_professional_account:", bootErr);
      navigate("/dashboard");
    } else {
      setInfo("Conta criada! Verifique seu e-mail para confirmar e depois faça login.");
      setMode("login"); setLoading(false);
    }
  };

  const handleForgot = async () => {
    setError(null); setInfo(null);
    if (!email) { setError("Digite seu e-mail acima para receber o link de recuperação."); return; }
    const { error: rErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    });
    if (rErr) setError(rErr.message); else setInfo("Enviamos um link de recuperação para o seu e-mail.");
  };

  const inputBase: React.CSSProperties = {
    width: "100%",
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 12,
    padding: "13px 14px",
    color: "#fff",
    fontSize: 14,
    outline: "none",
    transition: "border-color 0.2s, background 0.2s, box-shadow 0.2s",
  };

  return (
    <div className="min-h-screen flex" style={{ background: "#040404", fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @keyframes border-spin-detalize { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes float-detalize { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        input::placeholder { color: rgba(255,255,255,0.25); }
      `}</style>

      {/* ── LEFT: Form ───────────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center px-6 sm:px-12 py-8 relative overflow-hidden">
        {/* grid background */}
        <div className="absolute inset-0 pointer-events-none" style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 80% 70% at 50% 40%, #000 30%, transparent 80%)",
        }} />
        {/* glows */}
        <div className="absolute pointer-events-none" style={{
          top: "-15%", left: "50%", transform: "translateX(-50%)",
          width: 520, height: 420,
          background: "radial-gradient(ellipse, rgba(255,240,0,0.08) 0%, transparent 70%)",
        }} />
        <div className="absolute pointer-events-none" style={{
          bottom: "-10%", left: "-10%", width: 280, height: 280,
          background: "radial-gradient(ellipse, rgba(255,240,0,0.05) 0%, transparent 70%)",
        }} />

        <motion.div
          className="w-full max-w-[420px] relative z-10"
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
        >
          {/* Logo + brand */}
          <div className="mb-10">
            <div className="flex items-center gap-3 mb-10">
              <img
                src={CONTENT.logoSrc}
                alt={CONTENT.brandName}
                className="h-12 w-auto object-contain"
                style={{ filter: "drop-shadow(0 0 14px rgba(255,240,0,0.35))" }}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
              />
              <div className="flex items-center gap-2">
                <span
                  className="text-xl font-black tracking-tight"
                  style={{ fontFamily: "'Space Grotesk', sans-serif", color: "#fff" }}
                >
                  {CONTENT.brandName}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider"
                  style={{ color: "#fff000", border: "1px solid rgba(255,240,0,0.25)", background: "rgba(255,240,0,0.05)" }}>
                  beta
                </span>
              </div>
            </div>

            <h1 className="text-[2rem] sm:text-[2.25rem] font-black leading-[1.05] mb-3"
              style={{ fontFamily: "'Space Grotesk', sans-serif", color: "#fff", letterSpacing: "-0.02em" }}>
              {mode === "login" ? "Bem-vindo de volta" : "Crie sua conta"}
            </h1>
            <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 15, lineHeight: 1.5 }}>
              {mode === "login"
                ? "Entre na sua conta para continuar gerenciando seu negócio."
                : "Cadastro rápido para profissionais — leva 30 segundos."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.55)" }}>
                E-mail
              </label>
              <input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com" required style={inputBase}
                onFocus={(e) => { e.target.style.borderColor = "#fff000"; e.target.style.boxShadow = "0 0 0 3px rgba(255,240,0,0.12)"; }}
                onBlur={(e) => { e.target.style.borderColor = "rgba(255,255,255,0.08)"; e.target.style.boxShadow = "none"; }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "rgba(255,255,255,0.55)" }}>
                Senha
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"} value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" required
                  style={{ ...inputBase, paddingRight: 44 }}
                  onFocus={(e) => { e.target.style.borderColor = "#fff000"; e.target.style.boxShadow = "0 0 0 3px rgba(255,240,0,0.12)"; }}
                  onBlur={(e) => { e.target.style.borderColor = "rgba(255,255,255,0.08)"; e.target.style.boxShadow = "none"; }}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: "rgba(255,255,255,0.4)", background: "none", border: "none" }}>
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === "login" && (
              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded" style={{ accentColor: "#fff000" }} />
                  <span style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>Lembrar de mim</span>
                </label>
                <button type="button" onClick={handleForgot}
                  className="text-sm hover:underline cursor-pointer"
                  style={{ color: "#fff000", background: "none", border: "none" }}>
                  Esqueci a senha
                </button>
              </div>
            )}

            {error && (
              <div style={{
                background: "rgba(255,60,60,0.08)", border: "1px solid rgba(255,60,60,0.2)",
                borderRadius: 10, padding: "10px 14px", color: "#ff6b6b", fontSize: 13,
              }}>{error}</div>
            )}
            {info && (
              <div style={{
                background: "rgba(255,240,0,0.06)", border: "1px solid rgba(255,240,0,0.25)",
                borderRadius: 10, padding: "10px 14px", color: "#fff000", fontSize: 13,
              }}>{info}</div>
            )}

            <motion.button
              type="submit" disabled={loading}
              whileHover={{ scale: 1.01, boxShadow: "0 8px 32px rgba(255,240,0,0.35)" }}
              whileTap={{ scale: 0.97 }} transition={{ duration: 0.15 }}
              className="w-full flex items-center justify-center gap-2 font-bold text-sm mt-2 cursor-pointer"
              style={{
                background: loading ? "rgba(255,240,0,0.5)" : "linear-gradient(180deg, #fff44d 0%, #fff000 100%)",
                color: "#040404", borderRadius: 12, padding: "14px 24px",
                border: "none", fontSize: 15, transition: "all 0.2s",
                boxShadow: "0 4px 20px rgba(255,240,0,0.2)",
              }}>
              {loading ? (
                <span className="w-4 h-4 rounded-full border-2 border-transparent animate-spin"
                  style={{ borderTopColor: "#040404" }} />
              ) : (
                <>{mode === "login" ? "Entrar" : "Criar minha conta profissional"} <ArrowRight className="w-4 h-4" /></>
              )}
            </motion.button>

            <div className="text-center pt-3" style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>
              {mode === "login" ? (
                <>Ainda não tem conta?{" "}
                  <button type="button"
                    onClick={() => { setMode("signup"); setError(null); setInfo(null); }}
                    className="hover:underline cursor-pointer font-semibold"
                    style={{ color: "#fff000", background: "none", border: "none" }}>
                    Criar minha conta profissional
                  </button>
                </>
              ) : (
                <>Já tem conta?{" "}
                  <button type="button"
                    onClick={() => { setMode("login"); setError(null); setInfo(null); }}
                    className="hover:underline cursor-pointer font-semibold"
                    style={{ color: "#fff000", background: "none", border: "none" }}>
                    Entrar
                  </button>
                </>
              )}
            </div>
          </form>
        </motion.div>
      </div>

      {/* ── RIGHT: Visual Panel ──────────────────────────────────────── */}
      <motion.div
        className="hidden lg:flex flex-1 relative overflow-hidden flex-col"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.1 }}
        style={{
          background: "linear-gradient(160deg, #0a0a0a 0%, #040404 100%)",
          borderLeft: "1px solid rgba(255,255,255,0.05)",
        }}>
        {/* grid */}
        <div className="absolute inset-0 pointer-events-none" style={{
          backgroundImage: "linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }} />
        <div className="absolute pointer-events-none" style={{
          top: "-10%", left: "50%", transform: "translateX(-50%)", width: 560, height: 440,
          background: "radial-gradient(ellipse, rgba(255,240,0,0.09) 0%, transparent 70%)",
        }} />
        <div className="absolute pointer-events-none" style={{
          bottom: "-5%", right: "-10%", width: 320, height: 320,
          background: "radial-gradient(ellipse, rgba(255,240,0,0.05) 0%, transparent 70%)",
        }} />

        <div className="relative z-10 flex flex-col h-full px-12 pt-14 pb-10">
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }}>
            <div className="text-[10px] font-black uppercase tracking-[4px] mb-4" style={{ color: "#fff000" }}>
              {CONTENT.topTag}
            </div>
            <h2 className="font-black leading-[1.05]"
              style={{ fontFamily: "'Space Grotesk', sans-serif", color: "#fff",
                fontSize: "clamp(2.2rem, 3.2vw, 3.4rem)", letterSpacing: "-0.02em" }}>
              {CONTENT.heroTitlePre}{" "}
              <span style={{ color: "#fff000", textShadow: "0 0 30px rgba(255,240,0,0.4)" }}>{CONTENT.heroTitleHighlight}</span>
              <br /> {CONTENT.heroTitlePost}
            </h2>
            <p className="mt-4 max-w-[460px]" style={{ color: "rgba(255,255,255,0.5)", fontSize: 15, lineHeight: 1.55 }}>
              {CONTENT.heroSubtitle}
            </p>
          </motion.div>

          {/* Centro: Carousel de screens + stats */}
          <div className="flex flex-col justify-center flex-1 gap-7 mt-8">

            {/* Mockup carousel */}
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.45, duration: 0.6 }}>
              <div className="relative rounded-2xl p-[1.5px] mx-auto" style={{
                background: "linear-gradient(135deg, rgba(255,240,0,0.45), rgba(255,255,255,0.04) 40%, rgba(255,240,0,0.25))",
                boxShadow: "0 20px 60px rgba(0,0,0,0.7), 0 0 80px rgba(255,240,0,0.08)",
                maxWidth: 540,
              }}>
                <div className="rounded-2xl overflow-hidden relative" style={{
                  background: "#0a0a0a", aspectRatio: "16/10",
                }}>
                  {/* spinning conic glow */}
                  <div className="absolute inset-0 opacity-40 pointer-events-none" style={{
                    background: "conic-gradient(from 0deg, transparent 0deg, rgba(255,240,0,0.25) 40deg, transparent 110deg, transparent 360deg)",
                    animation: "border-spin-detalize 8s linear infinite",
                  }} />
                  <div className="absolute inset-[1px] rounded-2xl overflow-hidden bg-[#0a0a0a]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={SCREENS[slide].key}
                        initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0">
                        <MockScreen index={slide} />
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* dots + label */}
              <div className="flex items-center justify-center gap-3 mt-5">
                <span className="text-xs font-bold tracking-wider uppercase" style={{ color: "rgba(255,255,255,0.5)" }}>
                  {SCREENS[slide].title}
                </span>
                <div className="flex gap-1.5 ml-2">
                  {SCREENS.map((_, i) => (
                    <button key={i} onClick={() => setSlide(i)}
                      className="rounded-full transition-all cursor-pointer"
                      style={{
                        width: i === slide ? 22 : 6, height: 6,
                        background: i === slide ? "#fff000" : "rgba(255,255,255,0.2)",
                      }} />
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Stats */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.5 }}>
              <div className="rounded-2xl relative overflow-hidden" style={{
                background: "linear-gradient(135deg, #0e0e0e 0%, #080808 100%)",
                border: "1px solid rgba(255,255,255,0.08)",
                boxShadow: "0 8px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.04)",
              }}>
                <div className="absolute top-0 left-0 right-0 h-[1px]"
                  style={{ background: "linear-gradient(90deg, transparent, #fff000, transparent)" }} />
                <div className="flex divide-x divide-white/[0.06] px-2 py-5">
                  {CONTENT.stats.map((s) => (
                    <div key={s.label} className="flex-1 text-center px-3">
                      <div className="text-2xl font-black" style={{
                        fontFamily: "'Space Grotesk', sans-serif", color: "#fff000",
                        textShadow: "0 0 20px rgba(255,240,0,0.4)",
                      }}>{s.value}</div>
                      <div className="text-[9px] uppercase tracking-[2px] mt-1.5 font-bold"
                        style={{ color: "rgba(255,255,255,0.3)" }}>{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Footer */}
          <div className="pt-4">
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.18)" }}>{CONTENT.footer}</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ── MOCK SCREENS ─────────────────────────────────────────────────── */
function MockScreen({ index }: { index: number }) {
  const screen = SCREENS[index];
  const Icon = screen.icon;

  return (
    <div className="w-full h-full flex" style={{ background: "linear-gradient(135deg, #0c0c0c, #060606)" }}>
      {/* sidebar */}
      <div className="w-12 border-r flex flex-col items-center py-3 gap-2"
        style={{ borderColor: "rgba(255,255,255,0.05)", background: "#080808" }}>
        <div className="w-6 h-6 rounded-md" style={{ background: "#fff000" }} />
        {[LayoutDashboard, Calendar, Users, ClipboardList, Wallet, BarChart3].map((I, i) => (
          <div key={i} className="w-7 h-7 rounded-md flex items-center justify-center"
            style={{ background: i === index ? "rgba(255,240,0,0.12)" : "transparent" }}>
            <I className="w-3.5 h-3.5" style={{ color: i === index ? "#fff000" : "rgba(255,255,255,0.35)" }} />
          </div>
        ))}
      </div>

      {/* content */}
      <div className="flex-1 p-4 overflow-hidden">
        <div className="flex items-center gap-2 mb-3">
          <Icon className="w-4 h-4" style={{ color: "#fff000" }} />
          <span className="text-xs font-bold" style={{ color: "#fff" }}>{screen.title}</span>
          <div className="ml-auto flex gap-1.5">
            <div className="w-12 h-5 rounded" style={{ background: "rgba(255,255,255,0.04)" }} />
            <div className="w-16 h-5 rounded" style={{ background: "#fff000" }} />
          </div>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg p-2"
              style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <div className="h-1.5 w-8 rounded mb-1.5" style={{ background: "rgba(255,255,255,0.15)" }} />
              <div className="h-3 w-12 rounded" style={{ background: i === 0 ? "#fff000" : "rgba(255,255,255,0.25)" }} />
            </div>
          ))}
        </div>

        {/* chart area */}
        <div className="rounded-lg p-3 mb-2 relative overflow-hidden"
          style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.05)", height: 90 }}>
          <svg viewBox="0 0 200 70" className="w-full h-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id={`g-${index}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff000" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#fff000" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`M0,55 C30,40 50,${30 + index * 3} 80,25 C110,18 140,${35 - index * 2} 170,15 L200,12 L200,70 L0,70 Z`}
              fill={`url(#g-${index})`} />
            <path d={`M0,55 C30,40 50,${30 + index * 3} 80,25 C110,18 140,${35 - index * 2} 170,15 L200,12`}
              stroke="#fff000" strokeWidth="1.5" fill="none" />
          </svg>
        </div>

        {/* rows */}
        <div className="space-y-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2 p-1.5 rounded"
              style={{ background: "rgba(255,255,255,0.02)" }}>
              <div className="w-5 h-5 rounded-full" style={{ background: "rgba(255,240,0,0.15)" }} />
              <div className="h-1.5 rounded flex-1" style={{ background: "rgba(255,255,255,0.08)", maxWidth: 120 }} />
              <div className="h-1.5 w-10 rounded" style={{ background: "rgba(255,255,255,0.05)" }} />
              <div className="h-4 w-12 rounded" style={{ background: i === 0 ? "rgba(255,240,0,0.2)" : "rgba(255,255,255,0.04)" }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
