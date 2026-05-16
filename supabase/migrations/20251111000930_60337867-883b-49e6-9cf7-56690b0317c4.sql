-- Adicionar campos para segunda forma de pagamento na tabela services
ALTER TABLE public.services
ADD COLUMN payment_method_2 text,
ADD COLUMN payment_value_2 numeric;