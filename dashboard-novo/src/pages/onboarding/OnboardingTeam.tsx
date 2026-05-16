import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowLeft, Users, Plus, X, UserPlus } from "lucide-react";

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

interface TeamMember {
  id: string;
  name: string;
  email: string;
  specialty: string;
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function OnboardingTeam() {
  const navigate = useNavigate();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [form, setForm] = useState({ name: "", email: "", specialty: "" });

  const addMember = () => {
    if (!form.name) return;
    setMembers(prev => [...prev, { ...form, id: String(Date.now()) }]);
    setForm({ name: "", email: "", specialty: "" });
  };

  const removeMember = (id: string) => {
    setMembers(prev => prev.filter(m => m.id !== id));
  };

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
        style={{ width: "100%", maxWidth: 520 }}>

        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,240,0,0.1)", border: "1px solid rgba(255,240,0,0.15)" }}>
            <Users style={{ width: 20, height: 20, color: "#fff000" }} />
          </div>
          <div>
            <h1 style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 24, fontWeight: 900, color: "#fff", letterSpacing: "-0.02em" }}>
              Cadastro da Equipe
            </h1>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>Adicione os profissionais da sua equipe</p>
          </div>
        </div>

        {/* Add Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6 space-y-3"
          style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16, padding: 20 }}>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label style={labelSt}>Nome</label>
              <input style={inputSt} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nome completo" className="placeholder:text-gray-600" />
            </div>
            <div>
              <label style={labelSt}>E-mail</label>
              <input style={inputSt} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@suaempresa.com" className="placeholder:text-gray-600" />
            </div>
            <div>
              <label style={labelSt}>Especialidade</label>
              <input style={inputSt} value={form.specialty} onChange={e => setForm(f => ({ ...f, specialty: e.target.value }))} placeholder="Polimento, Vitrificacao..." className="placeholder:text-gray-600" />
            </div>
          </div>
          <motion.button onClick={addMember} whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
            style={{ background: "rgba(255,240,0,0.1)", border: "1px solid rgba(255,240,0,0.15)", color: "#fff000" }}>
            <Plus className="w-3.5 h-3.5" /> Adicionar
          </motion.button>
        </motion.div>

        {/* Members List */}
        <div className="mt-4 space-y-2">
          <AnimatePresence>
            {members.map((m, i) => (
              <motion.div key={m.id}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -20, scale: 0.95 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center justify-between px-4 py-3 rounded-xl"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                    style={{ background: "rgba(255,240,0,0.1)", color: "#fff000" }}>{m.name[0]}</div>
                  <div>
                    <p style={{ color: "#fff", fontSize: 13, fontWeight: 600 }}>{m.name}</p>
                    <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 11 }}>{m.specialty || m.email}</p>
                  </div>
                </div>
                <motion.button onClick={() => removeMember(m.id)} whileTap={{ scale: 0.9 }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer"
                  style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.15)" }}>
                  <X className="w-3.5 h-3.5" style={{ color: "#f87171" }} />
                </motion.button>
              </motion.div>
            ))}
          </AnimatePresence>
          {members.length === 0 && (
            <div className="flex flex-col items-center py-8 gap-2">
              <UserPlus style={{ width: 28, height: 28, color: "rgba(255,255,255,0.15)" }} />
              <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 13 }}>Nenhum profissional adicionado</p>
            </div>
          )}
        </div>

        {/* Buttons */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="flex items-center justify-between mt-6">
          <motion.button
            onClick={() => navigate("/onboarding/setup")}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm cursor-pointer"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}>
            <ArrowLeft className="w-4 h-4" /> Voltar
          </motion.button>
          <div className="flex items-center gap-3">
            <motion.button
              onClick={() => navigate("/onboarding/plan")}
              whileTap={{ scale: 0.95 }}
              className="text-xs cursor-pointer"
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.35)", textDecoration: "underline" }}>
              Pular esta etapa
            </motion.button>
            <motion.button
              onClick={() => navigate("/onboarding/plan")}
              whileHover={{ scale: 1.03, boxShadow: "0 0 20px rgba(255,240,0,0.2)" }}
              whileTap={{ scale: 0.97 }}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{ background: "#fff000", color: "#040404", border: "none" }}>
              Proximo <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </motion.div>

        {/* Progress */}
        <div className="flex flex-col items-center mt-8">
          <ProgressDots current={3} />
          <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.25)" }}>Etapa 3 de 4</p>
        </div>
      </motion.div>
    </div>
  );
}
