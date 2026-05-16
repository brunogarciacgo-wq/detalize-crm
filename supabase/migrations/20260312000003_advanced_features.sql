-- =============================================================================
-- Fase 4: Features Avançadas
-- Programa de Indicação, Status em Tempo Real, Fila de Espera,
-- Conquistas, Estoque, Comissões, Logs de Notificação, Templates WhatsApp
-- =============================================================================

-- 1. PROGRAMA DE INDICAÇÃO
-- =============================================================================

CREATE TABLE IF NOT EXISTS referral_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT false,
  referrer_points INTEGER DEFAULT 100,
  referred_points INTEGER DEFAULT 50,
  referrer_discount_percent NUMERIC(5,2) DEFAULT 10.00,
  referred_discount_percent NUMERIC(5,2) DEFAULT 10.00,
  expiration_days INTEGER DEFAULT 90,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id)
);

CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  referrer_client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  referred_client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  referral_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired')),
  referrer_points_awarded INTEGER DEFAULT 0,
  referred_points_awarded INTEGER DEFAULT 0,
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_code ON referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_client_id);

-- 2. STATUS DO SERVIÇO EM TEMPO REAL
-- =============================================================================

CREATE TABLE IF NOT EXISTS service_status_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES services(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN (
    'received', 'washing', 'polishing', 'coating', 'drying', 'finishing', 'ready', 'delivered'
  )),
  notes TEXT,
  photo_url TEXT,
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_status_service ON service_status_updates(service_id);

-- Adicionar coluna de status atual na tabela services (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'services' AND column_name = 'current_status'
  ) THEN
    ALTER TABLE services ADD COLUMN current_status TEXT DEFAULT 'received';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'services' AND column_name = 'assigned_employee_id'
  ) THEN
    ALTER TABLE services ADD COLUMN assigned_employee_id UUID REFERENCES auth.users(id);
  END IF;
END $$;

-- Habilitar Realtime para status updates
ALTER PUBLICATION supabase_realtime ADD TABLE service_status_updates;

-- 3. CONQUISTAS (GAMIFICAÇÃO)
-- =============================================================================

CREATE TABLE IF NOT EXISTS achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT '🏆',
  condition_type TEXT NOT NULL CHECK (condition_type IN (
    'service_count', 'total_spent', 'referral_count', 'streak', 'first_service'
  )),
  condition_value INTEGER NOT NULL DEFAULT 1,
  points_reward INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS client_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  achievement_id UUID REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(client_id, achievement_id)
);

-- 4. FILA DE ESPERA
-- =============================================================================

CREATE TABLE IF NOT EXISTS waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  desired_date DATE NOT NULL,
  desired_time_start TIME,
  desired_time_end TIME,
  service_type_id UUID,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'notified', 'booked', 'expired')),
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_waitlist_date ON waitlist(desired_date, status);

-- 5. TEMPLATES WHATSAPP
-- =============================================================================

CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  language TEXT DEFAULT 'pt_BR',
  template_text TEXT NOT NULL,
  meta_template_name TEXT,
  is_approved BOOLEAN DEFAULT false,
  variables JSONB DEFAULT '[]',
  category TEXT DEFAULT 'utility' CHECK (category IN ('utility', 'marketing', 'authentication')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. LOG DE NOTIFICAÇÕES
-- =============================================================================

CREATE TABLE IF NOT EXISTS notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,
  type TEXT NOT NULL CHECK (type IN ('whatsapp', 'push', 'email', 'sms')),
  recipient TEXT NOT NULL,
  template_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
  response JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_tenant ON notification_logs(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_status ON notification_logs(status);

-- 7. ESTOQUE (feature flag: inventory_control)
-- =============================================================================

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  sku TEXT,
  unit TEXT DEFAULT 'un',
  cost_price NUMERIC(10,2) DEFAULT 0,
  sell_price NUMERIC(10,2) DEFAULT 0,
  current_stock NUMERIC(10,2) DEFAULT 0,
  min_stock NUMERIC(10,2) DEFAULT 0,
  category TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('entry', 'exit', 'adjustment')),
  quantity NUMERIC(10,2) NOT NULL,
  reason TEXT,
  service_id UUID REFERENCES services(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID REFERENCES services(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_cost NUMERIC(10,2) DEFAULT 0
);

-- 8. COMISSÕES (feature flag: commission_system)
-- =============================================================================

CREATE TABLE IF NOT EXISTS commission_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  employee_id UUID REFERENCES auth.users(id),
  service_type TEXT,
  commission_type TEXT NOT NULL DEFAULT 'percentage' CHECK (commission_type IN ('percentage', 'fixed')),
  commission_value NUMERIC(10,2) NOT NULL DEFAULT 10.00,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES auth.users(id) NOT NULL,
  employee_id UUID REFERENCES auth.users(id) NOT NULL,
  service_id UUID REFERENCES services(id) ON DELETE CASCADE,
  rule_id UUID REFERENCES commission_rules(id) ON DELETE SET NULL,
  amount NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'cancelled')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commissions_employee ON commissions(employee_id, status);
CREATE INDEX IF NOT EXISTS idx_commissions_service ON commissions(service_id);

-- =============================================================================
-- RLS para todas as novas tabelas
-- =============================================================================

ALTER TABLE referral_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_status_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissions ENABLE ROW LEVEL SECURITY;

-- Políticas usando get_tenant_owner_id() para multi-tenancy
-- (tenant_id tables)
CREATE POLICY "referral_settings_tenant" ON referral_settings
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "referrals_tenant" ON referrals
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "achievements_tenant" ON achievements
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "waitlist_tenant" ON waitlist
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "whatsapp_templates_tenant" ON whatsapp_templates
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "notification_logs_tenant" ON notification_logs
  FOR ALL USING (tenant_id IN (
    SELECT id FROM tenants WHERE owner_id = get_tenant_owner_id()
  ));

-- (owner_id tables)
CREATE POLICY "products_owner" ON products
  FOR ALL USING (owner_id = get_tenant_owner_id());

CREATE POLICY "commission_rules_owner" ON commission_rules
  FOR ALL USING (owner_id = get_tenant_owner_id());

CREATE POLICY "commissions_owner" ON commissions
  FOR ALL USING (owner_id = get_tenant_owner_id());

-- (join tables - via parent)
CREATE POLICY "service_status_updates_policy" ON service_status_updates
  FOR ALL USING (service_id IN (
    SELECT id FROM services WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "client_achievements_policy" ON client_achievements
  FOR ALL USING (client_id IN (
    SELECT id FROM clients WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "stock_movements_policy" ON stock_movements
  FOR ALL USING (product_id IN (
    SELECT id FROM products WHERE owner_id = get_tenant_owner_id()
  ));

CREATE POLICY "service_products_policy" ON service_products
  FOR ALL USING (service_id IN (
    SELECT id FROM services WHERE owner_id = get_tenant_owner_id()
  ));

-- =============================================================================
-- Dados iniciais: Conquistas padrão
-- =============================================================================
-- (Serão inseridos pelo onboarding de cada tenant)
