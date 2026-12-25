CREATE TABLE public.promotion_message_settings (id text PRIMARY KEY CHECK (id = 'default'), enabled boolean NOT NULL DEFAULT false, title text NOT NULL DEFAULT '', image_url text NOT NULL DEFAULT '', destination text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.promotion_message_settings TO authenticated;
GRANT ALL ON public.promotion_message_settings TO service_role;
ALTER TABLE public.promotion_message_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read promotion message" ON public.promotion_message_settings FOR SELECT TO authenticated USING (true);
INSERT INTO public.promotion_message_settings (id) VALUES ('default');