CREATE OR REPLACE FUNCTION public.save_extra_reward_task_control(p_task jsonb,p_actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE a public.app_accounts%ROWTYPE; t public.reward_custom_tasks%ROWTYPE; c text:=COALESCE(p_task->>'deposit_channel','');
BEGIN
 IF (p_task->>'enabled')::boolean AND nullif(p_task->>'expires_at','')::timestamptz <= now() THEN RAISE EXCEPTION 'Task expiry must be in the future'; END IF;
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
