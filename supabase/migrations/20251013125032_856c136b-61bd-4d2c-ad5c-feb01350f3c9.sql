-- Create enum for vehicle types
CREATE TYPE public.vehicle_type AS ENUM ('SUV', 'Sedan', 'Hatch', 'Caminhonete', 'Outro');

-- Create enum for service types
CREATE TYPE public.service_type AS ENUM (
  'Lavagem Simples',
  'Lavagem Detalhada',
  'Descontaminação',
  'Polimento',
  'Cristalização',
  'Higienização Interna',
  'Outro'
);

-- Create enum for payment methods
CREATE TYPE public.payment_method AS ENUM ('Pix', 'Cartão', 'Dinheiro');

-- Create clients table
CREATE TABLE public.clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(name, phone)
);

-- Enable RLS on clients
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- Create services table
CREATE TABLE public.services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  service_date DATE NOT NULL DEFAULT CURRENT_DATE,
  vehicle_type public.vehicle_type NOT NULL,
  service_type public.service_type NOT NULL,
  value DECIMAL(10,2) NOT NULL,
  payment_method public.payment_method NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on services
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- RLS Policies for clients (accessible to everyone for now - can be restricted to authenticated users if needed)
CREATE POLICY "Anyone can view clients"
ON public.clients
FOR SELECT
USING (true);

CREATE POLICY "Anyone can create clients"
ON public.clients
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Anyone can update clients"
ON public.clients
FOR UPDATE
USING (true);

CREATE POLICY "Anyone can delete clients"
ON public.clients
FOR DELETE
USING (true);

-- RLS Policies for services
CREATE POLICY "Anyone can view services"
ON public.services
FOR SELECT
USING (true);

CREATE POLICY "Anyone can create services"
ON public.services
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Anyone can update services"
ON public.services
FOR UPDATE
USING (true);

CREATE POLICY "Anyone can delete services"
ON public.services
FOR DELETE
USING (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER set_updated_at_clients
BEFORE UPDATE ON public.clients
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_services
BEFORE UPDATE ON public.services
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();