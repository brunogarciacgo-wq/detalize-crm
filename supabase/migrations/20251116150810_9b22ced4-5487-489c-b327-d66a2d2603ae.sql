-- Add tipo_despesa column to expenses table
ALTER TABLE public.expenses 
ADD COLUMN tipo_despesa TEXT NOT NULL DEFAULT 'Empresa'
CHECK (tipo_despesa IN ('Empresa', 'Pessoal'));