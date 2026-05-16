CREATE OR REPLACE FUNCTION public.get_default_portal_slug(p_host text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_host text := lower(trim(coalesce(p_host, '')));
  v_slug text;
BEGIN
  -- Domínios públicos conhecidos do Portal Reset e previews Lovable usam a Reset.
  IF v_host IN ('auto-detail-log.lovable.app', 'tail-log.lovable.app')
     OR v_host LIKE '%.lovable.app'
     OR v_host LIKE '%.lovableproject.com' THEN
    SELECT slug INTO v_slug
      FROM public.company_settings
     WHERE lower(trim(coalesce(slug, ''))) = 'reset'
     LIMIT 1;

    IF v_slug IS NOT NULL THEN
      RETURN v_slug;
    END IF;
  END IF;

  -- Fallback principal: slug oficial da Reset.
  SELECT slug INTO v_slug
    FROM public.company_settings
   WHERE lower(trim(coalesce(slug, ''))) = 'reset'
   LIMIT 1;

  IF v_slug IS NOT NULL THEN
    RETURN v_slug;
  END IF;

  -- Fallback por nome da empresa Reset.
  SELECT slug INTO v_slug
    FROM public.company_settings
   WHERE slug IS NOT NULL
     AND length(trim(slug)) > 0
     AND lower(company_name) LIKE '%reset%'
   ORDER BY created_at ASC
   LIMIT 1;

  IF v_slug IS NOT NULL THEN
    RETURN v_slug;
  END IF;

  -- Último fallback: qualquer estabelecimento configurado.
  SELECT slug INTO v_slug
    FROM public.company_settings
   WHERE slug IS NOT NULL
     AND length(trim(slug)) > 0
   ORDER BY created_at ASC
   LIMIT 1;

  RETURN v_slug;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_default_portal_slug(text) TO anon, authenticated;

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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_resolved_slug text;
  v_phone text;
  v_cpf text;
  v_email text;
  v_client_id uuid;
  v_existing record;
  v_vehicle_id uuid;
  v_bonus_already_granted boolean := false;
  v_bonus_granted_now boolean := false;
  v_new_balance numeric := 0;
  v_was_existing boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  v_resolved_slug := lower(trim(coalesce(p_slug, '')));
  IF v_resolved_slug = '' THEN
    v_resolved_slug := public.get_default_portal_slug(NULL);
  END IF;

  SELECT owner_id INTO v_owner
    FROM public.company_settings
   WHERE lower(trim(coalesce(slug, ''))) = v_resolved_slug
   LIMIT 1;

  IF v_owner IS NULL THEN
    v_resolved_slug := public.get_default_portal_slug(NULL);

    SELECT owner_id INTO v_owner
      FROM public.company_settings
     WHERE lower(trim(coalesce(slug, ''))) = lower(trim(coalesce(v_resolved_slug, '')))
     LIMIT 1;
  END IF;

  IF v_owner IS NULL THEN
    SELECT owner_id, slug INTO v_owner, v_resolved_slug
      FROM public.company_settings
     WHERE lower(trim(coalesce(slug, ''))) = 'reset'
        OR lower(company_name) LIKE '%reset%'
     ORDER BY (lower(trim(coalesce(slug, ''))) = 'reset') DESC, created_at ASC
     LIMIT 1;
  END IF;

  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Estabelecimento padrão Reset não encontrado';
  END IF;

  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Nome inválido';
  END IF;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  IF length(v_phone) < 10 OR length(v_phone) > 11 THEN
    RAISE EXCEPTION 'WhatsApp inválido';
  END IF;

  v_cpf := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  IF length(v_cpf) <> 11 THEN
    RAISE EXCEPTION 'CPF inválido';
  END IF;

  v_email := lower(trim(coalesce(p_email, '')));
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'E-mail inválido';
  END IF;

  SELECT * INTO v_existing
    FROM public.clients
   WHERE owner_id = v_owner
     AND (phone = v_phone OR cpf = v_cpf OR lower(email) = v_email)
   ORDER BY created_at ASC
   LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    v_was_existing := true;
    v_client_id := v_existing.id;

    IF v_existing.phone IS DISTINCT FROM v_phone
       AND v_existing.phone IS NOT NULL
       AND v_existing.phone <> ''
       AND EXISTS (
         SELECT 1 FROM public.clients
          WHERE owner_id = v_owner AND phone = v_phone AND id <> v_existing.id
       ) THEN
      RAISE EXCEPTION 'Já existe outro cadastro com esse WhatsApp';
    END IF;

    IF v_existing.cpf IS DISTINCT FROM v_cpf
       AND v_existing.cpf IS NOT NULL
       AND v_existing.cpf <> ''
       AND EXISTS (
         SELECT 1 FROM public.clients
          WHERE owner_id = v_owner AND cpf = v_cpf AND id <> v_existing.id
       ) THEN
      RAISE EXCEPTION 'Já existe outro cadastro com esse CPF';
    END IF;

    IF lower(coalesce(v_existing.email, '')) IS DISTINCT FROM v_email
       AND v_existing.email IS NOT NULL
       AND v_existing.email <> ''
       AND EXISTS (
         SELECT 1 FROM public.clients
          WHERE owner_id = v_owner AND lower(email) = v_email AND id <> v_existing.id
       ) THEN
      RAISE EXCEPTION 'Já existe outro cadastro com esse e-mail';
    END IF;

    UPDATE public.clients SET
      name = trim(p_name),
      phone = v_phone,
      cpf = v_cpf,
      email = v_email,
      birth_date = p_birth_date,
      owner_id = v_owner,
      auth_user_id = auth.uid(),
      updated_at = now()
    WHERE id = v_client_id;
  ELSE
    INSERT INTO public.clients (name, phone, cpf, email, birth_date, owner_id, auth_user_id)
    VALUES (trim(p_name), v_phone, v_cpf, v_email, p_birth_date, v_owner, auth.uid())
    RETURNING id INTO v_client_id;
  END IF;

  IF p_vehicle_plate IS NOT NULL AND length(trim(p_vehicle_plate)) > 0 THEN
    SELECT id INTO v_vehicle_id
      FROM public.vehicles
     WHERE owner_id = v_owner
       AND client_id = v_client_id
       AND upper(plate) = upper(trim(p_vehicle_plate))
     LIMIT 1;

    IF v_vehicle_id IS NULL THEN
      BEGIN
        INSERT INTO public.vehicles (client_id, owner_id, brand, model, plate, color)
        VALUES (
          v_client_id,
          v_owner,
          coalesce(nullif(trim(p_vehicle_brand), ''), '-'),
          coalesce(nullif(trim(p_vehicle_model), ''), '-'),
          upper(trim(p_vehicle_plate)),
          coalesce(nullif(trim(p_vehicle_color), ''), '-')
        )
        RETURNING id INTO v_vehicle_id;
      EXCEPTION WHEN unique_violation THEN
        SELECT id INTO v_vehicle_id
          FROM public.vehicles
         WHERE upper(plate) = upper(trim(p_vehicle_plate))
         LIMIT 1;

        IF v_vehicle_id IS NOT NULL THEN
          UPDATE public.vehicles
             SET client_id = v_client_id,
                 owner_id = v_owner,
                 brand = coalesce(nullif(trim(p_vehicle_brand), ''), brand),
                 model = coalesce(nullif(trim(p_vehicle_model), ''), model),
                 color = coalesce(nullif(trim(p_vehicle_color), ''), color),
                 updated_at = now()
           WHERE id = v_vehicle_id;
        END IF;
      END;
    ELSE
      UPDATE public.vehicles
         SET brand = coalesce(nullif(trim(p_vehicle_brand), ''), brand),
             model = coalesce(nullif(trim(p_vehicle_model), ''), model),
             color = coalesce(nullif(trim(p_vehicle_color), ''), color),
             updated_at = now()
       WHERE id = v_vehicle_id;
    END IF;
  END IF;

  SELECT welcome_bonus_granted, coalesce(cashback_balance, 0)
    INTO v_bonus_already_granted, v_new_balance
    FROM public.clients
   WHERE id = v_client_id;

  IF NOT coalesce(v_bonus_already_granted, false) THEN
    v_new_balance := coalesce(v_new_balance, 0) + 20;
    v_bonus_granted_now := true;

    UPDATE public.clients
       SET welcome_bonus_granted = true,
           cashback_balance = v_new_balance,
           updated_at = now()
     WHERE id = v_client_id;

    INSERT INTO public.cashback_movimentacoes (owner_id, client_id, type, amount, balance_after, reason, source)
    VALUES (
      v_owner,
      v_client_id,
      'credit',
      20,
      v_new_balance,
      'Você ganhou R$20 de cashback no seu primeiro cadastro.',
      'signup_bonus'
    );
  END IF;

  INSERT INTO public.loyalty_points (client_id, total_points, points_per_hundred, owner_id)
  VALUES (v_client_id, 0, 1, v_owner)
  ON CONFLICT (client_id) DO UPDATE
    SET owner_id = EXCLUDED.owner_id,
        updated_at = now();

  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), 'cliente_final'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'establishment_slug', v_resolved_slug,
    'establishment_id', v_owner,
    'owner_id', v_owner,
    'client_id', v_client_id,
    'vehicle_id', v_vehicle_id,
    'was_existing', v_was_existing,
    'cashback_balance', coalesce(v_new_balance, 0),
    'bonus_granted_now', v_bonus_granted_now
  );
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE EXCEPTION 'Erro: política RLS bloqueou criação do cadastro';
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe cadastro com CPF, e-mail, WhatsApp ou placa informados';
END;
$$;

GRANT EXECUTE ON FUNCTION public.complete_portal_signup(text,text,text,text,text,date,text,text,text,text) TO authenticated;