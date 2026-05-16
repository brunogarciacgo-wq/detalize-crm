-- Make service-photos bucket private for security
UPDATE storage.buckets
SET public = false
WHERE name = 'service-photos';

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Authenticated users can view service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update service photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete service photos" ON storage.objects;

-- Create RLS policy for authenticated users to view photos
CREATE POLICY "Authenticated users can view service photos"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'service-photos' AND
    auth.uid() IS NOT NULL
  );

-- Allow authenticated users to upload photos
CREATE POLICY "Authenticated users can upload service photos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'service-photos' AND
    auth.uid() IS NOT NULL
  );

-- Allow authenticated users to update their uploaded photos
CREATE POLICY "Authenticated users can update service photos"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'service-photos' AND
    auth.uid() IS NOT NULL
  );

-- Allow authenticated users to delete photos
CREATE POLICY "Authenticated users can delete service photos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'service-photos' AND
    auth.uid() IS NOT NULL
  );