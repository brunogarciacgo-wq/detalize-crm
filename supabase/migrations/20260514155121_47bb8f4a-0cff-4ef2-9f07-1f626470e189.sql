CREATE OR REPLACE FUNCTION public.get_default_portal_slug()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT slug FROM public.company_settings
   WHERE slug IS NOT NULL AND length(trim(slug)) > 0
   ORDER BY created_at ASC
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_default_portal_slug() TO anon, authenticated;