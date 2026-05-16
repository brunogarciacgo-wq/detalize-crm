-- Create storage bucket for service photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('service-photos', 'service-photos', true);

-- Create policies for service photos bucket
CREATE POLICY "Anyone can view service photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'service-photos');

CREATE POLICY "Authenticated users can upload service photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'service-photos' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Authenticated users can update service photos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'service-photos' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Authenticated users can delete service photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'service-photos' 
  AND auth.uid() IS NOT NULL
);

-- Create table for service photos
CREATE TABLE public.service_photos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  photo_type TEXT NOT NULL CHECK (photo_type IN ('before', 'after')),
  file_path TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on service_photos
ALTER TABLE public.service_photos ENABLE ROW LEVEL SECURITY;

-- Create policies for service_photos
CREATE POLICY "Authenticated users can view service photos"
ON public.service_photos FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create service photos"
ON public.service_photos FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update service photos"
ON public.service_photos FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete service photos"
ON public.service_photos FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Add trigger for updated_at
CREATE TRIGGER update_service_photos_updated_at
BEFORE UPDATE ON public.service_photos
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();