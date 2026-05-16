CREATE OR REPLACE FUNCTION public.enforce_appointment_no_overlap()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_skip text;
  v_conflict boolean;
BEGIN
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

  -- On UPDATE, skip overlap check if date/time/duration didn't change
  IF TG_OP = 'UPDATE' THEN
    IF NEW.appointment_date IS NOT DISTINCT FROM OLD.appointment_date
       AND NEW.appointment_time IS NOT DISTINCT FROM OLD.appointment_time
       AND NEW.end_time IS NOT DISTINCT FROM OLD.end_time
       AND NEW.duration_minutes IS NOT DISTINCT FROM OLD.duration_minutes THEN
      RETURN NEW;
    END IF;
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
$function$;