-- Tabela de configurações de ponto da empresa
CREATE TABLE public.time_tracking_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  
  -- Horários padrão
  default_entry_time TIME NOT NULL DEFAULT '08:00',
  default_lunch_start TIME NOT NULL DEFAULT '11:30',
  default_lunch_end TIME NOT NULL DEFAULT '13:30',
  default_exit_time TIME NOT NULL DEFAULT '18:00',
  lunch_duration_minutes INTEGER NOT NULL DEFAULT 120,
  tolerance_minutes INTEGER NOT NULL DEFAULT 10,
  
  -- GPS
  gps_enabled BOOLEAN NOT NULL DEFAULT false,
  gps_latitude DECIMAL(10, 8),
  gps_longitude DECIMAL(11, 8),
  gps_radius_meters INTEGER NOT NULL DEFAULT 50,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de configurações individuais do funcionário
CREATE TABLE public.employee_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  
  -- Horários customizados (se diferente do padrão)
  entry_time TIME NOT NULL DEFAULT '08:00',
  lunch_start TIME NOT NULL DEFAULT '11:30',
  lunch_end TIME NOT NULL DEFAULT '13:30',
  exit_time TIME NOT NULL DEFAULT '18:00',
  
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(user_id)
);

-- Tipo de registro de ponto
CREATE TYPE public.time_record_type AS ENUM ('entrada', 'saida_almoco', 'retorno_almoco', 'saida');

-- Status do registro
CREATE TYPE public.time_record_status AS ENUM ('normal', 'atraso', 'hora_extra', 'saida_antecipada', 'excedeu_almoco');

-- Tabela de registros de ponto
CREATE TABLE public.time_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  
  record_date DATE NOT NULL DEFAULT CURRENT_DATE,
  record_type time_record_type NOT NULL,
  record_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  status time_record_status NOT NULL DEFAULT 'normal',
  
  -- GPS
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  gps_valid BOOLEAN DEFAULT true,
  
  -- Cálculos automáticos
  minutes_late INTEGER DEFAULT 0,
  minutes_early INTEGER DEFAULT 0,
  minutes_overtime INTEGER DEFAULT 0,
  
  notes TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Impede duplicatas no mesmo dia
  UNIQUE(user_id, record_date, record_type)
);

-- Índices
CREATE INDEX idx_time_records_user_date ON public.time_records(user_id, record_date);
CREATE INDEX idx_time_records_date ON public.time_records(record_date);
CREATE INDEX idx_employee_schedules_user ON public.employee_schedules(user_id);

-- RLS para time_tracking_settings
ALTER TABLE public.time_tracking_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage time tracking settings"
ON public.time_tracking_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Funcionarios can view time tracking settings"
ON public.time_tracking_settings
FOR SELECT
USING (has_role(auth.uid(), 'funcionario'::app_role));

-- RLS para employee_schedules
ALTER TABLE public.employee_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage employee schedules"
ON public.employee_schedules
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Funcionarios can view own schedule"
ON public.employee_schedules
FOR SELECT
USING (user_id = auth.uid());

-- RLS para time_records
ALTER TABLE public.time_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all time records"
ON public.time_records
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Funcionarios can insert own time records"
ON public.time_records
FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Funcionarios can view own time records"
ON public.time_records
FOR SELECT
USING (user_id = auth.uid());

-- Triggers para updated_at
CREATE TRIGGER update_time_tracking_settings_updated_at
BEFORE UPDATE ON public.time_tracking_settings
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_employee_schedules_updated_at
BEFORE UPDATE ON public.employee_schedules
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_time_records_updated_at
BEFORE UPDATE ON public.time_records
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();