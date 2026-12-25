CREATE TABLE public.promotion_announcements (id text PRIMARY KEY, enabled boolean NOT NULL DEFAULT false, title text NOT NULL DEFAULT '', image_url text NOT NULL DEFAULT '', destination text NOT NULL DEFAULT '', target_uid text NOT NULL DEFAULT '', target_user_id uuid, show_login boolean NOT NULL DEFAULT true, show_event boolean NOT NULL DEFAULT true, position integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX promotion_announcements_target_idx ON public.promotion_announcements(target_user_id,position);
GRANT SELECT ON public.promotion_announcements TO authenticated;
GRANT ALL ON public.promotion_announcements TO service_role;
ALTER TABLE public.promotion_announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_promotion_read ON public.promotion_announcements FOR SELECT TO authenticated USING (enabled AND (target_user_id IS NULL OR target_user_id=auth.uid()));
INSERT INTO public.promotion_announcements(id,enabled,title,image_url,destination) SELECT id,enabled,title,image_url,destination FROM public.promotion_message_settings;
CREATE FUNCTION public.save_promotion_announcements(items jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE item jsonb; target_id uuid; BEGIN
IF jsonb_typeof(items)<>'array' OR jsonb_array_length(items)>30 THEN RAISE EXCEPTION 'Maximum 30 announcements'; END IF;
FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
 target_id:=NULL;
 IF COALESCE(item->>'target_uid','')<>'' THEN SELECT user_id INTO target_id FROM public.app_accounts WHERE uid=item->>'target_uid'; IF target_id IS NULL THEN RAISE EXCEPTION 'Member UID not found'; END IF; END IF;
 INSERT INTO public.promotion_announcements(id,enabled,title,image_url,destination,target_uid,target_user_id,show_login,show_event,position) VALUES(item->>'id',(item->>'enabled')::boolean,item->>'title',item->>'image_url',item->>'destination',COALESCE(item->>'target_uid',''),target_id,(item->>'show_login')::boolean,(item->>'show_event')::boolean,(item->>'position')::integer)
 ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,title=excluded.title,image_url=excluded.image_url,destination=excluded.destination,target_uid=excluded.target_uid,target_user_id=excluded.target_user_id,show_login=excluded.show_login,show_event=excluded.show_event,position=excluded.position,updated_at=now();
END LOOP;
DELETE FROM public.promotion_announcements WHERE id NOT IN (SELECT value->>'id' FROM jsonb_array_elements(items));
END $$;
REVOKE ALL ON FUNCTION public.save_promotion_announcements(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_promotion_announcements(jsonb) TO service_role;
COMMENT ON TABLE public.promotion_message_settings IS 'DEPRECATED: retained original announcement; replaced by promotion_announcements';