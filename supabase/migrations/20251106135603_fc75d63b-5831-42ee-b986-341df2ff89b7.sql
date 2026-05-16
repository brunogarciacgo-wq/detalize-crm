-- Allow authenticated users to create appointments
CREATE POLICY "Authenticated users can create appointments"
ON appointments
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Ensure authenticated users can insert services (policy already exists but recreating to be sure)
DROP POLICY IF EXISTS "Authenticated users can insert services" ON services;
CREATE POLICY "Authenticated users can insert services"
ON services
FOR INSERT
TO authenticated
WITH CHECK (true);