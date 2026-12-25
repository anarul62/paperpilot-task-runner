CREATE TABLE public.vip_control (id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT false, levels jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(levels)='array' AND jsonb_array_length(levels)<=50), version integer NOT NULL DEFAULT 0, updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.vip_control TO authenticated;
GRANT ALL ON public.vip_control TO service_role;
ALTER TABLE public.vip_control ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read VIP rules" ON public.vip_control FOR SELECT TO authenticated USING(true);
INSERT INTO public.vip_control(id) VALUES(true);
CREATE FUNCTION public.my_vip_totals() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT jsonb_build_object('deposit',COALESCE((SELECT SUM(CASE WHEN paid_money>0 THEN paid_money ELSE amount END) FROM public.deposit_orders WHERE user_id=(select auth.uid()) AND credited AND status IN ('paid','success','completed')),0),'bet',COALESCE((SELECT SUM(stake) FROM public.verified_turnover_events WHERE user_id=(select auth.uid())),0)); $$;
REVOKE ALL ON FUNCTION public.my_vip_totals() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_vip_totals() TO authenticated;