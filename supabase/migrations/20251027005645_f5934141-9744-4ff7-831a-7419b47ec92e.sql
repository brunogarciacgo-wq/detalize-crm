-- Add WhatsApp notification tracking to appointments
ALTER TABLE appointments 
ADD COLUMN whatsapp_notification_sent BOOLEAN DEFAULT FALSE,
ADD COLUMN whatsapp_notification_sent_at TIMESTAMP WITH TIME ZONE;

-- Create system settings table for admin WhatsApp
CREATE TABLE system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_whatsapp TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Only authenticated users can view/edit settings
CREATE POLICY "Authenticated users can view settings"
  ON system_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert settings"
  ON system_settings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update settings"
  ON system_settings FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Create notification logs table
CREATE TABLE notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
  recipient_phone TEXT NOT NULL,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('client', 'admin')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  error_message TEXT,
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view and create logs
CREATE POLICY "Authenticated users can view logs"
  ON notification_logs FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create logs"
  ON notification_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Create index for faster queries
CREATE INDEX idx_appointments_notification_pending 
  ON appointments(appointment_date, appointment_time) 
  WHERE whatsapp_notification_sent = FALSE AND status = 'pending';

-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;