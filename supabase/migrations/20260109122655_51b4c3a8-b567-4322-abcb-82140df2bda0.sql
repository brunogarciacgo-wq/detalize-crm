-- Atualizar políticas RLS para permitir dados globais (owner_id NULL) + dados do próprio usuário

-- VEHICLE_TYPES
DROP POLICY IF EXISTS "Users can view own vehicle types" ON public.vehicle_types;
CREATE POLICY "Users can view own or global vehicle types" 
  ON public.vehicle_types 
  FOR SELECT 
  USING (owner_id IS NULL OR owner_id = auth.uid());

-- SERVICE_TYPES  
DROP POLICY IF EXISTS "Users can view own service types" ON public.service_types;
CREATE POLICY "Users can view own or global service types" 
  ON public.service_types 
  FOR SELECT 
  USING (owner_id IS NULL OR owner_id = auth.uid());

-- PAYMENT_METHODS
DROP POLICY IF EXISTS "Users can view own payment methods" ON public.payment_methods;
CREATE POLICY "Users can view own or global payment methods" 
  ON public.payment_methods 
  FOR SELECT 
  USING (owner_id IS NULL OR owner_id = auth.uid());