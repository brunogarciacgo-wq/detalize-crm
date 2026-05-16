-- Fix 1: Remove public access to ponto_auth_attempts. Access is via SECURITY DEFINER functions only.
DROP POLICY IF EXISTS "Allow public rate limiting access" ON public.ponto_auth_attempts;

-- Fix 2: Restrict service_types global (owner_id IS NULL) reads to authenticated users only
DROP POLICY IF EXISTS "Users can view own or global service types" ON public.service_types;
CREATE POLICY "Users can view own or global service types"
ON public.service_types
FOR SELECT
TO authenticated
USING ((owner_id IS NULL) OR (owner_id = auth.uid()));