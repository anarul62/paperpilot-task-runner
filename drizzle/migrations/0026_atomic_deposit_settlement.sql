CREATE OR REPLACE FUNCTION public.settle_deposit_order(p_order_sn text, p_paid_money numeric DEFAULT NULL, p_note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_order public.deposit_orders%ROWTYPE;
  v_account_id uuid;
  v_user uuid;
  v_demo boolean;
  v_balance numeric;
BEGIN
  SELECT * INTO v_order FROM public.deposit_orders WHERE order_sn = p_order_sn FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('result', 'missing'); END IF;
  IF v_order.credited THEN RETURN jsonb_build_object('result', 'already_credited'); END IF;
  IF v_order.amount IS NULL OR v_order.amount <= 0 THEN RETURN jsonb_build_object('result', 'invalid_amount'); END IF;

  IF v_order.user_id IS NOT NULL THEN
    SELECT id, user_id, demo INTO v_account_id, v_user, v_demo FROM public.app_accounts WHERE user_id = v_order.user_id FOR UPDATE;
  END IF;
  IF v_account_id IS NULL AND COALESCE(v_order.phone, '') <> '' THEN
    SELECT id, user_id, demo INTO v_account_id, v_user, v_demo FROM public.app_accounts WHERE phone = v_order.phone FOR UPDATE;
  END IF;
  IF v_account_id IS NULL THEN RETURN jsonb_build_object('result', 'no_account'); END IF;
  IF v_demo THEN RETURN jsonb_build_object('result', 'demo_account'); END IF;

  UPDATE public.app_accounts SET balance = round(COALESCE(balance, 0) + v_order.amount, 2), updated_at = now()
    WHERE id = v_account_id RETURNING balance INTO v_balance;
  UPDATE public.deposit_orders
    SET status = 'paid', credited = true,
        user_id = COALESCE(user_id, v_user),
        paid_money = COALESCE(p_paid_money, paid_money),
        paid_at = COALESCE(paid_at, now()),
        callback_msg = COALESCE(p_note, callback_msg)
    WHERE id = v_order.id;
  RETURN jsonb_build_object('result', 'credited', 'amount', v_order.amount, 'balance', v_balance);
END $$;

REVOKE ALL ON FUNCTION public.settle_deposit_order(text, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_deposit_order(text, numeric, text) TO service_role;