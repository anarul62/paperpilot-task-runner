CREATE SEQUENCE public.reward_transaction_seq START WITH 1;

CREATE TABLE public.reward_settings (
  reward_type text PRIMARY KEY CHECK (reward_type IN ('egg', 'wheel', 'envelope')),
  enabled boolean NOT NULL DEFAULT true,
  min_reward numeric(14,2) NOT NULL DEFAULT 1 CHECK (min_reward >= 0),
  max_reward numeric(14,2) NOT NULL DEFAULT 10 CHECK (max_reward >= min_reward),
  individual_reward numeric(14,2) NOT NULL DEFAULT 0 CHECK (individual_reward >= 0),
  winning_probability numeric(5,2) NOT NULL DEFAULT 100 CHECK (winning_probability BETWEEN 0 AND 100),
  daily_claim_limit integer NOT NULL DEFAULT 3 CHECK (daily_claim_limit BETWEEN 1 AND 100),
  eligibility text NOT NULL DEFAULT 'all' CHECK (eligibility IN ('all', 'depositors', 'wallet_linked')),
  cooldown_seconds integer NOT NULL DEFAULT 30 CHECK (cooldown_seconds BETWEEN 0 AND 86400),
  expires_at timestamptz,
  animation_enabled boolean NOT NULL DEFAULT true,
  task_required boolean NOT NULL DEFAULT false,
  task_title text NOT NULL DEFAULT '',
  task_description text NOT NULL DEFAULT '',
  task_instructions text NOT NULL DEFAULT '',
  task_url text NOT NULL DEFAULT '',
  task_type text NOT NULL DEFAULT 'link' CHECK (task_type IN ('link', 'deposit', 'other')),
  verification_method text NOT NULL DEFAULT 'manual_review' CHECK (verification_method IN ('manual_review', 'verified_deposit')),
  task_enabled boolean NOT NULL DEFAULT true,
  task_expiry_minutes integer NOT NULL DEFAULT 60 CHECK (task_expiry_minutes BETWEEN 1 AND 10080),
  daily_task_limit integer NOT NULL DEFAULT 3 CHECK (daily_task_limit BETWEEN 1 AND 100),
  egg_count integer NOT NULL DEFAULT 8 CHECK (egg_count BETWEEN 1 AND 12),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.reward_task_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reward_type text NOT NULL REFERENCES public.reward_settings(reward_type),
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'pending', 'verified', 'used', 'rejected', 'expired')),
  verification_method text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  verified_at timestamptz,
  verified_by text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL
);

CREATE TABLE public.reward_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text NOT NULL UNIQUE,
  request_id uuid NOT NULL,
  task_session_id uuid REFERENCES public.reward_task_sessions(id),
  user_id uuid NOT NULL,
  user_uid text NOT NULL,
  username text NOT NULL,
  reward_type text NOT NULL REFERENCES public.reward_settings(reward_type),
  before_balance numeric(14,2) NOT NULL,
  reward_amount numeric(14,2) NOT NULL DEFAULT 0,
  after_balance numeric(14,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (user_id, request_id)
);

CREATE TABLE public.reward_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL,
  action text NOT NULL,
  reward_type text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX reward_one_active_task_idx ON public.reward_task_sessions (user_id, reward_type) WHERE status IN ('started', 'pending', 'verified');
CREATE INDEX reward_task_user_created_idx ON public.reward_task_sessions (user_id, created_at DESC);
CREATE INDEX reward_task_status_idx ON public.reward_task_sessions (status, created_at DESC);
CREATE INDEX reward_claims_user_created_idx ON public.reward_claims (user_id, created_at DESC);
CREATE INDEX reward_claims_created_idx ON public.reward_claims (created_at DESC, id);
CREATE INDEX reward_claims_type_status_idx ON public.reward_claims (reward_type, status);
CREATE INDEX reward_claims_uid_idx ON public.reward_claims (user_uid);
CREATE INDEX reward_claims_username_idx ON public.reward_claims (username);
CREATE UNIQUE INDEX reward_one_claim_per_task_idx ON public.reward_claims (task_session_id) WHERE task_session_id IS NOT NULL;
CREATE INDEX reward_audit_created_idx ON public.reward_audit_log (created_at DESC);

GRANT SELECT ON public.reward_settings TO authenticated;
GRANT SELECT ON public.reward_task_sessions, public.reward_claims TO authenticated;
GRANT ALL ON public.reward_settings, public.reward_task_sessions, public.reward_claims, public.reward_audit_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.reward_transaction_seq TO service_role;

ALTER TABLE public.reward_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_task_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read reward settings" ON public.reward_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members read own reward tasks" ON public.reward_task_sessions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Members read own reward claims" ON public.reward_claims FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.reward_history_no_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'Reward history is permanent';
END;
$$;

CREATE TRIGGER reward_claims_no_delete BEFORE DELETE ON public.reward_claims FOR EACH ROW EXECUTE FUNCTION public.reward_history_no_delete();
CREATE TRIGGER reward_tasks_no_delete BEFORE DELETE ON public.reward_task_sessions FOR EACH ROW EXECUTE FUNCTION public.reward_history_no_delete();
CREATE TRIGGER reward_audit_no_delete BEFORE DELETE ON public.reward_audit_log FOR EACH ROW EXECUTE FUNCTION public.reward_history_no_delete();

INSERT INTO public.reward_settings (reward_type, min_reward, max_reward, daily_claim_limit, task_required, task_title, task_description, task_instructions, task_type, verification_method, daily_task_limit, egg_count) VALUES
  ('egg', 1, 50, 1, true, 'Golden Egg verification task', 'Complete the required task before selecting a golden egg.', 'Open the task link if provided, then submit it for administrator review. A link click alone does not complete the task.', 'link', 'manual_review', 3, 8),
  ('wheel', 1, 20, 3, false, '', '', '', 'link', 'manual_review', 3, 8),
  ('envelope', 1, 20, 3, false, '', '', '', 'link', 'manual_review', 3, 8);

CREATE OR REPLACE FUNCTION public.start_reward_task(p_reward_type text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_settings public.reward_settings%ROWTYPE;
  v_session public.reward_task_sessions%ROWTYPE;
  v_expiry timestamptz;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_settings FROM public.reward_settings WHERE reward_type = p_reward_type;
  IF NOT FOUND OR NOT v_settings.enabled OR NOT v_settings.task_enabled OR NOT v_settings.task_required THEN
    RAISE EXCEPTION 'Reward task is not available';
  END IF;
  IF v_settings.expires_at IS NOT NULL AND v_settings.expires_at <= now() THEN RAISE EXCEPTION 'Reward has expired'; END IF;
  SELECT * INTO v_session FROM public.reward_task_sessions
    WHERE user_id = v_user AND reward_type = p_reward_type AND status IN ('started', 'pending', 'verified')
    ORDER BY created_at DESC LIMIT 1;
  IF FOUND THEN RETURN to_jsonb(v_session); END IF;
  IF (SELECT COUNT(*) FROM public.reward_task_sessions WHERE user_id = v_user AND reward_type = p_reward_type AND created_at >= date_trunc('day', now())) >= v_settings.daily_task_limit THEN
    RAISE EXCEPTION 'Daily task limit reached';
  END IF;
  v_expiry := now() + make_interval(mins => v_settings.task_expiry_minutes);
  IF v_settings.expires_at IS NOT NULL THEN v_expiry := LEAST(v_expiry, v_settings.expires_at); END IF;
  INSERT INTO public.reward_task_sessions (user_id, reward_type, verification_method, expires_at)
    VALUES (v_user, p_reward_type, v_settings.verification_method, v_expiry) RETURNING * INTO v_session;
  RETURN to_jsonb(v_session);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_reward_task(p_session_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_user uuid := auth.uid();
  v_session public.reward_task_sessions%ROWTYPE;
  v_settings public.reward_settings%ROWTYPE;
  v_phone text;
  v_verified boolean := false;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_session FROM public.reward_task_sessions WHERE id = p_session_id AND user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Task session not found'; END IF;
  IF v_session.status IN ('verified', 'used') THEN RETURN jsonb_build_object('verified', v_session.status = 'verified', 'status', v_session.status); END IF;
  IF v_session.status NOT IN ('started', 'pending') THEN RAISE EXCEPTION 'Task session is not active'; END IF;
  IF v_session.expires_at <= now() THEN
    UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_session.id;
    RAISE EXCEPTION 'Task session has expired';
  END IF;
  SELECT * INTO v_settings FROM public.reward_settings WHERE reward_type = v_session.reward_type;
  IF v_session.verification_method = 'manual_review' THEN
    UPDATE public.reward_task_sessions SET status = 'pending', submitted_at = now() WHERE id = v_session.id;
    RETURN jsonb_build_object('verified', false, 'status', 'pending', 'message', 'Task submitted for administrator review');
  END IF;
  SELECT phone INTO v_phone FROM public.app_accounts WHERE user_id = v_user;
  SELECT EXISTS (
    SELECT 1 FROM public.deposit_orders
    WHERE (user_id = v_user OR (v_phone <> '' AND phone = v_phone))
      AND credited = true AND status IN ('paid', 'success', 'completed') AND created_at >= v_session.created_at
  ) INTO v_verified;
  IF v_verified THEN
    UPDATE public.reward_task_sessions SET status = 'verified', verified_at = now(), verified_by = 'verified_deposit' WHERE id = v_session.id;
    RETURN jsonb_build_object('verified', true, 'status', 'verified', 'message', 'Deposit verified');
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
  IF v_settings.task_required THEN
    IF p_task_session_id IS NULL THEN RAISE EXCEPTION 'Verified task required'; END IF;
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type FOR UPDATE;
    IF NOT FOUND OR v_task.status <> 'verified' THEN RAISE EXCEPTION 'Verified task required'; END IF;
    IF v_task.expires_at <= now() THEN UPDATE public.reward_task_sessions SET status = 'expired' WHERE id = v_task.id; RAISE EXCEPTION 'Task session has expired'; END IF;
  ELSIF p_task_session_id IS NOT NULL THEN
    SELECT * INTO v_task FROM public.reward_task_sessions WHERE id = p_task_session_id AND user_id = v_user AND reward_type = p_reward_type AND status = 'verified' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Verified task required'; END IF;
  END IF;
  INSERT INTO public.reward_claims (transaction_id, request_id, task_session_id, user_id, user_uid, username, reward_type, before_balance, after_balance)
    VALUES ('RWD-' || LPAD(nextval('public.reward_transaction_seq')::text, 8, '0'), p_request_id, p_task_session_id, v_user, v_account.uid, v_account.nickname, p_reward_type, v_account.balance, v_account.balance)
    RETURNING * INTO v_claim;
  IF random() * 100 <= v_settings.winning_probability THEN
    IF v_settings.individual_reward > 0 THEN v_amount := v_settings.individual_reward;
    ELSE v_amount := round((v_settings.min_reward + random() * (v_settings.max_reward - v_settings.min_reward))::numeric, 2); END IF;
  END IF;
  UPDATE public.app_accounts SET balance = balance + v_amount, updated_at = now() WHERE user_id = v_user RETURNING balance INTO v_after;
  UPDATE public.reward_claims SET reward_amount = v_amount, after_balance = v_after, status = 'completed', completed_at = now() WHERE id = v_claim.id RETURNING * INTO v_claim;
  IF v_task.id IS NOT NULL THEN UPDATE public.reward_task_sessions SET status = 'used' WHERE id = v_task.id; END IF;
  INSERT INTO public.reward_audit_log (actor, action, reward_type, details) VALUES (v_user::text, 'reward_claimed', p_reward_type, jsonb_build_object('claim_id', v_claim.id, 'transaction_id', v_claim.transaction_id, 'amount', v_amount));
  RETURN to_jsonb(v_claim) || jsonb_build_object('duplicate', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.reward_user_summary()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  RETURN jsonb_build_object(
    'account', (SELECT to_jsonb(a) FROM (SELECT uid, nickname, balance, demo FROM public.app_accounts WHERE user_id = v_user) a),
    'totals', (SELECT to_jsonb(t) FROM (SELECT COUNT(*)::int AS claims, COALESCE(SUM(reward_amount), 0) AS earned,
      COALESCE(SUM(reward_amount) FILTER (WHERE reward_type = 'egg'), 0) AS egg,
      COALESCE(SUM(reward_amount) FILTER (WHERE reward_type = 'wheel'), 0) AS wheel,
      COALESCE(SUM(reward_amount) FILTER (WHERE reward_type = 'envelope'), 0) AS envelope
      FROM public.reward_claims WHERE user_id = v_user AND status = 'completed') t),
    'recent', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT transaction_id, reward_type, before_balance, reward_amount, after_balance, status, created_at FROM public.reward_claims WHERE user_id = v_user ORDER BY created_at DESC, id DESC LIMIT 10) r), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reward_admin_claims(p_q text DEFAULT '', p_type text DEFAULT '', p_status text DEFAULT '', p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL, p_page integer DEFAULT 1, p_size integer DEFAULT 20)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_page integer := GREATEST(1, COALESCE(p_page, 1));
  v_size integer := LEAST(200, GREATEST(1, COALESCE(p_size, 20)));
BEGIN
  RETURN (WITH filtered AS (
    SELECT * FROM public.reward_claims
    WHERE (p_q = '' OR user_uid ILIKE '%' || p_q || '%' OR username ILIKE '%' || p_q || '%' OR transaction_id ILIKE '%' || p_q || '%')
      AND (p_type = '' OR reward_type = p_type) AND (p_status = '' OR status = p_status)
      AND (p_from IS NULL OR created_at >= p_from) AND (p_to IS NULL OR created_at <= p_to)
  ), stats AS (
    SELECT COUNT(*)::int AS total_claims, COALESCE(SUM(reward_amount) FILTER (WHERE status = 'completed'), 0) AS distributed,
      COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
      COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
      COUNT(DISTINCT user_id) FILTER (WHERE status = 'completed' AND created_at >= now() - interval '30 days')::int AS active_users,
      COUNT(*) FILTER (WHERE reward_type = 'egg')::int AS egg,
      COUNT(*) FILTER (WHERE reward_type = 'wheel')::int AS wheel,
      COUNT(*) FILTER (WHERE reward_type = 'envelope')::int AS envelope
    FROM public.reward_claims
  ), page_rows AS (
    SELECT transaction_id, user_id, user_uid, username, reward_type, before_balance, reward_amount, after_balance, status, created_at
    FROM filtered ORDER BY created_at DESC, id DESC LIMIT v_size OFFSET (v_page - 1) * v_size
  )
  SELECT jsonb_build_object('stats', (SELECT to_jsonb(s) FROM stats s), 'total', (SELECT COUNT(*)::int FROM filtered),
    'rows', COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM page_rows r), '[]'::jsonb)));
END;
$$;

REVOKE ALL ON FUNCTION public.start_reward_task(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_reward_task(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_reward(text, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reward_user_summary() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reward_admin_claims(text, text, text, timestamptz, timestamptz, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_reward_task(text), public.submit_reward_task(uuid), public.claim_reward(text, uuid, uuid), public.reward_user_summary() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reward_admin_claims(text, text, text, timestamptz, timestamptz, integer, integer) TO service_role;
