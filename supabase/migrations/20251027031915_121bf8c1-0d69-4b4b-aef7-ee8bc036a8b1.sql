-- Remover todas as políticas restritivas e criar políticas mais permissivas
DROP POLICY IF EXISTS "Users can view own client profile" ON public.clients;
DROP POLICY IF EXISTS "Admins can view all clients" ON public.clients;
DROP POLICY IF EXISTS "Admins can manage clients" ON public.clients;
DROP POLICY IF EXISTS "Users can view own services" ON public.services;
DROP POLICY IF EXISTS "Admins can view all services" ON public.services;
DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
DROP POLICY IF EXISTS "Users can view own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can view all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can manage appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can view own loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Admins can view all loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Admins can manage loyalty points" ON public.loyalty_points;

-- Políticas permissivas para usuários autenticados
CREATE POLICY "Authenticated can view all clients"
ON public.clients FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can manage all clients"
ON public.clients FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated can view all services"
ON public.services FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can manage all services"
ON public.services FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated can view all appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can manage all appointments"
ON public.appointments FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated can view all loyalty_points"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can manage all loyalty_points"
ON public.loyalty_points FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- Adicionar policies para as tabelas que faltavam
DROP POLICY IF EXISTS "Authenticated can view vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated can manage vehicles" ON public.vehicles;

CREATE POLICY "Authenticated can view all vehicles"
ON public.vehicles FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated can manage all vehicles"
ON public.vehicles FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);