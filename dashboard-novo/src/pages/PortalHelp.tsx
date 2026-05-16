import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Smartphone,
  Car,
  Calendar,
  History,
  Award,
  Bell,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccentCard } from "@/components/ui/animated";

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] } },
};

const ACCESS_STEPS = [
  "Acesse o link enviado por WhatsApp ou escaneie o QR Code no estabelecimento.",
  "Crie sua conta com nome, telefone e senha. Leva menos de 1 minuto.",
  "Pronto! Acesse o portal para agendar, ver historico e acompanhar fidelidade.",
];

const FEATURES = [
  {
    icon: Car,
    title: "Meus Carros",
    color: "hsl(var(--primary))",
    desc: "Cadastre seus veiculos para agendamentos mais rapidos.",
    checks: ["Adicionar marca, modelo e placa", "Historico por veiculo"],
  },
  {
    icon: Calendar,
    title: "Agendar Servicos",
    color: "#fff000",
    desc: "Escolha o servico, data e horario que preferir.",
    checks: ["Selecione tipo de veiculo e servico", "Veja horarios disponiveis em tempo real"],
  },
  {
    icon: History,
    title: "Historico Completo",
    color: "rgba(255,255,255,0.6)",
    desc: "Veja todos os servicos ja realizados com fotos e valores.",
    checks: ["Fotos antes/depois", "Valor investido e pontos ganhos"],
  },
  {
    icon: Award,
    title: "Programa de Fidelidade",
    color: "#facc15",
    desc: "Acumule pontos a cada servico e troque por recompensas.",
    checks: ["Acompanhe seu saldo de pontos", "Resgate descontos exclusivos"],
  },
];

const NOTIFICATIONS = [
  { label: "Confirmacao de agendamento", desc: "Receba a confirmacao assim que seu horario for reservado." },
  { label: "Lembrete pre-servico", desc: "Notificacao 24h antes do seu agendamento." },
  { label: "Servico concluido", desc: "Aviso quando seu veiculo estiver pronto para retirada." },
];

export default function PortalHelp() {
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen relative overflow-hidden"
      style={{ background: "#040404" }}
    >
      {/* Yellow blur effects */}
      <div
        className="absolute top-[-120px] left-[-80px] w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.06) 0%, transparent 70%)" }}
      />
      <div
        className="absolute bottom-[-100px] right-[-60px] w-[350px] h-[350px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(255,240,0,0.04) 0%, transparent 70%)" }}
      />

      {/* Sticky header */}
      <div className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#040404]/80 backdrop-blur-xl">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="text-white/60 hover:text-white hover:bg-white/[0.06]"
            onClick={() => navigate("/portal/login")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1
            className="text-base font-bold text-white"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            Guia do Portal
          </h1>
        </div>
      </div>

      {/* Content */}
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className="max-w-2xl mx-auto px-6 py-8 space-y-6 relative z-10"
      >
        {/* Section 1 - Como Acessar */}
        <motion.div variants={fadeUp}>
          <AccentCard className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div
                className="flex items-center justify-center w-10 h-10 rounded-xl"
                style={{ background: "rgba(255,240,0,0.1)" }}
              >
                <Smartphone className="h-5 w-5" style={{ color: "#fff000" }} />
              </div>
              <h2
                className="text-lg font-bold text-white"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Como Acessar o Portal
              </h2>
            </div>
            <div className="space-y-4">
              {ACCESS_STEPS.map((step, i) => (
                <div key={i} className="flex gap-3">
                  <div
                    className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
                    style={{
                      background: "rgba(255,240,0,0.12)",
                      color: "#fff000",
                    }}
                  >
                    {i + 1}
                  </div>
                  <p className="text-sm text-white/60 leading-relaxed pt-0.5">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </AccentCard>
        </motion.div>

        {/* Section 2 - O que voce pode fazer */}
        <motion.div variants={fadeUp}>
          <AccentCard className="p-6">
            <h2
              className="text-lg font-bold text-white mb-5"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              O que voce pode fazer no Portal
            </h2>
            <div className="space-y-5">
              {FEATURES.map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-xl p-4"
                  style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <feat.icon className="h-5 w-5" style={{ color: feat.color }} />
                    <span className="text-sm font-bold text-white">{feat.title}</span>
                  </div>
                  <p className="text-xs text-white/50 mb-3">{feat.desc}</p>
                  <div className="space-y-1.5">
                    {feat.checks.map((check) => (
                      <div key={check} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#fff000]/60 flex-shrink-0" />
                        <span className="text-xs text-white/40">{check}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </AccentCard>
        </motion.div>

        {/* Section 3 - Notificacoes */}
        <motion.div variants={fadeUp}>
          <AccentCard className="p-6">
            <div className="flex items-center gap-3 mb-5">
              <div
                className="flex items-center justify-center w-10 h-10 rounded-xl"
                style={{ background: "rgba(255,240,0,0.1)" }}
              >
                <Bell className="h-5 w-5" style={{ color: "#fff000" }} />
              </div>
              <h2
                className="text-lg font-bold text-white"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Sistema de Notificacoes
              </h2>
            </div>
            <div className="space-y-3">
              {NOTIFICATIONS.map((notif) => (
                <div
                  key={notif.label}
                  className="rounded-xl p-3"
                  style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}
                >
                  <span className="text-sm font-semibold text-white/80 block mb-0.5">
                    {notif.label}
                  </span>
                  <span className="text-xs text-white/40">{notif.desc}</span>
                </div>
              ))}
            </div>
          </AccentCard>
        </motion.div>

        {/* CTA */}
        <motion.div variants={fadeUp} className="pt-2">
          <motion.button
            onClick={() => navigate("/portal/login")}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="w-full h-[52px] rounded-2xl font-bold text-sm tracking-wide relative overflow-hidden"
            style={{
              background: "#fff000",
              color: "#040404",
              boxShadow: "0 0 40px rgba(255,240,0,0.25), 0 8px 24px rgba(255,240,0,0.12)",
            }}
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              Acessar o Portal
              <ChevronRight className="h-4 w-4" />
            </span>
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              initial={{ x: "-100%" }}
              animate={{ x: "200%" }}
              transition={{ repeat: Infinity, duration: 3, ease: "linear", repeatDelay: 2 }}
            />
          </motion.button>
        </motion.div>

        {/* Footer */}
        <motion.p variants={fadeUp} className="text-center text-xs text-white/30 pb-8">
          Duvidas? Entre em contato pelo WhatsApp da Reset Estetica.
        </motion.p>
      </motion.div>
    </div>
  );
}
