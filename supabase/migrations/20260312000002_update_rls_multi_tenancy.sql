-- ============================================================
-- FASE 1.2: ATUALIZAR RLS PARA MULTI-TENANCY
-- ============================================================
-- Substitui auth.uid() por get_tenant_owner_id() nas policies
-- para que funcionarios vejam dados do tenant, nao apenas os proprios.
--
-- SEGURANCA: get_tenant_owner_id() tem fallback para auth.uid(),
-- entao dados existentes continuam acessiveis mesmo antes de
-- criar o registro na tabela tenants.
-- ============================================================

-- ==================== CLIENTS ====================
DROP POLICY IF EXISTS "Users can view own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can create own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can update own clients" ON public.clients;
DROP POLICY IF EXISTS "Users can delete own clients" ON public.clients;

CREATE POLICY "Tenant can view clients" ON public.clients
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create clients" ON public.clients
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update clients" ON public.clients
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete clients" ON public.clients
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== VEHICLES ====================
DROP POLICY IF EXISTS "Users can view own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Users can create own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Users can update own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Users can delete own vehicles" ON public.vehicles;

CREATE POLICY "Tenant can view vehicles" ON public.vehicles
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create vehicles" ON public.vehicles
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update vehicles" ON public.vehicles
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete vehicles" ON public.vehicles
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== SERVICES ====================
DROP POLICY IF EXISTS "Users can view own services" ON public.services;
DROP POLICY IF EXISTS "Users can create own services" ON public.services;
DROP POLICY IF EXISTS "Users can update own services" ON public.services;
DROP POLICY IF EXISTS "Users can delete own services" ON public.services;

CREATE POLICY "Tenant can view services" ON public.services
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create services" ON public.services
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update services" ON public.services
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete services" ON public.services
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== APPOINTMENTS ====================
DROP POLICY IF EXISTS "Users can view own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can create own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can update own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can delete own appointments" ON public.appointments;

CREATE POLICY "Tenant can view appointments" ON public.appointments
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create appointments" ON public.appointments
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update appointments" ON public.appointments
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete appointments" ON public.appointments
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== EXPENSES ====================
DROP POLICY IF EXISTS "Users can view own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can create own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can update own expenses" ON public.expenses;
DROP POLICY IF EXISTS "Users can delete own expenses" ON public.expenses;

CREATE POLICY "Tenant can view expenses" ON public.expenses
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create expenses" ON public.expenses
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update expenses" ON public.expenses
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete expenses" ON public.expenses
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== EXPENSE_CATEGORIES ====================
DROP POLICY IF EXISTS "Users can view own expense categories" ON public.expense_categories;
DROP POLICY IF EXISTS "Users can create own expense categories" ON public.expense_categories;
DROP POLICY IF EXISTS "Users can update own expense categories" ON public.expense_categories;
DROP POLICY IF EXISTS "Users can delete own expense categories" ON public.expense_categories;

CREATE POLICY "Tenant can view expense categories" ON public.expense_categories
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create expense categories" ON public.expense_categories
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update expense categories" ON public.expense_categories
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete expense categories" ON public.expense_categories
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== LOYALTY_POINTS ====================
DROP POLICY IF EXISTS "Users can view own loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Users can create own loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Users can update own loyalty points" ON public.loyalty_points;

CREATE POLICY "Tenant can view loyalty points" ON public.loyalty_points
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create loyalty points" ON public.loyalty_points
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update loyalty points" ON public.loyalty_points
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== RECEIPTS ====================
DROP POLICY IF EXISTS "Users can view own receipts" ON public.receipts;
DROP POLICY IF EXISTS "Users can create own receipts" ON public.receipts;
DROP POLICY IF EXISTS "Users can update own receipts" ON public.receipts;

CREATE POLICY "Tenant can view receipts" ON public.receipts
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create receipts" ON public.receipts
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update receipts" ON public.receipts
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== COMPANY_SETTINGS ====================
DROP POLICY IF EXISTS "Users can view own company settings" ON public.company_settings;
DROP POLICY IF EXISTS "Users can create own company settings" ON public.company_settings;
DROP POLICY IF EXISTS "Users can update own company settings" ON public.company_settings;

CREATE POLICY "Tenant can view company settings" ON public.company_settings
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create company settings" ON public.company_settings
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update company settings" ON public.company_settings
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== REACTIVATION_SETTINGS ====================
DROP POLICY IF EXISTS "Users can view own reactivation settings" ON public.reactivation_settings;
DROP POLICY IF EXISTS "Users can create own reactivation settings" ON public.reactivation_settings;
DROP POLICY IF EXISTS "Users can update own reactivation settings" ON public.reactivation_settings;

CREATE POLICY "Tenant can view reactivation settings" ON public.reactivation_settings
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create reactivation settings" ON public.reactivation_settings
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update reactivation settings" ON public.reactivation_settings
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== REACTIVATION_NOTIFICATIONS ====================
DROP POLICY IF EXISTS "Users can view own reactivation notifications" ON public.reactivation_notifications;
DROP POLICY IF EXISTS "Users can create own reactivation notifications" ON public.reactivation_notifications;

CREATE POLICY "Tenant can view reactivation notifications" ON public.reactivation_notifications
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create reactivation notifications" ON public.reactivation_notifications
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== TIME_TRACKING_SETTINGS ====================
DROP POLICY IF EXISTS "Users can view own time tracking settings" ON public.time_tracking_settings;
DROP POLICY IF EXISTS "Users can create own time tracking settings" ON public.time_tracking_settings;
DROP POLICY IF EXISTS "Users can update own time tracking settings" ON public.time_tracking_settings;

CREATE POLICY "Tenant can view time tracking settings" ON public.time_tracking_settings
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create time tracking settings" ON public.time_tracking_settings
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update time tracking settings" ON public.time_tracking_settings
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== EMPLOYEE_SCHEDULES ====================
DROP POLICY IF EXISTS "Users can view own employee schedules" ON public.employee_schedules;
DROP POLICY IF EXISTS "Users can create own employee schedules" ON public.employee_schedules;
DROP POLICY IF EXISTS "Users can update own employee schedules" ON public.employee_schedules;
DROP POLICY IF EXISTS "Users can delete own employee schedules" ON public.employee_schedules;

CREATE POLICY "Tenant can view employee schedules" ON public.employee_schedules
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create employee schedules" ON public.employee_schedules
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update employee schedules" ON public.employee_schedules
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete employee schedules" ON public.employee_schedules
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== TIME_RECORDS ====================
DROP POLICY IF EXISTS "Users can view own time records" ON public.time_records;
DROP POLICY IF EXISTS "Users can create own time records" ON public.time_records;
DROP POLICY IF EXISTS "Users can update own time records" ON public.time_records;

CREATE POLICY "Tenant can view time records" ON public.time_records
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR user_id = auth.uid() OR is_super_admin());

CREATE POLICY "Tenant can create time records" ON public.time_records
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id() OR user_id = auth.uid());

CREATE POLICY "Tenant can update time records" ON public.time_records
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

-- ==================== USER_THEMES ====================
DROP POLICY IF EXISTS "Users can view own user themes" ON public.user_themes;
DROP POLICY IF EXISTS "Users can create own user themes" ON public.user_themes;
DROP POLICY IF EXISTS "Users can update own user themes" ON public.user_themes;

CREATE POLICY "Tenant can view user themes" ON public.user_themes
  FOR SELECT USING (owner_id = get_tenant_owner_id() OR owner_id = auth.uid() OR is_super_admin());

CREATE POLICY "Tenant can create user themes" ON public.user_themes
  FOR INSERT WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Tenant can update user themes" ON public.user_themes
  FOR UPDATE USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- ==================== VEHICLE_TYPES ====================
DROP POLICY IF EXISTS "Users can view own vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Users can view own or global vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Users can create own vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Users can update own vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Users can delete own vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Clients can view professional vehicle types" ON public.vehicle_types;

CREATE POLICY "Tenant can view vehicle types" ON public.vehicle_types
  FOR SELECT USING (owner_id IS NULL OR owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create vehicle types" ON public.vehicle_types
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update vehicle types" ON public.vehicle_types
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete vehicle types" ON public.vehicle_types
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== SERVICE_TYPES ====================
DROP POLICY IF EXISTS "Users can view own service types" ON public.service_types;
DROP POLICY IF EXISTS "Users can view own or global service types" ON public.service_types;
DROP POLICY IF EXISTS "Users can create own service types" ON public.service_types;
DROP POLICY IF EXISTS "Users can update own service types" ON public.service_types;
DROP POLICY IF EXISTS "Users can delete own service types" ON public.service_types;
DROP POLICY IF EXISTS "Clients can view professional service types" ON public.service_types;

CREATE POLICY "Tenant can view service types" ON public.service_types
  FOR SELECT USING (owner_id IS NULL OR owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create service types" ON public.service_types
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update service types" ON public.service_types
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete service types" ON public.service_types
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ==================== PAYMENT_METHODS ====================
DROP POLICY IF EXISTS "Users can view own payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Users can view own or global payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Users can create own payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Users can update own payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Users can delete own payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Clients can view professional payment methods" ON public.payment_methods;

CREATE POLICY "Tenant can view payment methods" ON public.payment_methods
  FOR SELECT USING (owner_id IS NULL OR owner_id = get_tenant_owner_id() OR is_super_admin());

CREATE POLICY "Tenant can create payment methods" ON public.payment_methods
  FOR INSERT WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can update payment methods" ON public.payment_methods
  FOR UPDATE USING (owner_id = get_tenant_owner_id())
  WITH CHECK (owner_id = get_tenant_owner_id());

CREATE POLICY "Tenant can delete payment methods" ON public.payment_methods
  FOR DELETE USING (owner_id = get_tenant_owner_id());

-- ============================================================
-- MANTER policies de cliente final que acessam por telefone
-- (essas nao usam owner_id, usam phone match)
-- ============================================================

-- Nao mexemos nas policies de "Clients can view own..." que usam
-- get_user_phone() ou has_role(). Elas continuam funcionando
-- independentemente do sistema de tenants.
