-- Adicionar políticas especiais para clientes finais acessarem o portal
-- Os clientes finais precisam ver dados relacionados ao seu telefone, não ao owner_id

-- CLIENTS: Permitir que clientes finais vejam seu próprio perfil por telefone
CREATE POLICY "Clients can view own profile by phone"
ON public.clients FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  phone = get_user_phone()
);

CREATE POLICY "Clients can update own profile by phone"
ON public.clients FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  phone = get_user_phone()
)
WITH CHECK (
  has_role(auth.uid(), 'cliente_final') AND 
  phone = get_user_phone()
);

-- VEHICLES: Permitir que clientes finais gerenciem seus veículos
CREATE POLICY "Clients can manage own vehicles by phone"
ON public.vehicles FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  client_id IN (SELECT id FROM clients WHERE phone = get_user_phone())
);

-- SERVICES: Permitir que clientes finais vejam seus serviços
CREATE POLICY "Clients can view own services by phone"
ON public.services FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  client_id IN (SELECT id FROM clients WHERE phone = get_user_phone())
);

-- APPOINTMENTS: Permitir que clientes finais gerenciem seus agendamentos
CREATE POLICY "Clients can view own appointments by phone"
ON public.appointments FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  client_id IN (SELECT id FROM clients WHERE phone = get_user_phone())
);

CREATE POLICY "Clients can create own appointments by phone"
ON public.appointments FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'cliente_final') AND
  client_id IN (SELECT id FROM clients WHERE phone = get_user_phone())
);

-- LOYALTY_POINTS: Permitir que clientes finais vejam seus pontos
CREATE POLICY "Clients can view own loyalty points by phone"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'cliente_final') AND 
  client_id IN (SELECT id FROM clients WHERE phone = get_user_phone())
);