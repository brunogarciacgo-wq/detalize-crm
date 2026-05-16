-- Add Instagram and Google Review fields to clients table
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS instagram text,
ADD COLUMN IF NOT EXISTS google_review boolean DEFAULT false;