-- Tabela de configurações da empresa para recibos
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  company_name TEXT NOT NULL DEFAULT 'Reset Estética Automotiva',
  cnpj TEXT,
  address TEXT,
  phone TEXT,
  logo_url TEXT,
  footer_text TEXT DEFAULT 'Para exigência, a Reset é referência!',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de recibos emitidos
CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  receipt_number INTEGER NOT NULL,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  service_type TEXT NOT NULL,
  vehicle_info TEXT,
  value NUMERIC NOT NULL,
  payment_method TEXT NOT NULL,
  service_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS Policies para company_settings
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own company settings"
  ON public.company_settings
  FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Users can create own company settings"
  ON public.company_settings
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own company settings"
  ON public.company_settings
  FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- RLS Policies para receipts
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own receipts"
  ON public.receipts
  FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Users can create own receipts"
  ON public.receipts
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own receipts"
  ON public.receipts
  FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own receipts"
  ON public.receipts
  FOR DELETE
  USING (owner_id = auth.uid());

-- Trigger para updated_at
CREATE TRIGGER update_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_receipts_updated_at
  BEFORE UPDATE ON public.receipts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Criar índice para numeração de recibos por owner
CREATE INDEX idx_receipts_owner_number ON public.receipts(owner_id, receipt_number DESC);