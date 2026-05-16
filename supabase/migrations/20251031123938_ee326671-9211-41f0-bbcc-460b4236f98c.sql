-- Add duration field to service_types table
ALTER TABLE public.service_types 
ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 60;

-- Add comment explaining the field
COMMENT ON COLUMN public.service_types.duration_minutes IS 'Duration of the service in minutes (e.g., 60, 90, 120)';

-- Update existing service types with default durations (can be adjusted via admin panel)
UPDATE public.service_types 
SET duration_minutes = 60 
WHERE duration_minutes = 60;