-- Step 1: Add new enum values
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'profissional';
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'cliente_final';