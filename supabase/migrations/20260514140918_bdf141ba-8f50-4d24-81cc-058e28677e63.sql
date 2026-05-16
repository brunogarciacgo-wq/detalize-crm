-- 1. Extend clients table
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS cpf text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS welcome_bonus_granted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auth_user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS clients_owner_cpf_uniq
  ON public.clients(owner_id, cpf) WHERE cpf IS NOT NULL AND cpf <> '';

CREATE UNIQUE INDEX IF NOT EXISTS clients_owner_email_uniq
  ON public.clients(owner_id, lower(email)) WHERE email IS NOT NULL AND email <> '';

-- 2. Cashback movements table
CREATE TABLE IF NOT EXISTS public.cashback_movimentacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  client_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('credit','debit')),
  amount numeric NOT NULL CHECK (amount >= 0),
  balance_after numeric NOT NULL DEFAULT 0,
  reason text,
  source text,
  source_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cashback_movs_client_idx
  ON public.cashback_movimentacoes(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS cashback_movs_owner_idx
  ON public.cashback_movimentacoes(owner_id, created_at DESC);

ALTER TABLE public.cashback_movimentacoes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners manage own cashback" ON public.cashback_movimentacoes;
CREATE POLICY "Owners manage own cashback"
  ON public.cashback_movimentacoes
  FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Clients view own cashback" ON public.cashback_movimentacoes;
CREATE POLICY "Clients view own cashback"
  ON public.cashback_movimentacoes
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'cliente_final'::public.app_role)
    AND client_id IN (SELECT id FROM public.clients WHERE phone = public.get_user_phone())
  );

-- 3. Signup completion RPC
CREATE OR REPLACE FUNCTION public.complete_portal_signup(
  p_slug text,
  p_name text,
  p_phone text,
  p_email text,
  p_cpf text,
  p_birth_date date,
  p_vehicle_brand text,
  p_vehicle_model text,
  p_vehicle_plate text,
  p_vehicle_color text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_phone text;
  v_cpf text;
  v_email text;
  v_client_id uuid;
  v_existing record;
  v_vehicle_id uuid;
  v_bonus_granted boolean := false;
  v_new_balance numeric := 0;
  v_was_existing boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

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

  -- Find existing client by phone OR cpf OR email within tenant
  SELECT * INTO v_existing FROM public.clients
   WHERE owner_id = v_owner
     AND (phone = v_phone OR cpf = v_cpf OR lower(email) = v_email)
   ORDER BY created_at ASC
   LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    v_was_existing := true;
    v_client_id := v_existing.id;
    -- Conflict: another client with same cpf/email but different phone
    IF v_existing.phone <> v_phone AND v_existing.phone IS NOT NULL AND v_existing.phone <> '' THEN
      -- phone differs - update only if old phone unused, else block
      IF EXISTS (SELECT 1 FROM public.clients WHERE owner_id = v_owner AND phone = v_phone AND id <> v_existing.id) THEN
        RAISE EXCEPTION 'Já existe outro cadastro com esse WhatsApp';
      END IF;
    END IF;

    UPDATE public.clients SET
      name = COALESCE(NULLIF(trim(p_name),''), name),
      phone = v_phone,
      cpf = COALESCE(NULLIF(v_cpf,''), cpf),
      email = COALESCE(NULLIF(v_email,''), email),
      birth_date = COALESCE(p_birth_date, birth_date),
      auth_user_id = auth.uid(),
      updated_at = now()
    WHERE id = v_client_id;
  ELSE
    INSERT INTO public.clients (name, phone, cpf, email, birth_date, owner_id, auth_user_id)
    VALUES (trim(p_name), v_phone, v_cpf, v_email, p_birth_date, v_owner, auth.uid())
    RETURNING id INTO v_client_id;
  END IF;

  -- Vehicle (optional but expected)
  IF p_vehicle_plate IS NOT NULL AND length(trim(p_vehicle_plate)) > 0 THEN
    SELECT id INTO v_vehicle_id FROM public.vehicles
     WHERE owner_id = v_owner AND client_id = v_client_id
       AND upper(plate) = upper(trim(p_vehicle_plate))
     LIMIT 1;
    IF v_vehicle_id IS NULL THEN
      INSERT INTO public.vehicles (client_id, owner_id, brand, model, plate, color)
      VALUES (
        v_client_id, v_owner,
        COALESCE(NULLIF(trim(p_vehicle_brand),''), '-'),
        COALESCE(NULLIF(trim(p_vehicle_model),''), '-'),
        upper(trim(p_vehicle_plate)),
        COALESCE(NULLIF(trim(p_vehicle_color),''), '-')
      ) RETURNING id INTO v_vehicle_id;
    END IF;
  END IF;

  -- Welcome bonus R$20 (one-time)
  SELECT welcome_bonus_granted, COALESCE(cashback_balance,0)
    INTO v_bonus_granted, v_new_balance
    FROM public.clients WHERE id = v_client_id;

  IF NOT v_bonus_granted THEN
    v_new_balance := COALESCE(v_new_balance,0) + 20;
    UPDATE public.clients
       SET welcome_bonus_granted = true,
           cashback_balance = v_new_balance,
           updated_at = now()
     WHERE id = v_client_id;

    INSERT INTO public.cashback_movimentacoes (
      owner_id, client_id, type, amount, balance_after, reason, source
    ) VALUES (
      v_owner, v_client_id, 'credit', 20, v_new_balance,
      'Você ganhou R$20 de cashback no seu primeiro cadastro.',
      'signup_bonus'
    );
    v_bonus_granted := true; -- now true
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'client_id', v_client_id,
    'vehicle_id', v_vehicle_id,
    'was_existing', v_was_existing,
    'cashback_balance', v_new_balance,
    'bonus_granted_now', v_bonus_granted
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_portal_signup(text,text,text,text,text,date,text,text,text,text) TO authenticated;