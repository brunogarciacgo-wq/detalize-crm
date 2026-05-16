
-- 1) Tabela de histórico de pontos
CREATE TABLE IF NOT EXISTS public.points_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL,
  points_earned integer NOT NULL DEFAULT 0,
  points_used integer NOT NULL DEFAULT 0,
  balance_after integer NOT NULL DEFAULT 0,
  source text NOT NULL DEFAULT 'appointment',
  source_appointment_id uuid,
  source_service_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_points_history_client ON public.points_history(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_points_history_owner  ON public.points_history(owner_id, created_at DESC);

ALTER TABLE public.points_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage own points history"
  ON public.points_history FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Clients view own points history"
  ON public.points_history FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'cliente_final'::app_role)
    AND client_id IN (SELECT id FROM public.clients WHERE phone = public.get_user_phone())
  );

-- 2) Nível de fidelidade no cliente
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS loyalty_level text NOT NULL DEFAULT 'bronze';

-- 3) Atualiza RPC do portal para conceder pontos (1 ponto a cada R$10)
CREATE OR REPLACE FUNCTION public.create_portal_appointment(
  p_slug text, p_name text, p_phone text, p_email text,
  p_vehicle_brand text, p_vehicle_model text, p_vehicle_plate text, p_vehicle_color text,
  p_vehicle_type text, p_services text, p_total_value numeric, p_payment_method text,
  p_date date, p_time time without time zone, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid; v_clean_phone text; v_client_id uuid; v_vehicle_id uuid; v_appt_id uuid;
  v_recent int; v_first_portal boolean := false;
  v_points_earned int := 0; v_new_balance int := 0;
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

  -- Programa Fidelidade Reset: 1 ponto por R$10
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
