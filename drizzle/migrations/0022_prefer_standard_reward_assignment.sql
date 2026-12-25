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
    WHERE user_id = v_user AND reward_type = p_reward_type AND enabled = true AND deleted_at IS NULL
      AND (expires_at IS NULL OR expires_at > now()) ORDER BY CASE WHEN task_type='free' THEN 1 ELSE 0 END,created_at,id LIMIT 1;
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

