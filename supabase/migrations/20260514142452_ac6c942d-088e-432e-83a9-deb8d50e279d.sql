-- Update complete_portal_signup to also assign cliente_final role
CREATE OR REPLACE FUNCTION public.complete_portal_signup(
  p_slug text, p_name text, p_phone text, p_email text, p_cpf text,
  p_birth_date date, p_vehicle_brand text, p_vehicle_model text,
  p_vehicle_plate text, p_vehicle_color text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owner uuid; v_phone text; v_cpf text; v_email text;
  v_client_id uuid; v_existing record; v_vehicle_id uuid;
  v_bonus_granted boolean := false; v_new_balance numeric := 0;
  v_was_existing boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;

  SELECT owner_id INTO v_owner FROM public.company_settings
   WHERE slug = lower(trim(p_slug)) LIMIT 1;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Estabelecimento não encontrado'; END IF;

  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN RAISE EXCEPTION 'Nome inválido'; END IF;

  v_phone := regexp_replace(COALESCE(p_phone,''), '\D', '', 'g');
  IF length(v_phone) < 10 OR length(v_phone) > 11 THEN RAISE EXCEPTION 'WhatsApp inválido'; END IF;

  v_cpf := regexp_replace(COALESCE(p_cpf,''), '\D', '', 'g');
  IF length(v_cpf) <> 11 THEN RAISE EXCEPTION 'CPF inválido'; END IF;

  v_email := lower(trim(COALESCE(p_email,'')));
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'E-mail inválido'; END IF;

  SELECT * INTO v_existing FROM public.clients
   WHERE owner_id = v_owner
     AND (phone = v_phone OR cpf = v_cpf OR lower(email) = v_email)
   ORDER BY created_at ASC LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    v_was_existing := true;
    v_client_id := v_existing.id;
    IF v_existing.phone <> v_phone AND v_existing.phone IS NOT NULL AND v_existing.phone <> '' THEN
      IF EXISTS (SELECT 1 FROM public.clients WHERE owner_id = v_owner AND phone = v_phone AND id <> v_existing.id) THEN
        RAISE EXCEPTION 'Já existe outro cadastro com esse WhatsApp';
      END IF;
    END IF;
    UPDATE public.clients SET
      name = COALESCE(NULLIF(trim(p_name),''), name), phone = v_phone,
      cpf = COALESCE(NULLIF(v_cpf,''), cpf), email = COALESCE(NULLIF(v_email,''), email),
      birth_date = COALESCE(p_birth_date, birth_date),
      auth_user_id = auth.uid(), updated_at = now()
    WHERE id = v_client_id;
  ELSE
    INSERT INTO public.clients (name, phone, cpf, email, birth_date, owner_id, auth_user_id)
    VALUES (trim(p_name), v_phone, v_cpf, v_email, p_birth_date, v_owner, auth.uid())
    RETURNING id INTO v_client_id;
  END IF;

  IF p_vehicle_plate IS NOT NULL AND length(trim(p_vehicle_plate)) > 0 THEN
    SELECT id INTO v_vehicle_id FROM public.vehicles
     WHERE owner_id = v_owner AND client_id = v_client_id
       AND upper(plate) = upper(trim(p_vehicle_plate)) LIMIT 1;
    IF v_vehicle_id IS NULL THEN
      BEGIN
        INSERT INTO public.vehicles (client_id, owner_id, brand, model, plate, color)
        VALUES (v_client_id, v_owner,
          COALESCE(NULLIF(trim(p_vehicle_brand),''), '-'),
          COALESCE(NULLIF(trim(p_vehicle_model),''), '-'),
          upper(trim(p_vehicle_plate)),
          COALESCE(NULLIF(trim(p_vehicle_color),''), '-')
        ) RETURNING id INTO v_vehicle_id;
      EXCEPTION WHEN unique_violation THEN
        SELECT id INTO v_vehicle_id FROM public.vehicles
         WHERE upper(plate) = upper(trim(p_vehicle_plate)) LIMIT 1;
      END;
    END IF;
  END IF;

  -- Welcome bonus
  SELECT welcome_bonus_granted, COALESCE(cashback_balance,0)
    INTO v_bonus_granted, v_new_balance
    FROM public.clients WHERE id = v_client_id;

  IF NOT v_bonus_granted THEN
    v_new_balance := COALESCE(v_new_balance,0) + 20;
    UPDATE public.clients
       SET welcome_bonus_granted = true, cashback_balance = v_new_balance, updated_at = now()
     WHERE id = v_client_id;
    INSERT INTO public.cashback_movimentacoes (owner_id, client_id, type, amount, balance_after, reason, source)
    VALUES (v_owner, v_client_id, 'credit', 20, v_new_balance,
      'Você ganhou R$20 de cashback no seu primeiro cadastro.', 'signup_bonus');
  END IF;

  -- Ensure cliente_final role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'cliente_final'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true, 'client_id', v_client_id, 'vehicle_id', v_vehicle_id,
    'was_existing', v_was_existing, 'cashback_balance', v_new_balance,
    'bonus_granted_now', NOT v_was_existing OR v_bonus_granted = false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_portal_signup(text,text,text,text,text,date,text,text,text,text) TO authenticated;

-- RPC: full client portal overview (profile, vehicles, history, appointments, cashback, points)
CREATE OR REPLACE FUNCTION public.get_portal_overview()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_phone text;
  v_client record;
  v_vehicles jsonb;
  v_services jsonb;
  v_appts jsonb;
  v_cashback_movs jsonb;
  v_points jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Não autenticado'; END IF;
  v_phone := public.get_user_phone();
  IF v_phone IS NULL OR v_phone = '' THEN RAISE EXCEPTION 'Telefone não encontrado'; END IF;

  SELECT id, name, phone, email, cpf, birth_date, cashback_balance,
         welcome_bonus_granted, loyalty_level, owner_id
    INTO v_client
    FROM public.clients
   WHERE phone = v_phone
   ORDER BY created_at ASC LIMIT 1;

  IF v_client.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cliente não encontrado');
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'brand', brand, 'model', model, 'plate', plate, 'color', color, 'year', year
  ) ORDER BY created_at DESC), '[]'::jsonb) INTO v_vehicles
  FROM public.vehicles WHERE client_id = v_client.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'service_type', service_type, 'value', value,
    'service_date', service_date, 'payment_method', payment_method,
    'vehicle_type', vehicle_type, 'is_permuta', is_permuta
  ) ORDER BY service_date DESC), '[]'::jsonb) INTO v_services
  FROM (SELECT * FROM public.services WHERE client_id = v_client.id
        ORDER BY service_date DESC LIMIT 50) s;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'service_type', service_type, 'appointment_date', appointment_date,
    'appointment_time', appointment_time, 'status', status, 'work_status', work_status,
    'estimated_value', estimated_value, 'payment_method', payment_method
  ) ORDER BY appointment_date DESC, appointment_time DESC), '[]'::jsonb) INTO v_appts
  FROM (SELECT * FROM public.appointments WHERE client_id = v_client.id
        ORDER BY appointment_date DESC LIMIT 50) a;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'type', type, 'amount', amount, 'balance_after', balance_after,
    'reason', reason, 'source', source, 'created_at', created_at
  ) ORDER BY created_at DESC), '[]'::jsonb) INTO v_cashback_movs
  FROM (SELECT * FROM public.cashback_movimentacoes WHERE client_id = v_client.id
        ORDER BY created_at DESC LIMIT 30) c;

  SELECT jsonb_build_object(
    'total_points', COALESCE(total_points, 0),
    'points_per_hundred', COALESCE(points_per_hundred, 1)
  ) INTO v_points
  FROM public.loyalty_points WHERE client_id = v_client.id LIMIT 1;

  RETURN jsonb_build_object(
    'success', true,
    'client', jsonb_build_object(
      'id', v_client.id, 'name', v_client.name, 'phone', v_client.phone,
      'email', v_client.email, 'cpf', v_client.cpf, 'birth_date', v_client.birth_date,
      'cashback_balance', COALESCE(v_client.cashback_balance, 0),
      'loyalty_level', v_client.loyalty_level
    ),
    'vehicles', v_vehicles,
    'services', v_services,
    'appointments', v_appts,
    'cashback_movs', v_cashback_movs,
    'loyalty', COALESCE(v_points, jsonb_build_object('total_points', 0, 'points_per_hundred', 1))
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_portal_overview() TO authenticated;