-- =============================================================================
-- Fase 5: Billing & SaaS Tables
-- subscription_events, invoices
-- =============================================================================

-- 1. EVENTOS DE SUBSCRIPTION (logs de webhooks)
-- =============================================================================

CREATE TABLE IF NOT EXISTS subscription_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('asaas', 'stripe', 'manual')),
  event_type TEXT NOT NULL,
  external_id TEXT,
  external_subscription_id TEXT,
  external_customer_id TEXT,
  amount NUMERIC(10,2),
  currency TEXT DEFAULT 'BRL',
  payload JSONB DEFAULT '{}',
  processed_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_events_external ON subscription_events(external_subscription_id);
CREATE INDEX IF NOT EXISTS idx_sub_events_customer ON subscription_events(external_customer_id);
CREATE INDEX IF NOT EXISTS idx_sub_events_type ON subscription_events(event_type, created_at DESC);

-- 2. FATURAS (INVOICES)
-- =============================================================================

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT DEFAULT 'BRL',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'paid', 'failed', 'refunded', 'cancelled'
  )),
  due_date DATE,
  paid_at TIMESTAMPTZ,
  external_id TEXT,
  invoice_url TEXT,
  billing_type TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON invoices(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_subscription ON invoices(subscription_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_external ON invoices(external_id);

-- =============================================================================
-- RLS
-- =============================================================================

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- subscription_events: apenas super_admins ou via service_role
CREATE POLICY "subscription_events_super_admin" ON subscription_events
  FOR ALL USING (
    EXISTS (SELECT 1 FROM super_admins WHERE user_id = auth.uid())
  );

-- invoices: tenant owner pode ver suas faturas
CREATE POLICY "invoices_tenant" ON invoices
  FOR SELECT USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

-- invoices: super_admin pode tudo
CREATE POLICY "invoices_super_admin" ON invoices
  FOR ALL USING (
    EXISTS (SELECT 1 FROM super_admins WHERE user_id = auth.uid())
  );

-- =============================================================================
-- Cron Job: Verificar subscriptions expiradas (executar via pg_cron ou Edge Function)
-- Nota: Para habilitar pg_cron, ative a extensão no Supabase Dashboard
-- =============================================================================

-- SELECT cron.schedule(
--   'check-expired-subscriptions',
--   '0 */6 * * *',  -- A cada 6 horas
--   $$ SELECT net.http_post(
--     url := current_setting('app.settings.supabase_url') || '/functions/v1/check-subscription',
--     headers := jsonb_build_object(
--       'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
--       'Content-Type', 'application/json'
--     ),
--     body := '{}'::jsonb
--   ); $$
-- );
