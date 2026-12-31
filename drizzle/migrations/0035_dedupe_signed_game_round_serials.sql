CREATE OR REPLACE FUNCTION public.settle_game_round(p_user_id uuid, p_uid text, p_game_code text, p_serial text, p_bet numeric, p_win numeric, p_round text DEFAULT '')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_account public.app_accounts%ROWTYPE;
  v_log public.game_bet_logs%ROWTYPE;
  v_id uuid := md5(p_game_code || ':' || p_serial)::uuid;
  v_before numeric;
  v_after numeric;
  v_category text;
BEGIN
  IF COALESCE(p_game_code, '') = '' OR COALESCE(p_serial, '') = '' OR p_bet IS NULL OR p_win IS NULL
     OR p_bet < 0 OR p_win < 0 OR (p_bet = 0 AND p_win = 0) OR p_bet <> round(p_bet, 2) OR p_win <> round(p_win, 2) THEN
    RETURN jsonb_build_object('result', 'invalid');
  END IF;
  SELECT * INTO v_account FROM public.app_accounts WHERE user_id = p_user_id AND uid = p_uid FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('result', 'no_account'); END IF;
  v_before := round(COALESCE(v_account.balance, 0), 2);
  IF v_account.demo THEN RETURN jsonb_build_object('result', 'demo_account', 'balance', v_before); END IF;

  SELECT * INTO v_log FROM public.game_bet_logs WHERE serial_number = p_serial;
  IF NOT FOUND THEN SELECT * INTO v_log FROM public.game_bet_logs WHERE id = v_id; END IF;
  IF FOUND THEN
    IF v_log.user_id = p_user_id AND v_log.game_code = p_game_code AND v_log.bet_amount = p_bet AND v_log.win_amount = p_win THEN
      RETURN jsonb_build_object('result', 'duplicate', 'balance', v_before);
    END IF;
    RETURN jsonb_build_object('result', 'conflict', 'balance', v_before);
  END IF;
  IF p_bet > v_before THEN RETURN jsonb_build_object('result', 'insufficient', 'balance', v_before); END IF;

  v_after := v_before - p_bet + p_win;
  INSERT INTO public.game_bet_logs(id, user_id, phone, game_code, bet_amount, win_amount, profit_loss, balance_before, balance_after, serial_number, game_round, currency_code)
    VALUES (v_id, p_user_id, COALESCE(v_account.phone, ''), p_game_code, p_bet, p_win, p_win - p_bet, v_before, v_after, p_serial, COALESCE(p_round, ''), 'BDT');
  UPDATE public.app_accounts SET balance = v_after, updated_at = now() WHERE id = v_account.id;

  IF p_bet > 0 THEN
    SELECT c.category INTO v_category FROM public.site_games g JOIN public.turnover_contributions c ON c.category = lower(g.category)
      WHERE g.game_id = p_game_code LIMIT 1;
    INSERT INTO public.verified_turnover_events(user_id, provider, event_id, category, stake, currency_code, occurred_at)
      VALUES (p_user_id, 'manual-game', p_game_code || ':' || p_serial, COALESCE(v_category, 'other'), p_bet, 'BDT', now());
  END IF;
  RETURN jsonb_build_object('result', 'settled', 'balance', v_after);
END $$;
REVOKE ALL ON FUNCTION public.settle_game_round(uuid, text, text, text, numeric, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_game_round(uuid, text, text, text, numeric, numeric, text) TO service_role;