-- Converter campos ENUM para TEXT na tabela services para consistência com appointments
-- Isso permite valores dinâmicos gerenciados pelas tabelas de configuração

-- 1. Alterar payment_method de ENUM para TEXT
ALTER TABLE public.services 
  ALTER COLUMN payment_method TYPE text USING payment_method::text;

-- 2. Alterar service_type de ENUM para TEXT
ALTER TABLE public.services 
  ALTER COLUMN service_type TYPE text USING service_type::text;

-- 3. Remover os ENUMs antigos que não são mais necessários
DROP TYPE IF EXISTS payment_method CASCADE;
DROP TYPE IF EXISTS service_type CASCADE;