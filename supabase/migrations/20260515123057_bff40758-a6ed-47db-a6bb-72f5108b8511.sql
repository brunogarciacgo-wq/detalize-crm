
CREATE OR REPLACE FUNCTION public.bootstrap_professional_account(p_email text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_base_slug text;
  v_slug text;
  v_n int := 0;
  v_company_id uuid;
  v_existing record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado';
  END IF;

  -- Garante role profissional
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_uid, 'profissional'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Se já tem empresa, retorna ela
  SELECT id, slug, company_name INTO v_existing
    FROM public.company_settings
   WHERE owner_id = v_uid
   LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_existed', true,
      'company_id', v_existing.id,
      'slug', v_existing.slug,
      'company_name', v_existing.company_name
    );
  END IF;

  -- Resolve email
  v_email := lower(trim(coalesce(
    p_email,
    (SELECT email FROM auth.users WHERE id = v_uid)
  )));

  -- Slug base do local-part do email
  v_base_slug := regexp_replace(split_part(coalesce(v_email,'usuario'),'@',1), '[^a-z0-9]+', '-', 'g');
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug IS NULL OR length(v_base_slug) < 2 THEN
    v_base_slug := 'empresa-' || substr(replace(v_uid::text,'-',''),1,6);
  END IF;

  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM public.company_settings WHERE lower(slug) = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := v_base_slug || '-' || v_n::text;
    IF v_n > 50 THEN
      v_slug := v_base_slug || '-' || substr(replace(gen_random_uuid()::text,'-',''),1,6);
      EXIT;
    END IF;
  END LOOP;

  INSERT INTO public.company_settings (owner_id, company_name, slug)
  VALUES (v_uid, 'Minha Empresa', v_slug)
  RETURNING id INTO v_company_id;

  -- Cria perfil se ainda não houver
  INSERT INTO public.profiles (id, nome)
  VALUES (v_uid, split_part(coalesce(v_email,'Profissional'),'@',1))
  ON CONFLICT (id) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'already_existed', false,
    'company_id', v_company_id,
    'slug', v_slug,
    'company_name', 'Minha Empresa'
  );
END;
$$;
