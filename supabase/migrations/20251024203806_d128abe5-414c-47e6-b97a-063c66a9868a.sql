-- Add instagram_post tracking to clients table
ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS instagram_post boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS google_review_date timestamp with time zone,
ADD COLUMN IF NOT EXISTS instagram_post_date timestamp with time zone;

-- Update the loyalty points calculation function to include engagement bonuses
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
  v_google_review_bonus INTEGER := 0;
  v_instagram_post_bonus INTEGER := 0;
  v_premium_multiplier NUMERIC := 1;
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

  -- Calculate base points (1 point per R$ 10 by default)
  v_total_points := FLOOR(v_total_spent / 10) * v_points_per_ten;

  -- Add premium service multiplier (double points for services >= R$250)
  SELECT COALESCE(SUM(FLOOR(value / 10) * v_points_per_ten), 0) INTO v_premium_multiplier
  FROM services
  WHERE client_id = p_client_id AND value >= 250;
  
  v_total_points := v_total_points + v_premium_multiplier;

  -- Add engagement bonuses
  SELECT 
    CASE WHEN google_review = true THEN 5 ELSE 0 END,
    CASE WHEN instagram_post = true THEN 5 ELSE 0 END
  INTO v_google_review_bonus, v_instagram_post_bonus
  FROM clients
  WHERE id = p_client_id;

  v_total_points := v_total_points + v_google_review_bonus + v_instagram_post_bonus;

  -- Upsert loyalty points record
  INSERT INTO loyalty_points (client_id, total_points, points_per_hundred)
  VALUES (p_client_id, v_total_points, v_points_per_ten)
  ON CONFLICT (client_id) 
  DO UPDATE SET 
    total_points = v_total_points,
    updated_at = now();
END;
$function$;