-- ============================================
-- SECURITY FIX: Restore proper role-based access control
-- ============================================

-- 1. PROMOTE FIRST USER TO ADMIN
INSERT INTO public.user_roles (user_id, role)
VALUES ('a08fb97f-0200-4e4a-a2f5-b6d8873cb13b', 'admin'::app_role)
ON CONFLICT (user_id, role) DO NOTHING;

-- 2. DROP ALL EXISTING POLICIES ON ALL TABLES
-- Clients table
DROP POLICY IF EXISTS "Authenticated can view all clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated can manage all clients" ON public.clients;
DROP POLICY IF EXISTS "Admins can view all clients" ON public.clients;
DROP POLICY IF EXISTS "Admins can manage clients" ON public.clients;
DROP POLICY IF EXISTS "Clients can view own profile" ON public.clients;
DROP POLICY IF EXISTS "Users can view own client profile" ON public.clients;

-- Services table
DROP POLICY IF EXISTS "Authenticated can view all services" ON public.services;
DROP POLICY IF EXISTS "Authenticated can manage all services" ON public.services;
DROP POLICY IF EXISTS "Admins can view all services" ON public.services;
DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
DROP POLICY IF EXISTS "Clients can view own services" ON public.services;
DROP POLICY IF EXISTS "Users can view own services" ON public.services;

-- Appointments table
DROP POLICY IF EXISTS "Authenticated can view all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated can manage all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can view all appointments" ON public.appointments;
DROP POLICY IF EXISTS "Admins can manage appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clients can view own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Users can view own appointments" ON public.appointments;

-- Loyalty points table
DROP POLICY IF EXISTS "Authenticated can view all loyalty_points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Authenticated can manage all loyalty_points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Admins can view all loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Admins can manage loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Clients can view own loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Users can view own loyalty points" ON public.loyalty_points;

-- Vehicles table
DROP POLICY IF EXISTS "Authenticated can view all vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated can manage all vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated can manage vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated can view vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Admins can view all vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Admins can manage all vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Admins can manage vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Clients can view own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Users can view own vehicles" ON public.vehicles;

-- 3. CREATE SECURE ROLE-BASED POLICIES FOR CLIENTS TABLE
CREATE POLICY "Admins can view all clients"
ON public.clients FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage clients"
ON public.clients FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view own profile"
ON public.clients FOR SELECT
TO authenticated
USING (
  phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
);

-- 4. CREATE SECURE ROLE-BASED POLICIES FOR SERVICES TABLE
CREATE POLICY "Admins can view all services"
ON public.services FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage services"
ON public.services FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view own services"
ON public.services FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
  )
);

-- 5. CREATE SECURE ROLE-BASED POLICIES FOR APPOINTMENTS TABLE
CREATE POLICY "Admins can view all appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage appointments"
ON public.appointments FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view own appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
  )
);

-- 6. CREATE SECURE ROLE-BASED POLICIES FOR LOYALTY POINTS TABLE
CREATE POLICY "Admins can view all loyalty points"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage loyalty points"
ON public.loyalty_points FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view own loyalty points"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
  )
);

-- 7. CREATE SECURE ROLE-BASED POLICIES FOR VEHICLES TABLE
CREATE POLICY "Admins can view all vehicles"
ON public.vehicles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage vehicles"
ON public.vehicles FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view own vehicles"
ON public.vehicles FOR SELECT
TO authenticated
USING (
  client_id IN (
    SELECT id FROM public.clients 
    WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
  )
);

-- 8. FIX LOYALTY POINTS FUNCTION - ADD AUTHORIZATION CHECK
CREATE OR REPLACE FUNCTION public.update_client_loyalty_points(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_total_spent NUMERIC;
  v_total_points INTEGER;
  v_points_per_ten NUMERIC;
  v_google_review_bonus INTEGER := 0;
  v_instagram_post_bonus INTEGER := 0;
  v_premium_multiplier NUMERIC := 1;
  v_caller_phone TEXT;
  v_client_phone TEXT;
BEGIN
  -- AUTHORIZATION CHECK: Allow admins OR the client themselves
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    -- Verify caller owns this client record
    SELECT raw_user_meta_data->>'phone' INTO v_caller_phone
    FROM auth.users WHERE id = auth.uid();
    
    SELECT phone INTO v_client_phone
    FROM clients WHERE id = p_client_id;
    
    IF v_caller_phone IS NULL OR v_caller_phone != v_client_phone THEN
      RAISE EXCEPTION 'Unauthorized: You can only update your own loyalty points';
    END IF;
  END IF;

  -- Get points per ten setting (default to 1)
  SELECT COALESCE(points_per_hundred, 1) INTO v_points_per_ten
  FROM loyalty_points
  WHERE client_id = p_client_id;
  
  IF v_points_per_ten IS NULL THEN
    v_points_per_ten := 1;
  END IF;

  -- Calculate total spent from services
  SELECT COALESCE(SUM(value), 0) INTO v_total_spent
  FROM services
  WHERE client_id = p_client_id;

  -- Calculate base points (1 point per R$ 10 by default)
  v_total_points := FLOOR(v_total_spent / 10) * v_points_per_ten;

  -- Add premium service multiplier (double points for services >= R$250)
  SELECT COALESCE(SUM(FLOOR(value / 10) * v_points_per_ten), 0) INTO v_premium_multiplier
  FROM services
  WHERE client_id = p_client_id AND value >= 250;
  
  v_total_points := v_total_points + v_premium_multiplier;

  -- Add engagement bonuses
  SELECT 
    CASE WHEN google_review = true THEN 5 ELSE 0 END,
    CASE WHEN instagram_post = true THEN 5 ELSE 0 END
  INTO v_google_review_bonus, v_instagram_post_bonus
  FROM clients
  WHERE id = p_client_id;

  v_total_points := v_total_points + v_google_review_bonus + v_instagram_post_bonus;

  -- Upsert loyalty points record
  INSERT INTO loyalty_points (client_id, total_points, points_per_hundred)
  VALUES (p_client_id, v_total_points, v_points_per_ten)
  ON CONFLICT (client_id) 
  DO UPDATE SET 
    total_points = v_total_points,
    updated_at = now();
END;
$$;

-- 9. ENHANCE ACCESS TOKEN SECURITY - TRACK USAGE
ALTER TABLE public.access_tokens ADD COLUMN IF NOT EXISTS used_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.access_tokens ADD COLUMN IF NOT EXISTS used_count INTEGER DEFAULT 0;

-- 10. UPDATE TOKEN VALIDATION TO TRACK USAGE
CREATE OR REPLACE FUNCTION public.get_client_from_token(p_token text)
RETURNS TABLE(client_id uuid, client_name text, client_phone text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Update usage tracking
  UPDATE public.access_tokens 
  SET 
    used_at = now(),
    used_count = used_count + 1
  WHERE token = p_token
    AND revoked = false
    AND expires_at > now();

  -- Return client info
  RETURN QUERY
  SELECT 
    c.id,
    c.name,
    c.phone
  FROM public.access_tokens at
  JOIN public.clients c ON at.client_id = c.id
  WHERE at.token = p_token
    AND at.revoked = false
    AND at.expires_at > now();
END;
$$;