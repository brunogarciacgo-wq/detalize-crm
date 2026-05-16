import { Outlet, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const STEPS = [
  { label: "Seu Negócio", path: "/onboarding" },
  { label: "Escolher Plano", path: "/onboarding/plan" },
  { label: "Configurar", path: "/onboarding/setup" },
  { label: "Equipe", path: "/onboarding/team" },
  { label: "Pronto!", path: "/onboarding/complete" },
];

function getCurrentStep(pathname: string): number {
  const idx = STEPS.findIndex((s) => s.path === pathname);
  return idx >= 0 ? idx : 0;
}

export default function OnboardingLayout() {
  const location = useLocation();
  const currentStep = getCurrentStep(location.pathname);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/70 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/detalize-logo.png"
              alt="Detalize CRM"
              className="h-9 w-9 rounded-lg object-cover"
              style={{ boxShadow: "0 0 16px rgba(255,240,0,0.2)" }}
            />
            <span
              className="text-sm font-bold tracking-wide text-white"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Detalize CRM
            </span>
          </div>
          <span className="text-xs font-medium text-muted-foreground">
            Passo {currentStep + 1} de {STEPS.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="max-w-3xl mx-auto px-6 pb-4">
          <div className="flex gap-2">
            {STEPS.map((step, i) => {
              const isActive = i <= currentStep;
              return (
                <div key={step.path} className="flex-1 flex flex-col gap-1.5">
                  <div className="h-1 rounded-full overflow-hidden">
                    <motion.div
                      className={isActive ? "bg-primary" : "bg-muted"}
                      initial={{ width: 0 }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 0.4, delay: i * 0.05 }}
                      style={{ height: "100%" }}
                    />
                  </div>
                  <span
                    className={`text-[10px] tracking-wide ${
                      isActive
                        ? "text-primary font-medium"
                        : "text-muted-foreground"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="flex-1"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
