// @vitest-environment node
// Executes the actual reward migrations in a disposable local PostgreSQL instance.
// No connection, credentials, rows or financial activity from Lovable Cloud are used.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const userId = "00000000-0000-4000-8000-000000000101";
const otherId = "00000000-0000-4000-8000-000000000102";
let database: PGlite;
class RollbackFixture extends Error {}

type DatabaseApi = Pick<PGlite, "query" | "exec">;
interface QuerySql {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<Record<string, unknown>[]>;
  savepoint: (check: (sql: QuerySql) => Promise<void>) => Promise<void>;
}
function querySql(connection: DatabaseApi): QuerySql {
  const query = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.reduce((result, part, index) => result + (index ? `$${index}` : "") + part, "");
    return (await connection.query<Record<string, unknown>>(text, values)).rows;
  };
  return Object.assign(query, {
    savepoint: async (check: (sql: QuerySql) => Promise<void>) => {
      await connection.exec("SAVEPOINT reward_test_step");
      try {
        await check(querySql(connection));
        await connection.exec("RELEASE SAVEPOINT reward_test_step");
      } catch (error) {
        await connection.exec("ROLLBACK TO SAVEPOINT reward_test_step");
        throw error;
      }
    },
  });
}

beforeAll(async () => {
  database = new PGlite();
  await database.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.user_id',true),'')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'authenticated'::text $$;
    CREATE TABLE public.app_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE, uid text UNIQUE, nickname text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', demo boolean NOT NULL DEFAULT false, wallet text NOT NULL DEFAULT '', balance numeric NOT NULL DEFAULT 0, referred_by text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.deposit_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,phone text NOT NULL DEFAULT '',credited boolean NOT NULL DEFAULT false,status text NOT NULL DEFAULT 'pending',amount numeric NOT NULL DEFAULT 0,paid_money numeric,method_label text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.game_bet_logs(user_id uuid,phone text NOT NULL DEFAULT '',bet_amount numeric NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.withdrawal_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,amount numeric NOT NULL,status text NOT NULL DEFAULT 'pending');
  `);
  for (const file of ["0002_create_secure_reward_control.sql", "0004_uid_extra_reward_tasks.sql", "0007_reward_criteria_and_turnover.sql", "0008_turnover_atomic_events_and_rule_saves.sql", "0009_turnover_withdrawal_release_guard.sql", "0012_reward_tick_rules_and_task_channels.sql", "0013_advanced_reward_channels_and_recurrence.sql", "0014_app_download_tasks_once.sql", "0018_separate_uid_free_reward_claims.sql", "0019_separate_free_and_standard_task_sessions.sql", "0020_expire_stale_standard_reward_tickets.sql", "0021_repeatable_uid_free_gifts.sql", "0022_prefer_standard_reward_assignment.sql", "0023_allow_retiring_expired_gifts.sql"]) {
    await database.exec(readFileSync(join(process.cwd(), "drizzle/migrations", file), "utf8"));
  }
  await database.exec(`CREATE SEQUENCE public.app_account_uid_seq START WITH 1000000;
    CREATE TABLE public.payment_types(code text PRIMARY KEY,active boolean NOT NULL DEFAULT true,deleted boolean NOT NULL DEFAULT false);
    CREATE TABLE public.member_notifications(uid text,user_id uuid,title text,body text);
  `);
}, 30_000);

afterAll(async () => {
  if (database) await database.close();
});

async function fixture(check: (sql: ReturnType<typeof querySql>) => Promise<void>) {
  try {
    await database.transaction(async (connection) => {
      const sql = querySql(connection);
      await sql`select set_config('test.user_id',${userId},true)`;
      await sql`insert into public.app_accounts(user_id,uid,nickname,phone) values(${userId},'1000000','Test member','test-phone'),(${otherId},'1000001','Other member','test-phone')`;
      await sql`update public.reward_settings set task_required=false,cooldown_seconds=0,individual_reward=5,winning_probability=100,daily_claim_limit=10`;
      await check(sql);
      throw new RollbackFixture();
    });
  } catch (error) {
    if (!(error instanceof RollbackFixture)) throw error;
  }
}

describe("real PostgreSQL reward and turnover invariants", () => {
  it("registration cannot claim or change balance without a verified deposit", async () => fixture(async (sql) => {
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    const [claims] = await sql`select count(*) as count from public.reward_claims`;
    expect(Number(account?.["balance"])).toBe(0);
    expect(Number(claims?.["count"])).toBe(0);
  }));

  it("minimum 200 accepts cumulative successful credits, not pending or another owner's deposit", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set minimum_deposit=200 where reward_type='wheel'`;
    await sql`insert into public.deposit_orders(user_id,phone,amount,credited,status) values(${otherId},'test-phone',200,true,'paid'),(${userId},'test-phone',200,false,'pending'),(${userId},'test-phone',199,true,'paid')`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${userId},1,true,'completed')`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(5);
  }));

  it("duplicate claim request credits the wallet only once", async () => fixture(async (sql) => {
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${userId},200,true,'paid')`;
    const requestId = "00000000-0000-4000-8000-000000000111";
    await sql`select public.claim_reward('wheel',${requestId})`;
    await sql`select public.claim_reward('wheel',${requestId})`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    const [claims] = await sql`select count(*) as count from public.reward_claims`;
    expect(Number(account?.["balance"])).toBe(5);
    expect(Number(claims?.["count"])).toBe(1);
  }));

  it("valid depositor referrals require a positive credit belonging to that referral", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,minimum_referrals=1,require_depositor_referrals=true,referral_minimum_deposit=200 where reward_type='wheel'`;
    await sql`update public.app_accounts set referred_by='1000000' where user_id=${otherId}`;
    await sql`insert into public.deposit_orders(user_id,phone,amount,credited,status) values(${userId},'test-phone',200,true,'paid')`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${otherId},200,true,'paid')`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(5);
  }));

  it("all/any mode changes only configured criteria and never bypasses a required task", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set minimum_referrals=1,criteria_mode='all' where reward_type='wheel'`;
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${userId},200,true,'paid')`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`update public.reward_settings set criteria_mode='any',task_required=true where reward_type='wheel'`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Verified task required");
    await sql`update public.reward_settings set task_required=false where reward_type='wheel'`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));

  it("snapshots new deposit multipliers, allocates once, and blocks incomplete withdrawals", async () => fixture(async (sql) => {
    await sql`update public.turnover_settings set enabled=true,deposit_multiplier=5`;
    await sql`insert into public.deposit_orders(user_id,amount,credited,status,created_at) values(${userId},200,true,'paid',now()-interval '2 seconds')`;
    await sql`update public.turnover_obligations set created_at=now()-interval '1 second'`;
    await sql`update public.turnover_settings set deposit_multiplier=10`;
    await expect(sql.savepoint(async (tx) => { await tx`insert into public.withdrawal_requests(user_id,amount) values(${userId},100)`; })).rejects.toThrow("Turnover requirement incomplete");
    await sql`update public.turnover_contributions set percentage=50 where category='slots'`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','round-1','slots',400,100,400,now())`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','round-1','slots',400,100,400,now()) on conflict(provider,event_id) do nothing`;
    const [obligation] = await sql`select required,completed,multiplier from public.turnover_obligations`;
    expect(Number(obligation?.["required"])).toBe(1000);
    expect(Number(obligation?.["completed"])).toBe(200);
    expect(Number(obligation?.["multiplier"])).toBe(5);
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','round-2','slots',1600,100,1600,now())`;
    await sql`insert into public.withdrawal_requests(user_id,amount) values(${userId},100)`;
  }));

  it("old wagers cannot satisfy new obligations and one wager cannot fulfill two obligations twice", async () => fixture(async (sql) => {
    await sql`insert into public.turnover_obligations(user_id,source_type,source_id,principal,multiplier,required,created_at) values(${userId},'deposit',gen_random_uuid(),100,1,100,now()-interval '1 second'),(${userId},'reward',gen_random_uuid(),100,1,100,now()-interval '1 second')`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','old-round','slots',200,100,200,now()-interval '2 seconds')`;
    const [before] = await sql`select sum(completed) as total from public.turnover_obligations`;
    expect(Number(before?.["total"])).toBe(0);
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','new-round','slots',150,100,150,now())`;
    const [after] = await sql`select sum(completed) as total from public.turnover_obligations`;
    expect(Number(after?.["total"])).toBe(150);
  }));

  it("reward settings and their audit record save together", async () => fixture(async (sql) => {
    await sql`select public.save_reward_control('{"reward_type":"wheel","minimum_deposit":200,"minimum_referrals":10}'::jsonb,'test-admin')`;
    const [setting] = await sql`select minimum_deposit,minimum_referrals from public.reward_settings where reward_type='wheel'`;
    await sql`select public.save_reward_control('{"reward_type":"wheel","advanced_rules":[{"key":"rounds","type":"rounds","target":3}],"claim_repeat_mode":"once"}'::jsonb,'test-admin')`;
    const [advanced] = await sql`select advanced_rules,claim_repeat_mode from public.reward_settings where reward_type='wheel'`;
    expect(advanced?.["advanced_rules"]).toEqual([{ key: "rounds", type: "rounds", target: 3 }]);
    expect(advanced?.["claim_repeat_mode"]).toBe("once");
    const [audit] = await sql`select count(*) as count from public.reward_audit_log where actor='test-admin'`;
    expect(Number(setting?.["minimum_deposit"])).toBe(200);
    expect(Number(setting?.["minimum_referrals"])).toBe(10);
    expect(Number(audit?.["count"])).toBe(2);
  }));
  it("checks turnover again on withdrawal release but allows rejection", async () => fixture(async (sql) => {
    await sql`insert into public.withdrawal_requests(user_id,amount) values(${userId},100)`;
    await sql`update public.turnover_settings set enabled=true,deposit_multiplier=1`;
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${userId},200,true,'paid')`;
    await expect(sql.savepoint(async (tx) => { await tx`update public.withdrawal_requests set status='success' where user_id=${userId}`; })).rejects.toThrow("Turnover requirement incomplete");
    await sql`update public.withdrawal_requests set status='failed' where user_id=${userId}`;
  }));
  it("rejects foreign currency rather than mixing it with the BDT balance", async () => fixture(async (sql) => {
    await expect(sql.savepoint(async (tx) => { await tx`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at,currency_code) values(${userId},'test-provider','usd-round','slots',200,100,200,now(),'USD')`; })).rejects.toThrow("check constraint");
  }));
  it("creates exactly one bonus obligation from the atomic completed claim", async () => fixture(async (sql) => {
    await sql`update public.turnover_settings set enabled=true`;
    await sql`update public.reward_settings set bonus_turnover_multiplier=10 where reward_type='wheel'`;
    await sql`insert into public.deposit_orders(user_id,amount,credited,status) values(${userId},200,true,'paid')`;
    const requestId = "00000000-0000-4000-8000-000000000112";
    await sql`select public.claim_reward('wheel',${requestId})`;
    await sql`select public.claim_reward('wheel',${requestId})`;
    const [obligations] = await sql`select count(*) as count,sum(required) as required from public.turnover_obligations`;
    expect(Number(obligations?.["count"])).toBe(1);
    expect(Number(obligations?.["required"])).toBe(50);
  }));
  it("raw game logs do not satisfy verified-turnover claim eligibility", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,minimum_turnover=200 where reward_type='wheel'`;
    await sql`insert into public.game_bet_logs(user_id,bet_amount) values(${userId},1000)`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','verified-round','slots',200,100,200,now())`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("daily rules ignore an earlier day's deposit while lifetime rules count it", async () => fixture(async (sql) => {
    await sql`insert into public.deposit_orders(user_id,amount,credited,status,created_at) values(${userId},200,true,'paid',now()-interval '2 days')`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`update public.reward_settings set criteria_period='lifetime' where reward_type='wheel'`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(5);
  }));
  it("app download is required until recorded and is recorded only once per member", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,require_app_download=true where reward_type='wheel'`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`select public.mark_app_download()`;
    await sql`select public.mark_app_download()`;
    const [downloads] = await sql`select count(*) as count from public.member_app_downloads`;
    expect(Number(downloads?.["count"])).toBe(1);
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("daily bet counts the verified stake, not the reduced turnover contribution", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,minimum_bet=300 where reward_type='wheel'`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','bet-1','slots',200,50,100,now())`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'test-provider','bet-2','slots',100,50,50,now())`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("a free personal wheel task pays its fixed reward once and then the general rules apply again", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set personal_task_override=true where reward_type='wheel'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'wheel','free',1,25,'once','test-admin')`;
    const [task] = await sql`select t->>'id' as id, t->>'status' as status from (select public.start_reward_task('wheel') as t) q`;
    expect(task?.["status"]).toBe("verified");
    await sql`select public.claim_reward('wheel',gen_random_uuid(),${String(task?.["id"])}::uuid)`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(25);
    const [assignment] = await sql`select enabled from public.reward_custom_tasks where user_id=${userId}`;
    expect(assignment?.["enabled"]).toBe(false);
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
  }));
  it("a personal app-download task verifies only after the download is recorded", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,created_by) values(${userId},'egg','app_download',1,10,'test-admin')`;
    const [task] = await sql`select t->>'id' as id from (select public.start_reward_task('egg') as t) q`;
    const id = String(task?.["id"]);
    const [before] = await sql`select (public.submit_reward_task(${id}::uuid))->>'verified' as verified`;
    expect(before?.["verified"]).toBe("false");
    await sql`select public.mark_app_download()`;
    const [after] = await sql`select (public.submit_reward_task(${id}::uuid))->>'verified' as verified`;
    expect(after?.["verified"]).toBe("true");
  }));
  it("members cannot write verified turnover events or call private rule-save operations", async () => fixture(async (sql) => {
    const [privileges] = await sql`select has_table_privilege('authenticated','public.verified_turnover_events','INSERT') as insert_allowed,has_function_privilege('authenticated','public.save_reward_control(jsonb,text)','EXECUTE') as save_allowed`;
    expect(privileges?.["insert_allowed"]).toBe(false);
    expect(privileges?.["save_allowed"]).toBe(false);
  }));

  it("a UID deposit task counts only the chosen deposit channel", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,deposit_channel,created_by) values(${userId},'egg','deposit',100,10,'bkash','test-admin')`;
    const [task] = await sql`select t->>'id' as id from (select public.start_reward_task('egg') as t) q`;
    const id = String(task?.["id"]);
    await sql`insert into public.deposit_orders(user_id,amount,credited,status,method_label) values(${userId},100,true,'paid','Nagad')`;
    const [wrong] = await sql`select public.submit_reward_task(${id}::uuid)->>'verified' as verified`;
    expect(wrong?.["verified"]).toBe("false");
    await sql`insert into public.deposit_orders(user_id,amount,credited,status,method_label) values(${userId},100,true,'paid','bKash · Go Pay')`;
    const [right] = await sql`select public.submit_reward_task(${id}::uuid)->>'verified' as verified`;
    expect(right?.["verified"]).toBe("true");
  }));
  it("a daily personal task expires at the daily reset and a later day gets a new session", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','deposit',100,10,'daily','test-admin')`;
    const [task] = await sql`select t->>'id' as id from (select public.start_reward_task('egg') as t) q`;
    const [expiry] = await sql`select expires_at<=date_trunc('day',now())+interval '1 day' as capped from public.reward_task_sessions where id=${String(task?.["id"])}::uuid`;
    expect(expiry?.["capped"]).toBe(true);
    await sql`update public.reward_task_sessions set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where id=${String(task?.["id"])}::uuid`;
    const [next] = await sql`select public.start_reward_task('egg')->>'id' as id`;
    expect(next?.["id"]).not.toBe(task?.["id"]);
  }));
  it("the same one-time personal task cannot be re-enabled to pay again", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set personal_task_override=true where reward_type='wheel'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'wheel','free',1,25,'once','test-admin')`;
    const [task] = await sql`select public.start_reward_task('wheel')->>'id' as id`;
    await sql`select public.claim_reward('wheel',gen_random_uuid(),${String(task?.["id"])}::uuid)`;
    await sql`update public.reward_custom_tasks set enabled=true where user_id=${userId}`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.start_reward_task('wheel')`; })).rejects.toThrow("One-time task already claimed");
  }));
  it("an app download personal task always pays once, even if daily is requested", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set personal_task_override=true where reward_type='wheel'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'wheel','app_download',1,10,'daily','test-admin')`;
    const [mode] = await sql`select repeat_mode from public.reward_custom_tasks where user_id=${userId}`;
    expect(mode?.["repeat_mode"]).toBe("once");
    await sql`select public.mark_app_download()`;
    const [task] = await sql`select public.start_reward_task('wheel')->>'id' as id`;
    await sql`select public.submit_reward_task(${String(task?.["id"])}::uuid)`;
    await sql`select public.claim_reward('wheel',gen_random_uuid(),${String(task?.["id"])}::uuid)`;
    await sql`update public.reward_custom_tasks set enabled=true,repeat_mode='daily' where user_id=${userId}`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.start_reward_task('wheel')`; })).rejects.toThrow("One-time task already claimed");
  }));
  it("non-free personal tasks keep the general claim criteria unless the administrator enables an override", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,created_by) values(${userId},'wheel','custom',1,25,'test-admin')`;
    const [task] = await sql`select public.start_reward_task('wheel')->>'id' as id`;
    await sql`update public.reward_task_sessions set status='verified' where id=${String(task?.["id"])}::uuid`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid(),${String(task?.["id"])}::uuid)`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`update public.reward_settings set personal_task_override=true where reward_type='wheel'`;
    await sql`select public.claim_reward('wheel',gen_random_uuid(),${String(task?.["id"])}::uuid)`;
  }));
  it("a one-time reward rejects a new request after the first successful claim", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,claim_repeat_mode='once' where reward_type='wheel'`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("One-time reward already claimed");
  }));
  it("category and provider bet rules use verified records only from the selected category/provider", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,advanced_rules='[{"key":"cat","type":"category_bet","target":100,"category":"slots"},{"key":"prov","type":"provider_bet","target":100,"provider":"real-provider"}]' where reward_type='wheel'`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'other-provider','round-1','sports',200,100,200,now())`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'real-provider','round-2','slots',100,100,100,now())`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("first deposit rules never substitute a later deposit from the selected channel", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,advanced_rules='[{"key":"first","type":"first_deposit","target":100,"deposit_channel":"bkash"}]' where reward_type='wheel'`;
    await sql`insert into public.deposit_orders(user_id,amount,credited,status,method_label,created_at) values(${userId},50,true,'paid','bkash',now()-interval '1 minute'),(${userId},200,true,'paid','bkash',now())`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
  }));
  it("verified bet count requires the configured number, not just a large stake", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,advanced_rules='[{"key":"rounds","type":"rounds","target":2}]' where reward_type='wheel'`;
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'provider','count-1','slots',1000,100,1000,now())`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`insert into public.verified_turnover_events(user_id,provider,event_id,category,stake,contribution,qualifying_amount,occurred_at) values(${userId},'provider','count-2','slots',1,100,1,now())`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("login streak requires consecutive days and cannot be inflated by repeated sessions", async () => fixture(async (sql) => {
    await sql`select public.record_member_login_day()`;
    await sql`select public.record_member_login_day()`;
    await sql`insert into public.member_login_days(user_id,login_day) values(${userId},current_date-1),(${userId},current_date-3)`;
    const [streak] = await sql`select public.reward_login_streak(${userId}::uuid) as n`;
    expect(streak?.["n"]).toBe(2);
    const [days] = await sql`select count(*) as n from public.member_login_days where user_id=${userId}`;
    expect(Number(days?.["n"])).toBe(3);
  }));
  it("social joining does not unlock a reward until the administrator approves it", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,advanced_rules='[{"key":"social","type":"social","target":1,"title":"Join channel","url":"https://t.me/test"}]' where reward_type='wheel'`;
    const [task] = await sql`select public.request_reward_rule_review('wheel','social')->>'id' as id`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('wheel',gen_random_uuid())`; })).rejects.toThrow("Reward criteria incomplete");
    await sql`update public.reward_task_sessions set status='verified',verified_at=now(),verified_by='test-admin' where id=${String(task?.["id"])}::uuid`;
    await sql`select public.claim_reward('wheel',gen_random_uuid())`;
  }));
  it("saving a personal task records the task, audit and member notification together", async () => fixture(async (sql) => {
    await sql`insert into public.payment_types(code) values('bkash')`;
    const input = JSON.stringify({uid:'1000000',reward_type:'wheel',task_type:'deposit',target_value:100,reward_amount:10,enabled:true,deposit_channel:'bkash'});
    await sql`select public.save_extra_reward_task_control(${input}::jsonb,'test-admin')`;
    const [counts] = await sql`select (select count(*) from public.reward_custom_tasks) as tasks,(select count(*) from public.reward_audit_log where action='reward_extra_task_saved') as audit,(select count(*) from public.member_notifications where user_id=${userId}) as notices`;
    expect([Number(counts?.["tasks"]),Number(counts?.["audit"]),Number(counts?.["notices"])]).toEqual([1,1,1]);
  }));
  it("a Free egg bypasses ordinary deposit/tasks and credits the fixed gift exactly once", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set task_required=true,eligibility='depositors',personal_task_override=false where reward_type='egg'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin')`;
    const [task] = await sql`select public.start_reward_task('egg')->>'id' as id`;
    const id = String(task?.["id"]);
    const request = "00000000-0000-4000-8000-000000000119";
    await sql`select public.claim_reward('egg',${request}::uuid,${id}::uuid)`;
    await sql`select public.claim_reward('egg',${request}::uuid,${id}::uuid)`;
    const [result] = await sql`select balance,(select count(*) from public.reward_claims) as claims from public.app_accounts where user_id=${userId}`;
    expect(Number(result?.["balance"])).toBe(10);
    expect(Number(result?.["claims"])).toBe(1);
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('egg',gen_random_uuid(),${id}::uuid)`; })).rejects.toThrow();
  }));
  it("an extra Free egg does not use ordinary daily claims or task limits", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,daily_claim_limit=1,daily_task_limit=1,cooldown_seconds=0 where reward_type='egg'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin')`;
    await sql`insert into public.reward_task_sessions(user_id,reward_type,verification_method,status,expires_at) values(${userId},'egg','automatic','used',now()+interval '1 hour')`;
    await sql`select public.claim_reward('egg',gen_random_uuid())`;
    const [task] = await sql`select public.start_reward_task('egg')->>'id' as id`;
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(task?.["id"])}::uuid)`;
    const [result] = await sql`select balance,(select count(*) from public.reward_claims) as claims from public.app_accounts where user_id=${userId}`;
    expect(Number(result?.["balance"])).toBe(15);
    expect(Number(result?.["claims"])).toBe(2);
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('egg',gen_random_uuid())`; })).rejects.toThrow("Daily claim limit reached");
  }));
  it("ordinary task sessions stay separate and a Free gift leaves the ordinary allowance untouched", async () => fixture(async (sql) => {
    await sql`update public.reward_settings set require_deposit=false,task_required=true,daily_claim_limit=1,cooldown_seconds=0 where reward_type='egg'`;
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin')`;
    await sql`insert into public.reward_task_sessions(user_id,reward_type,verification_method,status,created_at,expires_at) values(${userId},'egg','manual_review','pending',now()-interval '2 days',now()-interval '1 day')`;
    const [gift] = await sql`select public.start_reward_task('egg')->>'id' as id`;
    const [regular] = await sql`select public.start_regular_reward_task('egg')->>'id' as id`;
    const [sessions] = await sql`select count(*) as n from public.reward_task_sessions where status IN ('started','pending','verified')`;
    expect(Number(sessions?.["n"])).toBe(2);
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(gift?.["id"])}::uuid)`;
    await sql`update public.reward_task_sessions set status='verified' where id=${String(regular?.["id"])}::uuid`;
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(regular?.["id"])}::uuid)`;
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(15);
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('egg',gen_random_uuid())`; })).rejects.toThrow("Daily claim limit reached");
  }));
  it("a Free gift cannot authorize another member or an expired assignment", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin')`;
    const [task] = await sql`select public.start_reward_task('egg')->>'id' as id`;
    const id = String(task?.["id"]);
    await expect(sql.savepoint(async (tx) => {
      await tx`select set_config('test.user_id',${otherId},true)`;
      await tx`select public.claim_reward('egg',gen_random_uuid(),${id}::uuid)`;
    })).rejects.toThrow();
    await sql`update public.reward_custom_tasks set expires_at=now()-interval '1 second' where user_id=${userId}`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('egg',gen_random_uuid(),${id}::uuid)`; })).rejects.toThrow();
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(0);
  }));
  it("each new Free send is separately claimable on the same day without overwriting history", async () => fixture(async (sql) => {
    const input = JSON.stringify({ uid: "1000000", reward_type: "egg", task_type: "free", target_value: 1, reward_amount: 10, enabled: true, repeat_mode: "once" });
    const [first] = await sql`select public.save_extra_reward_task_control(${input}::jsonb,'test-admin')->>'id' as id`;
    const [ticket] = await sql`select public.start_uid_free_reward_task('egg',${String(first?.["id"])}::uuid)->>'id' as id`;
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(ticket?.["id"])}::uuid)`;
    const [second] = await sql`select public.save_extra_reward_task_control(${input}::jsonb,'test-admin')->>'id' as id`;
    expect(second?.["id"]).not.toBe(first?.["id"]);
    const [next] = await sql`select public.start_uid_free_reward_task('egg',${String(second?.["id"])}::uuid)->>'id' as id`;
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(next?.["id"])}::uuid)`;
    const [result] = await sql`select balance,(select count(*) from public.reward_claims) as claims from public.app_accounts where user_id=${userId}`;
    expect(Number(result?.["balance"])).toBe(20);
    expect(Number(result?.["claims"])).toBe(2);
    expect(await sql`select id from public.my_available_extra_rewards()`).toHaveLength(0);
  }));
  it("selects the requested Free gift and rejects another member or a retired gift", async () => fixture(async (sql) => {
    await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin'),(${userId},'egg','free',1,25,'once','test-admin')`;
    const [gift] = await sql`select id from public.reward_custom_tasks where reward_amount=25`;
    const id = String(gift?.["id"]);
    await expect(sql.savepoint(async (tx) => { await tx`select set_config('test.user_id',${otherId},true)`; await tx`select public.start_uid_free_reward_task('egg',${id}::uuid)`; })).rejects.toThrow("Free gift is not available");
    const [ticket] = await sql`select public.start_uid_free_reward_task('egg',${id}::uuid)->>'id' as id`;
    const [selected] = await sql`select fixed_reward from public.reward_task_sessions where id=${String(ticket?.["id"])}::uuid`;
    expect(Number(selected?.["fixed_reward"])).toBe(25);
    await sql`select public.delete_extra_reward_task_control(${id}::uuid,'test-admin')`;
    await expect(sql.savepoint(async (tx) => { await tx`select public.claim_reward('egg',gen_random_uuid(),${String(ticket?.["id"])}::uuid)`; })).rejects.toThrow();
    expect(await sql`select id from public.my_available_extra_rewards()`).toHaveLength(1);
    const [account] = await sql`select balance from public.app_accounts where user_id=${userId}`;
    expect(Number(account?.["balance"])).toBe(0);
  }));
  it("deleting a completed gift preserves its claim and wallet credit", async () => fixture(async (sql) => {
    const [gift] = await sql`insert into public.reward_custom_tasks(user_id,reward_type,task_type,target_value,reward_amount,repeat_mode,created_by) values(${userId},'egg','free',1,10,'once','test-admin') returning id`;
    const [ticket] = await sql`select public.start_uid_free_reward_task('egg',${String(gift?.["id"])}::uuid)->>'id' as id`;
    await sql`select public.claim_reward('egg',gen_random_uuid(),${String(ticket?.["id"])}::uuid)`;
    await sql`select public.delete_extra_reward_task_control(${String(gift?.["id"])}::uuid,'test-admin')`;
    const [result] = await sql`select balance,(select count(*) from public.reward_claims) as claims from public.app_accounts where user_id=${userId}`;
    expect(Number(result?.["balance"])).toBe(10);
    expect(Number(result?.["claims"])).toBe(1);
  }));
  it("Free gifts do not replace ordinary assignments and expired sends are rejected", async () => fixture(async (sql) => {
    const common = { uid: "1000000", reward_type: "egg", target_value: 1, reward_amount: 10, enabled: true };
    const [gift] = await sql`select public.save_extra_reward_task_control(${JSON.stringify({ ...common, task_type: "free" })}::jsonb,'test-admin')->>'id' as id`;
    const [regular] = await sql`select public.save_extra_reward_task_control(${JSON.stringify({ ...common, task_type: "deposit" })}::jsonb,'test-admin')->>'id' as id`;
    const [updated] = await sql`select public.save_extra_reward_task_control(${JSON.stringify({ ...common, task_type: "deposit", target_value: 50 })}::jsonb,'test-admin')->>'id' as id`;
    expect(updated?.["id"]).toBe(regular?.["id"]);
    expect(updated?.["id"]).not.toBe(gift?.["id"]);
    const [ticket] = await sql`select public.start_reward_task('egg')->>'custom_task_id' as id`;
    expect(ticket?.["id"]).toBe(regular?.["id"]);
    await expect(sql.savepoint(async (tx) => { await tx`select public.save_extra_reward_task_control(${JSON.stringify({ ...common, task_type: "free", expires_at: "2020-01-01T00:00:00Z" })}::jsonb,'test-admin')`; })).rejects.toThrow("Task expiry must be in the future");
    expect(await sql`select id from public.reward_custom_tasks`).toHaveLength(2);
    const [disabled] = await sql`select public.save_extra_reward_task_control(${JSON.stringify({ ...common, id: String(gift?.["id"]), task_type: "free", enabled: false, expires_at: "2020-01-01T00:00:00Z" })}::jsonb,'test-admin')->>'enabled' as enabled`;
    expect(disabled?.["enabled"]).toBe("false");
  }));
  it("sequence values can grow to 8 and 9 digits without truncation", async () => fixture(async (sql) => {
    await sql`select setval('public.app_account_uid_seq',10000000,false)`;
    const [eight] = await sql`select public.next_member_uid() as uid`;
    expect(eight?.["uid"]).toBe('10000000');
    await sql`select setval('public.app_account_uid_seq',100000000,false)`;
    const [nine] = await sql`select public.next_member_uid() as uid`;
    expect(nine?.["uid"]).toBe('100000000');
  }));
});