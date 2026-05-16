-- Permitir que clientes cadastrem seus próprios veículos
CREATE POLICY "Clients can create their own vehicles"
ON public.vehicles
FOR INSERT
TO authenticated
WITH CHECK (client_id IN (
  SELECT id FROM clients WHERE phone = get_user_phone()
));

-- Permitir que clientes atualizem seus próprios veículos
CREATE POLICY "Clients can update their own vehicles"
ON public.vehicles
FOR UPDATE
TO authenticated
USING (client_id IN (
  SELECT id FROM clients WHERE phone = get_user_phone()
))
WITH CHECK (client_id IN (
  SELECT id FROM clients WHERE phone = get_user_phone()
));