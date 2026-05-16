import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Rocket, CheckCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// ── Checklist items ─────────────────────────────────────────────────────────
const CHECKLIST = [
  "Dados do negocio salvos",
  "Plano selecionado com 14 dias gratis",
  "Sistema configurado",
  "Equipe convidada",
];

// ── Animation variants ──────────────────────────────────────────────────────
const checkItem = {
  hidden: { opacity: 0, x: -16 },
  show: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { delay: 0.4 + i * 0.15, duration: 0.4, ease: [0.22, 1, 0.36, 1] },
  }),
};

// ── Page ────────────────────────────────────────────────────────────────────
export default function OnboardingComplete() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  async function handleFinish() {
    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuario nao autenticado");

      // Read onboarding data from sessionStorage
      const businessRaw = sessionStorage.getItem("onboarding_business");
      const planRaw = sessionStorage.getItem("onboarding_plan");
      const setupRaw = sessionStorage.getItem("onboarding_setup");
      const teamRaw = sessionStorage.getItem("onboarding_team");

      const business = businessRaw ? JSON.parse(businessRaw) : {};
      const plan = planRaw ? JSON.parse(planRaw) : {};
      const setup = setupRaw ? JSON.parse(setupRaw) : {};
      const team = teamRaw ? JSON.parse(teamRaw) : {};

      // 1. Create tenant
      const { data: tenant, error: tenantErr } = await supabase
        .from("tenants")
        .insert({
          business_name: business.name ?? "Minha Estetica",
          owner_id: user.id,
          phone: business.phone ?? null,
          address: business.address ?? null,
        })
        .select("id")
        .single();
      if (tenantErr) throw tenantErr;

      const tenantId = tenant.id;

      // 2. Create tenant_member
      await supabase.from("tenant_members").insert({
        tenant_id: tenantId,
        user_id: user.id,
        role: "owner",
      });

      // 3. Create tenant_config
      await supabase.from("tenant_config").insert({
        tenant_id: tenantId,
        features: setup.features ?? {},
      });

      // 4. Create subscription
      const now = new Date();
      const trialEnd = new Date(now);
      trialEnd.setDate(trialEnd.getDate() + 14);

      await supabase.from("subscriptions").insert({
        tenant_id: tenantId,
        plan_id: plan.id ?? null,
        status: "trialing",
        billing_cycle: "monthly",
        current_period_start: now.toISOString(),
        current_period_end: trialEnd.toISOString(),
      });

      // 5. Create default service types if provided
      if (setup.services && Array.isArray(setup.services)) {
        const serviceRows = setup.services.map((s: any) => ({
          tenant_id: tenantId,
          name: s.name,
          price: s.price ?? 0,
          duration_minutes: s.duration ?? 60,
        }));
        await supabase.from("service_types").insert(serviceRows);
      }

      // 6. Invite team members if provided
      if (team.members && Array.isArray(team.members)) {
        for (const member of team.members) {
          if (member.email) {
            await supabase.from("tenant_members").insert({
              tenant_id: tenantId,
              email: member.email,
              role: member.role ?? "employee",
            });
          }
        }
      }

      // Clear sessionStorage
      sessionStorage.removeItem("onboarding_business");
      sessionStorage.removeItem("onboarding_plan");
      sessionStorage.removeItem("onboarding_setup");
      sessionStorage.removeItem("onboarding_team");

      toast.success("Tudo configurado! Bem-vindo ao Detalize CRM.");
      navigate("/dashboard");
    } catch (err: any) {
      console.error("Onboarding error:", err);
      toast.error(err.message ?? "Erro ao finalizar configuracao");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        background: "#040404",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
        style={{ maxWidth: 480, width: "100%" }}
      >
        {/* Rocket icon */}
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{
            type: "spring",
            stiffness: 200,
            damping: 15,
            delay: 0.1,
          }}
          className="w-20 h-20 rounded-2xl flex items-center justify-center mb-8"
          style={{
            background: "rgba(255,240,0,0.1)",
            border: "1px solid rgba(255,240,0,0.2)",
            boxShadow: "0 0 40px rgba(255,240,0,0.15)",
          }}
        >
          <Rocket className="w-10 h-10 text-[#fff000]" />
        </motion.div>

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-3xl font-black text-white tracking-tight mb-2"
        >
          Tudo pronto!
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-sm text-white/40 mb-10"
        >
          Seu sistema esta configurado e pronto para usar.
        </motion.p>

        {/* Checklist */}
        <div className="w-full space-y-3 mb-10">
          {CHECKLIST.map((item, i) => (
            <motion.div
              key={item}
              custom={i}
              variants={checkItem}
              initial="hidden"
              animate="show"
              className="flex items-center gap-3 px-5 py-3.5 rounded-xl"
              style={{
                background: "rgba(255,255,255,0.02)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <CheckCircle
                className="w-5 h-5 flex-shrink-0"
                style={{ color: "#fff000" }}
              />
              <span className="text-sm text-white/70 text-left">{item}</span>
            </motion.div>
          ))}
        </div>

        {/* CTA Button */}
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleFinish}
          disabled={submitting}
          className="relative overflow-hidden w-full h-[52px] rounded-2xl font-bold text-[14px] tracking-wide transition-all disabled:opacity-60"
          style={{
            background: "#fff000",
            color: "#040404",
            boxShadow:
              "0 0 40px rgba(255,240,0,0.35), 0 8px 24px rgba(255,240,0,0.15)",
          }}
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Configurando...
              </>
            ) : (
              "Iniciar meu sistema"
            )}
          </span>
          {/* Shine sweep */}
          {!submitting && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              initial={{ x: "-100%" }}
              animate={{ x: "200%" }}
              transition={{
                repeat: Infinity,
                duration: 3,
                ease: "linear",
                repeatDelay: 2,
              }}
            />
          )}
        </motion.button>

        {/* Footer */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.3 }}
          className="text-xs text-white/20 mt-6"
        >
          14 dias gratis. Sem cartao de credito. Cancele quando quiser.
        </motion.p>
      </motion.div>
    </div>
  );
}
