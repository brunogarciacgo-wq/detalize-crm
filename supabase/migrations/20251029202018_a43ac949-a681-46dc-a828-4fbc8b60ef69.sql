-- Drop insecure storage policies that allow overly broad access
-- These policies conflict with the secure admin-only and client-scoped policies

DROP POLICY IF EXISTS "Anyone can view service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view service photos" ON storage.objects;

-- After this migration, only the secure policies will remain:
-- 1. "Admins can upload service photos" - Admin-only INSERT
-- 2. "Clients can view own service photos" - Client-scoped SELECT with ownership check
-- 3. "Admins can update service photos" - Admin-only UPDATE
-- 4. "Admins can delete service photos" - Admin-only DELETE