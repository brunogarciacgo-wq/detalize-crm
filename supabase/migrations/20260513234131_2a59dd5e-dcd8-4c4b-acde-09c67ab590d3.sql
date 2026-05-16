
-- 1. Add slug for public portal booking
ALTER TABLE public.company_settings ADD COLUMN IF NOT EXISTS slug text UNIQUE;
CREATE INDEX IF NOT EXISTS idx_company_settings_slug ON public.company_settings(slug);

-- 2. Public RPC: get portal data by slug (services, vehicle types, payment methods, branding)
CREATE OR REPLACE FUNCTION public.get_portal_by_slug(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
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

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.name), '[]'::jsonb) INTO v_services
  FROM public.service_types s WHERE s.owner_id = v_owner OR s.owner_id IS NULL;

  SELECT COALESCE(jsonb_agg(to_jsonb(v) ORDER BY v.name), '[]'::jsonb) INTO v_vehicles
  FROM public.vehicle_types v WHERE v.owner_id = v_owner OR v.owner_id IS NULL;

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
$$;

GRANT EXECUTE ON FUNCTION public.get_portal_by_slug(text) TO anon, authenticated;

-- 3. Public RPC: create appointment via portal
CREATE OR REPLACE FUNCTION public.create_portal_appointment(
  p_slug text,
  p_name text,
  p_phone text,
  p_email text,
  p_vehicle_brand text,
  p_vehicle_model text,
  p_vehicle_plate text,
  p_vehicle_color text,
  p_vehicle_type text,
  p_services text,
  p_total_value numeric,
  p_payment_method text,
  p_date date,
  p_time time,
  p_notes text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_clean_phone text;
  v_client_id uuid;
  v_vehicle_id uuid;
  v_appt_id uuid;
  v_recent int;
BEGIN
  -- Validate slug
  SELECT owner_id INTO v_owner FROM public.company_settings WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Estabelecimento não encontrado'; END IF;

  -- Validate inputs
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN RAISE EXCEPTION 'Nome inválido'; END IF;
  v_clean_phone := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_clean_phone) < 10 OR length(v_clean_phone) > 11 THEN RAISE EXCEPTION 'Telefone inválido'; END IF;
  IF p_date < CURRENT_DATE THEN RAISE EXCEPTION 'Data inválida'; END IF;
  IF p_total_value < 0 OR p_total_value > 999999 THEN RAISE EXCEPTION 'Valor inválido'; END IF;
  IF length(COALESCE(p_notes,'')) > 1000 THEN RAISE EXCEPTION 'Observações muito longas'; END IF;

  -- Rate limit per phone (max 3 portal bookings per 24h)
  SELECT COUNT(*) INTO v_recent FROM public.appointments a
    JOIN public.clients c ON c.id = a.client_id
    WHERE c.phone = v_clean_phone AND a.created_at > now() - interval '24 hours';
  IF v_recent >= 3 THEN RAISE EXCEPTION 'Limite de agendamentos por dia atingido'; END IF;

  -- Find or create client (scoped to owner)
  SELECT id INTO v_client_id FROM public.clients
   WHERE owner_id = v_owner AND phone = v_clean_phone LIMIT 1;

  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (name, phone, owner_id)
    VALUES (trim(p_name), v_clean_phone, v_owner)
    RETURNING id INTO v_client_id;
  END IF;

  -- Vehicle (optional)
  IF p_vehicle_plate IS NOT NULL AND length(trim(p_vehicle_plate)) > 0 THEN
    SELECT id INTO v_vehicle_id FROM public.vehicles
     WHERE owner_id = v_owner AND client_id = v_client_id
       AND upper(plate) = upper(trim(p_vehicle_plate)) LIMIT 1;

    IF v_vehicle_id IS NULL THEN
      INSERT INTO public.vehicles (client_id, owner_id, brand, model, plate, color)
      VALUES (
        v_client_id, v_owner,
        COALESCE(NULLIF(trim(p_vehicle_brand),''),'-'),
        COALESCE(NULLIF(trim(p_vehicle_model),''),'-'),
        upper(trim(p_vehicle_plate)),
        COALESCE(NULLIF(trim(p_vehicle_color),''),'-')
      )
      RETURNING id INTO v_vehicle_id;
    END IF;
  END IF;

  -- Create appointment (combined services)
  INSERT INTO public.appointments (
    client_id, owner_id, appointment_date, appointment_time,
    service_type, vehicle_type, payment_method, estimated_value,
    vehicle_id, notes, status, work_status
  ) VALUES (
    v_client_id, v_owner, p_date, p_time,
    p_services, COALESCE(p_vehicle_type,'-'),
    COALESCE(p_payment_method,'A definir'), p_total_value,
    v_vehicle_id,
    COALESCE(p_notes,'') || E'\n[Origem: Portal Online]',
    'pending', 'pending'
  ) RETURNING id INTO v_appt_id;

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', v_appt_id,
    'client_id', v_client_id,
    'vehicle_id', v_vehicle_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_portal_appointment(text,text,text,text,text,text,text,text,text,text,numeric,text,date,time,text) TO anon, authenticated;

-- 4. Public client lookup (autocomplete by phone) — returns only name+phone match for given slug
CREATE OR REPLACE FUNCTION public.lookup_portal_client(p_slug text, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_clean text;
  v_client jsonb;
  v_vehicles jsonb;
BEGIN
  SELECT owner_id INTO v_owner FROM public.company_settings WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RETURN jsonb_build_object('found', false); END IF;
  v_clean := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_clean) < 10 THEN RETURN jsonb_build_object('found', false); END IF;

  SELECT to_jsonb(c) INTO v_client FROM public.clients c
   WHERE c.owner_id = v_owner AND c.phone = v_clean LIMIT 1;
  IF v_client IS NULL THEN RETURN jsonb_build_object('found', false); END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(v)), '[]'::jsonb) INTO v_vehicles
   FROM public.vehicles v WHERE v.owner_id = v_owner AND v.client_id = (v_client->>'id')::uuid;

  RETURN jsonb_build_object('found', true, 'client', v_client, 'vehicles', v_vehicles);
END;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_portal_client(text,text) TO anon, authenticated;
