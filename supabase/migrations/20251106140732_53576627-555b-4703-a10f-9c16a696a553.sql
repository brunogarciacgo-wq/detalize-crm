-- Step 2: Update function and policies to use new roles

-- Update the handle_new_user function to assign role based on metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role app_role;
BEGIN
  -- Determine role based on user metadata
  -- If user_type is set in metadata, use it; otherwise default to profissional for email signups
  v_role := COALESCE(
    (NEW.raw_user_meta_data->>'user_type')::app_role,
    CASE 
      WHEN NEW.raw_user_meta_data->>'phone' IS NOT NULL THEN 'cliente_final'::app_role
      ELSE 'profissional'::app_role
    END
  );
  
  -- Insert profile
  INSERT INTO public.profiles (id, nome)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'name', 'Usuário')
  );
  
  -- Assign role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role);
  
  RETURN NEW;
END;
$function$;

-- Update services policies
DROP POLICY IF EXISTS "Authenticated users can insert services" ON services;
DROP POLICY IF EXISTS "Admins can manage services" ON services;
DROP POLICY IF EXISTS "Clients can view own services" ON services;

CREATE POLICY "Professionals and admins can manage services"
ON services
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
);

CREATE POLICY "Clients can view own services"
ON services
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'cliente_final') AND
  client_id IN (
    SELECT id FROM clients WHERE phone = get_user_phone()
  )
);

-- Update clients policies
DROP POLICY IF EXISTS "Admins can manage clients" ON clients;
DROP POLICY IF EXISTS "Anyone can create client during signup" ON clients;

CREATE POLICY "Professionals and admins can manage clients"
ON clients
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
);

CREATE POLICY "Anyone can create client during signup"
ON clients
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Update appointments policies
DROP POLICY IF EXISTS "Authenticated users can create appointments" ON appointments;
DROP POLICY IF EXISTS "Admins can manage appointments" ON appointments;

CREATE POLICY "Professionals and admins can manage appointments"
ON appointments
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
);

CREATE POLICY "Clients can create own appointments"
ON appointments
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'cliente_final')
);

-- Update vehicles policies
DROP POLICY IF EXISTS "Admins can manage vehicles" ON vehicles;

CREATE POLICY "Professionals and admins can manage vehicles"
ON vehicles
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'profissional') OR
  public.has_role(auth.uid(), 'funcionario')
);

-- Make vehicle_id nullable in services if not already
ALTER TABLE services ALTER COLUMN vehicle_id DROP NOT NULL;