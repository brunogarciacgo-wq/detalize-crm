-- Adicionar campo para template padrão de recibo
ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS default_receipt_template TEXT NOT NULL DEFAULT 'simples';

-- Adicionar campo template na tabela de recibos
ALTER TABLE public.receipts
ADD COLUMN IF NOT EXISTS template_type TEXT NOT NULL DEFAULT 'simples';

-- Adicionar comentários para documentação
COMMENT ON COLUMN public.company_settings.default_receipt_template IS 'Template padrão para emissão de recibos: simples, detalhado, nota_fiscal';
COMMENT ON COLUMN public.receipts.template_type IS 'Tipo de template usado para gerar este recibo: simples, detalhado, nota_fiscal';