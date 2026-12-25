DROP POLICY IF EXISTS "Members read VIP rules" ON public.vip_control;
REVOKE ALL ON public.vip_control FROM anon, authenticated;
GRANT ALL ON public.vip_control TO service_role;