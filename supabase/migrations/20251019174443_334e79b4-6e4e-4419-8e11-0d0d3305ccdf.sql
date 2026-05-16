-- Convert vehicle_type from enum to text in services table
-- This allows free-form vehicle type entry without predefined list
ALTER TABLE public.services 
ALTER COLUMN vehicle_type TYPE text 
USING vehicle_type::text;

-- The appointments table already uses text type for vehicle_type
-- Now drop the old vehicle_type enum since it's no longer used
DROP TYPE IF EXISTS vehicle_type CASCADE;