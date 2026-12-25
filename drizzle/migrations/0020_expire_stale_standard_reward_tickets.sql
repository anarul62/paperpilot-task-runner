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
 UPDATE public.reward_task_sessions SET status='expired' WHERE user_id=u AND reward_type=p_reward_type AND custom_task_id IS NULL AND status IN ('started','pending','verified') AND expires_at<=now();
 IF (SELECT count(*) FROM public.reward_task_sessions WHERE user_id=u AND reward_type=p_reward_type AND created_at>=date_trunc('day',now()) AND task_type<>'free')>=s.daily_task_limit THEN RAISE EXCEPTION 'Daily task limit reached'; END IF;
 expiry:=now()+make_interval(mins=>s.task_expiry_minutes);
 IF s.expires_at IS NOT NULL THEN expiry:=LEAST(expiry,s.expires_at); END IF;
 INSERT INTO public.reward_task_sessions(user_id,reward_type,verification_method,expires_at,task_type) VALUES(u,p_reward_type,s.verification_method,expiry,s.task_type) RETURNING * INTO t;
 RETURN to_jsonb(t);
END $$;