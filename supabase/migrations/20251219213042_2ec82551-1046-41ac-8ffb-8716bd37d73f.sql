-- Create ponto_profiles table for self-registered clock users
CREATE TABLE public.ponto_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ponto_profiles ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users can view own ponto profile"
ON public.ponto_profiles
FOR SELECT
USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own ponto profile"
ON public.ponto_profiles
FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Anyone can create a ponto profile during signup
CREATE POLICY "Anyone can create ponto profile during signup"
ON public.ponto_profiles
FOR INSERT
WITH CHECK (true);

-- Allow funcionarios_ponto to insert their own time records
CREATE POLICY "Funcionarios ponto can insert own time records"
ON public.time_records
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'funcionario_ponto') AND user_id = auth.uid()
);

-- Allow funcionarios_ponto to view their own time records
CREATE POLICY "Funcionarios ponto can view own time records"
ON public.time_records
FOR SELECT
USING (
  has_role(auth.uid(), 'funcionario_ponto') AND user_id = auth.uid()
);

-- Create trigger for updated_at
CREATE TRIGGER update_ponto_profiles_updated_at
BEFORE UPDATE ON public.ponto_profiles
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Update handle_new_user to support funcionario_ponto
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role app_role;
BEGIN
  -- Determine role based on user metadata
  v_role := COALESCE(
    (NEW.raw_user_meta_data->>'user_type')::app_role,
    CASE 
      WHEN NEW.raw_user_meta_data->>'phone' IS NOT NULL THEN 'cliente_final'::app_role
      ELSE 'profissional'::app_role
    END
  );
  
  -- Only create profile for non-ponto users (ponto users create their own profile)
  IF v_role != 'funcionario_ponto' THEN
    INSERT INTO public.profiles (id, nome)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'name', 'Usuário')
    );
  END IF;
  
  -- Assign role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_role);
  
  RETURN NEW;
END;
$$;