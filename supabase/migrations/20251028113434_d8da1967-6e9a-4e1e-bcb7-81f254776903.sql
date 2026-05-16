-- Criar função segura para obter o telefone do usuário autenticado
CREATE OR REPLACE FUNCTION public.get_user_phone()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT raw_user_meta_data->>'phone' 
  FROM auth.users 
  WHERE id = auth.uid();
$$;

-- Recriar políticas usando a função segura

-- CLIENTS
DROP POLICY IF EXISTS "Clients can view own profile" ON public.clients;
CREATE POLICY "Clients can view own profile"
ON public.clients FOR SELECT
TO authenticated
USING (phone = public.get_user_phone());

-- SERVICES
DROP POLICY IF EXISTS "Clients can view own services" ON public.services;
CREATE POLICY "Clients can view own services"
ON public.services FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = public.get_user_phone()
  )
);

-- APPOINTMENTS
DROP POLICY IF EXISTS "Clients can view own appointments" ON public.appointments;
CREATE POLICY "Clients can view own appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = public.get_user_phone()
  )
);

-- LOYALTY POINTS
DROP POLICY IF EXISTS "Clients can view own loyalty points" ON public.loyalty_points;
CREATE POLICY "Clients can view own loyalty points"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = public.get_user_phone()
  )
);

-- VEHICLES
DROP POLICY IF EXISTS "Clients can view own vehicles" ON public.vehicles;
CREATE POLICY "Clients can view own vehicles"
ON public.vehicles FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = public.get_user_phone()
  )
);