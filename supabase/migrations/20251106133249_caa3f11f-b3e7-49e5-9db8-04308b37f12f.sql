-- Permitir que usuários autenticados possam inserir serviços
CREATE POLICY "Authenticated users can insert services"
ON public.services
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Nota: A política para inserção de clientes já existe como "Anyone can create client during signup"
-- que permite INSERT com WITH CHECK (true)

-- Verificar se vehicle_id precisa ser nullable (já é nullable por padrão)
-- Caso necessário, descomentar a linha abaixo:
-- ALTER TABLE public.services ALTER COLUMN vehicle_id DROP NOT NULL;