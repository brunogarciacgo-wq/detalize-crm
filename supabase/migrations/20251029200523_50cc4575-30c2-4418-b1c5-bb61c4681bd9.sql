-- Fix token authentication security issues
-- Add rate limiting table for token validation
CREATE TABLE IF NOT EXISTS public.token_rate_limit (
  token TEXT PRIMARY KEY,
  attempts INT NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_until TIMESTAMPTZ
);

-- Enable RLS on rate limit table
ALTER TABLE public.token_rate_limit ENABLE ROW LEVEL SECURITY;

-- Only the system should access rate limit table
CREATE POLICY "System only access"
ON public.token_rate_limit
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);

-- Update get_client_from_token with rate limiting
CREATE OR REPLACE FUNCTION public.get_client_from_token(p_token text)
RETURNS TABLE(client_id uuid, client_name text, client_phone text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_attempts INT;
  v_blocked_until TIMESTAMPTZ;
BEGIN
  -- Check if token is currently blocked
  SELECT blocked_until INTO v_blocked_until
  FROM public.token_rate_limit
  WHERE token = p_token;
  
  IF v_blocked_until IS NOT NULL AND v_blocked_until > now() THEN
    RAISE EXCEPTION 'Rate limit exceeded. Try again later.';
  END IF;
  
  -- Update rate limit tracking
  INSERT INTO public.token_rate_limit (token, attempts, window_start, blocked_until)
  VALUES (p_token, 1, now(), NULL)
  ON CONFLICT (token) DO UPDATE
  SET 
    attempts = CASE
      WHEN token_rate_limit.window_start < now() - INTERVAL '15 minutes'
      THEN 1
      ELSE token_rate_limit.attempts + 1
    END,
    window_start = CASE
      WHEN token_rate_limit.window_start < now() - INTERVAL '15 minutes'
      THEN now()
      ELSE token_rate_limit.window_start
    END,
    blocked_until = CASE
      WHEN token_rate_limit.attempts >= 5 AND token_rate_limit.window_start >= now() - INTERVAL '15 minutes'
      THEN now() + INTERVAL '15 minutes'
      ELSE NULL
    END
  RETURNING attempts INTO v_attempts;
  
  -- Block if too many attempts
  IF v_attempts > 5 THEN
    RAISE EXCEPTION 'Rate limit exceeded. Maximum 5 attempts per 15 minutes.';
  END IF;
  
  -- Update usage tracking on valid token
  UPDATE public.access_tokens 
  SET 
    used_at = now(),
    used_count = used_count + 1
  WHERE token = p_token
    AND revoked = false
    AND expires_at > now();

  -- Return client info
  RETURN QUERY
  SELECT 
    c.id,
    c.name,
    c.phone
  FROM public.access_tokens at
  JOIN public.clients c ON at.client_id = c.id
  WHERE at.token = p_token
    AND at.revoked = false
    AND at.expires_at > now();
END;
$function$;

-- Update generate_client_access_token to use 7-day expiration (more secure)
CREATE OR REPLACE FUNCTION public.generate_client_access_token(p_client_id uuid, p_expires_in_hours integer DEFAULT 168)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_token TEXT;
BEGIN
  -- Only admins can generate tokens
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  
  -- Generate cryptographically secure token
  v_token := encode(gen_random_bytes(32), 'base64');
  
  -- Insert token with default 7-day expiration (168 hours)
  INSERT INTO public.access_tokens (
    client_id,
    token,
    expires_at,
    created_by
  ) VALUES (
    p_client_id,
    v_token,
    now() + (p_expires_in_hours || ' hours')::INTERVAL,
    auth.uid()
  );
  
  RETURN v_token;
END;
$function$;