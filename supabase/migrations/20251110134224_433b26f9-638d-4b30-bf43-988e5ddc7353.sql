-- Create table for user theme customization
CREATE TABLE public.user_themes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  primary_color TEXT NOT NULL DEFAULT '222.2 84% 4.9%',
  primary_foreground TEXT NOT NULL DEFAULT '210 40% 98%',
  secondary_color TEXT NOT NULL DEFAULT '210 40% 96.1%',
  secondary_foreground TEXT NOT NULL DEFAULT '222.2 47.4% 11.2%',
  background_color TEXT NOT NULL DEFAULT '0 0% 100%',
  foreground_color TEXT NOT NULL DEFAULT '222.2 84% 4.9%',
  logo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(owner_id)
);

-- Enable RLS
ALTER TABLE public.user_themes ENABLE ROW LEVEL SECURITY;

-- Users can view their own theme
CREATE POLICY "Users can view own theme"
ON public.user_themes
FOR SELECT
USING (owner_id = auth.uid());

-- Users can insert their own theme
CREATE POLICY "Users can create own theme"
ON public.user_themes
FOR INSERT
WITH CHECK (owner_id = auth.uid());

-- Users can update their own theme
CREATE POLICY "Users can update own theme"
ON public.user_themes
FOR UPDATE
USING (owner_id = auth.uid())
WITH CHECK (owner_id = auth.uid());

-- Users can delete their own theme
CREATE POLICY "Users can delete own theme"
ON public.user_themes
FOR DELETE
USING (owner_id = auth.uid());

-- Add trigger for updated_at
CREATE TRIGGER update_user_themes_updated_at
BEFORE UPDATE ON public.user_themes
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Create storage bucket for company logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-logos', 'company-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for company logos
CREATE POLICY "Users can upload their own logo"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'company-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can update their own logo"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'company-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own logo"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'company-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Company logos are publicly accessible"
ON storage.objects
FOR SELECT
USING (bucket_id = 'company-logos');