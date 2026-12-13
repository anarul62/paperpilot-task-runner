CREATE TABLE public.admin_devices (
  created_at timestamptz NOT NULL DEFAULT now(),
  device_id text PRIMARY KEY NOT NULL DEFAULT '',
  fails numeric NOT NULL DEFAULT 0,
  hardware_key text NOT NULL DEFAULT '',
  label text NOT NULL DEFAULT '',
  last_login timestamptz,
  last_seen timestamptz NOT NULL DEFAULT now(),
  locked boolean NOT NULL DEFAULT false,
  owner boolean NOT NULL DEFAULT false,
  serial text,
  user_agent text NOT NULL DEFAULT ''
);

GRANT ALL ON public.admin_devices TO service_role;

ALTER TABLE public.admin_devices ENABLE ROW LEVEL SECURITY;

CREATE INDEX admin_devices_created_idx ON public.admin_devices(created_at DESC);

CREATE TABLE public.admin_master (
  id text PRIMARY KEY NOT NULL DEFAULT '',
  password_hash text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.admin_master TO service_role;

ALTER TABLE public.admin_master ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.admin_users (
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  password_hash text NOT NULL DEFAULT '',
  permissions text[] NOT NULL DEFAULT '{}'::text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  username text NOT NULL DEFAULT '',
  UNIQUE(username)
);

GRANT ALL ON public.admin_users TO service_role;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

CREATE INDEX admin_users_created_idx ON public.admin_users(created_at DESC);

CREATE TABLE public.agent_settings (
  id text PRIMARY KEY NOT NULL DEFAULT '',
  referral_bonus numeric NOT NULL DEFAULT 0,
  referral_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.agent_settings TO service_role;

ALTER TABLE public.agent_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.app_accounts (
  agent_bonus numeric,
  agent_salary numeric NOT NULL DEFAULT 0,
  agent_salary_type text NOT NULL DEFAULT '',
  balance numeric NOT NULL DEFAULT 0,
  cashout_charge numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  demo boolean NOT NULL DEFAULT false,
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  is_agent boolean NOT NULL DEFAULT false,
  joined text NOT NULL DEFAULT '',
  last_seen timestamptz NOT NULL DEFAULT now(),
  manual_deposit_blocked boolean NOT NULL DEFAULT false,
  nickname text NOT NULL DEFAULT '',
  password text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  referral_earned numeric NOT NULL DEFAULT 0,
  referred_by text NOT NULL DEFAULT '',
  test_account boolean NOT NULL DEFAULT false,
  uid text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  wallet text NOT NULL DEFAULT '',
  wallets jsonb NOT NULL DEFAULT '{}'::jsonb,
  withdrawal_block_message text NOT NULL DEFAULT '',
  withdrawal_blocked boolean NOT NULL DEFAULT false,
  user_id uuid,
  email text,
  UNIQUE(phone),
  UNIQUE(uid),
  UNIQUE(user_id)
);

GRANT ALL ON public.app_accounts TO service_role;

ALTER TABLE public.app_accounts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.app_accounts TO authenticated;

CREATE POLICY own_read ON public.app_accounts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX app_accounts_user_idx ON public.app_accounts(user_id);

CREATE INDEX app_accounts_created_idx ON public.app_accounts(created_at DESC);

CREATE TABLE public.deposit_orders (
  amount numeric NOT NULL DEFAULT 0,
  approved_by text NOT NULL DEFAULT '',
  callback_msg text,
  client_uid text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  credited boolean NOT NULL DEFAULT false,
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  method_label text NOT NULL DEFAULT '',
  order_sn text NOT NULL DEFAULT '',
  paid_at timestamptz,
  paid_money numeric,
  pay_url text,
  pay_wallet text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  trade_type text NOT NULL DEFAULT '',
  trx_id text,
  user_id uuid,
  UNIQUE(order_sn)
);

GRANT ALL ON public.deposit_orders TO service_role;

ALTER TABLE public.deposit_orders ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.deposit_orders TO authenticated;

CREATE POLICY own_read ON public.deposit_orders FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX deposit_orders_user_idx ON public.deposit_orders(user_id);

CREATE INDEX deposit_orders_created_idx ON public.deposit_orders(created_at DESC);

CREATE TABLE public.finance_bot_logs (
  amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  error text NOT NULL DEFAULT '',
  event text NOT NULL DEFAULT '',
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT '',
  order_sn text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  uid text NOT NULL DEFAULT '',
  withdraw_type text NOT NULL DEFAULT ''
);

GRANT ALL ON public.finance_bot_logs TO service_role;

ALTER TABLE public.finance_bot_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX finance_bot_logs_created_idx ON public.finance_bot_logs(created_at DESC);

CREATE TABLE public.finance_bot_settings (
  bot_token text NOT NULL DEFAULT '',
  chat_id text NOT NULL DEFAULT '',
  deposit_enabled boolean NOT NULL DEFAULT false,
  id text PRIMARY KEY NOT NULL DEFAULT '',
  started_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  withdrawal_enabled boolean NOT NULL DEFAULT false
);

GRANT ALL ON public.finance_bot_settings TO service_role;

ALTER TABLE public.finance_bot_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.game_bet_logs (
  balance_after numeric NOT NULL DEFAULT 0,
  balance_before numeric NOT NULL DEFAULT 0,
  bet_amount numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  currency_code text NOT NULL DEFAULT '',
  game_code text NOT NULL DEFAULT '',
  game_round text NOT NULL DEFAULT '',
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  phone text NOT NULL DEFAULT '',
  profit_loss numeric NOT NULL DEFAULT 0,
  serial_number text,
  user_id uuid NOT NULL,
  win_amount numeric NOT NULL DEFAULT 0);

GRANT ALL ON public.game_bet_logs TO service_role;

ALTER TABLE public.game_bet_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.game_bet_logs TO authenticated;

CREATE POLICY own_read ON public.game_bet_logs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX game_bet_logs_user_idx ON public.game_bet_logs(user_id);

CREATE INDEX game_bet_logs_created_idx ON public.game_bet_logs(created_at DESC);

CREATE TABLE public.member_notifications (
  body text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  read boolean NOT NULL DEFAULT false,
  title text NOT NULL DEFAULT '',
  uid text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid
);

GRANT ALL ON public.member_notifications TO service_role;

ALTER TABLE public.member_notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.member_notifications TO authenticated;

CREATE POLICY own_read ON public.member_notifications FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX member_notifications_user_idx ON public.member_notifications(user_id);

CREATE INDEX member_notifications_created_idx ON public.member_notifications(created_at DESC);

CREATE TABLE public.page_seo (
  brand_name text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  cta_label text NOT NULL DEFAULT '',
  cta_url text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT false,
  heading text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  keywords text NOT NULL DEFAULT '',
  label text NOT NULL DEFAULT '',
  logo_url text NOT NULL DEFAULT '',
  path text PRIMARY KEY NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.page_seo TO service_role;

ALTER TABLE public.page_seo ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.page_seo TO anon, authenticated;

CREATE POLICY public_read ON public.page_seo FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.pay_settings (
  api_url text NOT NULL DEFAULT '',
  app_id text NOT NULL DEFAULT '',
  astro_api_url text NOT NULL DEFAULT '',
  astro_merchant_key text NOT NULL DEFAULT '',
  astro_secret_key text NOT NULL DEFAULT '',
  deposit_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  gateway_enabled boolean NOT NULL DEFAULT false,
  id text PRIMARY KEY NOT NULL DEFAULT '',
  lg_api_url text NOT NULL DEFAULT '',
  lg_app_id text NOT NULL DEFAULT '',
  lg_secret_key text NOT NULL DEFAULT '',
  lg_trade_bkash text NOT NULL DEFAULT '',
  lg_trade_nagad text NOT NULL DEFAULT '',
  manual_bkash_enabled boolean NOT NULL DEFAULT false,
  manual_bkash_number text NOT NULL DEFAULT '',
  manual_bkash_pool text NOT NULL DEFAULT '',
  manual_bkash_random boolean NOT NULL DEFAULT false,
  manual_enabled boolean NOT NULL DEFAULT false,
  manual_nagad_enabled boolean NOT NULL DEFAULT false,
  manual_nagad_number text NOT NULL DEFAULT '',
  manual_nagad_pool text NOT NULL DEFAULT '',
  manual_nagad_random boolean NOT NULL DEFAULT false,
  merchant_name text NOT NULL DEFAULT '',
  normal_enabled boolean NOT NULL DEFAULT false,
  order_bkash numeric NOT NULL DEFAULT 0,
  order_nagad numeric NOT NULL DEFAULT 0,
  order_sm_bkash numeric NOT NULL DEFAULT 0,
  order_sm_nagad numeric NOT NULL DEFAULT 0,
  pk_gateways jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider text NOT NULL DEFAULT '',
  secret_key text NOT NULL DEFAULT '',
  trade_bkash text NOT NULL DEFAULT '',
  trade_inrupi text NOT NULL DEFAULT '',
  trade_nagad text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  withdraw_methods jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.pay_settings TO service_role;

ALTER TABLE public.pay_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payment_types (
  active boolean NOT NULL DEFAULT false,
  code text PRIMARY KEY NOT NULL DEFAULT '',
  deleted boolean NOT NULL DEFAULT false,
  icon_url text NOT NULL DEFAULT '',
  icon_url2 text NOT NULL DEFAULT '',
  max_price numeric NOT NULL DEFAULT 0,
  min_price numeric NOT NULL DEFAULT 0,
  name text NOT NULL DEFAULT '',
  pay_id numeric NOT NULL DEFAULT 0,
  rifts numeric NOT NULL DEFAULT 0,
  sort numeric NOT NULL DEFAULT 0,
  system_name text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.payment_types TO service_role;

ALTER TABLE public.payment_types ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.send_money_logs (
  amount numeric NOT NULL DEFAULT 0,
  client_uid text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expired_at text,
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  method text NOT NULL DEFAULT '',
  opened_at text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  session_id text NOT NULL DEFAULT '',
  submitted_at text,
  trx_id text NOT NULL DEFAULT '',
  wallet text NOT NULL DEFAULT '',
  user_id uuid
);

GRANT ALL ON public.send_money_logs TO service_role;

ALTER TABLE public.send_money_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.send_money_logs TO authenticated;

CREATE POLICY own_read ON public.send_money_logs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX send_money_logs_user_idx ON public.send_money_logs(user_id);

CREATE INDEX send_money_logs_created_idx ON public.send_money_logs(created_at DESC);

CREATE TABLE public.site_config (
  api_exit_url text NOT NULL DEFAULT '',
  api_get_game_url text NOT NULL DEFAULT '',
  api_key text NOT NULL DEFAULT '',
  api_provider_url text NOT NULL DEFAULT '',
  api_secret_key text NOT NULL DEFAULT '',
  apk_url text NOT NULL DEFAULT '',
  apk_version text NOT NULL DEFAULT '',
  banners jsonb NOT NULL DEFAULT '{}'::jsonb,
  block_amount numeric NOT NULL DEFAULT 0,
  block_enabled boolean NOT NULL DEFAULT false,
  block_message text NOT NULL DEFAULT '',
  game_launch_url text NOT NULL DEFAULT '',
  global_reset_at timestamptz,
  gsc_files jsonb NOT NULL DEFAULT '{}'::jsonb,
  gsc_meta_tags text NOT NULL DEFAULT '',
  icon_url text NOT NULL DEFAULT '',
  id text PRIMARY KEY NOT NULL DEFAULT '',
  logo_url text NOT NULL DEFAULT '',
  seo_enabled boolean NOT NULL DEFAULT false,
  seo_keywords text NOT NULL DEFAULT '',
  site_domain text NOT NULL DEFAULT '',
  site_name text NOT NULL DEFAULT '',
  splash_url text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.site_config TO service_role;

ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.site_games (
  category text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  game_id text NOT NULL DEFAULT '',
  hot boolean NOT NULL DEFAULT false,
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  image_url text NOT NULL DEFAULT '',
  launch_url text NOT NULL DEFAULT '',
  locked boolean NOT NULL DEFAULT false,
  name text NOT NULL DEFAULT '',
  sort_order numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  vendor_code text NOT NULL DEFAULT ''
);

GRANT ALL ON public.site_games TO service_role;

ALTER TABLE public.site_games ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.site_games TO anon, authenticated;

CREATE POLICY public_read ON public.site_games FOR SELECT TO anon, authenticated USING (true);

CREATE INDEX site_games_created_idx ON public.site_games(created_at DESC);

CREATE TABLE public.support_messages (
  body text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  read_by_admin boolean NOT NULL DEFAULT false,
  read_by_user boolean NOT NULL DEFAULT false,
  sender text NOT NULL DEFAULT '',
  topic text NOT NULL DEFAULT '',
  uid text NOT NULL DEFAULT '',
  user_id uuid
);

GRANT ALL ON public.support_messages TO service_role;

ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.support_messages TO authenticated;

CREATE POLICY own_read ON public.support_messages FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX support_messages_user_idx ON public.support_messages(user_id);

CREATE INDEX support_messages_created_idx ON public.support_messages(created_at DESC);

CREATE TABLE public.usdt_settings (
  addresses jsonb NOT NULL DEFAULT '{}'::jsonb,
  bonus numeric NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT false,
  extra jsonb NOT NULL DEFAULT '{}'::jsonb,
  id text PRIMARY KEY NOT NULL DEFAULT '',
  rate numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.usdt_settings TO service_role;

ALTER TABLE public.usdt_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.withdrawal_requests (
  amount numeric NOT NULL DEFAULT 0,
  channel text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  id uuid PRIMARY KEY NOT NULL DEFAULT gen_random_uuid(),
  order_sn text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  remark text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  wallet text NOT NULL DEFAULT '',
  user_id uuid,
  UNIQUE(order_sn)
);

GRANT ALL ON public.withdrawal_requests TO service_role;

ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.withdrawal_requests TO authenticated;

CREATE POLICY own_read ON public.withdrawal_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX withdrawal_requests_user_idx ON public.withdrawal_requests(user_id);

CREATE INDEX withdrawal_requests_created_idx ON public.withdrawal_requests(created_at DESC);

CREATE TABLE public.withdrawal_resets (
  created_at timestamptz NOT NULL DEFAULT now(),
  phone text PRIMARY KEY NOT NULL DEFAULT '',
  reset_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid
);

GRANT ALL ON public.withdrawal_resets TO service_role;

ALTER TABLE public.withdrawal_resets ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.withdrawal_resets TO authenticated;

CREATE POLICY own_read ON public.withdrawal_resets FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE INDEX withdrawal_resets_user_idx ON public.withdrawal_resets(user_id);

CREATE INDEX withdrawal_resets_created_idx ON public.withdrawal_resets(created_at DESC);

CREATE TABLE public.user_roles (user_id uuid NOT NULL, role text NOT NULL, PRIMARY KEY (user_id, role));

GRANT ALL ON public.user_roles TO service_role;

GRANT SELECT ON public.user_roles TO authenticated;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_role_read ON public.user_roles FOR SELECT TO authenticated USING (user_id=(select auth.uid()));

CREATE TABLE public.website_settings (id text PRIMARY KEY DEFAULT 'default', site_name text NOT NULL DEFAULT 'raxclub1.world', notice_text text NOT NULL DEFAULT '', logo_url text NOT NULL DEFAULT '', banners jsonb NOT NULL DEFAULT '[]'::jsonb);

GRANT SELECT ON public.website_settings TO anon, authenticated;

GRANT ALL ON public.website_settings TO service_role;

ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY website_read ON public.website_settings FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.website_settings(id) VALUES ('default');

INSERT INTO public.site_config(id,site_name) VALUES ('default','raxclub1.world');

INSERT INTO public.pay_settings(id) VALUES ('default');

INSERT INTO public.agent_settings(id) VALUES ('default');

INSERT INTO public.usdt_settings(id,enabled,rate,bonus) VALUES ('default',false,125,6.8);

GRANT UPDATE(nickname, wallet, wallets) ON public.app_accounts TO authenticated;

CREATE POLICY own_profile_update ON public.app_accounts FOR UPDATE TO authenticated USING (user_id=(select auth.uid())) WITH CHECK (user_id=(select auth.uid()));

COMMENT ON COLUMN public.app_accounts.password IS 'DEPRECATED: passwords are managed exclusively by Lovable Cloud Auth; never write plaintext here';