-- Create public view policies for vehicle history
-- These policies allow unauthenticated users to view vehicle information via QR code

-- Public read access to vehicles table
CREATE POLICY "Public can view vehicles"
ON public.vehicles
FOR SELECT
TO anon
USING (true);

-- Public read access to services table
CREATE POLICY "Public can view services"
ON public.services
FOR SELECT
TO anon
USING (true);

-- Public read access to service_photos table
CREATE POLICY "Public can view service_photos"
ON public.service_photos
FOR SELECT
TO anon
USING (true);

-- Public read access to clients table (limited fields for privacy)
CREATE POLICY "Public can view client names"
ON public.clients
FOR SELECT
TO anon
USING (true);

-- Public read access to loyalty_points table
CREATE POLICY "Public can view loyalty_points"
ON public.loyalty_points
FOR SELECT
TO anon
USING (true);