-- ETAPA 1: Adicionar coluna owner_id em todas as tabelas necessárias
ALTER TABLE public.clients 
ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.vehicles 
ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.services 
ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.appointments 
ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.loyalty_points 
ADD COLUMN owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- ETAPA 2: Criar índices para melhorar performance
CREATE INDEX idx_clients_owner_id ON public.clients(owner_id);
CREATE INDEX idx_vehicles_owner_id ON public.vehicles(owner_id);
CREATE INDEX idx_services_owner_id ON public.services(owner_id);
CREATE INDEX idx_appointments_owner_id ON public.appointments(owner_id);
CREATE INDEX idx_loyalty_points_owner_id ON public.loyalty_points(owner_id);

-- ETAPA 3: Atualizar registros existentes (vincular ao primeiro admin encontrado)
DO $$
DECLARE
  first_admin_id UUID;
BEGIN
  -- Pegar o primeiro admin do sistema
  SELECT user_id INTO first_admin_id 
  FROM public.user_roles 
  WHERE role = 'admin' 
  LIMIT 1;
  
  -- Se houver um admin, vincular todos os registros existentes a ele
  IF first_admin_id IS NOT NULL THEN
    UPDATE public.clients SET owner_id = first_admin_id WHERE owner_id IS NULL;
    UPDATE public.vehicles SET owner_id = first_admin_id WHERE owner_id IS NULL;
    UPDATE public.services SET owner_id = first_admin_id WHERE owner_id IS NULL;
    UPDATE public.appointments SET owner_id = first_admin_id WHERE owner_id IS NULL;
    UPDATE public.loyalty_points SET owner_id = first_admin_id WHERE owner_id IS NULL;
  END IF;
END $$;

-- ETAPA 4: Tornar owner_id obrigatório após popular dados existentes
ALTER TABLE public.clients ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE public.vehicles ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE public.services ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE public.appointments ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE public.loyalty_points ALTER COLUMN owner_id SET NOT NULL;

-- ETAPA 5: Adicionar default para novos registros
ALTER TABLE public.clients ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.vehicles ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.services ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.appointments ALTER COLUMN owner_id SET DEFAULT auth.uid();
ALTER TABLE public.loyalty_points ALTER COLUMN owner_id SET DEFAULT auth.uid();

-- ETAPA 6: Remover políticas RLS antigas
DROP POLICY IF EXISTS "Professionals and admins can manage clients" ON public.clients;
DROP POLICY IF EXISTS "Clients can view own profile" ON public.clients;
DROP POLICY IF EXISTS "Clients can update own profile" ON public.clients;

DROP POLICY IF EXISTS "Professionals and admins can manage vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Clients can view own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Clients can create their own vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Clients can update their own vehicles" ON public.vehicles;

DROP POLICY IF EXISTS "Professionals and admins can manage services" ON public.services;
DROP POLICY IF EXISTS "Clients can view own services" ON public.services;

DROP POLICY IF EXISTS "Professionals and admins can manage appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clients can view own appointments" ON public.appointments;
DROP POLICY IF EXISTS "Clients can create own appointments" ON public.appointments;

DROP POLICY IF EXISTS "Admins can manage loyalty points" ON public.loyalty_points;
DROP POLICY IF EXISTS "Clients can view own loyalty points" ON public.loyalty_points;

-- ETAPA 7: Criar novas políticas RLS baseadas em owner_id

-- CLIENTS: Isolamento completo por owner_id
CREATE POLICY "Users can view own clients"
ON public.clients FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own clients"
ON public.clients FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own clients"
ON public.clients FOR UPDATE
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own clients"
ON public.clients FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- VEHICLES: Isolamento completo por owner_id
CREATE POLICY "Users can view own vehicles"
ON public.vehicles FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own vehicles"
ON public.vehicles FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own vehicles"
ON public.vehicles FOR UPDATE
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own vehicles"
ON public.vehicles FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- SERVICES: Isolamento completo por owner_id
CREATE POLICY "Users can view own services"
ON public.services FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own services"
ON public.services FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own services"
ON public.services FOR UPDATE
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own services"
ON public.services FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- APPOINTMENTS: Isolamento completo por owner_id
CREATE POLICY "Users can view own appointments"
ON public.appointments FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own appointments"
ON public.appointments FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own appointments"
ON public.appointments FOR UPDATE
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own appointments"
ON public.appointments FOR DELETE
TO authenticated
USING (owner_id = auth.uid());

-- LOYALTY_POINTS: Isolamento completo por owner_id
CREATE POLICY "Users can view own loyalty points"
ON public.loyalty_points FOR SELECT
TO authenticated
USING (owner_id = auth.uid());

CREATE POLICY "Users can create own loyalty points"
ON public.loyalty_points FOR INSERT
TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own loyalty points"
ON public.loyalty_points FOR UPDATE
TO authenticated
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own loyalty points"
ON public.loyalty_points FOR DELETE
TO authenticated
USING (owner_id = auth.uid());