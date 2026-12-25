-- Flexible extra rules and personal task channels; all financial changes remain server-verified.
ALTER TABLE public.reward_settings
  ADD COLUMN advanced_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN claim_repeat_mode text NOT NULL DEFAULT 'daily' CHECK (claim_repeat_mode IN ('daily','once')),
  ADD COLUMN personal_task_override boolean NOT NULL DEFAULT false;
ALTER TABLE public.reward_custom_tasks
  ADD COLUMN deposit_channel text NOT NULL DEFAULT '',
  ADD COLUMN game_provider text NOT NULL DEFAULT '';
ALTER TABLE public.reward_task_sessions
  ADD COLUMN deposit_channel text NOT NULL DEFAULT '',
  ADD COLUMN game_provider text NOT NULL DEFAULT '',
  ADD COLUMN rule_key text NOT NULL DEFAULT '';

ALTER TABLE public.reward_custom_tasks DROP CONSTRAINT IF EXISTS reward_custom_tasks_task_type_check;
ALTER TABLE public.reward_custom_tasks ADD CONSTRAINT reward_custom_tasks_task_type_check CHECK (task_type IN ('deposit','referral','turnover','bet','category_bet','provider_bet','rounds','login_streak','first_deposit','app_download','social','custom','free'));
ALTER TABLE public.reward_task_sessions DROP CONSTRAINT IF EXISTS reward_task_sessions_task_type_check;
ALTER TABLE public.reward_task_sessions ADD CONSTRAINT reward_task_sessions_task_type_check CHECK (task_type IN ('link','other','deposit','referral','turnover','bet','category_bet','provider_bet','rounds','login_streak','first_deposit','app_download','social','custom','free'));
ALTER TABLE public.reward_custom_tasks ADD CONSTRAINT reward_custom_tasks_provider_check CHECK (task_type <> 'provider_bet' OR game_provider <> '');

CREATE TABLE public.member_login_days (
  user_id uuid NOT NULL,
  login_day date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  PRIMARY KEY (user_id, login_day)
);
GRANT SELECT ON public.member_login_days TO authenticated;
GRANT ALL ON public.member_login_days TO service_role;
ALTER TABLE public.member_login_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own login days" ON public.member_login_days FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.record_member_login_day()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.app_accounts WHERE user_id=auth.uid()) THEN RAISE EXCEPTION 'Account not found'; END IF;
 INSERT INTO public.member_login_days(user_id) VALUES(auth.uid()) ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.record_member_login_day() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_member_login_day() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.reward_login_streak(p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer:=0; d date:=(now() AT TIME ZONE 'UTC')::date;
BEGIN
 WHILE EXISTS(SELECT 1 FROM public.member_login_days WHERE user_id=p_user AND login_day=d-n) LOOP n:=n+1; END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.reward_login_streak(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reward_login_streak(uuid) TO service_role;

-- Payment channel codes match the site's existing named methods; provider suffixes do not change the method.
CREATE OR REPLACE FUNCTION public.reward_deposit_matches(p_label text,p_channel text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
 SELECT p_channel='' OR regexp_replace(lower(split_part(p_label,' · ',1)),'[^a-z0-9]','','g') =
 CASE p_channel WHEN 'sm-bkash' THEN 'sendmoneybkash' WHEN 'sm-nagad' THEN 'sendmoneynagad' ELSE regexp_replace(lower(p_channel),'[^a-z0-9]','','g') END
$$;
REVOKE ALL ON FUNCTION public.reward_deposit_matches(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reward_deposit_matches(text,text) TO service_role;

-- One immutable counting source: verified orders/events or a server-recorded member action.
CREATE OR REPLACE FUNCTION public.advanced_reward_progress(p_type text,p_user uuid,p_since timestamptz,p_target numeric,p_category text DEFAULT '',p_provider text DEFAULT '',p_channel text DEFAULT '')
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v numeric:=0;
BEGIN
 CASE p_type
 WHEN 'category_bet' THEN
  SELECT COALESCE(sum(stake),0) INTO v FROM public.verified_turnover_events WHERE user_id=p_user AND category=p_category AND created_at>=p_since;
 WHEN 'provider_bet' THEN
  SELECT COALESCE(sum(stake),0) INTO v FROM public.verified_turnover_events WHERE user_id=p_user AND provider=p_provider AND created_at>=p_since;
 WHEN 'rounds' THEN
  SELECT count(*) INTO v FROM public.verified_turnover_events WHERE user_id=p_user AND created_at>=p_since AND (p_category='' OR category=p_category) AND (p_provider='' OR provider=p_provider);
 WHEN 'login_streak' THEN v:=public.reward_login_streak(p_user);
 WHEN 'first_deposit' THEN
  SELECT CASE WHEN created_at>=p_since AND public.reward_deposit_matches(method_label,p_channel) THEN CASE WHEN paid_money>0 THEN paid_money ELSE amount END ELSE 0 END INTO v FROM public.deposit_orders WHERE user_id=p_user AND credited AND status IN ('paid','success','completed') ORDER BY created_at,id LIMIT 1;
 WHEN 'free' THEN v:=p_target;
 ELSE v:=0;
 END CASE;
 RETURN COALESCE(v,0);
END $$;
REVOKE ALL ON FUNCTION public.advanced_reward_progress(text,uuid,timestamptz,numeric,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.advanced_reward_progress(text,uuid,timestamptz,numeric,text,text,text) TO service_role;

-- Manual extra rules never treat an outbound link click as completion.
CREATE OR REPLACE FUNCTION public.request_reward_rule_review(p_reward_type text,p_rule_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.reward_settings%ROWTYPE; r jsonb; t public.reward_task_sessions%ROWTYPE; since timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_reward_type;
 IF NOT FOUND OR NOT s.enabled THEN RAISE EXCEPTION 'Reward is disabled'; END IF;
 SELECT value INTO r FROM jsonb_array_elements(s.advanced_rules) WHERE value->>'key'=p_rule_key;
 IF r IS NULL OR r->>'type' NOT IN ('social','custom') THEN RAISE EXCEPTION 'Manual rule not found'; END IF;
 since:=CASE WHEN s.criteria_period='daily' THEN date_trunc('day',now()) ELSE '-infinity'::timestamptz END;
 SELECT * INTO t FROM public.reward_task_sessions WHERE user_id=auth.uid() AND reward_type=p_reward_type AND rule_key=p_rule_key AND created_at>=since AND status IN ('pending','verified') AND expires_at>now() ORDER BY created_at DESC LIMIT 1;
 IF FOUND THEN RETURN to_jsonb(t); END IF;
 INSERT INTO public.reward_task_sessions(user_id,reward_type,task_type,rule_key,target_value,status,verification_method,submitted_at,expires_at)
 VALUES(auth.uid(),p_reward_type,r->>'type',p_rule_key,1,'pending','manual_review',now(),CASE WHEN s.criteria_period='daily' THEN date_trunc('day',now())+interval '1 day' ELSE now()+make_interval(mins=>s.task_expiry_minutes) END) RETURNING * INTO t;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(auth.uid()::text,'reward_rule_review_requested',p_reward_type,jsonb_build_object('session_id',t.id,'rule_key',p_rule_key));
 RETURN to_jsonb(t);
END $$;
REVOKE ALL ON FUNCTION public.request_reward_rule_review(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_reward_rule_review(text,text) TO authenticated,service_role;


CREATE OR REPLACE FUNCTION public.reward_criteria_status(p_reward_type text, p_user_id uuid DEFAULT auth.uid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.reward_settings%ROWTYPE; a public.app_accounts%ROWTYPE; dep numeric:=0; refs integer:=0; wager numeric:=0; bet numeric:=0; app boolean:=false; personal boolean:=false;
 since timestamptz; checks boolean[]:=ARRAY[]::boolean[]; eligible boolean; missing text[]:=ARRAY[]::text[]; reqs jsonb:='[]'::jsonb; ok boolean; r jsonb; progress numeric;
BEGIN
 IF p_user_id IS NULL OR (p_user_id IS DISTINCT FROM auth.uid() AND auth.role() IS DISTINCT FROM 'service_role') THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_reward_type;
 SELECT * INTO a FROM public.app_accounts WHERE user_id=p_user_id;
 IF s.reward_type IS NULL OR a.id IS NULL THEN RAISE EXCEPTION 'Reward or account unavailable'; END IF;
 -- Daily rules restart with the daily claim limit; lifetime rules count every verified record.
 since:=CASE WHEN s.criteria_period='daily' THEN date_trunc('day',now()) ELSE '-infinity'::timestamptz END;
 SELECT COALESCE(SUM(CASE WHEN paid_money>0 THEN paid_money ELSE amount END),0) INTO dep FROM public.deposit_orders WHERE user_id=p_user_id AND credited AND status IN ('paid','success','completed') AND created_at>=since;
 SELECT COUNT(*) INTO refs FROM public.app_accounts r WHERE r.referred_by=a.uid AND r.user_id IS NOT NULL AND r.user_id<>p_user_id AND NOT r.demo AND r.created_at>=since AND (NOT s.require_depositor_referrals OR EXISTS(SELECT 1 FROM public.deposit_orders d WHERE d.user_id=r.user_id AND d.credited AND d.status IN ('paid','success','completed') AND d.created_at>=since GROUP BY d.user_id HAVING SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>0 AND SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>=s.referral_minimum_deposit));
 SELECT COALESCE(SUM(qualifying_amount),0),COALESCE(SUM(stake),0) INTO wager,bet FROM public.verified_turnover_events WHERE user_id=p_user_id AND created_at>=since;
 -- The app download is recorded once per member and never resets.
 app:=EXISTS(SELECT 1 FROM public.member_app_downloads WHERE user_id=p_user_id);
 personal:=EXISTS(SELECT 1 FROM public.reward_custom_tasks WHERE user_id=p_user_id AND reward_type=p_reward_type AND enabled AND (expires_at IS NULL OR expires_at>now()));
 IF s.require_deposit OR s.minimum_deposit>0 OR s.eligibility='depositors' THEN
  ok:=dep>0 AND dep>=s.minimum_deposit; checks:=array_append(checks,ok); IF NOT ok THEN missing:=array_append(missing,'deposit'); END IF;
  reqs:=reqs||jsonb_build_object('key','deposit','done',ok,'target',CASE WHEN s.minimum_deposit>0 THEN s.minimum_deposit ELSE 1 END,'progress',CASE WHEN s.minimum_deposit>0 THEN LEAST(dep,s.minimum_deposit) WHEN dep>0 THEN 1 ELSE 0 END,'amount',s.minimum_deposit);
 END IF;
 IF s.require_app_download THEN
  checks:=array_append(checks,app); IF NOT app THEN missing:=array_append(missing,'app_download'); END IF;
  reqs:=reqs||jsonb_build_object('key','app_download','done',app,'target',1,'progress',CASE WHEN app THEN 1 ELSE 0 END,'amount',0);
 END IF;
 IF s.minimum_referrals>0 THEN
  ok:=refs>=s.minimum_referrals; checks:=array_append(checks,ok); IF NOT ok THEN missing:=array_append(missing,'referrals'); END IF;
  reqs:=reqs||jsonb_build_object('key',CASE WHEN s.require_depositor_referrals THEN 'valid_referrals' ELSE 'referrals' END,'done',ok,'target',s.minimum_referrals,'progress',LEAST(refs,s.minimum_referrals),'amount',CASE WHEN s.require_depositor_referrals THEN s.referral_minimum_deposit ELSE 0 END);
 END IF;
 IF s.minimum_turnover>0 THEN
  ok:=wager>=s.minimum_turnover; checks:=array_append(checks,ok); IF NOT ok THEN missing:=array_append(missing,'turnover'); END IF;
  reqs:=reqs||jsonb_build_object('key','turnover','done',ok,'target',s.minimum_turnover,'progress',LEAST(wager,s.minimum_turnover),'amount',s.minimum_turnover);
 END IF;
 IF s.minimum_bet>0 THEN
  ok:=bet>=s.minimum_bet; checks:=array_append(checks,ok); IF NOT ok THEN missing:=array_append(missing,'bet'); END IF;
  reqs:=reqs||jsonb_build_object('key','bet','done',ok,'target',s.minimum_bet,'progress',LEAST(bet,s.minimum_bet),'amount',s.minimum_bet);
 END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(s.advanced_rules) LOOP
  IF r->>'type' IN ('social','custom') THEN
   ok:=EXISTS(SELECT 1 FROM public.reward_task_sessions WHERE user_id=p_user_id AND reward_type=p_reward_type AND rule_key=r->>'key' AND status='verified' AND created_at>=since AND expires_at>now());
   progress:=CASE WHEN ok THEN 1 ELSE 0 END;
  ELSE
   progress:=public.advanced_reward_progress(r->>'type',p_user_id,since,(r->>'target')::numeric,COALESCE(r->>'category',''),COALESCE(r->>'provider',''),COALESCE(r->>'deposit_channel',''));
   ok:=progress>=(r->>'target')::numeric;
  END IF;
  checks:=array_append(checks,ok); IF NOT ok THEN missing:=array_append(missing,'advanced'); END IF;
  reqs:=reqs||jsonb_build_object('key',r->>'type','rule_key',r->>'key','title',r->>'title','url',r->>'url','done',ok,'target',(r->>'target')::numeric,'progress',LEAST(progress,(r->>'target')::numeric),'amount',0);
 END LOOP;
 eligible:=CASE WHEN cardinality(checks)=0 THEN true WHEN s.criteria_mode='all' THEN NOT(false=ANY(checks)) ELSE true=ANY(checks) END;
 IF s.eligibility='wallet_linked' THEN
  ok:=COALESCE(a.wallet,'')<>''; IF NOT ok THEN eligible:=false; missing:=array_append(missing,'wallet'); END IF;
  reqs:=reqs||jsonb_build_object('key','wallet','done',ok,'target',1,'progress',CASE WHEN ok THEN 1 ELSE 0 END,'amount',0);
 END IF;
 RETURN jsonb_build_object('reward_type',p_reward_type,'eligible',eligible,'deposit',dep,'referrals',refs,'turnover',wager,'bet',bet,'app_download',app,'missing',missing,'mode',s.criteria_mode,'period',s.criteria_period,'personal_task',personal,'requirements',reqs);
END $function$;

CREATE OR REPLACE FUNCTION public.guard_reward_criteria()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE outcome jsonb;
BEGIN
 PERFORM 1 FROM public.reward_settings WHERE reward_type=NEW.reward_type FOR SHARE;
 -- A verified personal (UID) task is the member's own condition and replaces the general rules for that claim.
 IF (SELECT personal_task_override FROM public.reward_settings WHERE reward_type=NEW.reward_type) AND NEW.task_session_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.reward_task_sessions t WHERE t.id=NEW.task_session_id AND t.user_id=NEW.user_id AND t.reward_type=NEW.reward_type AND t.custom_task_id IS NOT NULL AND t.status='verified') THEN RETURN NEW; END IF;
 outcome:=public.reward_criteria_status(NEW.reward_type,NEW.user_id);
 IF NOT (outcome->>'eligible')::boolean THEN RAISE EXCEPTION 'Reward criteria incomplete: %',outcome->'missing'; END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.claim_reward(p_reward_type text, p_request_id uuid, p_task_session_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_account public.app_accounts%ROWTYPE;
  v_settings public.reward_settings%ROWTYPE;
  v_task public.reward_task_sessions%ROWTYPE;
  v_claim public.reward_claims%ROWTYPE;
  v_existing public.reward_claims%ROWTYPE;
  v_required_custom uuid;
  v_amount numeric(14,2) := 0;
  v_after numeric(14,2);
  v_last_claim timestamptz;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_account FROM public.app_accounts WHERE user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
  IF v_account.demo THEN RAISE EXCEPTION 'Demo balances cannot receive real rewards'; END IF;
  SELECT * INTO v_existing FROM public.reward_claims WHERE user_id = v_user AND request_id = p_request_id;
  IF FOUND THEN RETURN to_jsonb(v_existing) || jsonb_build_object('duplicate', true); END IF;
  SELECT * INTO v_settings FROM public.reward_settings WHERE reward_type = p_reward_type;
  IF NOT FOUND OR NOT v_settings.enabled THEN RAISE EXCEPTION 'Reward is disabled'; END IF;
  IF v_settings.expires_at IS NOT NULL AND v_settings.expires_at <= now() THEN RAISE EXCEPTION 'Reward has expired'; END IF;
   IF v_settings.claim_repeat_mode='once' AND EXISTS(SELECT 1 FROM public.reward_claims WHERE user_id=v_user AND reward_type=p_reward_type AND status='completed') THEN RAISE EXCEPTION 'One-time reward already claimed'; END IF;
  IF (SELECT COUNT(*) FROM public.reward_claims WHERE user_id = v_user AND reward_type = p_reward_type AND status = 'completed' AND created_at >= date_trunc('day', now())) >= v_settings.daily_claim_limit THEN
    RAISE EXCEPTION 'Daily claim limit reached';
  END IF;
  SELECT MAX(created_at) INTO v_last_claim FROM public.reward_claims WHERE user_id = v_user AND reward_type = p_reward_type;
  IF v_last_claim IS NOT NULL AND v_last_claim + make_interval(secs => v_settings.cooldown_seconds) > now() THEN RAISE EXCEPTION 'Cooldown is active'; END IF;
  IF v_settings.eligibility = 'depositors' AND NOT EXISTS (SELECT 1 FROM public.deposit_orders WHERE user_id = v_user AND credited = true AND status IN ('paid', 'success', 'completed')) THEN
    RAISE EXCEPTION 'A verified deposit is required';
  END IF;
  IF v_settings.eligibility = 'wallet_linked' AND v_account.wallet = '' THEN RAISE EXCEPTION 'Link a withdrawal wallet first'; END IF;

  SELECT id INTO v_required_custom FROM public.reward_custom_tasks
    WHERE user_id = v_user AND reward_type = p_reward_type AND enabled = true AND (expires_at IS NULL OR expires_at > now());
  IF v_required_custom IS NOT NULL THEN
    IF p_task_session_id IS NULL THEN RAISE EXCEPTION 'Verified extra task required'; END IF;
    SELECT * INTO v_task FROM public.reward_task_sessions
      WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type AND custom_task_id = v_required_custom FOR UPDATE;
    IF NOT FOUND OR v_task.status <> 'verified' THEN RAISE EXCEPTION 'Verified extra task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  ELSIF v_settings.task_required THEN
    IF p_task_session_id IS NULL THEN RAISE EXCEPTION 'Verified task required'; END IF;
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type FOR UPDATE;
    IF NOT FOUND OR v_task.status <> 'verified' OR v_task.rule_key<>'' THEN RAISE EXCEPTION 'Verified task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  ELSIF p_task_session_id IS NOT NULL THEN
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type AND status = 'verified' FOR UPDATE;
    IF NOT FOUND OR v_task.rule_key<>'' THEN RAISE EXCEPTION 'Verified task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  END IF;

  INSERT INTO public.reward_claims (transaction_id, request_id, task_session_id, user_id, user_uid, username, reward_type, before_balance, after_balance)
    VALUES ('RWD-' || LPAD(nextval('public.reward_transaction_seq')::text, 8, '0'), p_request_id, p_task_session_id, v_user, v_account.uid, v_account.nickname, p_reward_type, v_account.balance, v_account.balance)
    RETURNING * INTO v_claim;
  IF v_task.custom_task_id IS NOT NULL THEN
    v_amount := v_task.fixed_reward;
  ELSIF random() * 100 <= v_settings.winning_probability THEN
    IF v_settings.individual_reward > 0 THEN v_amount := v_settings.individual_reward;
    ELSE v_amount := round((v_settings.min_reward + random() * (v_settings.max_reward - v_settings.min_reward))::numeric, 2); END IF;
  END IF;
  UPDATE public.app_accounts SET balance = balance + v_amount, updated_at = now() WHERE user_id = v_user RETURNING balance INTO v_after;
  UPDATE public.reward_claims SET reward_amount = v_amount, after_balance = v_after, status = 'completed', completed_at = now() WHERE id = v_claim.id RETURNING * INTO v_claim;
  IF v_task.id IS NOT NULL THEN UPDATE public.reward_task_sessions SET status = 'used' WHERE id = v_task.id; END IF;
  IF v_task.custom_task_id IS NOT NULL THEN
    UPDATE public.reward_custom_tasks SET enabled = false, updated_at = now() WHERE id = v_task.custom_task_id AND repeat_mode = 'once';
  END IF;
  INSERT INTO public.reward_audit_log (actor, action, reward_type, details) VALUES (v_user::text, 'reward_claimed', p_reward_type, jsonb_build_object('claim_id', v_claim.id, 'transaction_id', v_claim.transaction_id, 'amount', v_amount, 'custom_task_id', v_task.custom_task_id));
  RETURN to_jsonb(v_claim) || jsonb_build_object('duplicate', false);
END;
$function$;

CREATE OR REPLACE FUNCTION public.start_reward_task(p_reward_type text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_settings public.reward_settings%ROWTYPE;
  v_custom public.reward_custom_tasks%ROWTYPE;
  v_session public.reward_task_sessions%ROWTYPE;
  v_expiry timestamptz;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_settings FROM public.reward_settings WHERE reward_type = p_reward_type;
  IF NOT FOUND OR NOT v_settings.enabled THEN RAISE EXCEPTION 'Reward task is not available'; END IF;
  IF v_settings.expires_at IS NOT NULL AND v_settings.expires_at <= now() THEN RAISE EXCEPTION 'Reward has expired'; END IF;

  SELECT * INTO v_custom FROM public.reward_custom_tasks
    WHERE user_id = v_user AND reward_type = p_reward_type AND enabled = true
      AND (expires_at IS NULL OR expires_at > now());
  PERFORM 1 FROM public.app_accounts WHERE user_id=v_user FOR UPDATE;
  IF v_custom.id IS NOT NULL THEN
    IF v_custom.repeat_mode='once' AND EXISTS(SELECT 1 FROM public.reward_claims c JOIN public.reward_task_sessions t ON t.id=c.task_session_id WHERE t.custom_task_id=v_custom.id AND c.status='completed') THEN RAISE EXCEPTION 'One-time task already claimed'; END IF;
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND custom_task_id = v_custom.id AND status IN ('started', 'pending', 'verified') AND expires_at>now() AND (v_custom.repeat_mode<>'daily' OR created_at>=date_trunc('day',now()))
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
    UPDATE public.reward_task_sessions SET status = 'expired'
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified');
  ELSE
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified') AND custom_task_id IS NULL AND rule_key='' AND expires_at>now()
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
  END IF;

  IF (SELECT COUNT(*) FROM public.reward_task_sessions WHERE user_id = v_user AND reward_type = p_reward_type AND created_at >= date_trunc('day', now())) >= v_settings.daily_task_limit THEN
    RAISE EXCEPTION 'Daily task limit reached';
  END IF;
  v_expiry := now() + make_interval(mins => v_settings.task_expiry_minutes);
  IF v_settings.expires_at IS NOT NULL THEN v_expiry := LEAST(v_expiry, v_settings.expires_at); END IF;

  IF v_custom.id IS NOT NULL THEN
    IF v_custom.repeat_mode='daily' THEN v_expiry:=LEAST(v_expiry,date_trunc('day',now())+interval '1 day'); END IF;
    IF v_custom.expires_at IS NOT NULL THEN v_expiry := LEAST(v_expiry, v_custom.expires_at); END IF;
    INSERT INTO public.reward_task_sessions (
      user_id, reward_type, verification_method, expires_at, custom_task_id, task_type,
      target_value, fixed_reward, referral_requirement, referral_min_deposit, game_category, deposit_channel, game_provider,
      status, verified_at, verified_by, progress
    ) VALUES (
      v_user, p_reward_type, CASE WHEN v_custom.task_type IN ('custom','social') THEN 'manual_review' ELSE 'automatic' END,
      v_expiry, v_custom.id, v_custom.task_type,
      v_custom.target_value, v_custom.reward_amount, v_custom.referral_requirement, v_custom.referral_min_deposit, v_custom.game_category, v_custom.deposit_channel, v_custom.game_provider,
      CASE WHEN v_custom.task_type = 'free' THEN 'verified' ELSE 'started' END,
      CASE WHEN v_custom.task_type = 'free' THEN now() END,
      CASE WHEN v_custom.task_type = 'free' THEN 'free_task' ELSE '' END,
      CASE WHEN v_custom.task_type = 'free' THEN v_custom.target_value ELSE 0 END
    ) RETURNING * INTO v_session;
    RETURN to_jsonb(v_session);
  END IF;

  IF NOT v_settings.task_enabled OR NOT v_settings.task_required THEN RAISE EXCEPTION 'Reward task is not available'; END IF;
  INSERT INTO public.reward_task_sessions (user_id, reward_type, verification_method, expires_at, task_type)
    VALUES (v_user, p_reward_type, v_settings.verification_method, v_expiry, v_settings.task_type) RETURNING * INTO v_session;
  RETURN to_jsonb(v_session);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_reward_task(p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_session public.reward_task_sessions%ROWTYPE;
  v_account public.app_accounts%ROWTYPE;
  v_progress numeric(14,2) := 0;
  v_verified boolean := false;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_session FROM public.reward_task_sessions WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Task session not found'; END IF;
  IF v_session.status IN ('verified', 'used') THEN RETURN jsonb_build_object('verified', v_session.status = 'verified', 'status', v_session.status, 'progress', v_session.progress, 'target', v_session.target_value); END IF;
  IF v_session.status NOT IN ('started', 'pending') THEN RAISE EXCEPTION 'Task session is not active'; END IF;
  IF v_session.expires_at <= now() THEN
    UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_session.id;
    RAISE EXCEPTION 'Task session has expired';
  END IF;
  SELECT * INTO v_account FROM public.app_accounts WHERE user_id = v_user;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;

  IF v_session.custom_task_id IS NOT NULL THEN
    IF v_session.task_type IN ('custom','social') THEN
      UPDATE public.reward_task_sessions SET status = 'pending', submitted_at = now() WHERE id = v_session.id;
      RETURN jsonb_build_object('verified', false, 'status', 'pending', 'progress', 0, 'target', v_session.target_value, 'message', 'Task submitted for administrator review');
    END IF;
    IF v_session.task_type = 'deposit' THEN
      SELECT COALESCE(SUM(CASE WHEN paid_money > 0 THEN paid_money ELSE amount END), 0) INTO v_progress FROM public.deposit_orders
        WHERE user_id = v_user
          AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at AND public.reward_deposit_matches(method_label,v_session.deposit_channel);
    ELSIF v_session.task_type = 'referral' THEN
      SELECT COUNT(*) INTO v_progress FROM public.app_accounts r
        WHERE r.referred_by = v_account.uid AND r.user_id IS NOT NULL AND r.user_id <> v_user AND NOT r.demo AND r.created_at >= v_session.created_at
          AND (v_session.referral_requirement = 'signup' OR (
            SELECT COALESCE(SUM(CASE WHEN o.paid_money > 0 THEN o.paid_money ELSE o.amount END), 0) FROM public.deposit_orders o
              WHERE o.user_id = r.user_id
                AND o.credited = true AND o.status IN ('paid', 'success', 'completed') AND o.created_at >= v_session.created_at
          ) >= v_session.referral_min_deposit);
    ELSIF v_session.task_type = 'turnover' THEN
      SELECT COALESCE(SUM(qualifying_amount), 0) INTO v_progress FROM public.verified_turnover_events
        WHERE user_id = v_user AND created_at >= v_session.created_at;
    ELSIF v_session.task_type = 'bet' THEN
      SELECT COALESCE(SUM(stake), 0) INTO v_progress FROM public.verified_turnover_events
        WHERE user_id = v_user AND created_at >= v_session.created_at;
    ELSIF v_session.task_type = 'category_bet' THEN
      SELECT COALESCE(SUM(stake), 0) INTO v_progress FROM public.verified_turnover_events
        WHERE user_id = v_user AND category = v_session.game_category AND created_at >= v_session.created_at;
    ELSIF v_session.task_type IN ('provider_bet','rounds','login_streak','first_deposit') THEN
      v_progress:=public.advanced_reward_progress(v_session.task_type,v_user,v_session.created_at,v_session.target_value,v_session.game_category,v_session.game_provider,v_session.deposit_channel);
    ELSIF v_session.task_type = 'app_download' THEN
      SELECT COUNT(*) INTO v_progress FROM public.member_app_downloads WHERE user_id = v_user;
    ELSIF v_session.task_type = 'free' THEN
      v_progress := v_session.target_value;
    ELSE
      RAISE EXCEPTION 'Unknown extra task type';
    END IF;
    UPDATE public.reward_task_sessions SET progress = LEAST(v_progress, target_value), submitted_at = now() WHERE id = v_session.id;
    IF v_progress >= v_session.target_value THEN
      UPDATE public.reward_task_sessions SET status = 'verified', verified_at = now(), verified_by = 'automatic_' || v_session.task_type WHERE id = v_session.id;
      INSERT INTO public.reward_audit_log (actor, action, reward_type, details)
        VALUES (v_user::text, 'reward_task_auto_verified', v_session.reward_type, jsonb_build_object('session_id', v_session.id, 'task_type', v_session.task_type, 'progress', v_progress));
      RETURN jsonb_build_object('verified', true, 'status', 'verified', 'progress', LEAST(v_progress, v_session.target_value), 'target', v_session.target_value, 'message', 'Task verified');
    END IF;
    RETURN jsonb_build_object('verified', false, 'status', 'started', 'progress', LEAST(v_progress, v_session.target_value), 'target', v_session.target_value, 'message', 'Task requirement is not complete');
  END IF;

  IF v_session.verification_method = 'manual_review' THEN
    UPDATE public.reward_task_sessions SET status = 'pending', submitted_at = now() WHERE id = v_session.id;
    RETURN jsonb_build_object('verified', false, 'status', 'pending', 'message', 'Task submitted for administrator review');
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.deposit_orders
    WHERE user_id = v_user
      AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at
  ) INTO v_verified;
  IF v_verified THEN
    UPDATE public.reward_task_sessions SET status = 'verified', verified_at = now(), verified_by = 'verified_deposit', progress = 1, target_value = 1 WHERE id = v_session.id;
    RETURN jsonb_build_object('verified', true, 'status', 'verified', 'progress', 1, 'target', 1, 'message', 'Deposit verified');
  END IF;
  RETURN jsonb_build_object('verified', false, 'status', 'started', 'message', 'No completed deposit was found after this task started');
END;
$function$;

CREATE OR REPLACE FUNCTION public.save_reward_control(p_settings jsonb, p_actor text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.reward_settings%ROWTYPE; BEGIN
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_settings->>'reward_type' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reward settings unavailable'; END IF;
 s:=jsonb_populate_record(s,p_settings);
 UPDATE public.reward_settings SET enabled=s.enabled,min_reward=s.min_reward,max_reward=s.max_reward,individual_reward=s.individual_reward,winning_probability=s.winning_probability,daily_claim_limit=s.daily_claim_limit,eligibility=s.eligibility,cooldown_seconds=s.cooldown_seconds,expires_at=s.expires_at,animation_enabled=s.animation_enabled,task_required=s.task_required,task_title=s.task_title,task_description=s.task_description,task_instructions=s.task_instructions,task_url=s.task_url,task_type=s.task_type,verification_method=s.verification_method,task_enabled=s.task_enabled,task_expiry_minutes=s.task_expiry_minutes,daily_task_limit=s.daily_task_limit,egg_count=s.egg_count,require_deposit=s.require_deposit,minimum_deposit=s.minimum_deposit,minimum_referrals=s.minimum_referrals,referral_minimum_deposit=s.referral_minimum_deposit,require_depositor_referrals=s.require_depositor_referrals,minimum_turnover=s.minimum_turnover,criteria_mode=s.criteria_mode,bonus_turnover_multiplier=s.bonus_turnover_multiplier,criteria_period=s.criteria_period,require_app_download=s.require_app_download,minimum_bet=s.minimum_bet,advanced_rules=s.advanced_rules,claim_repeat_mode=s.claim_repeat_mode,personal_task_override=s.personal_task_override,updated_at=now() WHERE reward_type=s.reward_type RETURNING * INTO s;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_settings_updated',s.reward_type,jsonb_build_object('settings',to_jsonb(s)));
 RETURN to_jsonb(s);
END $function$;

-- Return 8- and 9-digit sequence values without lpad truncating them at seven characters.
CREATE OR REPLACE FUNCTION public.next_member_uid()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v text;
BEGIN
 LOOP
  v:=nextval('public.app_account_uid_seq')::text;
  IF length(v)>9 THEN RAISE EXCEPTION 'Member UID sequence is full'; END IF;
  EXIT WHEN NOT EXISTS(SELECT 1 FROM public.app_accounts WHERE uid=v);
 END LOOP;
 RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.validate_advanced_reward_rules()
RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE r jsonb; keys text[]:=ARRAY[]::text[];
BEGIN
 IF jsonb_typeof(NEW.advanced_rules) IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.advanced_rules)>16 THEN RAISE EXCEPTION 'Invalid advanced rules'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(NEW.advanced_rules) LOOP
  IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->>'type' IS NULL OR r->>'type' NOT IN ('category_bet','provider_bet','rounds','login_streak','first_deposit','social','custom','free') OR COALESCE(r->>'key','') !~ '^[a-z0-9_-]{1,80}$' OR COALESCE((r->>'target')::numeric,0)<=0 OR (r->>'target')::numeric>1000000 THEN RAISE EXCEPTION 'Invalid advanced rule'; END IF;
  IF r->>'key'=ANY(keys) THEN RAISE EXCEPTION 'Duplicate advanced rule'; END IF;
  keys:=array_append(keys,r->>'key');
  IF r->>'type'='category_bet' AND COALESCE(r->>'category','')='' THEN RAISE EXCEPTION 'Choose a game category'; END IF;
  IF r->>'type'='provider_bet' AND COALESCE(r->>'provider','')='' THEN RAISE EXCEPTION 'Choose a provider'; END IF;
  IF COALESCE(r->>'url','')<>'' AND r->>'url' !~ '^https://' THEN RAISE EXCEPTION 'Task links must use HTTPS'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER reward_settings_advanced_rules_valid BEFORE INSERT OR UPDATE OF advanced_rules ON public.reward_settings FOR EACH ROW EXECUTE FUNCTION public.validate_advanced_reward_rules();

-- The assignment, its audit entry and the member notification commit as one operation.
CREATE OR REPLACE FUNCTION public.save_extra_reward_task_control(p_task jsonb,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.app_accounts%ROWTYPE; t public.reward_custom_tasks%ROWTYPE; c text:=COALESCE(p_task->>'deposit_channel','');
BEGIN
 SELECT * INTO a FROM public.app_accounts WHERE uid=p_task->>'uid';
 IF NOT FOUND OR a.user_id IS NULL THEN RAISE EXCEPTION 'Member UID was not found'; END IF;
 IF c<>'' AND NOT EXISTS(SELECT 1 FROM public.payment_types WHERE code=c AND active AND NOT deleted) THEN RAISE EXCEPTION 'Deposit channel is not available'; END IF;
 INSERT INTO public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,referral_requirement,referral_min_deposit,title,instructions,enabled,expires_at,created_by,game_category,game_provider,deposit_channel,task_url,repeat_mode)
 VALUES(a.user_id,p_task->>'reward_type',p_task->>'task_type',(p_task->>'target_value')::numeric,(p_task->>'reward_amount')::numeric,COALESCE(p_task->>'referral_requirement','signup'),COALESCE((p_task->>'referral_min_deposit')::numeric,0),COALESCE(p_task->>'title',''),COALESCE(p_task->>'instructions',''),(p_task->>'enabled')::boolean,nullif(p_task->>'expires_at','')::timestamptz,p_actor,COALESCE(p_task->>'game_category',''),COALESCE(p_task->>'game_provider',''),c,COALESCE(p_task->>'task_url',''),COALESCE(p_task->>'repeat_mode','daily'))
 ON CONFLICT(user_id,reward_type) DO UPDATE SET task_type=excluded.task_type,target_value=excluded.target_value,reward_amount=excluded.reward_amount,referral_requirement=excluded.referral_requirement,referral_min_deposit=excluded.referral_min_deposit,title=excluded.title,instructions=excluded.instructions,enabled=excluded.enabled,expires_at=excluded.expires_at,created_by=excluded.created_by,game_category=excluded.game_category,game_provider=excluded.game_provider,deposit_channel=excluded.deposit_channel,task_url=excluded.task_url,repeat_mode=excluded.repeat_mode,updated_at=now() RETURNING * INTO t;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_extra_task_saved',t.reward_type,jsonb_build_object('task_id',t.id,'member_uid',a.uid,'task_type',t.task_type,'target_value',t.target_value,'reward_amount',t.reward_amount,'enabled',t.enabled));
 IF t.enabled THEN
  INSERT INTO public.member_notifications(uid,user_id,title,body) VALUES(a.uid,a.user_id,'আপনার জন্য নতুন রিওয়ার্ড টাস্ক',COALESCE(nullif(t.title,''),'Reward task')||' — '||t.reward_type||' পুরস্কারের Claim বাটনে চাপ দিয়ে দেখুন।');
 END IF;
 RETURN to_jsonb(t)||jsonb_build_object('user_uid',a.uid,'username',a.nickname);
END $$;
REVOKE ALL ON FUNCTION public.save_extra_reward_task_control(jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_extra_reward_task_control(jsonb,text) TO service_role;
