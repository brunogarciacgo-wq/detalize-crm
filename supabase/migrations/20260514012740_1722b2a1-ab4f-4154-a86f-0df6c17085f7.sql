
-- 1. Add new columns to service_types
ALTER TABLE public.service_types
  ADD COLUMN IF NOT EXISTS vehicle_type TEXT,
  ADD COLUMN IF NOT EXISTS price NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS visible_in_portal BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS popular BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recommended BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS image_url TEXT;

-- 2. Add active to vehicle_types
ALTER TABLE public.vehicle_types
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;

-- 3. Update get_portal_by_slug to filter active/visible items
CREATE OR REPLACE FUNCTION public.get_portal_by_slug(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_company jsonb;
  v_services jsonb;
  v_vehicles jsonb;
  v_payments jsonb;
BEGIN
  SELECT owner_id INTO v_owner
  FROM public.company_settings
  WHERE slug = lower(trim(p_slug))
  LIMIT 1;

  IF v_owner IS NULL THEN
    RETURN jsonb_build_object('error', 'not_found');
  END IF;

  SELECT to_jsonb(cs) - 'cnpj' INTO v_company
  FROM public.company_settings cs WHERE owner_id = v_owner LIMIT 1;

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.popular DESC, s.recommended DESC, s.name), '[]'::jsonb) INTO v_services
  FROM public.service_types s 
  WHERE (s.owner_id = v_owner OR s.owner_id IS NULL)
    AND COALESCE(s.active, true) = true
    AND COALESCE(s.visible_in_portal, true) = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.name), '[]'::jsonb) INTO v_vehicles
  FROM public.vehicle_types v 
  WHERE (v.owner_id = v_owner OR v.owner_id IS NULL)
    AND COALESCE(v.active, true) = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.name), '[]'::jsonb) INTO v_payments
  FROM public.payment_methods p WHERE p.owner_id = v_owner OR p.owner_id IS NULL;

  RETURN jsonb_build_object(
    'owner_id', v_owner,
    'company', v_company,
    'services', v_services,
    'vehicle_types', v_vehicles,
    'payment_methods', v_payments
  );
END;
$function$;
