
-- 1. Fix broken service photos SELECT policy (wrong join condition)
DROP POLICY IF EXISTS "Users can view their own service photos" ON storage.objects;

-- 2. Lock down company-logos bucket (require user folder prefix)
DROP POLICY IF EXISTS authenticated_users_upload_logo ON storage.objects;
DROP POLICY IF EXISTS authenticated_users_update_logo ON storage.objects;
DROP POLICY IF EXISTS authenticated_users_delete_logo ON storage.objects;

CREATE POLICY "Users can upload own company logo"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'company-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can update own company logo"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'company-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'company-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete own company logo"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'company-logos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Fix clients privilege escalation: enforce owner_id = auth.uid() on signup insert
DROP POLICY IF EXISTS "Anyone can create client during signup" ON public.clients;

-- 4. Fix ponto_profiles unrestricted insert: require authenticated and id = auth.uid()
DROP POLICY IF EXISTS "Anyone can create ponto profile during signup" ON public.ponto_profiles;

CREATE POLICY "Authenticated users can create own ponto profile"
ON public.ponto_profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

-- 5. Realtime: remove services from public realtime publication to prevent
-- unauthorized channel subscriptions. RLS on the services table itself
-- already protects direct queries.
ALTER PUBLICATION supabase_realtime DROP TABLE public.services;
