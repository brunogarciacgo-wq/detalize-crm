
-- 1. service_checklists table (templates)
CREATE TABLE IF NOT EXISTS public.service_checklists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  service_type TEXT NOT NULL,
  title TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.service_checklists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own checklists" ON public.service_checklists FOR SELECT USING (owner_id = auth.uid());
CREATE POLICY "Users can create own checklists" ON public.service_checklists FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Users can update own checklists" ON public.service_checklists FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Users can delete own checklists" ON public.service_checklists FOR DELETE USING (owner_id = auth.uid());

CREATE TRIGGER service_checklists_updated_at BEFORE UPDATE ON public.service_checklists FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. service_checklist_progress table (per appointment)
CREATE TABLE IF NOT EXISTS public.service_checklist_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  appointment_id UUID NOT NULL,
  checklist_id UUID NOT NULL,
  completed_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_by UUID,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (appointment_id, checklist_id)
);

ALTER TABLE public.service_checklist_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own progress" ON public.service_checklist_progress FOR SELECT USING (owner_id = auth.uid());
CREATE POLICY "Users can create own progress" ON public.service_checklist_progress FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Users can update own progress" ON public.service_checklist_progress FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "Users can delete own progress" ON public.service_checklist_progress FOR DELETE USING (owner_id = auth.uid());

CREATE TRIGGER service_checklist_progress_updated_at BEFORE UPDATE ON public.service_checklist_progress FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_progress_appointment ON public.service_checklist_progress(appointment_id);

-- 3. work_status column on appointments
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS work_status TEXT NOT NULL DEFAULT 'pending';

-- 4. Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_checklists;
ALTER PUBLICATION supabase_realtime ADD TABLE public.service_checklist_progress;
