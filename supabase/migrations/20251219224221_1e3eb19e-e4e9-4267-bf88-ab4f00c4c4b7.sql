-- Create table for tracking ponto authentication attempts (rate limiting)
CREATE TABLE public.ponto_auth_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_lower TEXT NOT NULL,
  attempts INTEGER DEFAULT 1,
  window_start TIMESTAMPTZ DEFAULT now(),
  blocked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create unique index on lowercase name for efficient lookups
CREATE UNIQUE INDEX idx_ponto_auth_attempts_name ON public.ponto_auth_attempts (name_lower);

-- Enable RLS
ALTER TABLE public.ponto_auth_attempts ENABLE ROW LEVEL SECURITY;

-- Allow public insert/select for rate limiting (no sensitive data)
CREATE POLICY "Allow public rate limiting access"
ON public.ponto_auth_attempts
FOR ALL
USING (true)
WITH CHECK (true);

-- Create function to check and update rate limits
CREATE OR REPLACE FUNCTION public.check_ponto_rate_limit(p_name TEXT)
RETURNS TABLE(is_blocked BOOLEAN, blocked_until TIMESTAMPTZ, attempts INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name_lower TEXT;
  v_blocked_until TIMESTAMPTZ;
  v_attempts INT;
BEGIN
  v_name_lower := lower(trim(p_name));
  
  -- Check if currently blocked
  SELECT pa.blocked_until, pa.attempts INTO v_blocked_until, v_attempts
  FROM ponto_auth_attempts pa
  WHERE pa.name_lower = v_name_lower;
  
  IF v_blocked_until IS NOT NULL AND v_blocked_until > now() THEN
    RETURN QUERY SELECT true, v_blocked_until, COALESCE(v_attempts, 0);
    RETURN;
  END IF;
  
  -- Update or insert attempt tracking
  INSERT INTO ponto_auth_attempts (name_lower, attempts, window_start, blocked_until)
  VALUES (v_name_lower, 1, now(), NULL)
  ON CONFLICT (name_lower) DO UPDATE
  SET 
    attempts = CASE
      WHEN ponto_auth_attempts.window_start < now() - INTERVAL '15 minutes'
      THEN 1
      ELSE ponto_auth_attempts.attempts + 1
    END,
    window_start = CASE
      WHEN ponto_auth_attempts.window_start < now() - INTERVAL '15 minutes'
      THEN now()
      ELSE ponto_auth_attempts.window_start
    END,
    blocked_until = CASE
      WHEN ponto_auth_attempts.attempts >= 4 AND ponto_auth_attempts.window_start >= now() - INTERVAL '15 minutes'
      THEN now() + INTERVAL '15 minutes'
      ELSE NULL
    END
  RETURNING ponto_auth_attempts.attempts INTO v_attempts;
  
  -- Check if just got blocked
  SELECT pa.blocked_until INTO v_blocked_until
  FROM ponto_auth_attempts pa
  WHERE pa.name_lower = v_name_lower;
  
  IF v_blocked_until IS NOT NULL AND v_blocked_until > now() THEN
    RETURN QUERY SELECT true, v_blocked_until, v_attempts;
    RETURN;
  END IF;
  
  RETURN QUERY SELECT false, NULL::TIMESTAMPTZ, v_attempts;
END;
$$;

-- Create function to reset rate limit on successful auth
CREATE OR REPLACE FUNCTION public.reset_ponto_rate_limit(p_name TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM ponto_auth_attempts
  WHERE name_lower = lower(trim(p_name));
END;
$$;

-- Make service-photos bucket public for QR code vehicle history access
UPDATE storage.buckets 
SET public = true 
WHERE id = 'service-photos';