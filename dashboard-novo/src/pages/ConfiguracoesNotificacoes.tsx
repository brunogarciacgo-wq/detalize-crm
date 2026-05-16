import { useState, useEffect } from "react";
import { Bell, MessageSquare, Mail, Smartphone, Loader2 } from "lucide-react";
import { StaggerContainer, FadeInItem, AccentCard } from "@/components/ui/animated";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useTenant } from "@/hooks/useTenant";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

// ── Types ───────────────────────────────────────────────────────────────────
interface NotificationToggle {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
}

// ── Feature key mapping (DB features jsonb -> UI keys) ──
const WHATSAPP_KEYS: Record<string, string> = {
  whats_confirmacao: "whatsapp_notifications",
  whats_lembrete: "whatsapp_reminders",
  whats_reativacao: "whatsapp_reactivation",
};
const PUSH_KEYS: Record<string, string> = {
  push_agendamento: "push_notifications",
  push_cancelamento: "push_cancelamento",
  push_lembrete: "push_lembrete",
};

// ── Page ────────────────────────────────────────────────────────────────────
export default function ConfiguracoesNotificacoes() {
  const { user } = useAuth();
  const { config, tenant, loading: isLoading } = useTenant();
  const queryClient = useQueryClient();

  const features = (config?.features || {}) as Record<string, boolean>;

  const [whatsapp, setWhatsapp] = useState<NotificationToggle[]>([
    {
      key: "whats_confirmacao",
      label: "Confirmacao de agendamento",
      description: "Envia mensagem automatica quando o cliente agenda um servico.",
      enabled: features.whatsapp_notifications ?? true,
    },
    {
      key: "whats_lembrete",
      label: "Lembrete 6h antes",
      description: "Lembra o cliente 6 horas antes do horario agendado.",
      enabled: features.whatsapp_reminders ?? true,
    },
    {
      key: "whats_reativacao",
      label: "Reativacao de clientes",
      description: "Envia mensagem para clientes inativos ha mais de 30 dias.",
      enabled: features.whatsapp_reactivation ?? false,
    },
  ]);

  const [email, setEmail] = useState<NotificationToggle[]>([
    {
      key: "email_confirmacao",
      label: "Confirmacao por email",
      description: "Envia email de confirmacao apos cada agendamento.",
      enabled: true,
    },
    {
      key: "email_relatorio",
      label: "Relatorio semanal",
      description: "Receba um resumo semanal de performance toda segunda-feira.",
      enabled: false,
    },
  ]);

  const [push, setPush] = useState<NotificationToggle[]>([
    {
      key: "push_agendamento",
      label: "Novo agendamento",
      description: "Notificacao push quando um novo agendamento e criado.",
      enabled: features.push_notifications ?? true,
    },
    {
      key: "push_cancelamento",
      label: "Cancelamento",
      description: "Notificacao push quando um agendamento e cancelado.",
      enabled: features.push_cancelamento ?? true,
    },
    {
      key: "push_lembrete",
      label: "Lembrete diario",
      description: "Resumo dos agendamentos do dia no inicio da manha.",
      enabled: features.push_lembrete ?? false,
    },
  ]);

  // ── Sync state from DB when config loads ──
  useEffect(() => {
    if (!config?.features) return;
    const f = config.features as Record<string, boolean>;
    setWhatsapp(prev => prev.map(item => ({
      ...item,
      enabled: f[WHATSAPP_KEYS[item.key]] ?? item.enabled,
    })));
    setPush(prev => prev.map(item => ({
      ...item,
      enabled: f[PUSH_KEYS[item.key]] ?? item.enabled,
    })));
  }, [config]);

  // ── Mutation to update tenant_config.features ──
  const updateFeatureMutation = useMutation({
    mutationFn: async (updatedFeatures: Record<string, boolean>) => {
      if (!config?.id) throw new Error("Configuracao nao encontrada");
      const newFeatures = { ...features, ...updatedFeatures };
      const { error } = await supabase
        .from("tenant_config")
        .update({ features: newFeatures, updated_at: new Date().toISOString() })
        .eq("id", config.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-config"] });
      toast.success("Configuracao atualizada!");
    },
    onError: (err: any) => {
      toast.error("Erro ao salvar: " + (err.message || "Tente novamente"));
    },
  });

  function toggle(
    list: NotificationToggle[],
    setter: React.Dispatch<React.SetStateAction<NotificationToggle[]>>,
    key: string,
    featureKeyMap?: Record<string, string>
  ) {
    const item = list.find(i => i.key === key);
    if (!item) return;
    const newVal = !item.enabled;
    setter(list.map((i) => (i.key === key ? { ...i, enabled: newVal } : i)));

    // Persist to DB if we have a feature key mapping
    if (featureKeyMap && featureKeyMap[key] && config?.id) {
      updateFeatureMutation.mutate({ [featureKeyMap[key]]: newVal });
    }
  }

  function renderSection(
    icon: React.ReactNode,
    title: string,
    subtitle: string,
    items: NotificationToggle[],
    setter: React.Dispatch<React.SetStateAction<NotificationToggle[]>>,
    featureKeyMap?: Record<string, string>
  ) {
    return (
      <FadeInItem>
        <AccentCard className="p-6">
          <div className="flex items-center gap-3 mb-5">
            {icon}
            <div>
              <h3 className="text-sm font-bold text-white">{title}</h3>
              <p className="text-xs text-white/35">{subtitle}</p>
            </div>
          </div>
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-3 border-b border-white/[0.04] last:border-0"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white/80">{item.label}</p>
                  <p className="text-xs text-white/30 mt-0.5">{item.description}</p>
                </div>
                <Switch
                  checked={item.enabled}
                  onCheckedChange={() => toggle(items, setter, item.key, featureKeyMap)}
                />
              </div>
            ))}
          </div>
        </AccentCard>
      </FadeInItem>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#fff000]" />
      </div>
    );
  }

  return (
    <StaggerContainer className="px-6 py-6 space-y-6">
      {/* Header */}
      <FadeInItem>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#fff000]/10 border border-[#fff000]/20">
            <Bell className="w-5 h-5 text-[#fff000]" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white tracking-tight">
              Configuracoes de Notificacoes
            </h1>
            <p className="text-xs text-white/40">
              Gerencie como e quando voce e seus clientes recebem notificacoes
            </p>
          </div>
        </div>
      </FadeInItem>

      {/* WhatsApp */}
      {renderSection(
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-emerald-500/10">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
        </div>,
        "WhatsApp",
        "Notificacoes via WhatsApp Business",
        whatsapp,
        setWhatsapp,
        WHATSAPP_KEYS
      )}

      {/* Email */}
      {renderSection(
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-blue-500/10">
          <Mail className="w-4 h-4 text-blue-400" />
        </div>,
        "Email",
        "Notificacoes por email",
        email,
        setEmail
      )}

      {/* Push */}
      {renderSection(
        <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-purple-500/10">
          <Smartphone className="w-4 h-4 text-purple-400" />
        </div>,
        "Push Notifications",
        "Notificacoes no navegador e app",
        push,
        setPush,
        PUSH_KEYS
      )}

      {/* Footer note */}
      <FadeInItem>
        <p className="text-xs text-white/20 text-center pt-2">
          As configuracoes de WhatsApp e Push sao salvas automaticamente via tenant_config.
        </p>
      </FadeInItem>
    </StaggerContainer>
  );
}
