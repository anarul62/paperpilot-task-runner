ALTER TABLE public.verified_turnover_events ADD COLUMN currency_code text NOT NULL DEFAULT 'BDT' CHECK(currency_code='BDT');
CREATE OR REPLACE FUNCTION public.guard_withdrawal_turnover() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE cfg public.turnover_settings%ROWTYPE;
BEGIN
 IF TG_OP='UPDATE' AND NEW.status NOT IN ('success','approved','processing') THEN RETURN NEW; END IF;
 SELECT * INTO cfg FROM public.turnover_settings WHERE id=true;
 IF NOT cfg.enabled OR NOT cfg.withdrawal_lock THEN RETURN NEW; END IF;
 IF NEW.user_id IS NULL THEN RAISE EXCEPTION 'Verified withdrawal account required'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=NEW.user_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.turnover_obligations WHERE user_id=NEW.user_id AND completed<required) THEN RAISE EXCEPTION 'Turnover requirement incomplete'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER withdrawal_turnover_release_guard BEFORE UPDATE OF status ON public.withdrawal_requests FOR EACH ROW EXECUTE FUNCTION public.guard_withdrawal_turnover();