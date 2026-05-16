import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Star, Crown, Rocket } from "lucide-react";

// ── Progress Dots ────────────────────────────────────────────────────────────
function ProgressDots({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2">
      {[1, 2, 3, 4].map(step => (
        <div key={step} className="transition-all"
          style={{
            background: step <= current ? "#fff000" : "rgba(255,255,255,0.15)",
            width: step === current ? 24 : 8, height: 8,
            borderRadius: 4,
          }} />
      ))}
    </div>
  );
}

const PLANS = [
  {
    id: "basico", name: "Basico", price: 97, icon: Star,
    features: ["Ate 2 profissionais", "Agendamentos ilimitados", "Dashboard basico", "Suporte por email"],
  },
  {
    id: "profissional", name: "Profissional", price: 197, icon: Crown, popular: true,
    features: ["Ate 10 profissionais", "Dashboard completo", "Chat com clientes", "Portal do cliente", "Relatorios avancados", "Suporte prioritario"],
  },
  {
    id: "premium", name: "Premium", price: 397, icon: Rocket,
    features: ["Profissionais ilimitados", "Dashboard executivo", "API/Integracoes", "Multi-unidades", "Suporte 24/7", "Gerente de conta"],
  },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function OnboardingPlan() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState("profissional");

  return (
    <div style={{ background: "#040404", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: "100%", maxWidth: 720 }}>

        {/* Header */}
        <div className="text-center mb-8">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 28, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
            Escolha seu plano
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            style={{ color: "rgba(255,255,255,0.4)", fontSize: 14, marginTop: 4 }}>
            Voce pode mudar de plano a qualquer momento
          </motion.p>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLANS.map((plan, i) => {
            const isSelected = selected === plan.id;
            return (
              <motion.div key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.1 }}
                onClick={() => setSelected(plan.id)}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className="cursor-pointer relative"
                style={{
                  background: isSelected ? "rgba(255,240,0,0.05)" : "rgba(255,255,255,0.02)",
                  border: `2px solid ${isSelected ? "#fff000" : "rgba(255,255,255,0.06)"}`,
                  borderRadius: 18, padding: 24, overflow: "hidden",
                  transition: "border-color 0.2s, background 0.2s",
                }}>
                {plan.popular && (
                  <div className="absolute top-0 right-0 px-3 py-1 rounded-bl-lg text-xs font-bold"
                    style={{ background: "#fff000", color: "#040404" }}>
                    Popular
                  </div>
                )}
                <plan.icon style={{ width: 24, height: 24, color: isSelected ? "#fff000" : "rgba(255,255,255,0.3)", marginBottom: 12 }} />
                <h3 style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 18, fontWeight: 800, color: "#fff", marginBottom: 4 }}>
                  {plan.name}
                </h3>
                <div className="flex items-baseline gap-1 mb-5">
                  <span style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 32, fontWeight: 900, color: "#fff000" }}>
                    R$ {plan.price}
                  </span>
                  <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>/mes</span>
                </div>
                <div className="space-y-2">
                  {plan.features.map(f => (
                    <div key={f} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#22c55e" }} />
                      <span style={{ color: "rgba(255,255,255,0.65)", fontSize: 12 }}>{f}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="flex flex-col items-center mt-8 gap-3">
          <motion.button
            onClick={() => navigate("/dashboard")}
            whileHover={{ scale: 1.03, boxShadow: "0 0 30px rgba(255,240,0,0.3)" }}
            whileTap={{ scale: 0.97 }}
            className="px-10 py-3.5 rounded-2xl text-base font-bold cursor-pointer"
            style={{ background: "#fff000", color: "#040404", border: "none", fontFamily: "'Space Grotesk',sans-serif" }}>
            Comecar com {PLANS.find(p => p.id === selected)?.name}
          </motion.button>
          <motion.button
            onClick={() => navigate("/dashboard")}
            whileTap={{ scale: 0.95 }}
            className="text-xs cursor-pointer"
            style={{ background: "none", border: "none", color: "rgba(255,255,255,0.35)", textDecoration: "underline" }}>
            Comecar com plano gratuito
          </motion.button>
        </motion.div>

        {/* Navigation */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="flex items-center justify-between mt-6">
          <motion.button
            onClick={() => navigate("/onboarding/team")}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm cursor-pointer"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
            <ArrowLeft className="w-4 h-4" /> Voltar
          </motion.button>
        </motion.div>

        {/* Progress */}
        <div className="flex flex-col items-center mt-8">
          <ProgressDots current={4} />
          <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.25)" }}>Etapa 4 de 4</p>
        </div>
      </motion.div>
    </div>
  );
}
