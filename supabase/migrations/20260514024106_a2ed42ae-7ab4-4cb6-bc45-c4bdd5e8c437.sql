
-- Upsell offers: when trigger service is selected, offer another service for a promo price
CREATE TABLE public.service_upsells (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  trigger_service_id uuid NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  offered_service_id uuid NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  promo_price numeric NOT NULL DEFAULT 0,
  title text,
  message text,
  banner_url text,
  priority integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_upsells_no_self CHECK (trigger_service_id <> offered_service_id),
  UNIQUE (owner_id, trigger_service_id, offered_service_id)
);

ALTER TABLE public.service_upsells ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own upsells" ON public.service_upsells
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Public can view upsells via portal" ON public.service_upsells
  FOR SELECT USING (active = true);

CREATE TRIGGER trg_service_upsells_updated BEFORE UPDATE ON public.service_upsells
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Bundles: parent service includes child services (no extra price/duration)
CREATE TABLE public.service_bundles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  parent_service_id uuid NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  included_service_id uuid NOT NULL REFERENCES public.service_types(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT service_bundles_no_self CHECK (parent_service_id <> included_service_id),
  UNIQUE (owner_id, parent_service_id, included_service_id)
);

ALTER TABLE public.service_bundles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own bundles" ON public.service_bundles
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Public can view bundles via portal" ON public.service_bundles
  FOR SELECT USING (true);

-- Update portal RPC to include upsells and bundles
CREATE OR REPLACE FUNCTION public.get_portal_by_slug(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid; v_company jsonb; v_services jsonb; v_vehicles jsonb;
  v_payments jsonb; v_upsells jsonb; v_bundles jsonb;
BEGIN
  SELECT owner_id INTO v_owner FROM public.company_settings
   WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN
    RETURN jsonb_build_object('error', 'not_found');
  END IF;

  SELECT to_jsonb(cs) - 'cnpj' INTO v_company
  FROM public.company_settings cs WHERE owner_id = v_owner LIMIT 1;

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.popular DESC, s.recommended DESC, s.name), '[]'::jsonb)
   INTO v_services
   FROM public.service_types s
   WHERE (s.owner_id = v_owner OR s.owner_id IS NULL)
     AND COALESCE(s.active, true) = true
     AND COALESCE(s.visible_in_portal, true) = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.display_order, v.name), '[]'::jsonb)
   INTO v_vehicles
   FROM public.vehicle_types v
   WHERE (v.owner_id = v_owner OR v.owner_id IS NULL)
     AND COALESCE(v.active, true) = true
     AND COALESCE(v.visible_in_portal, true) = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.name), '[]'::jsonb)
   INTO v_payments
   FROM public.payment_methods p WHERE p.owner_id = v_owner OR p.owner_id IS NULL;

  SELECT COALESCE(jsonb_agg(to_jsonb(u) ORDER BY u.priority DESC), '[]'::jsonb)
   INTO v_upsells
   FROM public.service_upsells u
   WHERE u.owner_id = v_owner AND u.active = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
   INTO v_bundles
   FROM public.service_bundles b WHERE b.owner_id = v_owner;

  RETURN jsonb_build_object(
    'owner_id', v_owner, 'company', v_company, 'services', v_services,
    'vehicle_types', v_vehicles, 'payment_methods', v_payments,
    'upsells', v_upsells, 'bundles', v_bundles
  );
END;
$function$;
