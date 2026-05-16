
-- 1) Columns
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS duration_minutes integer,
  ADD COLUMN IF NOT EXISTS end_time time without time zone;

-- 2) Compute duration + end_time before insert/update
CREATE OR REPLACE FUNCTION public.compute_appointment_duration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_min int := 0;
  nm text;
  d int;
BEGIN
  IF NEW.duration_minutes IS NULL OR NEW.duration_minutes <= 0 THEN
    IF NEW.service_type IS NOT NULL AND length(trim(NEW.service_type)) > 0 THEN
      FOREACH nm IN ARRAY string_to_array(NEW.service_type, ' + ') LOOP
        SELECT COALESCE(duration_minutes, 60) INTO d
          FROM public.service_types
         WHERE lower(name) = lower(trim(nm))
           AND (owner_id = NEW.owner_id OR owner_id IS NULL)
         ORDER BY (owner_id IS NULL) ASC
         LIMIT 1;
        total_min := total_min + COALESCE(d, 60);
      END LOOP;
    END IF;
    IF total_min <= 0 THEN total_min := 60; END IF;
    NEW.duration_minutes := total_min;
  END IF;

  NEW.end_time := (NEW.appointment_time + (NEW.duration_minutes || ' minutes')::interval)::time;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_compute_appointment_duration ON public.appointments;
CREATE TRIGGER trg_compute_appointment_duration
BEFORE INSERT OR UPDATE OF service_type, appointment_time, duration_minutes
ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.compute_appointment_duration();

-- 3) Block overlapping appointments
CREATE OR REPLACE FUNCTION public.enforce_appointment_no_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_skip text;
  v_conflict boolean;
BEGIN
  -- allow disabling during data backfill
  BEGIN
    v_skip := current_setting('app.skip_overlap_check', true);
  EXCEPTION WHEN OTHERS THEN
    v_skip := NULL;
  END;
  IF v_skip = 'on' THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.appointments a
     WHERE a.owner_id = NEW.owner_id
       AND a.appointment_date = NEW.appointment_date
       AND a.status <> 'cancelled'
       AND a.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
       AND NEW.appointment_time < COALESCE(a.end_time, (a.appointment_time + interval '60 minutes')::time)
       AND COALESCE(NEW.end_time, (NEW.appointment_time + interval '60 minutes')::time) > a.appointment_time
  ) INTO v_conflict;

  IF v_conflict THEN
    RAISE EXCEPTION 'Esse horário acabou de ser reservado. Escolha outro horário.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_appointment_no_overlap ON public.appointments;
CREATE TRIGGER trg_enforce_appointment_no_overlap
BEFORE INSERT OR UPDATE OF appointment_date, appointment_time, end_time, duration_minutes, status
ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.enforce_appointment_no_overlap();

-- 4) Public RPC for portal: list busy intervals for a date
CREATE OR REPLACE FUNCTION public.get_portal_busy_slots(p_slug text, p_date date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v jsonb;
BEGIN
  SELECT owner_id INTO v_owner
    FROM public.company_settings
   WHERE slug = lower(trim(p_slug))
   LIMIT 1;

  IF v_owner IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
           'start', to_char(appointment_time, 'HH24:MI'),
           'end',   to_char(COALESCE(end_time, (appointment_time + interval '60 minutes')::time), 'HH24:MI')
         )), '[]'::jsonb)
    INTO v
    FROM public.appointments
   WHERE owner_id = v_owner
     AND appointment_date = p_date
     AND status <> 'cancelled';

  RETURN v;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_portal_busy_slots(text, date) TO anon, authenticated;

-- 5) Backfill existing rows (skip conflict check during this)
SET LOCAL app.skip_overlap_check = 'on';
UPDATE public.appointments
   SET duration_minutes = NULL
 WHERE end_time IS NULL OR duration_minutes IS NULL;
