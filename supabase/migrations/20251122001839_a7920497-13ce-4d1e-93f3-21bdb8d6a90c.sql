-- Adicionar campo is_permuta na tabela services
ALTER TABLE public.services 
ADD COLUMN is_permuta BOOLEAN NOT NULL DEFAULT false;

-- Criar índice para melhorar performance nas consultas
CREATE INDEX idx_services_is_permuta ON public.services(is_permuta);