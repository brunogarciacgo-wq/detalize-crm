-- Add RLS policy for admins to view all ponto_profiles
CREATE POLICY "Admins can view all ponto profiles"
ON public.ponto_profiles
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));