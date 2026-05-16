-- Ensure clients can view their own data via phone matching
DROP POLICY IF EXISTS "Authenticated users can view clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can manage clients" ON public.clients;

CREATE POLICY "Users can view own client profile"
ON public.clients
FOR SELECT
TO authenticated
USING (
  phone IN (
    SELECT raw_user_meta_data->>'phone'
    FROM auth.users
    WHERE id = auth.uid()
  )
  OR phone IN (
    SELECT phone
    FROM auth.users
    WHERE id = auth.uid()
  )
);

CREATE POLICY "Admins can view all clients"
ON public.clients
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage clients"
ON public.clients
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Ensure clients can view their own services
DROP POLICY IF EXISTS "Authenticated users can view services" ON public.services;
DROP POLICY IF EXISTS "Authenticated users can manage services" ON public.services;

CREATE POLICY "Users can view own services"
ON public.services
FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM clients
    WHERE phone IN (
      SELECT raw_user_meta_data->>'phone'
      FROM auth.users
      WHERE id = auth.uid()
    )
    OR phone IN (
      SELECT phone
      FROM auth.users
      WHERE id = auth.uid()
    )
  )
);

CREATE POLICY "Admins can view all services"
ON public.services
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage services"
ON public.services
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Ensure clients can view their own vehicles
DROP POLICY IF EXISTS "Authenticated users can view appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated users can manage appointments" ON public.appointments;

CREATE POLICY "Users can view own appointments"
ON public.appointments
FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM clients
    WHERE phone IN (
      SELECT raw_user_meta_data->>'phone'
      FROM auth.users
      WHERE id = auth.uid()
    )
    OR phone IN (
      SELECT phone
      FROM auth.users
      WHERE id = auth.uid()
    )
  )
);

CREATE POLICY "Admins can view all appointments"
ON public.appointments
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage appointments"
ON public.appointments
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Loyalty points policies
DROP POLICY IF EXISTS "Authenticated users can view loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Authenticated users can manage loyalty points" ON public.loyalty_points;

CREATE POLICY "Users can view own loyalty points"
ON public.loyalty_points
FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM clients
    WHERE phone IN (
      SELECT raw_user_meta_data->>'phone'
      FROM auth.users
      WHERE id = auth.uid()
    )
    OR phone IN (
      SELECT phone
      FROM auth.users
      WHERE id = auth.uid()
    )
  )
);

CREATE POLICY "Admins can view all loyalty points"
ON public.loyalty_points
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage loyalty points"
ON public.loyalty_points
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));