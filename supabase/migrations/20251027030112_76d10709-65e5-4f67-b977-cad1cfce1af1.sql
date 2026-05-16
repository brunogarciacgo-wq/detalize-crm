-- Remove as políticas que estão bloqueando o acesso
DROP POLICY IF EXISTS "Admins can read all services for stats" ON public.services;
DROP POLICY IF EXISTS "Admins can read all clients for stats" ON public.clients;
DROP POLICY IF EXISTS "Admins can read all appointments for stats" ON public.appointments;
DROP POLICY IF EXISTS "Admins can read all loyalty_points for stats" ON public.loyalty_points;

DROP POLICY IF EXISTS "Admins can manage all services" ON public.services;
DROP POLICY IF EXISTS "Clients can view own services" ON public.services;
DROP POLICY IF EXISTS "Admins can manage all clients" ON public.clients;
DROP POLICY IF EXISTS "Clients can view own profile" ON public.clients;
DROP POLICY IF EXISTS "Admins can manage all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clients can view own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can manage all loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Clients can view own loyalty points" ON public.loyalty_points;

-- Recriar políticas mais permissivas para admins autenticados
CREATE POLICY "Authenticated users can view services"
ON public.services
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can manage services"
ON public.services
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated users can view clients"
ON public.clients
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can manage clients"
ON public.clients
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated users can view appointments"
ON public.appointments
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can manage appointments"
ON public.appointments
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Authenticated users can view loyalty points"
ON public.loyalty_points
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can manage loyalty points"
ON public.loyalty_points
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);