CREATE OR REPLACE FUNCTION public.enforce_reward_download_once()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.task_type = 'app_download' THEN NEW.repeat_mode := 'once'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_reward_download_once() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_reward_download_once() TO service_role;
CREATE TRIGGER reward_download_task_once BEFORE INSERT OR UPDATE ON public.reward_custom_tasks FOR EACH ROW EXECUTE FUNCTION public.enforce_reward_download_once();