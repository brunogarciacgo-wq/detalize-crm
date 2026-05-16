-- Create expense_categories table
CREATE TABLE public.expense_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(owner_id, name)
);

-- Enable RLS
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own expense categories"
  ON public.expense_categories
  FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Users can create own expense categories"
  ON public.expense_categories
  FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can update own expense categories"
  ON public.expense_categories
  FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Users can delete own expense categories"
  ON public.expense_categories
  FOR DELETE
  USING (owner_id = auth.uid());

-- Create trigger for updated_at
CREATE TRIGGER update_expense_categories_updated_at
  BEFORE UPDATE ON public.expense_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Insert default categories for existing users
INSERT INTO public.expense_categories (owner_id, name)
SELECT DISTINCT owner_id, unnest(ARRAY['Funcionário', 'Aluguel', 'Energia', 'Água', 'Produtos', 'Manutenção', 'Outros'])
FROM public.expenses
ON CONFLICT (owner_id, name) DO NOTHING;