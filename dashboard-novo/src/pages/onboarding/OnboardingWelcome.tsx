import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";

// ── Progress Dots ────────────────────────────────────────────────────────────
function ProgressDots({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2">
      {[1, 2, 3, 4].map(step => (
        <div key={step} className="w-2 h-2 rounded-full transition-all"
          style={{
            background: step === current ? "#fff000" : step < current ? "#fff000" : "rgba(255,255,255,0.15)",
            width: step === current ? 24 : 8,
            borderRadius: 4,
          }} />
      ))}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function OnboardingWelcome() {
  const navigate = useNavigate();

  return (
    <div style={{ background: "#040404", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
        style={{ maxWidth: 480 }}>

        {/* Logo */}
        <motion.img
          src="/detalize-logo.png"
          alt="Detalize CRM"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          style={{ height: 80, marginBottom: 32, filter: "drop-shadow(0 0 20px rgba(255,240,0,0.3))" }}
        />

        {/* Sparkle */}
        <motion.div
          initial={{ opacity: 0, rotate: -20 }}
          animate={{ opacity: 1, rotate: 0 }}
          transition={{ delay: 0.4 }}>
          <Sparkles style={{ width: 32, height: 32, color: "#fff000", marginBottom: 16 }} />
        </motion.div>

        {/* Heading */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 36, fontWeight: 900, color: "#fff", letterSpacing: "-0.03em", marginBottom: 12 }}>
          Bem-vindo ao Detalize CRM!
        </motion.h1>

        {/* Description */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          style={{ color: "rgba(255,255,255,0.5)", fontSize: 15, lineHeight: 1.6, marginBottom: 40, fontFamily: "'Inter',sans-serif" }}>
          O sistema completo para gerenciar sua estetica automotiva.
          Vamos configurar tudo em poucos minutos para voce comecar a usar.
        </motion.p>

        {/* CTA Button */}
        <motion.button
          onClick={() => navigate("/onboarding/setup")}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          whileHover={{ scale: 1.05, boxShadow: "0 0 30px rgba(255,240,0,0.3)" }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-3 px-8 py-4 rounded-2xl text-base font-bold cursor-pointer"
          style={{ background: "#fff000", color: "#040404", border: "none", fontFamily: "'Space Grotesk',sans-serif" }}>
          Comecar configuracao
          <ArrowRight className="w-5 h-5" />
        </motion.button>

        {/* Progress */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="mt-10">
          <ProgressDots current={1} />
          <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.25)" }}>Etapa 1 de 4</p>
        </motion.div>
      </motion.div>
    </div>
  );
}
