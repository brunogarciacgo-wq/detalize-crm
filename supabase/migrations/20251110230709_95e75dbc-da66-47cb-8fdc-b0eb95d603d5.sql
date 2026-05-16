-- Remover TODAS as políticas antigas do bucket company-logos para evitar conflitos
DROP POLICY IF EXISTS "Users can upload their own logo" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view company logos" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own logo" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own logo" ON storage.objects;
DROP POLICY IF EXISTS "Company logos are publicly accessible" ON storage.objects;

-- Criar políticas limpas e corretas para o bucket company-logos

-- Permitir usuários autenticados fazerem upload do próprio logo
CREATE POLICY "users_upload_own_logo"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'company-logos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Permitir visualização pública dos logos
CREATE POLICY "public_view_logos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'company-logos');

-- Permitir usuários atualizarem o próprio logo
CREATE POLICY "users_update_own_logo"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'company-logos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'company-logos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Permitir usuários deletarem o próprio logo
CREATE POLICY "users_delete_own_logo"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'company-logos' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);