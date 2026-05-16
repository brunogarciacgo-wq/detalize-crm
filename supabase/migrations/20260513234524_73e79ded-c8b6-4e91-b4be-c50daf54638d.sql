
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS cashback_balance numeric NOT NULL DEFAULT 0;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS seen_by_admin boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS idx_appointments_source_seen ON public.appointments(owner_id, source, seen_by_admin);
ALTER TABLE public.appointments REPLICA IDENTITY FULL;

CREATE OR REPLACE FUNCTION public.create_portal_appointment(
  p_slug text, p_name text, p_phone text, p_email text,
  p_vehicle_brand text, p_vehicle_model text, p_vehicle_plate text, p_vehicle_color text,
  p_vehicle_type text, p_services text, p_total_value numeric, p_payment_method text,
  p_date date, p_time time, p_notes text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owner uuid; v_clean_phone text; v_client_id uuid; v_vehicle_id uuid; v_appt_id uuid;
  v_recent int; v_first_portal boolean := false; v_cashback numeric := 0;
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
  IF v_client_id IS NULL THEN
    INSERT INTO public.clients (name, phone, owner_id)
    VALUES (trim(p_name), v_clean_phone, v_owner) RETURNING id INTO v_client_id;
  END IF;

  SELECT NOT EXISTS (SELECT 1 FROM public.appointments WHERE client_id = v_client_id AND source = 'portal')
    INTO v_first_portal;
  IF v_first_portal THEN
    v_cashback := 20;
    UPDATE public.clients SET cashback_balance = COALESCE(cashback_balance,0) + 20 WHERE id = v_client_id;
  END IF;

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

  RETURN jsonb_build_object('success', true, 'appointment_id', v_appt_id,
    'client_id', v_client_id, 'vehicle_id', v_vehicle_id, 'cashback_awarded', v_cashback);
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_portal_appointment(text,text,text,text,text,text,text,text,text,text,numeric,text,date,time,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.mark_portal_appointments_seen()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.appointments SET seen_by_admin = true
   WHERE owner_id = auth.uid() AND source = 'portal' AND seen_by_admin = false;
$$;
GRANT EXECUTE ON FUNCTION public.mark_portal_appointments_seen() TO authenticated;
