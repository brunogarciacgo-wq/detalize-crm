-- Atualizar função de loyalty points para usar get_user_phone
CREATE OR REPLACE FUNCTION public.update_client_loyalty_points(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_total_spent NUMERIC;
  v_total_points INTEGER;
  v_points_per_ten NUMERIC;
  v_google_review_bonus INTEGER := 0;
  v_instagram_post_bonus INTEGER := 0;
  v_premium_multiplier NUMERIC := 1;
  v_caller_phone TEXT;
  v_client_phone TEXT;
BEGIN
  -- AUTHORIZATION: Allow admins OR the client themselves
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    -- Get caller's phone using secure function
    v_caller_phone := public.get_user_phone();
    
    -- Get client's phone
    SELECT phone INTO v_client_phone
    FROM clients WHERE id = p_client_id;
    
    IF v_caller_phone IS NULL OR v_caller_phone != v_client_phone THEN
      RAISE EXCEPTION 'Unauthorized: You can only update your own loyalty points';
    END IF;
  END IF;

  -- Calculate loyalty points (existing logic)
  SELECT COALESCE(points_per_hundred, 1) INTO v_points_per_ten
  FROM loyalty_points WHERE client_id = p_client_id;
  
  IF v_points_per_ten IS NULL THEN
    v_points_per_ten := 1;
  END IF;

  SELECT COALESCE(SUM(value), 0) INTO v_total_spent
  FROM services WHERE client_id = p_client_id;

  v_total_points := FLOOR(v_total_spent / 10) * v_points_per_ten;

  SELECT COALESCE(SUM(FLOOR(value / 10) * v_points_per_ten), 0) INTO v_premium_multiplier
  FROM services WHERE client_id = p_client_id AND value >= 250;
  
  v_total_points := v_total_points + v_premium_multiplier;

  SELECT 
    CASE WHEN google_review = true THEN 5 ELSE 0 END,
    CASE WHEN instagram_post = true THEN 5 ELSE 0 END
  INTO v_google_review_bonus, v_instagram_post_bonus
  FROM clients WHERE id = p_client_id;

  v_total_points := v_total_points + v_google_review_bonus + v_instagram_post_bonus;

  INSERT INTO loyalty_points (client_id, total_points, points_per_hundred)
  VALUES (p_client_id, v_total_points, v_points_per_ten)
  ON CONFLICT (client_id) 
  DO UPDATE SET total_points = v_total_points, updated_at = now();
END;
$$;