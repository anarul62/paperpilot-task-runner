CREATE TABLE public.reward_custom_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reward_type text NOT NULL REFERENCES public.reward_settings(reward_type) CHECK (reward_type IN ('egg', 'envelope')),
  task_type text NOT NULL CHECK (task_type IN ('deposit', 'referral', 'turnover')),
  target_value numeric(14,2) NOT NULL CHECK (target_value > 0),
  reward_amount numeric(14,2) NOT NULL CHECK (reward_amount > 0),
  referral_requirement text NOT NULL DEFAULT 'signup' CHECK (referral_requirement IN ('signup', 'deposit')),
  referral_min_deposit numeric(14,2) NOT NULL DEFAULT 0 CHECK (referral_min_deposit >= 0),
  title text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (task_type <> 'referral' OR referral_requirement <> 'deposit' OR referral_min_deposit > 0)
);

CREATE UNIQUE INDEX reward_custom_task_user_game_idx ON public.reward_custom_tasks (user_id, reward_type);
CREATE INDEX reward_custom_tasks_user_active_idx ON public.reward_custom_tasks (user_id, reward_type, enabled, expires_at);
CREATE INDEX reward_custom_tasks_created_idx ON public.reward_custom_tasks (created_at DESC, id);

GRANT SELECT ON public.reward_custom_tasks TO authenticated;
GRANT ALL ON public.reward_custom_tasks TO service_role;
ALTER TABLE public.reward_custom_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own extra reward tasks" ON public.reward_custom_tasks
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

ALTER TABLE public.reward_task_sessions ADD COLUMN custom_task_id uuid REFERENCES public.reward_custom_tasks(id);
ALTER TABLE public.reward_task_sessions ADD COLUMN task_type text NOT NULL DEFAULT 'link' CHECK (task_type IN ('link', 'deposit', 'referral', 'turnover', 'other'));
ALTER TABLE public.reward_task_sessions ADD COLUMN target_value numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE public.reward_task_sessions ADD COLUMN fixed_reward numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE public.reward_task_sessions ADD COLUMN referral_requirement text NOT NULL DEFAULT 'signup' CHECK (referral_requirement IN ('signup', 'deposit'));
ALTER TABLE public.reward_task_sessions ADD COLUMN referral_min_deposit numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE public.reward_task_sessions ADD COLUMN progress numeric(14,2) NOT NULL DEFAULT 0;
CREATE INDEX reward_task_custom_idx ON public.reward_task_sessions (custom_task_id);

CREATE OR REPLACE FUNCTION public.start_reward_task(p_reward_type text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
      target_value, fixed_reward, referral_requirement, referral_min_deposit
    ) VALUES (
      v_user, p_reward_type, 'automatic', v_expiry, v_custom.id, v_custom.task_type,
      v_custom.target_value, v_custom.reward_amount, v_custom.referral_requirement, v_custom.referral_min_deposit
    ) RETURNING * INTO v_session;
    RETURN to_jsonb(v_session);
  END IF;

  IF NOT v_settings.task_enabled OR NOT v_settings.task_required THEN RAISE EXCEPTION 'Reward task is not available'; END IF;
  INSERT INTO public.reward_task_sessions (user_id, reward_type, verification_method, expires_at, task_type)
    VALUES (v_user, p_reward_type, v_settings.verification_method, v_expiry, v_settings.task_type) RETURNING * INTO v_session;
  RETURN to_jsonb(v_session);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_reward_task(p_session_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
    IF v_session.task_type = 'deposit' THEN
      SELECT COALESCE(SUM(amount), 0) INTO v_progress FROM public.deposit_orders
        WHERE (user_id = v_user OR (v_account.phone <> '' AND phone = v_account.phone))
          AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at;
    ELSIF v_session.task_type = 'referral' THEN
      SELECT COUNT(*) INTO v_progress FROM public.app_accounts r
        WHERE r.referred_by = v_account.uid AND r.created_at >= v_session.created_at
          AND (v_session.referral_requirement = 'signup' OR (
            SELECT COALESCE(SUM(o.amount), 0) FROM public.deposit_orders o
              WHERE (o.user_id = r.user_id OR (r.phone <> '' AND o.phone = r.phone))
                AND o.credited = true AND o.status IN ('paid', 'success', 'completed') AND o.created_at >= v_session.created_at
          ) >= v_session.referral_min_deposit);
    ELSIF v_session.task_type = 'turnover' THEN
      SELECT COALESCE(SUM(ABS(bet_amount)), 0) INTO v_progress FROM public.game_bet_logs
        WHERE (user_id = v_user OR (v_account.phone <> '' AND phone = v_account.phone)) AND created_at >= v_session.created_at;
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
    WHERE (user_id = v_user OR (v_account.phone <> '' AND phone = v_account.phone))
      AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at
  ) INTO v_verified;
  IF v_verified THEN
    UPDATE public.reward_task_sessions SET status = 'verified', verified_at = now(), verified_by = 'verified_deposit', progress = 1, target_value = 1 WHERE id = v_session.id;
    RETURN jsonb_build_object('verified', true, 'status', 'verified', 'progress', 1, 'target', 1, 'message', 'Deposit verified');
  END IF;
  RETURN jsonb_build_object('verified', false, 'status', 'started', 'message', 'No completed deposit was found after this task started');
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_reward(p_reward_type text, p_request_id uuid, p_task_session_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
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
  IF v_settings.eligibility = 'depositors' AND NOT EXISTS (SELECT 1 FROM public.deposit_orders WHERE (user_id = v_user OR (v_account.phone <> '' AND phone = v_account.phone)) AND credited = true AND status IN ('paid', 'success', 'completed')) THEN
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
  INSERT INTO public.reward_audit_log (actor, action, reward_type, details) VALUES (v_user::text, 'reward_claimed', p_reward_type, jsonb_build_object('claim_id', v_claim.id, 'transaction_id', v_claim.transaction_id, 'amount', v_amount, 'custom_task_id', v_task.custom_task_id));
  RETURN to_jsonb(v_claim) || jsonb_build_object('duplicate', false);
END;
$$;

REVOKE ALL ON FUNCTION public.start_reward_task(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_reward_task(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_reward(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_reward_task(text), public.submit_reward_task(uuid), public.claim_reward(text, uuid, uuid) TO authenticated, service_role;
