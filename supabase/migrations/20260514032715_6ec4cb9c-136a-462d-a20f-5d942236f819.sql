
-- Lookup active appointments for a phone in a given portal
CREATE OR REPLACE FUNCTION public.get_portal_active_appointments(p_slug text, p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_clean text;
  v_client_id uuid;
  v_list jsonb;
BEGIN
  SELECT owner_id INTO v_owner FROM public.company_settings WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RETURN jsonb_build_object('found', false); END IF;
  v_clean := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_clean) < 10 THEN RETURN jsonb_build_object('found', false); END IF;

  SELECT id INTO v_client_id FROM public.clients
    WHERE owner_id = v_owner AND phone = v_clean LIMIT 1;
  IF v_client_id IS NULL THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'id', a.id,
           'appointment_date', a.appointment_date,
           'appointment_time', to_char(a.appointment_time, 'HH24:MI'),
           'end_time', to_char(COALESCE(a.end_time, (a.appointment_time + interval '60 minutes')::time), 'HH24:MI'),
           'service_type', a.service_type,
           'vehicle_type', a.vehicle_type,
           'estimated_value', a.estimated_value,
           'payment_method', a.payment_method,
           'status', a.status,
           'work_status', a.work_status,
           'vehicle', CASE WHEN v.id IS NOT NULL
                          THEN jsonb_build_object('brand', v.brand, 'model', v.model, 'plate', v.plate, 'color', v.color)
                          ELSE NULL END
         ) ORDER BY a.appointment_date, a.appointment_time), '[]'::jsonb)
    INTO v_list
    FROM public.appointments a
    LEFT JOIN public.vehicles v ON v.id = a.vehicle_id
   WHERE a.owner_id = v_owner
     AND a.client_id = v_client_id
     AND a.appointment_date >= CURRENT_DATE
     AND COALESCE(a.status, 'pending') IN ('pending', 'confirmed')
     AND COALESCE(a.work_status, 'pending') NOT IN ('completed', 'cancelled');

  RETURN jsonb_build_object('found', true, 'client_id', v_client_id, 'appointments', v_list);
END;
$function$;

-- Cancel an appointment owned by the phone holder via portal
CREATE OR REPLACE FUNCTION public.cancel_portal_appointment(p_slug text, p_phone text, p_appointment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_clean text;
  v_client_id uuid;
  v_count int;
BEGIN
  SELECT owner_id INTO v_owner FROM public.company_settings WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Estabelecimento não encontrado'; END IF;
  v_clean := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_clean) < 10 THEN RAISE EXCEPTION 'Telefone inválido'; END IF;

  SELECT id INTO v_client_id FROM public.clients
   WHERE owner_id = v_owner AND phone = v_clean LIMIT 1;
  IF v_client_id IS NULL THEN RAISE EXCEPTION 'Cliente não encontrado'; END IF;

  UPDATE public.appointments
     SET status = 'cancelled', work_status = 'cancelled', updated_at = now()
   WHERE id = p_appointment_id
     AND owner_id = v_owner
     AND client_id = v_client_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'Agendamento não encontrado';
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$function$;

-- Update create_portal_appointment to block duplicates / same-day collisions unless p_force = true
CREATE OR REPLACE FUNCTION public.create_portal_appointment(
  p_slug text, p_name text, p_phone text, p_email text,
  p_vehicle_brand text, p_vehicle_model text, p_vehicle_plate text, p_vehicle_color text,
  p_vehicle_type text, p_services text, p_total_value numeric, p_payment_method text,
  p_date date, p_time time without time zone, p_notes text, p_force boolean DEFAULT false
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid; v_clean_phone text; v_client_id uuid; v_vehicle_id uuid; v_appt_id uuid;
  v_recent int; v_first_portal boolean := false;
  v_points_earned int := 0; v_new_balance int := 0;
  v_dup_id uuid; v_same_day jsonb;
BEGIN
  SELECT owner_id INTO v_owner FROM public.company_settings WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Estabelecimento não encontrado'; END IF;
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN RAISE EXCEPTION 'Nome inválido'; END IF;
  v_clean_phone := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_clean_phone) < 10 OR length(v_clean_phone) > 11 THEN RAISE EXCEPTION 'Telefone inválido'; END IF;
  IF p_date < CURRENT_DATE THEN RAISE EXCEPTION 'Data inválida'; END IF;
  IF p_total_value < 0 OR p_total_value > 999999 THEN RAISE EXCEPTION 'Valor inválido'; END IF;
  IF length(COALESCE(p_notes,'')) > 1000 THEN RAISE EXCEPTION 'Observações muito longas'; END IF;

  SELECT COUNT(*) INTO v_recent FROM public.appointments a
    JOIN public.clients c ON c.id = a.client_id
    WHERE c.phone = v_clean_phone AND a.created_at > now() - interval '24 hours';
  IF v_recent >= 3 THEN RAISE EXCEPTION 'Limite de agendamentos por dia atingido'; END IF;

  SELECT id INTO v_client_id FROM public.clients
    WHERE owner_id = v_owner AND phone = v_clean_phone LIMIT 1;

  -- Duplicate / conflict checks (only if client exists)
  IF v_client_id IS NOT NULL THEN
    -- Exact duplicate: same date+time+services
    SELECT a.id INTO v_dup_id FROM public.appointments a
     WHERE a.owner_id = v_owner AND a.client_id = v_client_id
       AND a.appointment_date = p_date
       AND a.appointment_time = p_time
       AND lower(trim(a.service_type)) = lower(trim(p_services))
       AND COALESCE(a.status,'pending') IN ('pending','confirmed')
     LIMIT 1;
    IF v_dup_id IS NOT NULL THEN
      RAISE EXCEPTION 'Esse agendamento já existe.' USING ERRCODE='P0001';
    END IF;

    -- Same-day active appointment (needs explicit confirmation)
    IF NOT p_force THEN
      SELECT jsonb_agg(jsonb_build_object(
               'id', a.id,
               'appointment_date', a.appointment_date,
               'appointment_time', to_char(a.appointment_time, 'HH24:MI'),
               'service_type', a.service_type,
               'estimated_value', a.estimated_value,
               'status', a.status
             ))
        INTO v_same_day
        FROM public.appointments a
       WHERE a.owner_id = v_owner AND a.client_id = v_client_id
         AND a.appointment_date = p_date
         AND COALESCE(a.status,'pending') IN ('pending','confirmed');
      IF v_same_day IS NOT NULL AND jsonb_array_length(v_same_day) > 0 THEN
        RETURN jsonb_build_object(
          'success', false,
          'requires_confirmation', true,
          'reason', 'same_day_conflict',
          'existing', v_same_day
        );
      END IF;
    END IF;
  END IF;

  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (name, phone, owner_id)
    VALUES (trim(p_name), v_clean_phone, v_owner) RETURNING id INTO v_client_id;
  END IF;

  SELECT NOT EXISTS (SELECT 1 FROM public.appointments WHERE client_id = v_client_id AND source = 'portal')
    INTO v_first_portal;

  IF p_vehicle_plate IS NOT NULL AND length(trim(p_vehicle_plate)) > 0 THEN
    SELECT id INTO v_vehicle_id FROM public.vehicles
      WHERE owner_id = v_owner AND client_id = v_client_id
        AND upper(plate) = upper(trim(p_vehicle_plate)) LIMIT 1;
    IF v_vehicle_id IS NULL THEN
      INSERT INTO public.vehicles (client_id, owner_id, brand, model, plate, color)
      VALUES (v_client_id, v_owner,
        COALESCE(NULLIF(trim(p_vehicle_brand),''),'-'),
        COALESCE(NULLIF(trim(p_vehicle_model),''),'-'),
        upper(trim(p_vehicle_plate)),
        COALESCE(NULLIF(trim(p_vehicle_color),''),'-'))
      RETURNING id INTO v_vehicle_id;
    END IF;
  END IF;

  INSERT INTO public.appointments (
    client_id, owner_id, appointment_date, appointment_time,
    service_type, vehicle_type, payment_method, estimated_value,
    vehicle_id, notes, status, work_status, source, seen_by_admin
  ) VALUES (
    v_client_id, v_owner, p_date, p_time, p_services, COALESCE(p_vehicle_type,'-'),
    COALESCE(p_payment_method,'A definir'), p_total_value, v_vehicle_id,
    COALESCE(p_notes,'') || E'\n[Origem: Portal Online]', 'pending', 'pending', 'portal', false
  ) RETURNING id INTO v_appt_id;

  v_points_earned := GREATEST(FLOOR(COALESCE(p_total_value,0) / 10)::int, 0);
  IF v_points_earned > 0 THEN
    INSERT INTO public.loyalty_points (client_id, total_points, points_per_hundred, owner_id)
    VALUES (v_client_id, v_points_earned, 1, v_owner)
    ON CONFLICT (client_id) DO UPDATE
      SET total_points = public.loyalty_points.total_points + EXCLUDED.total_points,
          updated_at = now()
    RETURNING total_points INTO v_new_balance;

    INSERT INTO public.points_history (
      owner_id, client_id, points_earned, balance_after,
      source, source_appointment_id, notes
    ) VALUES (
      v_owner, v_client_id, v_points_earned, v_new_balance,
      'appointment', v_appt_id, 'Pontos por agendamento online'
    );
  ELSE
    SELECT COALESCE(total_points, 0) INTO v_new_balance
      FROM public.loyalty_points WHERE client_id = v_client_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true, 'appointment_id', v_appt_id,
    'client_id', v_client_id, 'vehicle_id', v_vehicle_id,
    'points_earned', v_points_earned, 'points_balance', COALESCE(v_new_balance, 0),
    'first_portal', v_first_portal
  );
END;
$function$;
