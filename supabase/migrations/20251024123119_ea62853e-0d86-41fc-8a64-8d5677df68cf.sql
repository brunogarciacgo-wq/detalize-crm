-- Update loyalty points calculation to 1 point per R$ 10
CREATE OR REPLACE FUNCTION public.update_client_loyalty_points(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_spent NUMERIC;
  v_total_points INTEGER;
  v_points_per_ten NUMERIC;
BEGIN
  -- Get points per ten setting (default to 1)
  SELECT COALESCE(points_per_hundred, 1) INTO v_points_per_ten
  FROM loyalty_points
  WHERE client_id = p_client_id;
  
  IF v_points_per_ten IS NULL THEN
    v_points_per_ten := 1;
  END IF;

  -- Calculate total spent from services
  SELECT COALESCE(SUM(value), 0) INTO v_total_spent
  FROM services
  WHERE client_id = p_client_id;

  -- Calculate points (1 point per R$ 10 by default)
  v_total_points := FLOOR(v_total_spent / 10) * v_points_per_ten;

  -- Upsert loyalty points record
  INSERT INTO loyalty_points (client_id, total_points, points_per_hundred)
  VALUES (p_client_id, v_total_points, v_points_per_ten)
  ON CONFLICT (client_id) 
  DO UPDATE SET 
    total_points = v_total_points,
    updated_at = now();
END;
$function$;