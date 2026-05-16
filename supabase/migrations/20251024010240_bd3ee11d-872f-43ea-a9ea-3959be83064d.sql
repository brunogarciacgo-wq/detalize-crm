-- Create loyalty_points table to track client points
CREATE TABLE public.loyalty_points (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE UNIQUE,
  total_points INTEGER NOT NULL DEFAULT 0,
  points_per_hundred NUMERIC NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.loyalty_points ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can view loyalty points"
ON public.loyalty_points FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create loyalty points"
ON public.loyalty_points FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update loyalty points"
ON public.loyalty_points FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete loyalty points"
ON public.loyalty_points FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Add trigger for updated_at
CREATE TRIGGER update_loyalty_points_updated_at
BEFORE UPDATE ON public.loyalty_points
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Create loyalty_rewards table for reward definitions
CREATE TABLE public.loyalty_rewards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  points_required INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can view loyalty rewards"
ON public.loyalty_rewards FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can manage loyalty rewards"
ON public.loyalty_rewards FOR ALL
USING (auth.uid() IS NOT NULL);

-- Add trigger for updated_at
CREATE TRIGGER update_loyalty_rewards_updated_at
BEFORE UPDATE ON public.loyalty_rewards
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Create loyalty_redemptions table to track redeemed rewards
CREATE TABLE public.loyalty_redemptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.loyalty_rewards(id) ON DELETE CASCADE,
  points_spent INTEGER NOT NULL,
  redeemed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.loyalty_redemptions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can view redemptions"
ON public.loyalty_redemptions FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create redemptions"
ON public.loyalty_redemptions FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Function to calculate and update loyalty points for a client
CREATE OR REPLACE FUNCTION public.update_client_loyalty_points(p_client_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_spent NUMERIC;
  v_total_points INTEGER;
  v_points_per_hundred NUMERIC;
BEGIN
  -- Get points per hundred setting (default to 1)
  SELECT COALESCE(points_per_hundred, 1) INTO v_points_per_hundred
  FROM loyalty_points
  WHERE client_id = p_client_id;
  
  IF v_points_per_hundred IS NULL THEN
    v_points_per_hundred := 1;
  END IF;

  -- Calculate total spent from services
  SELECT COALESCE(SUM(value), 0) INTO v_total_spent
  FROM services
  WHERE client_id = p_client_id;

  -- Calculate points (1 point per 100 by default, configurable)
  v_total_points := FLOOR(v_total_spent / 100) * v_points_per_hundred;

  -- Upsert loyalty points record
  INSERT INTO loyalty_points (client_id, total_points, points_per_hundred)
  VALUES (p_client_id, v_total_points, v_points_per_hundred)
  ON CONFLICT (client_id) 
  DO UPDATE SET 
    total_points = v_total_points,
    updated_at = now();
END;
$$;

-- Insert some default rewards
INSERT INTO public.loyalty_rewards (name, description, points_required, active) VALUES
('Lavagem Grátis', 'Lavagem completa gratuita', 500, true),
('Desconto 50%', '50% de desconto em qualquer serviço', 300, true),
('Polimento Grátis', 'Polimento gratuito', 800, true);