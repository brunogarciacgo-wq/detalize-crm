-- Add admin read policies for stats queries
CREATE POLICY "Admins can read all services for stats"
ON public.services
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can read all clients for stats"
ON public.clients
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can read all appointments for stats"
ON public.appointments
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can read all loyalty_points for stats"
ON public.loyalty_points
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));