import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowLeft, Building2, Image } from "lucide-react";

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

// ── Page ─────────────────────────────────────────────────────────────────────
export default function OnboardingSetup() {
  const navigate = useNavigate();

  const inputSt: React.CSSProperties = {
    width: "100%", background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12,
    color: "#fff", fontSize: 14, fontFamily: "'Inter',sans-serif",
    padding: "12px 14px", outline: "none",
  };
  const labelSt: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, textTransform: "uppercase",
    letterSpacing: "0.05em", color: "rgba(255,255,255,0.35)",
    marginBottom: 6, display: "block",
  };

  return (
    <div style={{ background: "#040404", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: "100%", maxWidth: 480 }}>

        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,240,0,0.1)", border: "1px solid rgba(255,240,0,0.15)" }}>
            <Building2 style={{ width: 20, height: 20, color: "#fff000" }} />
          </div>
          <div>
            <h1 style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
              Dados da Empresa
            </h1>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Configure as informacoes basicas</p>
          </div>
        </div>

        {/* Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6 space-y-4"
          style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16, padding: 24 }}>

          <div>
            <label style={labelSt}>Nome da empresa</label>
            <input style={inputSt} placeholder="Ex: Minha Estética Automotiva" className="placeholder:text-gray-600" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label style={labelSt}>CNPJ</label>
              <input style={inputSt} placeholder="00.000.000/0001-00" className="placeholder:text-gray-600" />
            </div>
            <div>
              <label style={labelSt}>Telefone</label>
              <input style={inputSt} placeholder="(17) 99999-0000" className="placeholder:text-gray-600" />
            </div>
          </div>
          <div>
            <label style={labelSt}>Endereco</label>
            <input style={inputSt} placeholder="Rua, numero, bairro, cidade/UF" className="placeholder:text-gray-600" />
          </div>
          <div>
            <label style={labelSt}>Logo da empresa</label>
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
              <Image style={{ width: 20, height: 20, color: "rgba(255,255,255,0.3)" }} />
              <span style={{ color: "rgba(255,255,255,0.35)", fontSize: 13 }}>Clique para fazer upload</span>
            </div>
          </div>
        </motion.div>

        {/* Buttons */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="flex items-center justify-between mt-6">
          <motion.button
            onClick={() => navigate("/onboarding")}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm cursor-pointer"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
            <ArrowLeft className="w-4 h-4" /> Voltar
          </motion.button>
          <motion.button
            onClick={() => navigate("/onboarding/team")}
            whileHover={{ scale: 1.03, boxShadow: "0 0 20px rgba(255,240,0,0.2)" }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            style={{ background: "#fff000", color: "#040404", border: "none" }}>
            Proximo <ArrowRight className="w-4 h-4" />
          </motion.button>
        </motion.div>

        {/* Progress */}
        <div className="flex flex-col items-center mt-8">
          <ProgressDots current={2} />
          <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.25)" }}>Etapa 2 de 4</p>
        </div>
      </motion.div>
    </div>
  );
}
