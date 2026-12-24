ALTER TABLE public.reward_settings
 ADD COLUMN require_deposit boolean NOT NULL DEFAULT true,
 ADD COLUMN minimum_deposit numeric(14,2) NOT NULL DEFAULT 0 CHECK (minimum_deposit >= 0),
 ADD COLUMN minimum_referrals integer NOT NULL DEFAULT 0 CHECK (minimum_referrals BETWEEN 0 AND 100000),
 ADD COLUMN referral_minimum_deposit numeric(14,2) NOT NULL DEFAULT 0 CHECK (referral_minimum_deposit >= 0),
 ADD COLUMN require_depositor_referrals boolean NOT NULL DEFAULT false,
 ADD COLUMN minimum_turnover numeric(14,2) NOT NULL DEFAULT 0 CHECK (minimum_turnover >= 0),
 ADD COLUMN criteria_mode text NOT NULL DEFAULT 'all' CHECK (criteria_mode IN ('all','any')),
 ADD COLUMN bonus_turnover_multiplier numeric(8,2) NOT NULL DEFAULT 0 CHECK (bonus_turnover_multiplier BETWEEN 0 AND 1000);
CREATE TABLE public.turnover_settings (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 enabled boolean NOT NULL DEFAULT false,
 deposit_multiplier numeric(8,2) NOT NULL DEFAULT 0 CHECK (deposit_multiplier BETWEEN 0 AND 1000),
 withdrawal_lock boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.turnover_settings TO authenticated;
GRANT ALL ON public.turnover_settings TO service_role;
ALTER TABLE public.turnover_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read turnover rules" ON public.turnover_settings FOR SELECT TO authenticated USING (true);
INSERT INTO public.turnover_settings(id) VALUES(true);
CREATE TABLE public.turnover_contributions (
 category text PRIMARY KEY CHECK (length(category) BETWEEN 1 AND 80),
 percentage numeric(5,2) NOT NULL DEFAULT 0 CHECK (percentage BETWEEN 0 AND 100)
);
GRANT SELECT ON public.turnover_contributions TO authenticated;
GRANT ALL ON public.turnover_contributions TO service_role;
ALTER TABLE public.turnover_contributions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read game contributions" ON public.turnover_contributions FOR SELECT TO authenticated USING(true);
INSERT INTO public.turnover_contributions(category,percentage) VALUES ('slots',100),('live',0),('sports',100),('crash',100),('other',0);
CREATE TABLE public.turnover_obligations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 source_type text NOT NULL CHECK (source_type IN ('deposit','reward')),
 source_id uuid NOT NULL,
 principal numeric(14,2) NOT NULL CHECK (principal >= 0),
 multiplier numeric(8,2) NOT NULL CHECK (multiplier >= 0),
 required numeric(16,2) NOT NULL CHECK (required >= 0),
 completed numeric(16,2) NOT NULL DEFAULT 0 CHECK (completed >= 0 AND completed <= required),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(source_type,source_id)
);
CREATE INDEX turnover_obligations_user_idx ON public.turnover_obligations(user_id,created_at,id);
GRANT SELECT ON public.turnover_obligations TO authenticated;
GRANT ALL ON public.turnover_obligations TO service_role;
ALTER TABLE public.turnover_obligations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own obligations" ON public.turnover_obligations FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE TABLE public.verified_turnover_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 provider text NOT NULL CHECK(length(provider) BETWEEN 1 AND 80),
 event_id text NOT NULL CHECK(length(event_id) BETWEEN 1 AND 160),
 category text NOT NULL REFERENCES public.turnover_contributions(category),
 stake numeric(14,2) NOT NULL CHECK(stake > 0),
 contribution numeric(5,2) NOT NULL CHECK(contribution BETWEEN 0 AND 100),
 qualifying_amount numeric(16,2) NOT NULL CHECK(qualifying_amount >= 0),
 occurred_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,event_id)
);
CREATE INDEX verified_turnover_events_user_idx ON public.verified_turnover_events(user_id,occurred_at);
CREATE INDEX verified_turnover_events_category_idx ON public.verified_turnover_events(category);
GRANT SELECT ON public.verified_turnover_events TO authenticated;
GRANT SELECT,INSERT ON public.verified_turnover_events TO service_role;
ALTER TABLE public.verified_turnover_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own verified turnover" ON public.verified_turnover_events FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.reward_criteria_status(p_reward_type text,p_user_id uuid DEFAULT auth.uid()) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.reward_settings%ROWTYPE; a public.app_accounts%ROWTYPE; dep numeric:=0; refs integer:=0; wager numeric:=0; checks boolean[]:=ARRAY[]::boolean[]; eligible boolean; missing text[]:=ARRAY[]::text[];
BEGIN
 IF p_user_id IS NULL OR (p_user_id IS DISTINCT FROM auth.uid() AND current_setting('request.jwt.claim.role',true) IS DISTINCT FROM 'service_role') THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_reward_type;
 SELECT * INTO a FROM public.app_accounts WHERE user_id=p_user_id;
 IF s.reward_type IS NULL OR a.id IS NULL THEN RAISE EXCEPTION 'Reward or account unavailable'; END IF;
 SELECT COALESCE(SUM(CASE WHEN paid_money>0 THEN paid_money ELSE amount END),0) INTO dep FROM public.deposit_orders WHERE user_id=p_user_id AND credited AND status IN ('paid','success','completed');
 SELECT COUNT(*) INTO refs FROM public.app_accounts r WHERE r.referred_by=a.uid AND r.user_id IS NOT NULL AND r.user_id<>p_user_id AND NOT r.demo AND (NOT s.require_depositor_referrals OR EXISTS(SELECT 1 FROM public.deposit_orders d WHERE d.user_id=r.user_id AND d.credited AND d.status IN ('paid','success','completed') GROUP BY d.user_id HAVING SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>=s.referral_minimum_deposit));
 SELECT COALESCE(SUM(qualifying_amount),0) INTO wager FROM public.verified_turnover_events WHERE user_id=p_user_id;
 IF s.require_deposit OR s.minimum_deposit>0 OR s.eligibility='depositors' THEN
  checks:=array_append(checks,dep>0 AND dep>=s.minimum_deposit); IF NOT(dep>0 AND dep>=s.minimum_deposit) THEN missing:=array_append(missing,'deposit'); END IF;
 END IF;
 IF s.minimum_referrals>0 THEN checks:=array_append(checks,refs>=s.minimum_referrals); IF refs<s.minimum_referrals THEN missing:=array_append(missing,'referrals'); END IF; END IF;
 IF s.minimum_turnover>0 THEN checks:=array_append(checks,wager>=s.minimum_turnover); IF wager<s.minimum_turnover THEN missing:=array_append(missing,'turnover'); END IF; END IF;
 eligible:=CASE WHEN cardinality(checks)=0 THEN true WHEN s.criteria_mode='all' THEN NOT(false=ANY(checks)) ELSE true=ANY(checks) END;
 IF s.eligibility='wallet_linked' AND COALESCE(a.wallet,'')='' THEN eligible:=false; missing:=array_append(missing,'wallet'); END IF;
 RETURN jsonb_build_object('reward_type',p_reward_type,'eligible',eligible,'deposit',dep,'referrals',refs,'turnover',wager,'missing',missing,'mode',s.criteria_mode);
END $$;
REVOKE ALL ON FUNCTION public.reward_criteria_status(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reward_criteria_status(text,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.guard_reward_criteria() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE outcome jsonb;
BEGIN
 PERFORM 1 FROM public.reward_settings WHERE reward_type=NEW.reward_type FOR SHARE;
 outcome:=public.reward_criteria_status(NEW.reward_type,NEW.user_id);
 IF NOT (outcome->>'eligible')::boolean THEN RAISE EXCEPTION 'Reward criteria incomplete: %',outcome->'missing'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_reward_criteria() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER reward_claim_criteria_guard BEFORE INSERT ON public.reward_claims FOR EACH ROW EXECUTE FUNCTION public.guard_reward_criteria();
CREATE OR REPLACE FUNCTION public.capture_turnover_obligation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE cfg public.turnover_settings%ROWTYPE; mult numeric:=0; value numeric:=0; kind text;
BEGIN
 SELECT * INTO cfg FROM public.turnover_settings WHERE id=true;
 IF NOT cfg.enabled OR NEW.user_id IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='reward_claims' THEN
  IF NEW.status<>'completed' OR (TG_OP='UPDATE' AND OLD.status='completed') THEN RETURN NEW; END IF;
  SELECT bonus_turnover_multiplier INTO mult FROM public.reward_settings WHERE reward_type=NEW.reward_type;
  value:=NEW.reward_amount; kind:='reward';
 ELSE
  IF NOT NEW.credited OR NEW.status NOT IN ('paid','success','completed') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.credited AND OLD.status IN ('paid','success','completed') THEN RETURN NEW; END IF;
  mult:=cfg.deposit_multiplier; value:=CASE WHEN NEW.paid_money>0 THEN NEW.paid_money ELSE NEW.amount END; kind:='deposit';
 END IF;
 IF mult>0 AND value>0 THEN
  PERFORM 1 FROM public.app_accounts WHERE user_id=NEW.user_id FOR UPDATE;
  INSERT INTO public.turnover_obligations(user_id,source_type,source_id,principal,multiplier,required) VALUES(NEW.user_id,kind,NEW.id,value,mult,round(value*mult,2)) ON CONFLICT(source_type,source_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_turnover_obligation() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER reward_turnover_obligation AFTER INSERT OR UPDATE OF status ON public.reward_claims FOR EACH ROW EXECUTE FUNCTION public.capture_turnover_obligation();
CREATE TRIGGER deposit_turnover_obligation AFTER INSERT OR UPDATE OF credited,status ON public.deposit_orders FOR EACH ROW EXECUTE FUNCTION public.capture_turnover_obligation();
CREATE OR REPLACE FUNCTION public.apply_verified_turnover() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE available numeric; obligation record; applied numeric; rate numeric;
BEGIN
 IF NEW.occurred_at>now() THEN RAISE EXCEPTION 'Future turnover event rejected'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
 SELECT percentage INTO rate FROM public.turnover_contributions WHERE category=NEW.category;
 NEW.contribution:=rate; NEW.qualifying_amount:=round(NEW.stake*rate/100,2); available:=NEW.qualifying_amount;
 FOR obligation IN SELECT * FROM public.turnover_obligations WHERE user_id=NEW.user_id AND completed<required AND created_at<=NEW.occurred_at ORDER BY created_at,id FOR UPDATE LOOP
  EXIT WHEN available<=0;
  applied:=LEAST(available,obligation.required-obligation.completed);
  UPDATE public.turnover_obligations SET completed=completed+applied WHERE id=obligation.id;
  available:=available-applied;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.apply_verified_turnover() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER verified_turnover_apply BEFORE INSERT ON public.verified_turnover_events FOR EACH ROW EXECUTE FUNCTION public.apply_verified_turnover();
CREATE OR REPLACE FUNCTION public.turnover_user_summary() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('required',COALESCE(SUM(required),0),'completed',COALESCE(SUM(completed),0),'remaining',COALESCE(SUM(required-completed),0),'open_count',COUNT(*) FILTER(WHERE completed<required)) FROM public.turnover_obligations WHERE user_id=auth.uid()
$$;
REVOKE ALL ON FUNCTION public.turnover_user_summary() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.turnover_user_summary() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.guard_withdrawal_turnover() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE cfg public.turnover_settings%ROWTYPE;
BEGIN
 SELECT * INTO cfg FROM public.turnover_settings WHERE id=true;
 IF NOT cfg.enabled OR NOT cfg.withdrawal_lock THEN RETURN NEW; END IF;
 IF NEW.user_id IS NULL THEN RAISE EXCEPTION 'Verified withdrawal account required'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=NEW.user_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.turnover_obligations WHERE user_id=NEW.user_id AND completed<required) THEN RAISE EXCEPTION 'Turnover requirement incomplete'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_withdrawal_turnover() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER withdrawal_turnover_guard BEFORE INSERT ON public.withdrawal_requests FOR EACH ROW EXECUTE FUNCTION public.guard_withdrawal_turnover();