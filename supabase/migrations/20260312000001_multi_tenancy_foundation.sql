-- ============================================================
-- FASE 1: FUNDACAO MULTI-TENANCY
-- ============================================================
-- IMPORTANTE: Esta migration NAO altera dados existentes.
-- Ela cria novas tabelas e funcoes necessarias para multi-tenancy.
-- A atualizacao de RLS sera feita em uma migration separada.
-- ============================================================

-- 1. Adicionar super_admin ao enum app_role
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

-- 2. Tabela TENANTS - Cadastro de cada estetica
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  cnpj TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'SP',
  timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tenants_owner_id_unique UNIQUE (owner_id),
  CONSTRAINT tenants_slug_unique UNIQUE (slug)
);

-- 3. Tabela TENANT_MEMBERS - Funcionarios vinculados a um tenant
CREATE TABLE IF NOT EXISTS public.tenant_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'funcionario',
  is_active BOOLEAN NOT NULL DEFAULT true,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tenant_members_unique UNIQUE (tenant_id, user_id)
);

-- 4. Tabela TENANT_CONFIG - Branding e feature flags por tenant
CREATE TABLE IF NOT EXISTS public.tenant_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- Branding
  brand_name TEXT NOT NULL DEFAULT 'Estetica Automotiva',
  logo_url TEXT,
  favicon_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#fff000',
  secondary_color TEXT NOT NULL DEFAULT '#040404',
  accent_color TEXT,
  font_family TEXT DEFAULT 'Inter',

  -- App Config
  app_name TEXT NOT NULL DEFAULT 'Estetica Automotiva',
  welcome_message TEXT DEFAULT 'Bem-vindo!',
  footer_text TEXT,

  -- Feature Flags
  features JSONB NOT NULL DEFAULT '{
    "loyalty_program": true,
    "online_booking": true,
    "whatsapp_notifications": false,
    "push_notifications": false,
    "referral_program": false,
    "in_app_payments": false,
    "inventory_control": false,
    "commission_system": false,
    "real_time_tracking": false,
    "in_app_chat": false
  }'::jsonb,

  -- WhatsApp Config
  whatsapp_api_token TEXT,
  whatsapp_phone_number_id TEXT,
  whatsapp_business_account_id TEXT,

  -- Push Notification Config
  fcm_server_key TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tenant_config_tenant_unique UNIQUE (tenant_id)
);

-- 5. Tabela PLANS - Planos de assinatura SaaS
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  price_monthly DECIMAL(10,2) NOT NULL,
  price_yearly DECIMAL(10,2),
  max_clients INTEGER,       -- NULL = ilimitado
  max_employees INTEGER,     -- NULL = ilimitado
  max_vehicles INTEGER,      -- NULL = ilimitado
  max_monthly_appointments INTEGER, -- NULL = ilimitado
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT plans_slug_unique UNIQUE (slug)
);

-- 6. Tabela SUBSCRIPTIONS - Assinaturas ativas
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.plans(id),
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled', 'suspended')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  trial_end TIMESTAMPTZ DEFAULT (now() + interval '14 days'),
  external_subscription_id TEXT,  -- Asaas/Stripe ID
  external_customer_id TEXT,      -- Asaas/Stripe customer ID
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Tabela SUPER_ADMINS - Usuarios que gerenciam toda a plataforma
CREATE TABLE IF NOT EXISTS public.super_admins (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT super_admins_user_unique UNIQUE (user_id)
);

-- 8. Tabela SERVICE_PRICING - Precos por servico + categoria de veiculo
CREATE TABLE IF NOT EXISTS public.service_pricing (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  service_type_id UUID NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  vehicle_category TEXT NOT NULL CHECK (vehicle_category IN ('tradicional', 'suv_caminhonete', 'moto_comum', 'moto_esportiva')),
  price DECIMAL(10,2) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT service_pricing_unique UNIQUE (tenant_id, service_type_id, vehicle_category)
);

-- 9. Tabela PUSH_TOKENS - Tokens de push notification por dispositivo
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  device_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT push_tokens_unique UNIQUE (user_id, token)
);

-- ============================================================
-- FUNCOES
-- ============================================================

-- 10. Funcao get_tenant_owner_id() - Retorna o owner_id do tenant do usuario logado
CREATE OR REPLACE FUNCTION public.get_tenant_owner_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    -- Se o usuario E um dono de tenant, retorna seu proprio ID
    (SELECT owner_id FROM tenants WHERE owner_id = auth.uid() AND status = 'active' LIMIT 1),
    -- Senao, busca o tenant ao qual ele pertence e retorna o owner_id desse tenant
    (SELECT t.owner_id FROM tenants t
     JOIN tenant_members tm ON tm.tenant_id = t.id
     WHERE tm.user_id = auth.uid() AND tm.is_active = true AND t.status = 'active'
     LIMIT 1),
    -- Fallback: retorna auth.uid() para compatibilidade com dados existentes
    auth.uid()
  )
$$;

-- 11. Funcao is_super_admin() - Verifica se o usuario atual e super admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM super_admins WHERE user_id = auth.uid()
  )
$$;

-- 12. Funcao get_tenant_id() - Retorna o tenant_id do usuario logado
CREATE OR REPLACE FUNCTION public.get_tenant_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT id FROM tenants WHERE owner_id = auth.uid() AND status = 'active' LIMIT 1),
    (SELECT t.id FROM tenants t
     JOIN tenant_members tm ON tm.tenant_id = t.id
     WHERE tm.user_id = auth.uid() AND tm.is_active = true AND t.status = 'active'
     LIMIT 1)
  )
$$;

-- ============================================================
-- TRIGGERS para updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tenant_config_updated_at
  BEFORE UPDATE ON public.tenant_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_service_pricing_updated_at
  BEFORE UPDATE ON public.service_pricing
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_push_tokens_updated_at
  BEFORE UPDATE ON public.push_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- INDEXES para performance
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_tenant_members_user_id ON public.tenant_members(user_id);
CREATE INDEX IF NOT EXISTS idx_tenant_members_tenant_id ON public.tenant_members(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_id ON public.subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_service_pricing_tenant_id ON public.service_pricing(tenant_id);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user_id ON public.push_tokens(user_id);

-- Performance indexes para queries multi-tenant existentes
CREATE INDEX IF NOT EXISTS idx_clients_owner_phone ON public.clients(owner_id, phone);
CREATE INDEX IF NOT EXISTS idx_services_owner_date ON public.services(owner_id, service_date);
CREATE INDEX IF NOT EXISTS idx_appointments_owner_date ON public.appointments(owner_id, appointment_date);

-- ============================================================
-- RLS nas novas tabelas
-- ============================================================

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

-- TENANTS policies
CREATE POLICY "Owners can view own tenant" ON public.tenants
  FOR SELECT USING (owner_id = auth.uid() OR is_super_admin());

CREATE POLICY "Tenant members can view their tenant" ON public.tenants
  FOR SELECT USING (
    id IN (SELECT tenant_id FROM tenant_members WHERE user_id = auth.uid() AND is_active = true)
  );

CREATE POLICY "Owners can update own tenant" ON public.tenants
  FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Super admins can manage all tenants" ON public.tenants
  FOR ALL USING (is_super_admin());

-- TENANT_MEMBERS policies
CREATE POLICY "Owners can manage tenant members" ON public.tenant_members
  FOR ALL USING (
    tenant_id IN (SELECT id FROM tenants WHERE owner_id = auth.uid())
  );

CREATE POLICY "Members can view own membership" ON public.tenant_members
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Super admins can manage all members" ON public.tenant_members
  FOR ALL USING (is_super_admin());

-- TENANT_CONFIG policies
CREATE POLICY "Tenant owners can manage config" ON public.tenant_config
  FOR ALL USING (
    tenant_id IN (SELECT id FROM tenants WHERE owner_id = auth.uid())
  );

CREATE POLICY "Tenant members can view config" ON public.tenant_config
  FOR SELECT USING (
    tenant_id IN (SELECT tenant_id FROM tenant_members WHERE user_id = auth.uid() AND is_active = true)
  );

CREATE POLICY "Anyone can view config by tenant for branding" ON public.tenant_config
  FOR SELECT USING (true);

CREATE POLICY "Super admins can manage all configs" ON public.tenant_config
  FOR ALL USING (is_super_admin());

-- PLANS policies (publico para leitura, super_admin para escrita)
CREATE POLICY "Anyone can view active plans" ON public.plans
  FOR SELECT USING (is_active = true);

CREATE POLICY "Super admins can manage plans" ON public.plans
  FOR ALL USING (is_super_admin());

-- SUBSCRIPTIONS policies
CREATE POLICY "Tenant owners can view own subscription" ON public.subscriptions
  FOR SELECT USING (
    tenant_id IN (SELECT id FROM tenants WHERE owner_id = auth.uid())
  );

CREATE POLICY "Super admins can manage all subscriptions" ON public.subscriptions
  FOR ALL USING (is_super_admin());

-- SUPER_ADMINS policies
CREATE POLICY "Super admins can view themselves" ON public.super_admins
  FOR SELECT USING (user_id = auth.uid() OR is_super_admin());

-- SERVICE_PRICING policies
CREATE POLICY "Tenant owners can manage pricing" ON public.service_pricing
  FOR ALL USING (
    tenant_id IN (SELECT id FROM tenants WHERE owner_id = auth.uid())
  );

CREATE POLICY "Tenant members can view pricing" ON public.service_pricing
  FOR SELECT USING (
    tenant_id IN (SELECT tenant_id FROM tenant_members WHERE user_id = auth.uid() AND is_active = true)
  );

CREATE POLICY "Anyone can view pricing for booking" ON public.service_pricing
  FOR SELECT USING (is_active = true);

CREATE POLICY "Super admins can manage all pricing" ON public.service_pricing
  FOR ALL USING (is_super_admin());

-- PUSH_TOKENS policies
CREATE POLICY "Users can manage own push tokens" ON public.push_tokens
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Super admins can view all push tokens" ON public.push_tokens
  FOR SELECT USING (is_super_admin());

-- ============================================================
-- DADOS INICIAIS: Planos padrao
-- ============================================================

INSERT INTO public.plans (name, slug, description, price_monthly, price_yearly, max_clients, max_employees, max_vehicles, max_monthly_appointments, features, sort_order) VALUES
  ('Basico', 'basico', 'Ideal para quem esta comecando', 297.00, 2970.00, 100, 3, 200, 100,
   '["crm", "agendamentos", "financeiro_basico", "ponto"]'::jsonb, 1),
  ('Profissional', 'profissional', 'Para esteticas em crescimento', 597.00, 5970.00, 500, 10, 1000, 500,
   '["crm", "agendamentos", "financeiro_completo", "ponto", "whatsapp", "fidelidade", "relatorios"]'::jsonb, 2),
  ('Premium', 'premium', 'Para esteticas estabelecidas', 997.00, 9970.00, NULL, NULL, NULL, NULL,
   '["crm", "agendamentos", "financeiro_completo", "ponto", "whatsapp", "fidelidade", "relatorios", "app_mobile", "indicacao", "estoque"]'::jsonb, 3),
  ('Enterprise', 'enterprise', 'Solucao completa com suporte dedicado', 1997.00, 19970.00, NULL, NULL, NULL, NULL,
   '["crm", "agendamentos", "financeiro_completo", "ponto", "whatsapp", "fidelidade", "relatorios", "app_mobile", "indicacao", "estoque", "comissao", "api", "dominio_customizado"]'::jsonb, 4)
ON CONFLICT (slug) DO NOTHING;
