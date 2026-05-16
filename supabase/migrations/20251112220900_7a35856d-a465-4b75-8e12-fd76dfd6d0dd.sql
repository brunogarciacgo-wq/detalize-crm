-- Atualizar tabela de configurações para suportar duas etapas
ALTER TABLE public.reactivation_settings 
DROP COLUMN IF EXISTS message_template,
DROP COLUMN IF EXISTS days_threshold;

ALTER TABLE public.reactivation_settings
ADD COLUMN IF NOT EXISTS first_notification_days INTEGER NOT NULL DEFAULT 90,
ADD COLUMN IF NOT EXISTS second_notification_days INTEGER NOT NULL DEFAULT 120,
ADD COLUMN IF NOT EXISTS first_message_template TEXT NOT NULL DEFAULT '🚗💨 Seu carro/moto sente saudade da Reset 😎
E já faz um tempinho que ele não passa por aqui…
Bora deixar ele resetado de novo?
Clique aqui e garanta seu horário 👉 {link}',
ADD COLUMN IF NOT EXISTS second_message_template TEXT NOT NULL DEFAULT '😅 Já faz tempo demais que o carro não é resetado, hein?
Seu carro merece aquele trato da Reset! 💦
Garanta seu horário antes que ele reclame de vez 😎
👉 {link}';

-- Atualizar tabela de notificações para incluir estágio
ALTER TABLE public.reactivation_notifications
ADD COLUMN IF NOT EXISTS notification_stage INTEGER NOT NULL DEFAULT 1;

-- Atualizar tabela de clientes para rastrear ambas as notificações
ALTER TABLE public.clients
DROP COLUMN IF EXISTS last_reactivation_notification;

ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS first_reactivation_sent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS second_reactivation_sent_at TIMESTAMPTZ;

-- Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_clients_first_reactivation ON public.clients(first_reactivation_sent_at);
CREATE INDEX IF NOT EXISTS idx_clients_second_reactivation ON public.clients(second_reactivation_sent_at);
CREATE INDEX IF NOT EXISTS idx_reactivation_notifications_stage ON public.reactivation_notifications(notification_stage);