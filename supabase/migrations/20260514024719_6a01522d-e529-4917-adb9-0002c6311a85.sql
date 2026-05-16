-- Remove serviços ilustrativos globais (seed) que aparecem no portal com R$ 0,00
DELETE FROM public.service_types
WHERE owner_id IS NULL
  AND (price IS NULL OR price = 0)
  AND (vehicle_type IS NULL OR vehicle_type = '');