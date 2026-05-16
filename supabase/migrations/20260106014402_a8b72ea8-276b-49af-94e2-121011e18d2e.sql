-- Create a trigger function to validate and clean phone numbers on INSERT/UPDATE
-- This ensures future phone data is validated without breaking existing records

CREATE OR REPLACE FUNCTION public.validate_and_clean_phone()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean_phone TEXT;
BEGIN
  -- Skip validation for NULL or empty phone
  IF NEW.phone IS NULL OR NEW.phone = '' THEN
    RETURN NEW;
  END IF;
  
  -- Clean phone by removing non-digits
  clean_phone := regexp_replace(NEW.phone, '\D', '', 'g');
  
  -- Validate length (Brazilian format: 10-11 digits)
  IF LENGTH(clean_phone) < 10 OR LENGTH(clean_phone) > 11 THEN
    RAISE EXCEPTION 'Telefone inválido. Deve ter entre 10 e 11 dígitos.';
  END IF;
  
  -- Set the cleaned phone
  NEW.phone := clean_phone;
  
  RETURN NEW;
END;
$$;

-- Create trigger for clients table
DROP TRIGGER IF EXISTS validate_client_phone ON public.clients;
CREATE TRIGGER validate_client_phone
  BEFORE INSERT OR UPDATE OF phone ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_and_clean_phone();