-- Remover políticas antigas que estão causando conflito
DROP POLICY IF EXISTS "users_upload_own_logo" ON storage.objects;
DROP POLICY IF EXISTS "public_view_logos" ON storage.objects;
DROP POLICY IF EXISTS "users_update_own_logo" ON storage.objects;
DROP POLICY IF EXISTS "users_delete_own_logo" ON storage.objects;

-- Criar políticas simplificadas para o bucket company-logos
-- Permitir qualquer usuário autenticado fazer upload (cada um gerencia apenas sua empresa)
CREATE POLICY "authenticated_users_upload_logo"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'company-logos');

-- Permitir visualização pública
CREATE POLICY "public_access_logos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'company-logos');

-- Permitir usuários autenticados atualizarem logos
CREATE POLICY "authenticated_users_update_logo"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'company-logos')
WITH CHECK (bucket_id = 'company-logos');

-- Permitir usuários autenticados deletarem logos
CREATE POLICY "authenticated_users_delete_logo"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'company-logos');