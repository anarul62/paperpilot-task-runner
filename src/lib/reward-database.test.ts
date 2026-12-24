// @vitest-environment node
// Executes the actual reward migrations in a disposable local PostgreSQL instance.
// No connection, credentials, rows or financial activity from Lovable Cloud are used.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const userId = "00000000-0000-4000-8000-000000000101";
const otherId = "00000000-0000-4000-8000-000000000102";
const REWARD_RULES_MIGRATION = "scripts/pending_reward_rules.sql";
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
    CREATE TABLE public.deposit_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,phone text NOT NULL DEFAULT '',credited boolean NOT NULL DEFAULT false,status text NOT NULL DEFAULT 'pending',amount numeric NOT NULL DEFAULT 0,paid_money numeric,created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.game_bet_logs(user_id uuid,phone text NOT NULL DEFAULT '',bet_amount numeric NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE public.withdrawal_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,amount numeric NOT NULL,status text NOT NULL DEFAULT 'pending');
  `);
  for (const file of ["0002_create_secure_reward_control.sql", "0004_uid_extra_reward_tasks.sql", "0007_reward_criteria_and_turnover.sql", "0008_turnover_atomic_events_and_rule_saves.sql", "0009_turnover_withdrawal_release_guard.sql"]) {
    await database.exec(readFileSync(join(process.cwd(), "drizzle/migrations", file), "utf8"));
  }
  await database.exec(readFileSync(join(process.cwd(), REWARD_RULES_MIGRATION), "utf8"));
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
    const [audit] = await sql`select count(*) as count from public.reward_audit_log where actor='test-admin'`;
    expect(Number(setting?.["minimum_deposit"])).toBe(200);
    expect(Number(setting?.["minimum_referrals"])).toBe(10);
    expect(Number(audit?.["count"])).toBe(1);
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
});