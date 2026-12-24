CREATE SEQUENCE IF NOT EXISTS public.app_account_uid_seq
  START WITH 1000000
  INCREMENT BY 1
  MINVALUE 1000000
  NO MAXVALUE
  NO CYCLE;

SELECT setval(
  'public.app_account_uid_seq',
  GREATEST(
    1000000,
    COALESCE((SELECT MAX(uid::bigint) FROM public.app_accounts WHERE uid ~ '^[0-9]+$'), 999999) + 1
  ),
  false
);

ALTER TABLE public.app_accounts
  ALTER COLUMN uid SET DEFAULT lpad(nextval('public.app_account_uid_seq')::text, 7, '0');

GRANT USAGE, SELECT ON SEQUENCE public.app_account_uid_seq TO service_role;