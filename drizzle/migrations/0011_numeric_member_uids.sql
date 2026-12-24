CREATE TABLE public.member_uid_history (
  account_id uuid PRIMARY KEY,
  user_id uuid,
  old_uid text NOT NULL UNIQUE,
  new_uid text NOT NULL UNIQUE,
  changed_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.member_uid_history TO service_role;
ALTER TABLE public.member_uid_history ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.member_uid_history IS 'Server-only record of member IDs replaced by numeric UIDs; keeps earlier referral links resolvable.';

SELECT setval(
  'public.app_account_uid_seq',
  GREATEST(1000000, COALESCE((SELECT MAX(uid::bigint) FROM public.app_accounts WHERE uid ~ '^[0-9]{5,9}$'), 999999) + 1),
  false
);

INSERT INTO public.member_uid_history (account_id, user_id, old_uid, new_uid)
SELECT q.id, q.user_id, q.uid, lpad(nextval('public.app_account_uid_seq')::text, 7, '0')
FROM (SELECT id, user_id, uid FROM public.app_accounts WHERE uid !~ '^[0-9]{5,9}$' ORDER BY created_at, id) q;

ALTER TABLE public.support_tickets DISABLE TRIGGER support_ticket_notifications;

UPDATE public.app_accounts a SET referred_by = h.new_uid FROM public.member_uid_history h WHERE a.referred_by = h.old_uid;
UPDATE public.support_tickets t SET uid = h.new_uid FROM public.member_uid_history h WHERE t.uid = h.old_uid;
UPDATE public.support_messages m SET uid = h.new_uid FROM public.member_uid_history h WHERE m.uid = h.old_uid;
UPDATE public.member_notifications n SET uid = h.new_uid FROM public.member_uid_history h WHERE n.uid = h.old_uid;
UPDATE public.deposit_orders d SET client_uid = h.new_uid FROM public.member_uid_history h WHERE d.client_uid = h.old_uid;
UPDATE public.send_money_logs s SET client_uid = h.new_uid FROM public.member_uid_history h WHERE s.client_uid = h.old_uid;
UPDATE public.finance_bot_logs f SET uid = h.new_uid FROM public.member_uid_history h WHERE f.uid = h.old_uid;
UPDATE public.reward_claims c SET user_uid = h.new_uid FROM public.member_uid_history h WHERE c.user_uid = h.old_uid;
UPDATE public.app_accounts a SET uid = h.new_uid FROM public.member_uid_history h WHERE a.id = h.account_id;

ALTER TABLE public.support_tickets ENABLE TRIGGER support_ticket_notifications;

ALTER TABLE public.app_accounts ADD CONSTRAINT app_accounts_uid_numeric CHECK (uid ~ '^[0-9]{5,9}$');

CREATE OR REPLACE FUNCTION public.next_member_uid()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v text;
BEGIN
  LOOP
    v := lpad(nextval('public.app_account_uid_seq')::text, 7, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.app_accounts WHERE uid = v);
  END LOOP;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.next_member_uid() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_member_uid() TO service_role;

ALTER TABLE public.app_accounts ALTER COLUMN uid SET DEFAULT public.next_member_uid();