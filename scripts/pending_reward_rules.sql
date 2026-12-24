-- Tick-box claim rules for every member, with a daily or lifetime counting window.
ALTER TABLE public.reward_settings
  ADD COLUMN criteria_period text NOT NULL DEFAULT 'daily' CHECK (criteria_period IN ('daily','lifetime')),
  ADD COLUMN require_app_download boolean NOT NULL DEFAULT false,
  ADD COLUMN minimum_bet numeric(14,2) NOT NULL DEFAULT 0 CHECK (minimum_bet >= 0);

-- One permanent record per member who started the app download.
CREATE TABLE public.member_app_downloads (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_app_downloads TO authenticated;
GRANT ALL ON public.member_app_downloads TO service_role;
ALTER TABLE public.member_app_downloads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own app download" ON public.member_app_downloads
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.mark_app_download()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.app_accounts WHERE user_id = v_user) THEN RAISE EXCEPTION 'Account not found'; END IF;
  INSERT INTO public.member_app_downloads (user_id) VALUES (v_user) ON CONFLICT (user_id) DO NOTHING;
  RETURN jsonb_build_object('recorded', true);
END $function$;
REVOKE ALL ON FUNCTION public.mark_app_download() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_app_download() TO authenticated, service_role;

-- Personal (UID) tasks: more channels, all three rewards, optional one-time use.
ALTER TABLE public.reward_custom_tasks DROP CONSTRAINT IF EXISTS reward_custom_tasks_reward_type_check;
ALTER TABLE public.reward_custom_tasks ADD CONSTRAINT reward_custom_tasks_reward_type_check CHECK (reward_type IN ('egg','wheel','envelope'));
ALTER TABLE public.reward_custom_tasks DROP CONSTRAINT IF EXISTS reward_custom_tasks_task_type_check;
ALTER TABLE public.reward_custom_tasks ADD CONSTRAINT reward_custom_tasks_task_type_check CHECK (task_type IN ('deposit','referral','turnover','bet','category_bet','app_download','custom','free'));
ALTER TABLE public.reward_custom_tasks
  ADD COLUMN game_category text NOT NULL DEFAULT '',
  ADD COLUMN task_url text NOT NULL DEFAULT '',
  ADD COLUMN repeat_mode text NOT NULL DEFAULT 'daily' CHECK (repeat_mode IN ('once','daily'));
ALTER TABLE public.reward_custom_tasks ADD CONSTRAINT reward_custom_tasks_category_check CHECK (task_type <> 'category_bet' OR game_category <> '');
ALTER TABLE public.reward_task_sessions DROP CONSTRAINT IF EXISTS reward_task_sessions_task_type_check;
ALTER TABLE public.reward_task_sessions ADD CONSTRAINT reward_task_sessions_task_type_check CHECK (task_type IN ('link','deposit','referral','turnover','other','bet','category_bet','app_download','custom','free'));
ALTER TABLE public.reward_task_sessions ADD COLUMN game_category text NOT NULL DEFAULT '';

CREATE OR REPLACE FUNCTION public.reward_criteria_status(p_reward_type text, p_user_id uuid DEFAULT auth.uid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE s public.reward_settings%ROWTYPE; a public.app_accounts%ROWTYPE; dep numeric:=0; refs integer:=0; wager numeric:=0; bet numeric:=0; app boolean:=false; personal boolean:=false;
 since timestamptz; checks boolean[]:=ARRAY[]::boolean[]; eligible boolean; missing text[]:=ARRAY[]::text[]; reqs jsonb:='[]'::jsonb; ok boolean;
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
 IF NEW.task_session_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.reward_task_sessions t WHERE t.id=NEW.task_session_id AND t.user_id=NEW.user_id AND t.reward_type=NEW.reward_type AND t.custom_task_id IS NOT NULL AND t.status='verified') THEN RETURN NEW; END IF;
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
    IF NOT FOUND OR v_task.status <> 'verified' THEN RAISE EXCEPTION 'Verified task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  ELSIF p_task_session_id IS NOT NULL THEN
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type AND status = 'verified' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Verified task required'; END IF;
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
  IF v_custom.id IS NOT NULL THEN
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND custom_task_id = v_custom.id AND status IN ('started', 'pending', 'verified')
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
    UPDATE public.reward_task_sessions SET status = 'expired'
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified');
  ELSE
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified')
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
  END IF;

  IF (SELECT COUNT(*) FROM public.reward_task_sessions WHERE user_id = v_user AND reward_type = p_reward_type AND created_at >= date_trunc('day', now())) >= v_settings.daily_task_limit THEN
    RAISE EXCEPTION 'Daily task limit reached';
  END IF;
  v_expiry := now() + make_interval(mins => v_settings.task_expiry_minutes);
  IF v_settings.expires_at IS NOT NULL THEN v_expiry := LEAST(v_expiry, v_settings.expires_at); END IF;

  IF v_custom.id IS NOT NULL THEN
    IF v_custom.expires_at IS NOT NULL THEN v_expiry := LEAST(v_expiry, v_custom.expires_at); END IF;
    INSERT INTO public.reward_task_sessions (
      user_id, reward_type, verification_method, expires_at, custom_task_id, task_type,
      target_value, fixed_reward, referral_requirement, referral_min_deposit, game_category,
      status, verified_at, verified_by, progress
    ) VALUES (
      v_user, p_reward_type, CASE WHEN v_custom.task_type = 'custom' THEN 'manual_review' ELSE 'automatic' END,
      v_expiry, v_custom.id, v_custom.task_type,
      v_custom.target_value, v_custom.reward_amount, v_custom.referral_requirement, v_custom.referral_min_deposit, v_custom.game_category,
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
    IF v_session.task_type = 'custom' THEN
      UPDATE public.reward_task_sessions SET status = 'pending', submitted_at = now() WHERE id = v_session.id;
      RETURN jsonb_build_object('verified', false, 'status', 'pending', 'progress', 0, 'target', v_session.target_value, 'message', 'Task submitted for administrator review');
    END IF;
    IF v_session.task_type = 'deposit' THEN
      SELECT COALESCE(SUM(CASE WHEN paid_money > 0 THEN paid_money ELSE amount END), 0) INTO v_progress FROM public.deposit_orders
        WHERE user_id = v_user
          AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at;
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
 UPDATE public.reward_settings SET enabled=s.enabled,min_reward=s.min_reward,max_reward=s.max_reward,individual_reward=s.individual_reward,winning_probability=s.winning_probability,daily_claim_limit=s.daily_claim_limit,eligibility=s.eligibility,cooldown_seconds=s.cooldown_seconds,expires_at=s.expires_at,animation_enabled=s.animation_enabled,task_required=s.task_required,task_title=s.task_title,task_description=s.task_description,task_instructions=s.task_instructions,task_url=s.task_url,task_type=s.task_type,verification_method=s.verification_method,task_enabled=s.task_enabled,task_expiry_minutes=s.task_expiry_minutes,daily_task_limit=s.daily_task_limit,egg_count=s.egg_count,require_deposit=s.require_deposit,minimum_deposit=s.minimum_deposit,minimum_referrals=s.minimum_referrals,referral_minimum_deposit=s.referral_minimum_deposit,require_depositor_referrals=s.require_depositor_referrals,minimum_turnover=s.minimum_turnover,criteria_mode=s.criteria_mode,bonus_turnover_multiplier=s.bonus_turnover_multiplier,criteria_period=s.criteria_period,require_app_download=s.require_app_download,minimum_bet=s.minimum_bet,updated_at=now() WHERE reward_type=s.reward_type RETURNING * INTO s;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_settings_updated',s.reward_type,jsonb_build_object('settings',to_jsonb(s)));
 RETURN to_jsonb(s);
END $function$;
