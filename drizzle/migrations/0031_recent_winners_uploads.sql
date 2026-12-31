CREATE TABLE public.recent_winners_settings (id text PRIMARY KEY CHECK(id='default'), payload jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(payload)='array' AND jsonb_array_length(payload)<=500), version integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.recent_winners_settings TO service_role;
ALTER TABLE public.recent_winners_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.recent_winners_settings(id) VALUES ('default');