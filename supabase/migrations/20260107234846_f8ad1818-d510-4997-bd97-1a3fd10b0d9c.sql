
-- Add owner_id to vehicle_types for multi-tenant isolation
ALTER TABLE public.vehicle_types 
ADD COLUMN owner_id uuid DEFAULT auth.uid();

-- Add owner_id to service_types for multi-tenant isolation
ALTER TABLE public.service_types 
ADD COLUMN owner_id uuid DEFAULT auth.uid();

-- Add owner_id to payment_methods for multi-tenant isolation
ALTER TABLE public.payment_methods 
ADD COLUMN owner_id uuid DEFAULT auth.uid();

-- Drop existing RLS policies on vehicle_types
DROP POLICY IF EXISTS "Admins can manage vehicle types" ON public.vehicle_types;
DROP POLICY IF EXISTS "Clients can view vehicle types" ON public.vehicle_types;

-- Create new owner-based RLS policies for vehicle_types
CREATE POLICY "Users can view own vehicle types" 
ON public.vehicle_types 
FOR SELECT 
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own vehicle types" 
ON public.vehicle_types 
FOR INSERT 
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own vehicle types" 
ON public.vehicle_types 
FOR UPDATE 
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own vehicle types" 
ON public.vehicle_types 
FOR DELETE 
USING (owner_id = auth.uid());

-- Clients can view vehicle types of their associated professional
CREATE POLICY "Clients can view professional vehicle types" 
ON public.vehicle_types 
FOR SELECT 
USING (
  has_role(auth.uid(), 'cliente_final'::app_role) AND 
  owner_id IN (
    SELECT DISTINCT s.owner_id 
    FROM services s 
    JOIN clients c ON s.client_id = c.id 
    WHERE c.phone = get_user_phone()
  )
);

-- Drop existing RLS policies on service_types
DROP POLICY IF EXISTS "Admins can manage service types" ON public.service_types;
DROP POLICY IF EXISTS "Clients can view service types" ON public.service_types;

-- Create new owner-based RLS policies for service_types
CREATE POLICY "Users can view own service types" 
ON public.service_types 
FOR SELECT 
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own service types" 
ON public.service_types 
FOR INSERT 
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own service types" 
ON public.service_types 
FOR UPDATE 
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own service types" 
ON public.service_types 
FOR DELETE 
USING (owner_id = auth.uid());

-- Clients can view service types of their associated professional
CREATE POLICY "Clients can view professional service types" 
ON public.service_types 
FOR SELECT 
USING (
  has_role(auth.uid(), 'cliente_final'::app_role) AND 
  owner_id IN (
    SELECT DISTINCT s.owner_id 
    FROM services s 
    JOIN clients c ON s.client_id = c.id 
    WHERE c.phone = get_user_phone()
  )
);

-- Drop existing RLS policies on payment_methods
DROP POLICY IF EXISTS "Admins can manage payment methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Clients can view payment methods" ON public.payment_methods;

-- Create new owner-based RLS policies for payment_methods
CREATE POLICY "Users can view own payment methods" 
ON public.payment_methods 
FOR SELECT 
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own payment methods" 
ON public.payment_methods 
FOR INSERT 
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own payment methods" 
ON public.payment_methods 
FOR UPDATE 
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own payment methods" 
ON public.payment_methods 
FOR DELETE 
USING (owner_id = auth.uid());

-- Clients can view payment methods of their associated professional
CREATE POLICY "Clients can view professional payment methods" 
ON public.payment_methods 
FOR SELECT 
USING (
  has_role(auth.uid(), 'cliente_final'::app_role) AND 
  owner_id IN (
    SELECT DISTINCT s.owner_id 
    FROM services s 
    JOIN clients c ON s.client_id = c.id 
    WHERE c.phone = get_user_phone()
  )
);
