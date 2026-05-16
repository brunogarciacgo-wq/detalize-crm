-- Add the SELECT policy for service-photos that doesn't exist
CREATE POLICY "Users can view their own service photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'service-photos' 
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'profissional')
      OR public.has_role(auth.uid(), 'funcionario')
      OR EXISTS (
        SELECT 1 FROM service_photos sp
        JOIN services s ON sp.service_id = s.id
        JOIN clients c ON s.client_id = c.id
        WHERE sp.file_path = name
        AND c.phone = public.get_user_phone()
      )
    )
  );