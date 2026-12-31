CREATE TABLE IF NOT EXISTS public.manual_game_callback_settings (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  key_hash text NOT NULL CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.manual_game_callback_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.manual_game_callback_settings TO service_role;
ALTER TABLE public.manual_game_callback_settings ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.game_bet_logs FROM anon, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS game_bet_logs_serial_key ON public.game_bet_logs (serial_number) WHERE serial_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.settle_manual_game_event(
  p_uid text, p_serial text, p_game_code text, p_round text, p_bet numeric, p_win numeric, p_currency text, p_demo_only boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_account public.app_accounts%ROWTYPE;
  v_log public.game_bet_logs%ROWTYPE;
  v_before numeric;
  v_after numeric;
  v_currency text;
  v_category text;
BEGIN
  IF COALESCE(p_uid, '') = '' OR COALESCE(p_serial, '') = '' OR COALESCE(p_game_code, '') = ''
     OR p_bet IS NULL OR p_win IS NULL OR p_bet < 0 OR p_win < 0 OR p_bet + p_win = 0
     OR p_bet <> round(p_bet, 2) OR p_win <> round(p_win, 2) THEN
    RETURN jsonb_build_object('result', 'invalid');
  END IF;

  SELECT * INTO v_account FROM public.app_accounts WHERE uid = p_uid FOR UPDATE;
  IF NOT FOUND OR v_account.user_id IS NULL THEN RETURN jsonb_build_object('result', 'no_account'); END IF;
  v_before := round(COALESCE(v_account.balance, 0), 2);
  IF p_demo_only AND NOT v_account.demo THEN RETURN jsonb_build_object('result', 'key_required', 'balance', v_before); END IF;

  SELECT * INTO v_log FROM public.game_bet_logs WHERE serial_number = p_serial;
  IF FOUND THEN
    IF v_log.user_id = v_account.user_id AND v_log.game_code = p_game_code
       AND v_log.bet_amount = p_bet AND v_log.win_amount = p_win THEN
      RETURN jsonb_build_object('result', 'duplicate', 'balance', v_before);
    END IF;
    RETURN jsonb_build_object('result', 'conflict', 'balance', v_before);
  END IF;
  IF p_bet > v_before THEN RETURN jsonb_build_object('result', 'insufficient', 'balance', v_before); END IF;

  UPDATE public.app_accounts SET balance = round(v_before - p_bet + p_win, 2), updated_at = now()
    WHERE id = v_account.id AND balance >= p_bet RETURNING balance INTO v_after;
  IF NOT FOUND THEN RETURN jsonb_build_object('result', 'insufficient', 'balance', v_before); END IF;

  v_currency := upper(COALESCE(NULLIF(p_currency, ''), 'BDT'));
  INSERT INTO public.game_bet_logs (user_id, phone, game_code, bet_amount, win_amount, profit_loss, balance_before, balance_after, serial_number, game_round, currency_code)
    VALUES (v_account.user_id, v_account.phone, p_game_code, p_bet, p_win, p_win - p_bet, v_before, v_after, p_serial, COALESCE(p_round, ''), v_currency);

  IF p_bet > 0 THEN
    SELECT c.category INTO v_category FROM public.site_games g JOIN public.turnover_contributions c ON c.category = lower(g.category)
      WHERE g.game_id = p_game_code LIMIT 1;
    INSERT INTO public.verified_turnover_events(user_id, provider, event_id, category, stake, currency_code, occurred_at)
      VALUES (v_account.user_id, 'manual-game', p_game_code || ':' || p_serial, COALESCE(v_category, 'other'), p_bet, v_currency, now());
  END IF;
  RETURN jsonb_build_object('result', 'settled', 'balance', v_after);
END $function$;
REVOKE ALL ON FUNCTION public.settle_manual_game_event(text, text, text, text, numeric, numeric, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_manual_game_event(text, text, text, text, numeric, numeric, text, boolean) TO service_role;

CREATE TABLE IF NOT EXISTS public.manual_game_bet_claims (
  bet_id uuid PRIMARY KEY REFERENCES public.game_bet_logs(id) ON DELETE CASCADE,
  win_serial text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.manual_game_bet_claims FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.manual_game_bet_claims TO service_role;
ALTER TABLE public.manual_game_bet_claims ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS game_bet_logs_user_round_idx ON public.game_bet_logs (user_id, game_round);

CREATE OR REPLACE FUNCTION public.settle_verified_round_event(
  p_uid text, p_serial text, p_game_code text, p_rounds text[], p_bet numeric, p_win numeric, p_currency text, p_max_multiplier numeric
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user uuid;
  v_balance numeric;
  v_bet uuid;
  v_result jsonb;
BEGIN
  IF COALESCE(p_serial, '') = '' OR COALESCE(p_game_code, '') = '' OR p_rounds IS NULL OR array_length(p_rounds, 1) IS NULL
     OR p_bet IS NULL OR p_win IS NULL OR p_bet < 0 OR p_win < 0 OR p_bet + p_win = 0
     OR p_bet <> round(p_bet, 2) OR p_win <> round(p_win, 2)
     OR (p_bet > 0 AND p_win > 0) OR (p_win > 0 AND COALESCE(p_max_multiplier, 0) < 1) THEN
    RETURN jsonb_build_object('result', 'invalid');
  END IF;

  SELECT user_id, COALESCE(balance, 0) INTO v_user, v_balance FROM public.app_accounts WHERE uid = p_uid FOR UPDATE;
  IF v_user IS NULL THEN RETURN jsonb_build_object('result', 'no_account'); END IF;

  IF p_win > 0 AND NOT EXISTS (SELECT 1 FROM public.game_bet_logs WHERE serial_number = p_serial) THEN
    SELECT l.id INTO v_bet FROM public.game_bet_logs l
      WHERE l.user_id = v_user AND l.game_code = p_game_code AND l.game_round = ANY(p_rounds)
        AND l.bet_amount > 0 AND l.win_amount = 0
        AND round(l.bet_amount * p_max_multiplier, 2) + 0.01 >= p_win
        AND NOT EXISTS (SELECT 1 FROM public.manual_game_bet_claims c WHERE c.bet_id = l.id)
      ORDER BY l.bet_amount, l.created_at LIMIT 1;
    IF v_bet IS NULL THEN RETURN jsonb_build_object('result', 'unverified', 'balance', v_balance); END IF;
  END IF;

  v_result := public.settle_manual_game_event(p_uid, p_serial, p_game_code, p_rounds[1], p_bet, p_win, p_currency, false);
  IF v_bet IS NOT NULL AND v_result->>'result' = 'settled' THEN
    INSERT INTO public.manual_game_bet_claims (bet_id, win_serial) VALUES (v_bet, p_serial);
  END IF;
  RETURN v_result;
END $function$;
REVOKE ALL ON FUNCTION public.settle_verified_round_event(text, text, text, text[], numeric, numeric, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_verified_round_event(text, text, text, text[], numeric, numeric, text, numeric) TO service_role;