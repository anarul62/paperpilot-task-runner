CREATE TABLE public.website_theme_settings (
 id text PRIMARY KEY CHECK (id = 'default'),
 theme jsonb NOT NULL DEFAULT '{}'::jsonb,
 version integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.website_theme_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.website_theme_settings TO service_role;
ALTER TABLE public.website_theme_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY read_public_website_theme ON public.website_theme_settings FOR SELECT TO anon, authenticated USING (id = 'default');
INSERT INTO public.website_theme_settings (id) VALUES ('default');