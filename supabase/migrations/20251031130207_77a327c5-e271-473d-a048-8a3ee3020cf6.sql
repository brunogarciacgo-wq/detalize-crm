-- Criar função para verificar conflito de horários
CREATE OR REPLACE FUNCTION public.check_appointment_overlap(
  p_date DATE,
  p_time TIME,
  p_duration_minutes INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_end_time TIME;
  v_has_overlap BOOLEAN;
BEGIN
  -- Calcular horário de término
  v_end_time := p_time + (p_duration_minutes || ' minutes')::INTERVAL;
  
  -- Verificar se existe algum agendamento que sobrepõe com este horário
  SELECT EXISTS (
    SELECT 1
    FROM appointments a
    JOIN service_types st ON a.service_type = st.name
    WHERE a.appointment_date = p_date
      AND a.status IN ('pending', 'confirmed')
      AND (
        -- Novo início está dentro de um agendamento existente
        (p_time >= a.appointment_time AND p_time < (a.appointment_time + (COALESCE(st.duration_minutes, 60) || ' minutes')::INTERVAL))
        OR
        -- Novo fim está dentro de um agendamento existente
        (v_end_time > a.appointment_time AND v_end_time <= (a.appointment_time + (COALESCE(st.duration_minutes, 60) || ' minutes')::INTERVAL))
        OR
        -- Novo agendamento engloba um existente
        (p_time <= a.appointment_time AND v_end_time >= (a.appointment_time + (COALESCE(st.duration_minutes, 60) || ' minutes')::INTERVAL))
      )
  ) INTO v_has_overlap;
  
  RETURN v_has_overlap;
END;
$$;

-- Atualizar função de criação de agendamento para usar a verificação de conflito
CREATE OR REPLACE FUNCTION public.create_client_appointment(
  p_date DATE,
  p_time TIME,
  p_service_type TEXT,
  p_vehicle_type TEXT,
  p_payment_method TEXT,
  p_estimated_value NUMERIC,
  p_vehicle_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_id UUID;
  v_recent_count INT;
  v_appointment_id UUID;
  v_service_duration INT;
  v_has_overlap BOOLEAN;
BEGIN
  -- Get client_id from authenticated user
  SELECT id INTO v_client_id FROM public.clients
  WHERE phone = (SELECT raw_user_meta_data->>'phone' FROM auth.users WHERE id = auth.uid());
  
  IF v_client_id IS NULL THEN
    RAISE EXCEPTION 'Cliente não encontrado';
  END IF;
  
  -- Rate limit: max 5 appointments per day
  SELECT COUNT(*) INTO v_recent_count FROM public.appointments
  WHERE client_id = v_client_id
    AND created_at > now() - INTERVAL '24 hours';
  
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'Limite de agendamentos atingido. Máximo 5 agendamentos por dia.';
  END IF;
  
  -- Validate date range (minimum 1 day ahead, maximum 30 days ahead)
  IF p_date < CURRENT_DATE + 1 OR p_date > CURRENT_DATE + 30 THEN
    RAISE EXCEPTION 'Data de agendamento inválida. Deve ser entre 1-30 dias a partir de hoje.';
  END IF;
  
  -- Validate business hours (8am-6pm)
  IF p_time < '08:00'::TIME OR p_time > '18:00'::TIME THEN
    RAISE EXCEPTION 'Fora do horário comercial. Selecione um horário entre 8:00 e 18:00.';
  END IF;
  
  -- Validate estimated value
  IF p_estimated_value < 0 OR p_estimated_value > 999999 THEN
    RAISE EXCEPTION 'Valor estimado inválido';
  END IF;
  
  -- Validate notes length
  IF p_notes IS NOT NULL AND LENGTH(p_notes) > 500 THEN
    RAISE EXCEPTION 'Observações muito longas. Máximo 500 caracteres.';
  END IF;
  
  -- Get service duration
  SELECT COALESCE(duration_minutes, 60) INTO v_service_duration
  FROM service_types
  WHERE name = p_service_type;
  
  IF v_service_duration IS NULL THEN
    v_service_duration := 60; -- Default 60 minutes
  END IF;
  
  -- Check for time slot conflicts
  v_has_overlap := public.check_appointment_overlap(p_date, p_time, v_service_duration);
  
  IF v_has_overlap THEN
    RAISE EXCEPTION 'Este horário já está ocupado. Por favor, escolha outro horário.';
  END IF;
  
  -- Insert appointment with validated data
  INSERT INTO public.appointments (
    client_id,
    appointment_date,
    appointment_time,
    service_type,
    vehicle_type,
    payment_method,
    estimated_value,
    vehicle_id,
    notes,
    status
  ) VALUES (
    v_client_id,
    p_date,
    p_time,
    p_service_type,
    p_vehicle_type,
    p_payment_method,
    p_estimated_value,
    p_vehicle_id,
    p_notes,
    'pending'
  ) RETURNING id INTO v_appointment_id;
  
  RETURN v_appointment_id;
END;
$$;