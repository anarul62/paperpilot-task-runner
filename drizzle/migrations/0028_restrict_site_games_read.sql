DROP POLICY IF EXISTS public_read ON public.site_games;
REVOKE ALL ON public.site_games FROM anon, authenticated;