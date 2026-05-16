-- Storage policies for service-photos bucket

-- 1. Allow admins to upload service photos
CREATE POLICY "Admins can upload service photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'service-photos' AND
  public.has_role(auth.uid(), 'admin')
);

-- 2. Allow clients to view their own service photos and admins to view all
CREATE POLICY "Clients can view own service photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'service-photos' AND
  (
    public.has_role(auth.uid(), 'admin') OR
    EXISTS (
      SELECT 1 FROM public.service_photos sp
      JOIN public.services s ON sp.service_id = s.id
      JOIN public.clients c ON s.client_id = c.id
      WHERE sp.file_path = storage.objects.name
        AND c.phone = public.get_user_phone()
    )
  )
);

-- 3. Allow admins to update service photos
CREATE POLICY "Admins can update service photos"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'service-photos' AND
  public.has_role(auth.uid(), 'admin')
);

-- 4. Allow admins to delete service photos
CREATE POLICY "Admins can delete service photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'service-photos' AND
  public.has_role(auth.uid(), 'admin')
);