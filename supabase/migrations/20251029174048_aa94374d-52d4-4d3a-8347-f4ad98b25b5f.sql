-- Allow public signup: anyone can insert a new client during registration
CREATE POLICY "Anyone can create client during signup"
ON public.clients
FOR INSERT
TO public
WITH CHECK (true);

-- Optional: Add policy to allow clients to update their own profile
CREATE POLICY "Clients can update own profile"
ON public.clients
FOR UPDATE
USING (phone = get_user_phone())
WITH CHECK (phone = get_user_phone());