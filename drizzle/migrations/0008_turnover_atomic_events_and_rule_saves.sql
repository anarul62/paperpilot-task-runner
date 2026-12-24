ALTER POLICY "Members read own obligations" ON public.turnover_obligations USING(user_id=(select auth.uid()));
ALTER POLICY "Members read own verified turnover" ON public.verified_turnover_events USING(user_id=(select auth.uid()));
CREATE OR REPLACE FUNCTION public.apply_verified_turnover() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE rate numeric;
BEGIN
 IF NEW.occurred_at>now() THEN RAISE EXCEPTION 'Future turnover event rejected'; END IF;
 PERFORM 1 FROM public.app_accounts WHERE user_id=NEW.user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account unavailable'; END IF;
 SELECT percentage INTO rate FROM public.turnover_contributions WHERE category=NEW.category;
 NEW.contribution:=rate; NEW.qualifying_amount:=round(NEW.stake*rate/100,2);
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.allocate_verified_turnover() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE available numeric:=NEW.qualifying_amount; obligation record; applied numeric;
BEGIN
 FOR obligation IN SELECT * FROM public.turnover_obligations WHERE user_id=NEW.user_id AND completed<required AND created_at<=NEW.occurred_at ORDER BY created_at,id FOR UPDATE LOOP
  EXIT WHEN available<=0;
  applied:=LEAST(available,obligation.required-obligation.completed);
  UPDATE public.turnover_obligations SET completed=completed+applied WHERE id=obligation.id;
  available:=available-applied;
 END LOOP;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.allocate_verified_turnover() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER verified_turnover_allocate AFTER INSERT ON public.verified_turnover_events FOR EACH ROW EXECUTE FUNCTION public.allocate_verified_turnover();
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.reward_criteria_status(text,uuid)'::regprocedure) INTO definition;
 definition:=replace(definition,'current_setting(''request.jwt.claim.role'',true)','auth.role()');
 definition:=replace(definition,'SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>=s.referral_minimum_deposit','SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>0 AND SUM(CASE WHEN d.paid_money>0 THEN d.paid_money ELSE d.amount END)>=s.referral_minimum_deposit');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.claim_reward(text,uuid,uuid)'::regprocedure) INTO definition;
 IF position('(user_id = v_user OR (v_account.phone <> '''' AND phone = v_account.phone))' in definition)=0 THEN RAISE EXCEPTION 'Claim ownership predicate changed'; END IF;
 definition:=replace(definition,'(user_id = v_user OR (v_account.phone <> '''' AND phone = v_account.phone))','user_id = v_user');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.submit_reward_task(uuid)'::regprocedure) INTO definition;
 definition:=replace(definition,'(user_id = v_user OR (v_account.phone <> '''' AND phone = v_account.phone))','user_id = v_user');
 definition:=replace(definition,'(o.user_id = r.user_id OR (r.phone <> '''' AND o.phone = r.phone))','o.user_id = r.user_id');
 definition:=replace(definition,'SELECT COALESCE(SUM(amount), 0)','SELECT COALESCE(SUM(CASE WHEN paid_money > 0 THEN paid_money ELSE amount END), 0)');
 definition:=replace(definition,'SUM(o.amount)','SUM(CASE WHEN o.paid_money > 0 THEN o.paid_money ELSE o.amount END)');
 definition:=replace(definition,'r.referred_by = v_account.uid AND r.created_at >= v_session.created_at','r.referred_by = v_account.uid AND r.user_id IS NOT NULL AND r.user_id <> v_user AND NOT r.demo AND r.created_at >= v_session.created_at');
 definition:=replace(definition,'SELECT COALESCE(SUM(ABS(bet_amount)), 0) INTO v_progress FROM public.game_bet_logs','SELECT COALESCE(SUM(qualifying_amount), 0) INTO v_progress FROM public.verified_turnover_events');
 EXECUTE definition;
END $$;
CREATE OR REPLACE FUNCTION public.save_reward_control(p_settings jsonb,p_actor text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.reward_settings%ROWTYPE; BEGIN
 SELECT * INTO s FROM public.reward_settings WHERE reward_type=p_settings->>'reward_type' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Reward settings unavailable'; END IF;
 s:=jsonb_populate_record(s,p_settings);
 UPDATE public.reward_settings SET enabled=s.enabled,min_reward=s.min_reward,max_reward=s.max_reward,individual_reward=s.individual_reward,winning_probability=s.winning_probability,daily_claim_limit=s.daily_claim_limit,eligibility=s.eligibility,cooldown_seconds=s.cooldown_seconds,expires_at=s.expires_at,animation_enabled=s.animation_enabled,task_required=s.task_required,task_title=s.task_title,task_description=s.task_description,task_instructions=s.task_instructions,task_url=s.task_url,task_type=s.task_type,verification_method=s.verification_method,task_enabled=s.task_enabled,task_expiry_minutes=s.task_expiry_minutes,daily_task_limit=s.daily_task_limit,egg_count=s.egg_count,require_deposit=s.require_deposit,minimum_deposit=s.minimum_deposit,minimum_referrals=s.minimum_referrals,referral_minimum_deposit=s.referral_minimum_deposit,require_depositor_referrals=s.require_depositor_referrals,minimum_turnover=s.minimum_turnover,criteria_mode=s.criteria_mode,bonus_turnover_multiplier=s.bonus_turnover_multiplier,updated_at=now() WHERE reward_type=s.reward_type RETURNING * INTO s;
 INSERT INTO public.reward_audit_log(actor,action,reward_type,details) VALUES(p_actor,'reward_settings_updated',s.reward_type,jsonb_build_object('settings',to_jsonb(s)));
 RETURN to_jsonb(s);
END $$;
REVOKE ALL ON FUNCTION public.save_reward_control(jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_reward_control(jsonb,text) TO service_role;
CREATE OR REPLACE FUNCTION public.save_turnover_control(p_settings jsonb,p_contributions jsonb,p_actor text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE cfg public.turnover_settings%ROWTYPE; item jsonb; BEGIN
 SELECT * INTO cfg FROM public.turnover_settings WHERE id=true FOR UPDATE;
 UPDATE public.turnover_settings SET enabled=(p_settings->>'enabled')::boolean,deposit_multiplier=(p_settings->>'deposit_multiplier')::numeric,withdrawal_lock=(p_settings->>'withdrawal_lock')::boolean,updated_at=now() WHERE id=true RETURNING * INTO cfg;
 FOR item IN SELECT value FROM jsonb_array_elements(p_contributions) LOOP
  INSERT INTO public.turnover_contributions(category,percentage) VALUES(item->>'category',(item->>'percentage')::numeric) ON CONFLICT(category) DO UPDATE SET percentage=excluded.percentage;
 END LOOP;
 INSERT INTO public.reward_audit_log(actor,action,details) VALUES(p_actor,'turnover_settings_updated',jsonb_build_object('settings',p_settings,'contributions',p_contributions));
 RETURN to_jsonb(cfg);
END $$;
REVOKE ALL ON FUNCTION public.save_turnover_control(jsonb,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_turnover_control(jsonb,jsonb,text) TO service_role;