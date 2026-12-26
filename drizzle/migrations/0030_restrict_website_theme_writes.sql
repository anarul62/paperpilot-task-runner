REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.website_theme_settings FROM anon, authenticated;
GRANT SELECT ON public.website_theme_settings TO anon, authenticated;