ALTER TABLE public.reward_custom_tasks ADD COLUMN deleted_at timestamptz;
DROP INDEX public.reward_custom_task_user_game_idx;
CREATE UNIQUE INDEX reward_custom_task_user_game_idx ON public.reward_custom_tasks(user_id,reward_type) WHERE task_type <> 'free' AND deleted_at IS NULL;
CREATE INDEX reward_custom_task_available_idx ON public.reward_custom_tasks(user_id,reward_type,created_at,id) WHERE enabled AND deleted_at IS NULL;
DROP INDEX public.reward_one_active_task_idx;
CREATE UNIQUE INDEX reward_one_active_task_idx ON public.reward_task_sessions(user_id,reward_type,COALESCE(CASE WHEN task_type='free' THEN custom_task_id END,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE status IN ('started','pending','verified');
CREATE OR REPLACE FUNCTION public.save_extra_reward_task_control(p_task jsonb,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.app_accounts%ROWTYPE; t public.reward_custom_tasks%ROWTYPE; c text:=COALESCE(p_task->>'deposit_channel','');
BEGIN
 IF nullif(p_task->>'expires_at','')::timestamptz <= now() THEN RAISE EXCEPTION 'Task expiry must be in the future'; END IF;
 SELECT * INTO a FROM public.app_accounts WHERE uid=p_task->>'uid';
 IF NOT FOUND OR a.user_id IS NULL THEN RAISE EXCEPTION 'Member UID was not found'; END IF;
 IF c<>'' AND NOT EXISTS(SELECT 1 FROM public.payment_types WHERE code=c AND active AND NOT deleted) THEN RAISE EXCEPTION 'Deposit channel is not available'; END IF;
 IF nullif(p_task->>'id','') IS NOT NULL THEN
  SELECT * INTO t FROM public.reward_custom_tasks WHERE id=(p_task->>'id')::uuid AND user_id=a.user_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR t.reward_type<>p_task->>'reward_type' OR t.task_type<>p_task->>'task_type' THEN RAISE EXCEPTION 'Task cannot be changed to another member or channel'; END IF;
  UPDATE public.reward_custom_tasks SET target_value=(p_task->>'target_value')::numeric,reward_amount=(p_task->>'reward_amount')::numeric,referral_requirement=COALESCE(p_task->>'referral_requirement','signup'),referral_min_deposit=COALESCE((p_task->>'referral_min_deposit')::numeric,0),title=COALESCE(p_task->>'title',''),instructions=COALESCE(p_task->>'instructions',''),enabled=(p_task->>'enabled')::boolean,expires_at=nullif(p_task->>'expires_at','')::timestamptz,game_category=COALESCE(p_task->>'game_category',''),game_provider=COALESCE(p_task->>'game_provider',''),deposit_channel=c,task_url=COALESCE(p_task->>'task_url',''),repeat_mode=CASE WHEN t.task_type='free' THEN 'once' ELSE COALESCE(p_task->>'repeat_mode','daily') END,updated_at=now() WHERE id=t.id RETURNING * INTO t;
 ELSIF p_task->>'task_type'='free' THEN
 INSERT INTO public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,referral_requirement,referral_min_deposit,title,instructions,enabled,expires_at,created_by,game_category,game_provider,deposit_channel,task_url,repeat_mode)
 VALUES(a.user_id,p_task->>'reward_type',p_task->>'task_type',(p_task->>'target_value')::numeric,(p_task->>'reward_amount')::numeric,COALESCE(p_task->>'referral_requirement','signup'),COALESCE((p_task->>'referral_min_deposit')::numeric,0),COALESCE(p_task->>'title',''),COALESCE(p_task->>'instructions',''),(p_task->>'enabled')::boolean,nullif(p_task->>'expires_at','')::timestamptz,p_actor,COALESCE(p_task->>'game_category',''),COALESCE(p_task->>'game_provider',''),c,COALESCE(p_task->>'task_url',''),'once')
 RETURNING * INTO t;
 ELSE
 INSERT INTO public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,referral_requirement,referral_min_deposit,title,instructions,enabled,expires_at,created_by,game_category,game_provider,deposit_channel,task_url,repeat_mode)
 VALUES(a.user_id,p_task->>'reward_type',p_task->>'task_type',(p_task->>'target_value')::numeric,(p_task->>'reward_amount')::numeric,COALESCE(p_task->>'referral_requirement','signup'),COALESCE((p_task->>'referral_min_deposit')::numeric,0),COALESCE(p_task->>'title',''),COALESCE(p_task->>'instructions',''),(p_task->>'enabled')::boolean,nullif(p_task->>'expires_at','')::timestamptz,p_actor,COALESCE(p_task->>'game_category',''),COALESCE(p_task->>'game_provider',''),c,COALESCE(p_task->>'task_url',''),COALESCE(p_task->>'repeat_mode','daily'))
 ON CONFLICT(user_id,reward_type) WHERE task_type <> 'free' AND deleted_at IS NULL DO UPDATE SET task_type=excluded.task_type,target_value=excluded.target_value,reward_amount=excluded.reward_amount,referral_requirement=excluded.referral_requirement,referral_min_deposit=excluded.referral_min_deposit,title=excluded.title,instructions=excluded.instructions,enabled=excluded.enabled,expires_at=excluded.expires_at,created_by=excluded.created_by,game_category=excluded.game_category,game_provider=excluded.game_provider,deposit_channel=excluded.deposit_channel,task_url=excluded.task_url,repeat_mode=excluded.repeat_mode,updated_at=now() RETURNING * INTO t;
 END IF;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_extra_task_saved',t.reward_type,jsonb_build_object('task_id',t.id,'member_uid',a.uid,'task_type',t.task_type,'target_value',t.target_value,'reward_amount',t.reward_amount,'enabled',t.enabled));
 IF t.enabled AND nullif(p_task->>'id','') IS NULL THEN
  INSERT INTO public.member_notifications(uid,user_id,title,body) VALUES(a.uid,a.user_id,'আপনার জন্য নতুন রিওয়ার্ড টাস্ক',COALESCE(nullif(t.title,''),'Reward task')||' — '||t.reward_type||' পুরস্কারের Claim বাটনে চাপ দিয়ে দেখুন।');
 END IF;
 RETURN to_jsonb(t)||jsonb_build_object('user_uid',a.uid,'username',a.nickname);
END $$;
REVOKE ALL ON FUNCTION public.save_extra_reward_task_control(jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_extra_reward_task_control(jsonb,text) TO service_role;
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
      AND (expires_at IS NULL OR expires_at > now()) ORDER BY created_at,id LIMIT 1;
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

CREATE OR REPLACE FUNCTION public.start_uid_free_reward_task(p_reward_type text,p_gift_id uuid)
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
    WHERE user_id = v_user AND reward_type = p_reward_type AND enabled = true AND deleted_at IS NULL AND id=p_gift_id AND task_type='free'
      AND (expires_at IS NULL OR expires_at > now()) ORDER BY created_at,id LIMIT 1;
  IF v_custom.id IS NULL THEN RAISE EXCEPTION 'Free gift is not available'; END IF;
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


REVOKE ALL ON FUNCTION public.start_uid_free_reward_task(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.start_uid_free_reward_task(text,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.delete_extra_reward_task_control(p_id uuid,p_actor text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE t public.reward_custom_tasks%ROWTYPE;
BEGIN
 SELECT * INTO t FROM public.reward_custom_tasks WHERE id=p_id AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Task is no longer available'; END IF;
 UPDATE public.reward_custom_tasks SET enabled=false,deleted_at=now(),updated_at=now() WHERE id=p_id;
 UPDATE public.reward_task_sessions SET status='expired' WHERE custom_task_id=p_id AND status IN ('started','pending','verified');
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_extra_task_deleted',t.reward_type,jsonb_build_object('task_id',t.id,'user_id',t.user_id));
END $$;
REVOKE ALL ON FUNCTION public.delete_extra_reward_task_control(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.delete_extra_reward_task_control(uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.my_available_extra_rewards() RETURNS SETOF public.reward_custom_tasks LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT a.* FROM public.reward_custom_tasks a WHERE a.user_id=(select auth.uid()) AND a.enabled AND a.deleted_at IS NULL AND (a.expires_at IS NULL OR a.expires_at>now()) AND NOT (a.task_type='free' AND EXISTS(SELECT 1 FROM public.reward_task_sessions t JOIN public.reward_claims c ON c.task_session_id=t.id WHERE t.custom_task_id=a.id AND c.status='completed')) ORDER BY a.created_at,a.id
$$;
REVOKE ALL ON FUNCTION public.my_available_extra_rewards() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_available_extra_rewards() TO authenticated;
