-- Administrator Free gifts are independent of ordinary reward criteria and quotas. No existing balances or claims change.
CREATE OR REPLACE FUNCTION public.guard_reward_criteria()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE outcome jsonb;
BEGIN
 PERFORM 1 FROM public.reward_settings WHERE reward_type=NEW.reward_type FOR SHARE;
 IF NEW.task_session_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.reward_task_sessions t JOIN public.reward_custom_tasks a ON a.id=t.custom_task_id
   WHERE t.id=NEW.task_session_id AND t.user_id=NEW.user_id AND a.user_id=NEW.user_id AND t.reward_type=NEW.reward_type AND a.reward_type=NEW.reward_type
   AND t.status='verified' AND t.task_type='free' AND a.task_type='free' AND a.enabled AND t.expires_at>now() AND (a.expires_at IS NULL OR a.expires_at>now())) THEN RETURN NEW; END IF;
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
  v_free boolean := false;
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
  -- Only an owned, verified session for an active administrator Free assignment bypasses ordinary rules.
  v_free := EXISTS(SELECT 1 FROM public.reward_task_sessions t JOIN public.reward_custom_tasks a ON a.id=t.custom_task_id
    WHERE t.id=p_task_session_id AND t.user_id=v_user AND a.user_id=v_user AND t.reward_type=p_reward_type AND a.reward_type=p_reward_type
    AND t.status='verified' AND t.task_type='free' AND a.task_type='free' AND a.enabled
    AND t.expires_at>now() AND (a.expires_at IS NULL OR a.expires_at>now()));
  IF v_free AND EXISTS(SELECT 1 FROM public.reward_claims c JOIN public.reward_task_sessions t ON t.id=c.task_session_id JOIN public.reward_task_sessions candidate ON candidate.id=p_task_session_id JOIN public.reward_custom_tasks a ON a.id=t.custom_task_id WHERE t.custom_task_id=candidate.custom_task_id AND c.status='completed' AND (a.repeat_mode='once' OR c.created_at>=date_trunc('day',now()))) THEN RAISE EXCEPTION 'Extra task already claimed'; END IF;
  IF NOT v_free THEN
   IF v_settings.claim_repeat_mode='once' AND EXISTS(SELECT 1 FROM public.reward_claims WHERE user_id=v_user AND reward_type=p_reward_type AND status='completed' AND NOT EXISTS(SELECT 1 FROM public.reward_task_sessions t WHERE t.id=reward_claims.task_session_id AND t.custom_task_id IS NOT NULL AND t.task_type='free')) THEN RAISE EXCEPTION 'One-time reward already claimed'; END IF;
  IF (SELECT COUNT(*) FROM public.reward_claims WHERE user_id = v_user AND reward_type = p_reward_type AND status = 'completed' AND created_at >= date_trunc('day', now()) AND NOT EXISTS(SELECT 1 FROM public.reward_task_sessions t WHERE t.id=reward_claims.task_session_id AND t.custom_task_id IS NOT NULL AND t.task_type='free')) >= v_settings.daily_claim_limit THEN
    RAISE EXCEPTION 'Daily claim limit reached';
  END IF;
  SELECT MAX(created_at) INTO v_last_claim FROM public.reward_claims WHERE user_id = v_user AND reward_type = p_reward_type AND NOT EXISTS(SELECT 1 FROM public.reward_task_sessions t WHERE t.id=reward_claims.task_session_id AND t.custom_task_id IS NOT NULL AND t.task_type='free');
  IF v_last_claim IS NOT NULL AND v_last_claim + make_interval(secs => v_settings.cooldown_seconds) > now() THEN RAISE EXCEPTION 'Cooldown is active'; END IF;
  IF v_settings.eligibility = 'depositors' AND NOT EXISTS (SELECT 1 FROM public.deposit_orders WHERE user_id = v_user AND credited = true AND status IN ('paid', 'success', 'completed')) THEN
    RAISE EXCEPTION 'A verified deposit is required';
  END IF;
  IF v_settings.eligibility = 'wallet_linked' AND v_account.wallet = '' THEN RAISE EXCEPTION 'Link a withdrawal wallet first'; END IF;

  END IF;

  SELECT id INTO v_required_custom FROM public.reward_custom_tasks
    WHERE user_id = v_user AND reward_type = p_reward_type AND enabled = true AND (expires_at IS NULL OR expires_at > now()) AND (task_type <> 'free' OR p_task_session_id IS NOT NULL);
  IF v_required_custom IS NOT NULL THEN
    IF p_task_session_id IS NULL THEN RAISE EXCEPTION 'Verified extra task required'; END IF;
    SELECT * INTO v_task FROM public.reward_task_sessions
      WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type AND custom_task_id = v_required_custom FOR UPDATE;
    IF NOT FOUND OR v_task.status <> 'verified' THEN RAISE EXCEPTION 'Verified extra task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  ELSIF v_settings.task_required THEN
    IF p_task_session_id IS NULL THEN RAISE EXCEPTION 'Verified task required'; END IF;
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type FOR UPDATE;
    IF NOT FOUND OR v_task.status <> 'verified' OR v_task.rule_key<>'' OR v_task.custom_task_id IS NOT NULL THEN RAISE EXCEPTION 'Verified task required'; END IF;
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
    IF EXISTS(SELECT 1 FROM public.reward_claims c JOIN public.reward_task_sessions t ON t.id=c.task_session_id WHERE t.custom_task_id=v_custom.id AND c.status='completed' AND c.created_at>=date_trunc('day',now())) THEN RAISE EXCEPTION 'Extra task already claimed today'; END IF;
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND custom_task_id = v_custom.id AND status IN ('started', 'pending', 'verified') AND expires_at>now() AND (v_custom.repeat_mode<>'daily' OR created_at>=date_trunc('day',now()))
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
    UPDATE public.reward_task_sessions SET status = 'expired'
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified') AND custom_task_id=v_custom.id;
  ELSE
    SELECT * INTO v_session FROM public.reward_task_sessions
      WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified') AND custom_task_id IS NULL AND rule_key='' AND expires_at>now()
      ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN RETURN to_jsonb(v_session); END IF;
  END IF;

  IF v_custom.task_type IS DISTINCT FROM 'free' AND (SELECT COUNT(*) FROM public.reward_task_sessions WHERE user_id = v_user AND reward_type = p_reward_type AND created_at >= date_trunc('day', now()) AND task_type<>'free') >= v_settings.daily_task_limit THEN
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

CREATE OR REPLACE FUNCTION public.start_regular_reward_task(p_reward_type text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE u uuid:=auth.uid(); s public.reward_settings%ROWTYPE; t public.reward_task_sessions%ROWTYPE; expiry timestamptz;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=u FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_reward_type;
 IF NOT FOUND OR NOT s.enabled OR NOT s.task_enabled OR NOT s.task_required THEN RAISE EXCEPTION 'Reward task is not available'; END IF;
 IF s.expires_at IS NOT NULL AND s.expires_at<=now() THEN RAISE EXCEPTION 'Reward has expired'; END IF;
 SELECT * INTO t FROM public.reward_task_sessions WHERE user_id=u AND reward_type=p_reward_type AND custom_task_id IS NULL AND rule_key='' AND status IN ('started','pending','verified') AND expires_at>now() ORDER BY created_at DESC LIMIT 1;
 IF FOUND THEN RETURN to_jsonb(t); END IF;
 IF (SELECT count(*) FROM public.reward_task_sessions WHERE user_id=u AND reward_type=p_reward_type AND created_at>=date_trunc('day',now()) AND task_type<>'free')>=s.daily_task_limit THEN RAISE EXCEPTION 'Daily task limit reached'; END IF;
 expiry:=now()+make_interval(mins=>s.task_expiry_minutes);
 IF s.expires_at IS NOT NULL THEN expiry:=LEAST(expiry,s.expires_at); END IF;
 INSERT INTO public.reward_task_sessions(user_id,reward_type,verification_method,expires_at,task_type) VALUES(u,p_reward_type,s.verification_method,expiry,s.task_type) RETURNING * INTO t;
 RETURN to_jsonb(t);
END $$;
REVOKE ALL ON FUNCTION public.start_regular_reward_task(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_regular_reward_task(text) TO authenticated,service_role;
