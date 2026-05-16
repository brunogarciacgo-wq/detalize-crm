ALTER TABLE public.service_types DROP CONSTRAINT IF EXISTS service_types_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS service_types_owner_vehicle_name_key
  ON public.service_types (owner_id, vehicle_type, lower(name));