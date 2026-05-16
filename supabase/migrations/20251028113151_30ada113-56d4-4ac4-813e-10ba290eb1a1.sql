-- Corrigir políticas duplicadas e simplificar RLS

-- CLIENTS TABLE - Remover políticas duplicadas
DROP POLICY IF EXISTS "Admins can view all clients" ON public.clients;

-- SERVICES TABLE - Remover políticas duplicadas  
DROP POLICY IF EXISTS "Admins can view all services" ON public.services;

-- APPOINTMENTS TABLE - Remover políticas duplicadas
DROP POLICY IF EXISTS "Admins can view all appointments" ON public.appointments;

-- LOYALTY_POINTS TABLE - Remover políticas duplicadas
DROP POLICY IF EXISTS "Admins can view all loyalty points" ON public.loyalty_points;

-- VEHICLES TABLE - Remover políticas duplicadas
DROP POLICY IF EXISTS "Admins can view all vehicles" ON public.vehicles;