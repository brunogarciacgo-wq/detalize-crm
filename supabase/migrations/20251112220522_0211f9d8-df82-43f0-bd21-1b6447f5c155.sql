-- Criar tabela de configurações de reativação
CREATE TABLE IF NOT EXISTS public.reactivation_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  enabled BOOLEAN NOT NULL DEFAULT false,
  message_template TEXT NOT NULL DEFAULT '🚗💨 Seu carro/moto sente saudade da Reset 😎
E já faz um tempinho que ele não passa pela Reset…
Bora deixar ele resetado de novo?
Clique aqui e garanta seu horário 👉 {link}',
  days_threshold INTEGER NOT NULL DEFAULT 90,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id)
);

-- Criar tabela de histórico de notificações de reativação
CREATE TABLE IF NOT EXISTS public.reactivation_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  message_sent TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Adicionar campo para rastrear última notificação de reativação nos clientes
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS last_reactivation_notification TIMESTAMPTZ;

-- Enable RLS
ALTER TABLE public.reactivation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactivation_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies para reactivation_settings
CREATE POLICY "Users can view own reactivation settings"
  ON public.reactivation_settings
  FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Users can create own reactivation settings"
  ON public.reactivation_settings
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own reactivation settings"
  ON public.reactivation_settings
  FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- RLS Policies para reactivation_notifications
CREATE POLICY "Users can view own reactivation notifications"
  ON public.reactivation_notifications
  FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Users can create own reactivation notifications"
  ON public.reactivation_notifications
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

-- Trigger para atualizar updated_at
CREATE TRIGGER update_reactivation_settings_updated_at
  BEFORE UPDATE ON public.reactivation_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_clients_last_reactivation ON public.clients(last_reactivation_notification);
CREATE INDEX IF NOT EXISTS idx_reactivation_notifications_client ON public.reactivation_notifications(client_id);
CREATE INDEX IF NOT EXISTS idx_reactivation_notifications_sent_at ON public.reactivation_notifications(sent_at);