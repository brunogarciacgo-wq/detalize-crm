
-- Expand vehicle_types with full CRUD fields
ALTER TABLE public.vehicle_types
  ADD COLUMN IF NOT EXISTS icon text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS visible_in_portal boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS slug text;

-- Backfill display_order using current alphabetical order per owner
WITH ordered AS (
  SELECT id, row_number() OVER (PARTITION BY COALESCE(owner_id::text,'global') ORDER BY name) AS rn
  FROM public.vehicle_types
)
UPDATE public.vehicle_types vt
   SET display_order = ordered.rn
  FROM ordered
 WHERE vt.id = ordered.id
   AND (vt.display_order IS NULL OR vt.display_order = 0);

-- Update portal RPC: respect visible_in_portal + display_order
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

  SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.display_order, v.name), '[]'::jsonb) INTO v_vehicles
  FROM public.vehicle_types v 
  WHERE (v.owner_id = v_owner OR v.owner_id IS NULL)
    AND COALESCE(v.active, true) = true
    AND COALESCE(v.visible_in_portal, true) = true;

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

-- Helper RPC to reassign service_types between vehicle types
CREATE OR REPLACE FUNCTION public.reassign_vehicle_type_services(p_from text, p_to text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_count int;
BEGIN
  UPDATE public.service_types
     SET vehicle_type = p_to
   WHERE owner_id = auth.uid()
     AND vehicle_type = p_from;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
