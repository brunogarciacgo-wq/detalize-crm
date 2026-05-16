-- =====================================================
-- SECURITY FIX: Implement Role-Based Access Control
-- =====================================================

-- 1. Create secure access tokens table for client portal
CREATE TABLE IF NOT EXISTS public.access_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'base64'),
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  revoked BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on access tokens
ALTER TABLE public.access_tokens ENABLE ROW LEVEL SECURITY;

-- Only admins can manage access tokens
CREATE POLICY "Admins can manage access tokens"
  ON public.access_tokens FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- 2. Remove overly permissive public RLS policies
DROP POLICY IF EXISTS "Public can view client names" ON public.clients;
DROP POLICY IF EXISTS "Public can view vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Public can view services" ON public.services;
DROP POLICY IF EXISTS "Public can view service_photos" ON public.service_photos;
DROP POLICY IF EXISTS "Public can view loyalty_points" ON public.loyalty_points;

-- 3. Replace with role-based policies for clients table
DROP POLICY IF EXISTS "Authenticated users can view clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can create clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can update clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can delete clients" ON public.clients;

CREATE POLICY "Admins can manage all clients"
  ON public.clients FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own profile"
  ON public.clients FOR SELECT
  USING (
    phone IN (
      SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid()
    )
  );

-- 4. Replace policies for vehicles table
DROP POLICY IF EXISTS "Authenticated users can view vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated users can create vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated users can update vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated users can delete vehicles" ON public.vehicles;

CREATE POLICY "Admins can manage all vehicles"
  ON public.vehicles FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own vehicles"
  ON public.vehicles FOR SELECT
  USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 5. Replace policies for services table
DROP POLICY IF EXISTS "Authenticated users can view services" ON public.services;
DROP POLICY IF EXISTS "Authenticated users can create services" ON public.services;
DROP POLICY IF EXISTS "Authenticated users can update services" ON public.services;
DROP POLICY IF EXISTS "Authenticated users can delete services" ON public.services;

CREATE POLICY "Admins can manage all services"
  ON public.services FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own services"
  ON public.services FOR SELECT
  USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 6. Replace policies for service_photos table
DROP POLICY IF EXISTS "Authenticated users can view service photos" ON public.service_photos;
DROP POLICY IF EXISTS "Authenticated users can create service photos" ON public.service_photos;
DROP POLICY IF EXISTS "Authenticated users can update service photos" ON public.service_photos;
DROP POLICY IF EXISTS "Authenticated users can delete service photos" ON public.service_photos;

CREATE POLICY "Admins can manage all service photos"
  ON public.service_photos FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own service photos"
  ON public.service_photos FOR SELECT
  USING (
    service_id IN (
      SELECT s.id FROM public.services s
      JOIN public.clients c ON s.client_id = c.id
      WHERE c.phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 7. Replace policies for appointments table
DROP POLICY IF EXISTS "Authenticated users can view appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated users can create appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated users can update appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated users can delete appointments" ON public.appointments;

CREATE POLICY "Admins can manage all appointments"
  ON public.appointments FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own appointments"
  ON public.appointments FOR SELECT
  USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 8. Replace policies for loyalty_points table
DROP POLICY IF EXISTS "Authenticated users can view loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Authenticated users can create loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Authenticated users can update loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Authenticated users can delete loyalty points" ON public.loyalty_points;

CREATE POLICY "Admins can manage all loyalty points"
  ON public.loyalty_points FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own loyalty points"
  ON public.loyalty_points FOR SELECT
  USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 9. Replace policies for loyalty_rewards table
DROP POLICY IF EXISTS "Authenticated users can view loyalty rewards" ON public.loyalty_rewards;
DROP POLICY IF EXISTS "Authenticated users can manage loyalty rewards" ON public.loyalty_rewards;

CREATE POLICY "Admins can manage loyalty rewards"
  ON public.loyalty_rewards FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view active loyalty rewards"
  ON public.loyalty_rewards FOR SELECT
  USING (active = true);

-- 10. Replace policies for loyalty_redemptions table
DROP POLICY IF EXISTS "Authenticated users can view redemptions" ON public.loyalty_redemptions;
DROP POLICY IF EXISTS "Authenticated users can create redemptions" ON public.loyalty_redemptions;

CREATE POLICY "Admins can manage all redemptions"
  ON public.loyalty_redemptions FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view own redemptions"
  ON public.loyalty_redemptions FOR SELECT
  USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid())
    )
  );

-- 11. Replace policies for service_types table
DROP POLICY IF EXISTS "Authenticated users can view service types" ON public.service_types;
DROP POLICY IF EXISTS "Authenticated users can create service types" ON public.service_types;
DROP POLICY IF EXISTS "Authenticated users can update service types" ON public.service_types;
DROP POLICY IF EXISTS "Authenticated users can delete service types" ON public.service_types;

CREATE POLICY "Admins can manage service types"
  ON public.service_types FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view service types"
  ON public.service_types FOR SELECT
  TO authenticated
  USING (true);

-- 12. Replace policies for vehicle_types table
DROP POLICY IF EXISTS "Authenticated users can view vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Authenticated users can create vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Authenticated users can update vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Authenticated users can delete vehicle types" ON public.vehicle_types;

CREATE POLICY "Admins can manage vehicle types"
  ON public.vehicle_types FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view vehicle types"
  ON public.vehicle_types FOR SELECT
  TO authenticated
  USING (true);

-- 13. Replace policies for payment_methods table
DROP POLICY IF EXISTS "Authenticated users can view payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Authenticated users can create payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Authenticated users can update payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Authenticated users can delete payment methods" ON public.payment_methods;

CREATE POLICY "Admins can manage payment methods"
  ON public.payment_methods FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view payment methods"
  ON public.payment_methods FOR SELECT
  TO authenticated
  USING (true);

-- 14. Replace policies for notification_logs table
DROP POLICY IF EXISTS "Authenticated users can view logs" ON public.notification_logs;
DROP POLICY IF EXISTS "Authenticated users can create logs" ON public.notification_logs;

CREATE POLICY "Admins can manage notification logs"
  ON public.notification_logs FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- 15. Replace policies for system_settings table
DROP POLICY IF EXISTS "Authenticated users can view settings" ON public.system_settings;
DROP POLICY IF EXISTS "Authenticated users can insert settings" ON public.system_settings;
DROP POLICY IF EXISTS "Authenticated users can update settings" ON public.system_settings;

CREATE POLICY "Admins can manage system settings"
  ON public.system_settings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- 16. Create secure RPC for client appointment creation with rate limiting
CREATE OR REPLACE FUNCTION public.create_client_appointment(
  p_date DATE,
  p_time TIME,
  p_service_type TEXT,
  p_vehicle_type TEXT,
  p_payment_method TEXT,
  p_estimated_value NUMERIC,
  p_vehicle_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_id UUID;
  v_recent_count INT;
  v_appointment_id UUID;
BEGIN
  -- Get client_id from authenticated user
  SELECT id INTO v_client_id FROM public.clients
  WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid());
  
  IF v_client_id IS NULL THEN
    RAISE EXCEPTION 'Client not found';
  END IF;
  
  -- Rate limit: max 5 appointments per day
  SELECT COUNT(*) INTO v_recent_count FROM public.appointments
  WHERE client_id = v_client_id
    AND created_at > now() - INTERVAL '24 hours';
  
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Maximum 5 appointments per day.';
  END IF;
  
  -- Validate date range (minimum 1 day ahead, maximum 30 days ahead)
  IF p_date < CURRENT_DATE + 1 OR p_date > CURRENT_DATE + 30 THEN
    RAISE EXCEPTION 'Invalid appointment date. Must be between 1-30 days from today.';
  END IF;
  
  -- Validate business hours (8am-6pm)
  IF p_time < '08:00'::TIME OR p_time > '18:00'::TIME THEN
    RAISE EXCEPTION 'Outside business hours. Please select a time between 8:00 AM and 6:00 PM.';
  END IF;
  
  -- Validate estimated value
  IF p_estimated_value < 0 OR p_estimated_value > 999999 THEN
    RAISE EXCEPTION 'Invalid estimated value';
  END IF;
  
  -- Validate notes length
  IF p_notes IS NOT NULL AND LENGTH(p_notes) > 500 THEN
    RAISE EXCEPTION 'Notes too long. Maximum 500 characters.';
  END IF;
  
  -- Insert appointment with validated data
  INSERT INTO public.appointments (
    client_id,
    appointment_date,
    appointment_time,
    service_type,
    vehicle_type,
    payment_method,
    estimated_value,
    vehicle_id,
    notes,
    status
  ) VALUES (
    v_client_id,
    p_date,
    p_time,
    p_service_type,
    p_vehicle_type,
    p_payment_method,
    p_estimated_value,
    p_vehicle_id,
    p_notes,
    'pending'
  ) RETURNING id INTO v_appointment_id;
  
  RETURN v_appointment_id;
END;
$$;

-- 17. Create function to generate secure access tokens for clients
CREATE OR REPLACE FUNCTION public.generate_client_access_token(
  p_client_id UUID,
  p_expires_in_hours INT DEFAULT 720 -- 30 days default
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token TEXT;
BEGIN
  -- Only admins can generate tokens
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  
  -- Generate cryptographically secure token
  v_token := encode(gen_random_bytes(32), 'base64');
  
  -- Insert token
  INSERT INTO public.access_tokens (
    client_id,
    token,
    expires_at,
    created_by
  ) VALUES (
    p_client_id,
    v_token,
    now() + (p_expires_in_hours || ' hours')::INTERVAL,
    auth.uid()
  );
  
  RETURN v_token;
END;
$$;

-- 18. Create function to validate and retrieve client from access token
CREATE OR REPLACE FUNCTION public.get_client_from_token(p_token TEXT)
RETURNS TABLE (
  client_id UUID,
  client_name TEXT,
  client_phone TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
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