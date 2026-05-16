import { useState } from "react";
import { motion } from "framer-motion";
import {
  Crown, Check, Star, ChevronDown, ChevronUp, Loader2,
} from "lucide-react";
import { useColors } from "../hooks/useColors";
import { useAuth } from "../hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────────────
interface PlanRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number | null;
  max_clients: number | null;
  max_employees: number | null;
  max_vehicles: number | null;
  max_monthly_appointments: number | null;
  features: string[];
  is_active: boolean;
  sort_order: number;
}

interface SubscriptionRow {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: string;
  billing_cycle: string;
  current_period_start: string;
  current_period_end: string;
  trial_end: string | null;
}

// Feature label map for display
const FEATURE_LABELS: Record<string, string> = {
  crm: "CRM de clientes",
  agendamentos: "Agendamentos ilimitados",
  financeiro_basico: "Financeiro basico",
  financeiro_completo: "Financeiro completo",
  ponto: "Controle de ponto",
  whatsapp: "Notificacoes WhatsApp",
  fidelidade: "Programa de fidelidade",
  relatorios: "Relatorios avancados",
  app_mobile: "App mobile",
  indicacao: "Programa de indicacao",
  estoque: "Controle de estoque",
  comissao: "Gestao de comissoes",
  api: "API/Integracoes",
  dominio_customizado: "Dominio customizado",
};

// All possible features in order
const ALL_FEATURES = [
  "crm", "agendamentos", "financeiro_basico", "financeiro_completo", "ponto",
  "whatsapp", "fidelidade", "relatorios", "app_mobile", "indicacao",
  "estoque", "comissao", "api", "dominio_customizado",
];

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

const FAQ = [
  { q: "Posso trocar de plano a qualquer momento?", a: "Sim! Voce pode fazer upgrade ou downgrade do seu plano a qualquer momento. O valor sera ajustado proporcionalmente." },
  { q: "Como funciona o periodo de teste?", a: "Todos os planos tem 14 dias de teste gratuito. Nao cobramos nada durante este periodo." },
  { q: "Posso cancelar a qualquer momento?", a: "Sim, sem multas ou taxas de cancelamento. Basta acessar as configuracoes da sua conta." },
  { q: "Quais formas de pagamento sao aceitas?", a: "Aceitamos PIX, cartao de credito (ate 12x), e boleto bancario." },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Renovar() {
  const c = useColors();
  const { user } = useAuth();
  const ownerId = user?.id;
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Fetch plans from Supabase
  const { data: plans = [], isLoading: loadingPlans } = useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("plans")
        .select("id, name, slug, description, price_monthly, price_yearly, max_clients, max_employees, max_vehicles, max_monthly_appointments, features, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order");
      if (error) { toast.error("Erro ao carregar planos"); throw error; }
      return (data || []).map((p: any) => ({
        ...p,
        price_monthly: Number(p.price_monthly),
        price_yearly: p.price_yearly ? Number(p.price_yearly) : null,
      })) as PlanRow[];
    },
  });

  // Fetch current subscription via tenant
  const { data: subscription, isLoading: loadingSub } = useQuery({
    queryKey: ["subscription", ownerId],
    queryFn: async () => {
      if (!ownerId) return null;

      // Find tenant for this owner
      const { data: tenant } = await (supabase as any).from("tenants")
        .select("id")
        .eq("owner_id", ownerId)
        .maybeSingle();

      if (!tenant) return null;

      // Find active subscription for this tenant
      const { data: sub } = await (supabase as any).from("subscriptions")
        .select("id, tenant_id, plan_id, status, billing_cycle, current_period_start, current_period_end, trial_end")
        .eq("tenant_id", tenant.id)
        .in("status", ["active", "trialing"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      return sub as SubscriptionRow | null;
    },
    enabled: !!ownerId,
  });

  const loading = loadingPlans || loadingSub;
  const currentPlanId = subscription?.plan_id;
  const currentPlan = plans.find(p => p.id === currentPlanId);

  // Calculate days remaining
  let daysRemaining = 0;
  let totalDays = 30;
  let periodEndStr = "";
  if (subscription?.current_period_end) {
    const endDate = new Date(subscription.current_period_end);
    const now = new Date();
    daysRemaining = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / 86400000));
    const startDate = new Date(subscription.current_period_start);
    totalDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000));
    periodEndStr = endDate.toLocaleDateString("pt-BR");
  }
  const progressPercent = totalDays > 0 ? ((totalDays - daysRemaining) / totalDays) * 100 : 0;

  // Determine which features are included vs not for each plan
  function getPlanFeatures(plan: PlanRow) {
    const included = (plan.features || []) as string[];
    const notIncluded = ALL_FEATURES.filter(f => !included.includes(f));
    return {
      included: included.map(f => FEATURE_LABELS[f] || f),
      notIncluded: notIncluded.map(f => FEATURE_LABELS[f] || f),
    };
  }

  // Determine which plan is "popular" (second plan by sort_order, typically Profissional)
  const popularPlanId = plans.length >= 2 ? plans[1]?.id : null;

  const stag = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
  const itemAnim = { hidden: { opacity: 0, y: 16, scale: 0.97 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };
  const up = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <motion.div initial="hidden" animate="show"
      variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08 } } }}
      className="px-6 py-6 space-y-5">

      {/* Current Plan */}
      <motion.div variants={up}>
        {loading ? (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="flex items-center justify-center py-8 gap-2">
              <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
              <span className="text-xs" style={{ color: c.textMuted }}>Carregando plano...</span>
            </div>
          </GlassCard>
        ) : currentPlan ? (
          <GlassCard isDark={c.isDark} style={{ padding: "24px", border: `1px solid ${c.accentBorder}` }}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Crown className="w-5 h-5" style={{ color: c.accent }} />
                  <h3 className="font-black text-lg" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Plano {currentPlan.name}</h3>
                </div>
                <p className="text-xs" style={{ color: c.textMuted }}>
                  {periodEndStr ? `Vencimento: ${periodEndStr}` : ""}
                  {subscription?.status === "trialing" ? " (periodo de teste)" : ""}
                </p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>
                  R$ {currentPlan.price_monthly.toLocaleString("pt-BR")}<span className="text-sm font-medium" style={{ color: c.textMuted }}>/mes</span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: c.textSecondary }}>{daysRemaining} dias restantes</p>
              </div>
            </div>
            <div style={{ height: 8, borderRadius: 4, background: c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", overflow: "hidden" }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} transition={{ duration: 1.2, ease: "easeOut" }}
                style={{ height: "100%", borderRadius: 4, background: "linear-gradient(90deg, #fff000, #ccb800)" }} />
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {getPlanFeatures(currentPlan).included.map(f => (
                <span key={f} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs"
                  style={{ background: c.isDark ? "rgba(34,197,94,0.08)" : "rgba(21,128,61,0.08)", color: c.isDark ? "#22c55e" : "#15803d" }}>
                  <Check className="w-3 h-3" /> {f}
                </span>
              ))}
            </div>
          </GlassCard>
        ) : (
          <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
            <div className="flex flex-col items-center justify-center py-6 gap-2">
              <Crown className="w-8 h-8" style={{ color: c.textDim }} />
              <p className="text-sm font-semibold" style={{ color: c.textPrimary }}>Nenhum plano ativo</p>
              <p className="text-xs" style={{ color: c.textMuted }}>Escolha um plano abaixo para comecar</p>
            </div>
          </GlassCard>
        )}
      </motion.div>

      {/* Plans Grid */}
      <motion.div variants={up}>
        <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Planos Disponiveis</h3>
      </motion.div>

      {loadingPlans ? (
        <div className="flex items-center justify-center py-12 gap-2">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: c.textMuted }} />
          <span className="text-xs" style={{ color: c.textMuted }}>Carregando planos...</span>
        </div>
      ) : (
        <motion.div variants={stag} className={`grid grid-cols-1 ${plans.length <= 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"} gap-4`}>
          {plans.map(plan => {
            const isCurrent = plan.id === currentPlanId;
            const isPopular = plan.id === popularPlanId;
            const { included, notIncluded } = getPlanFeatures(plan);

            return (
              <motion.div key={plan.id} variants={itemAnim}>
                <motion.div whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  style={{
                    background: c.cardBg, borderRadius: 16, backdropFilter: "blur(24px)", boxShadow: c.cardShadow, padding: "24px",
                    border: `1px solid ${isPopular ? c.accent : c.cardBorder}`,
                    position: "relative", overflow: "hidden",
                  }}>
                  {isPopular && (
                    <div className="absolute top-0 right-0 px-3 py-1 rounded-bl-lg text-xs font-bold"
                      style={{ background: c.accent, color: "#040404" }}>
                      <Star className="w-3 h-3 inline mr-1" />Popular
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute top-0 left-0 px-3 py-1 rounded-br-lg text-xs font-bold"
                      style={{ background: c.isDark ? "rgba(34,197,94,0.15)" : "rgba(21,128,61,0.12)", color: c.isDark ? "#22c55e" : "#15803d" }}>
                      Atual
                    </div>
                  )}
                  <h4 className="font-black text-base mt-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>{plan.name}</h4>
                  {plan.description && (
                    <p className="text-xs mt-1" style={{ color: c.textMuted }}>{plan.description}</p>
                  )}
                  <div className="flex items-baseline gap-1 mt-2 mb-4">
                    <span className="text-3xl font-black" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.accent }}>R$ {plan.price_monthly.toLocaleString("pt-BR")}</span>
                    <span className="text-sm" style={{ color: c.textMuted }}>/mes</span>
                  </div>

                  {/* Limits */}
                  <div className="space-y-1 mb-3 pb-3" style={{ borderBottom: `1px solid ${c.dividerColor}` }}>
                    {plan.max_employees !== null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Ate {plan.max_employees} profissionais</div>
                    )}
                    {plan.max_employees === null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Profissionais ilimitados</div>
                    )}
                    {plan.max_clients !== null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Ate {plan.max_clients} clientes</div>
                    )}
                    {plan.max_clients === null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Clientes ilimitados</div>
                    )}
                    {plan.max_monthly_appointments !== null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Ate {plan.max_monthly_appointments} agendamentos/mes</div>
                    )}
                    {plan.max_monthly_appointments === null && (
                      <div className="text-xs" style={{ color: c.textSecondary }}>Agendamentos ilimitados</div>
                    )}
                  </div>

                  {/* Features */}
                  <div className="space-y-2 mb-5">
                    {included.map(f => (
                      <div key={f} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#22c55e" }} />
                        <span className="text-xs" style={{ color: c.textPrimary }}>{f}</span>
                      </div>
                    ))}
                    {notIncluded.map(f => (
                      <div key={f} className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 flex-shrink-0 text-center" style={{ color: c.textDim, fontSize: 10 }}>--</span>
                        <span className="text-xs" style={{ color: c.textDim }}>{f}</span>
                      </div>
                    ))}
                  </div>
                  <motion.button
                    whileHover={!isCurrent ? { scale: 1.03, boxShadow: "0 4px 16px rgba(255,240,0,0.25)" } : {}}
                    whileTap={!isCurrent ? { scale: 0.97 } : {}}
                    className="w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer"
                    style={{
                      background: isCurrent ? (c.isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)") : c.accent,
                      color: isCurrent ? c.textMuted : "#040404",
                      border: isCurrent ? `1px solid ${c.cardBorder}` : "none",
                      cursor: isCurrent ? "default" : "pointer",
                    }}>
                    {isCurrent ? "Plano Atual" : "Assinar"}
                  </motion.button>
                </motion.div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* FAQ */}
      <motion.div variants={up}>
        <GlassCard isDark={c.isDark} style={{ padding: "24px" }}>
          <h3 className="font-bold text-base mb-4" style={{ fontFamily: "'Space Grotesk',sans-serif", color: c.textPrimary }}>Perguntas Frequentes</h3>
          <div className="space-y-2">
            {FAQ.map((item, i) => (
              <div key={i} className="rounded-xl" style={{ background: c.inputBg, border: `1px solid ${c.inputBorder}` }}>
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex items-center justify-between w-full px-4 py-3 cursor-pointer"
                  style={{ background: "none", border: "none" }}>
                  <span className="text-sm font-semibold text-left" style={{ color: c.textPrimary }}>{item.q}</span>
                  {openFaq === i ? <ChevronUp className="w-4 h-4 flex-shrink-0" style={{ color: c.textMuted }} /> : <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ color: c.textMuted }} />}
                </button>
                {openFaq === i && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                    className="px-4 pb-3">
                    <p className="text-xs" style={{ color: c.textSecondary, lineHeight: 1.6 }}>{item.a}</p>
                  </motion.div>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
}
