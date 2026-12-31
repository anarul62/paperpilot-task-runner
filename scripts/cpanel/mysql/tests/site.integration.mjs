/** Real MySQL/MariaDB run of the money, reward and access rules. Needs an EMPTY test database. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import path from "node:path";
import { openDatabase } from "../database.mjs";
import { installDatabase } from "../install.mjs";
import { memberAccounts, memberAuthHandler } from "../app/members.mjs";
import { dataClient } from "../app/query.mjs";

if (!process.env.DB_NAME?.includes("test")) throw new Error("Use a database whose name contains 'test'");
const db = openDatabase(process.env);
const admin = dataClient(db);
const accounts = memberAccounts(db);
const auth = memberAuthHandler(accounts, (id) => dataClient(db, id));
let phone = 1700000000;

const ok = ({ data, error }) => { assert.equal(error, null, JSON.stringify(error)); return data; };
const refused = ({ error }, pattern) => assert.match(error?.message ?? "no error", pattern);
async function member(extra = {}) {
  const login = `+880${phone += 1}`;
  const { id } = await accounts.session(await accounts.signUp(login, "secret-1", "test"));
  const account = ok(await admin.from("app_accounts").insert({ user_id: id, phone: login, nickname: login, ...extra }).select().single());
  return { id, login, uid: account.uid, client: dataClient(db, id) };
}
const balance = async (id) => ok(await admin.from("app_accounts").select("balance").eq("user_id", id).single()).balance;
const order = (user, amount, extra = {}) => admin.from("deposit_orders").insert({ order_sn: `T${randomUUID()}`, user_id: user.id, phone: user.login, amount, status: "pending", method_label: "bKash · AstroPay", ...extra }).select().single().then(ok);
const settings = async (patch) => ok(await admin.rpc("save_reward_control", { p_actor: "test", p_settings: { reward_type: "egg", enabled: true, require_deposit: false, minimum_deposit: 0,
  minimum_turnover: 0, minimum_bet: 0, minimum_referrals: 0, require_app_download: false, advanced_rules: [], eligibility: "all", cooldown_seconds: 0, daily_claim_limit: 2, claim_repeat_mode: "daily",
  winning_probability: 100, individual_reward: 25, task_required: false, bonus_turnover_multiplier: 0, expires_at: null, ...patch } }));
const claim = (user, input = {}) => user.client.rpc("claim_reward", { p_reward_type: "egg", p_request_id: randomUUID(), ...input });

const play = (who, serial, bet, win) => admin.rpc("settle_game_round", { p_user_id: who.id, p_uid: who.uid, p_game_code: "802", p_serial: serial, p_bet: bet, p_win: win }).then(ok);
const manualPlay = (who, serial, bet, win, demoOnly = false) => admin.rpc("settle_manual_game_event", { p_uid: who.uid, p_serial: serial, p_game_code: "802", p_round: "", p_bet: bet, p_win: win, p_currency: "BDT", p_demo_only: demoOnly }).then(ok);
const verifiedPlay = (who, serial, bet, win, round) => admin.rpc("settle_verified_round_event", { p_uid: who.uid, p_serial: serial, p_game_code: "802", p_rounds: [round], p_bet: bet, p_win: win, p_currency: "BDT", p_max_multiplier: 1.05 }).then(ok);

const call = (action, body, headers = {}) => auth(new Request(`https://shop.test/api/local/auth/${action}`, { method: body ? "POST" : "GET",
  headers: { ...(body ? { "content-type": "application/json", origin: "https://shop.test" } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }));

before(async () => {
  assert.equal(await installDatabase(db, path.resolve(import.meta.dirname, "../database")), true);
  assert.equal(await installDatabase(db, path.resolve(import.meta.dirname, "../database")), false);
  await settings({});
  ok(await admin.rpc("save_turnover_control", { p_actor: "test", p_settings: { enabled: false, deposit_multiplier: 0, withdrawal_lock: true }, p_contributions: [{ category: "Slots", percentage: 50 }] }));
});
after(() => db.close());

test("members get sequential UIDs from 1000000 and defaults", async () => {
  const [first, second] = [await member(), await member()];
  assert.match(first.uid, /^10000\d\d$/);
  assert.equal(Number(second.uid), Number(first.uid) + 1);
  assert.equal(await balance(first.id), 0);
});

test("a paid deposit is credited once, even when ten notices arrive together", async () => {
  const user = await member();
  const deposit = await order(user, 500.25);
  const results = await Promise.all(Array.from({ length: 10 }, () => admin.rpc("settle_deposit_order", { p_order_sn: deposit.order_sn }).then(ok)));
  assert.equal(results.filter((item) => item.result === "credited").length, 1);
  assert.equal(await balance(user.id), 500.25);
});

test("a signed game round changes the wallet once and never below zero", async () => {
  const [user, other, demo] = [await member({ balance: 100 }), await member({ balance: 100 }), await member({ balance: 100, demo: true })];
  const serial = randomUUID();
  const results = await Promise.all(Array.from({ length: 10 }, () => play(user, serial, 30, 45.5)));
  assert.equal(results.filter((item) => item.result === "settled").length, 1);
  assert.equal(await balance(user.id), 115.5);
  assert.equal((await play(user, serial, 30, 900)).result, "conflict");
  assert.equal((await play(other, serial, 30, 45.5)).result, "conflict");
  assert.equal((await play(user, randomUUID(), 500, 0)).result, "insufficient");
  assert.equal((await play(demo, randomUUID(), 1, 0)).result, "demo_account");
  assert.equal(await balance(user.id), 115.5);
  assert.equal(await balance(other.id), 100);
  refused(await user.client.rpc("settle_game_round", {}), /permission denied/);
});

test("manual keyed and verified-round events settle once with a claimed bet", async () => {
  const [user, demo] = [await member({ balance: 100 }), await member({ balance: 20, demo: true })];
  const round = `R${randomUUID()}`;
  assert.deepEqual(await verifiedPlay(user, `bet-${round}`, 10, 0, round), { result: "settled", balance: 90 });
  assert.deepEqual(await verifiedPlay(user, `win-${round}`, 0, 10.5, round), { result: "settled", balance: 100.5 });
  assert.deepEqual(await verifiedPlay(user, `win-${round}`, 0, 10.5, round), { result: "duplicate", balance: 100.5 });
  assert.equal((await verifiedPlay(user, `excess-${round}`, 0, 1000, round)).result, "unverified");
  assert.equal((await manualPlay(demo, `demo-${round}`, 2, 0, true)).result, "settled");
  assert.equal(await balance(demo.id), 18);
  refused(await user.client.rpc("settle_manual_game_event", {}), /permission denied/);
});

test("a reward pays once per request and respects the daily limit under concurrency", async () => {
  await settings({});
  const user = await member();
  const id = randomUUID();
  const same = await Promise.all([1, 2, 3].map(() => claim(user, { p_request_id: id }).then(ok)));
  assert.equal(same.filter((item) => !item.duplicate).length, 1);
  assert.equal(await balance(user.id), 25);
  const rest = await Promise.all(Array.from({ length: 5 }, () => claim(user)));
  assert.equal(rest.filter((item) => !item.error).length, 1);
  assert.equal(await balance(user.id), 50);
  refused(await claim(user), /Daily claim limit/);
});

test("deposit criteria block a claim until a real deposit is settled", async () => {
  await settings({ require_deposit: true, minimum_deposit: 100 });
  const user = await member();
  refused(await claim(user), /criteria incomplete.*deposit/);
  const deposit = await order(user, 100);
  refused(await claim(user), /criteria incomplete/);
  ok(await admin.rpc("settle_deposit_order", { p_order_sn: deposit.order_sn }));
  assert.equal(ok(await user.client.rpc("reward_criteria_status", { p_reward_type: "egg" })).eligible, true);
  assert.equal(ok(await claim(user)).reward_amount, 25);
  assert.equal(await balance(user.id), 125);
});

test("a UID free gift is claimed once and another member cannot use it", async () => {
  await settings({ require_deposit: true });
  const [user, other] = [await member(), await member()];
  const gift = ok(await admin.rpc("save_extra_reward_task_control", { p_actor: "test", p_task: { uid: user.uid, reward_type: "egg", task_type: "free", target_value: 1, reward_amount: 77, enabled: true } }));
  assert.equal(ok(await user.client.rpc("my_available_extra_rewards")).length, 1);
  refused(await other.client.rpc("start_uid_free_reward_task", { p_reward_type: "egg", p_gift_id: gift.id }), /not available/);
  const session = ok(await user.client.rpc("start_uid_free_reward_task", { p_reward_type: "egg", p_gift_id: gift.id }));
  refused(await claim(other, { p_task_session_id: session.id }), /required|incomplete/);
  assert.equal(ok(await claim(user, { p_task_session_id: session.id })).reward_amount, 77);
  refused(await claim(user, { p_task_session_id: session.id }), /./);
  assert.equal(await balance(user.id), 77);
  assert.equal(ok(await user.client.from("member_notifications").select("title")).length, 1);
});

test("a deposit task verifies only deposits in its channel after it started", async () => {
  await settings({ personal_task_override: true, require_deposit: true });
  const user = await member();
  await admin.rpc("settle_deposit_order", { p_order_sn: (await order(user, 900)).order_sn });
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  ok(await admin.rpc("save_extra_reward_task_control", { p_actor: "test", p_task: { uid: user.uid, reward_type: "egg", task_type: "deposit", target_value: 200, reward_amount: 10, enabled: true, deposit_channel: "bkash" } }));
  const session = ok(await user.client.rpc("start_reward_task", { p_reward_type: "egg" }));
  assert.equal(ok(await user.client.rpc("submit_reward_task", { p_session_id: session.id })).verified, false);
  await admin.rpc("settle_deposit_order", { p_order_sn: (await order(user, 200, { method_label: "Nagad · AstroPay" })).order_sn });
  assert.equal(ok(await user.client.rpc("submit_reward_task", { p_session_id: session.id })).progress, 0);
  await admin.rpc("settle_deposit_order", { p_order_sn: (await order(user, 200)).order_sn });
  assert.equal(ok(await user.client.rpc("submit_reward_task", { p_session_id: session.id })).verified, true);
  assert.equal(ok(await claim(user, { p_task_session_id: session.id })).reward_amount, 10);
  await settings({ personal_task_override: false });
});

test("turnover blocks withdrawal until verified bets complete it", async () => {
  ok(await admin.rpc("save_turnover_control", { p_actor: "test", p_settings: { enabled: true, deposit_multiplier: 1, withdrawal_lock: true }, p_contributions: [] }));
  const user = await member();
  const withdrawal = () => admin.from("withdrawal_requests").insert({ order_sn: `W${randomUUID()}`, user_id: user.id, phone: user.login, amount: 50, status: "pending" }).select().single();
  await admin.rpc("settle_deposit_order", { p_order_sn: (await order(user, 100)).order_sn });
  assert.equal(ok(await user.client.rpc("turnover_user_summary")).remaining, 100);
  refused(await withdrawal(), /Turnover requirement incomplete/);
  const bet = { user_id: user.id, provider: "p", event_id: randomUUID(), category: "Slots", stake: 200, occurred_at: new Date().toISOString() };
  ok(await admin.from("verified_turnover_events").insert(bet));
  assert.equal((await admin.from("verified_turnover_events").insert(bet)).error.code, "23505");
  assert.equal(ok(await user.client.rpc("turnover_user_summary")).remaining, 0);
  ok(await withdrawal());
  ok(await admin.rpc("save_turnover_control", { p_actor: "test", p_settings: { enabled: false, deposit_multiplier: 0, withdrawal_lock: true }, p_contributions: [] }));
});

test("a member reaches only their own data and cannot edit money", async () => {
  const [user, other] = [await member({ balance: 10 }), await member({ balance: 20 })];
  assert.deepEqual(ok(await user.client.from("app_accounts").select("uid")).map((row) => row.uid), [user.uid]);
  assert.equal(ok(await user.client.from("app_accounts").select("uid").eq("user_id", other.id).maybeSingle()), null);
  refused(await user.client.from("app_accounts").update({ balance: 999 }).eq("user_id", user.id), /permission denied/);
  ok(await user.client.from("app_accounts").update({ nickname: "x" }).eq("user_id", other.id));
  assert.notEqual(ok(await admin.from("app_accounts").select("nickname").eq("user_id", other.id).single()).nickname, "x");
  for (const table of ["pay_settings", "admin_users", "domain_license_activations", "site_config"]) refused(await user.client.from(table).select("*"), /permission denied/);
  refused(await user.client.rpc("settle_deposit_order", { p_order_sn: "x" }), /permission denied/);
  refused(await user.client.from("withdrawal_requests").insert({}), /permission denied/);
});

test("support keeps one open ticket, counts unread and never deletes history", async () => {
  const user = await member();
  const post = (body, extra = {}) => admin.rpc("support_post_message", { p_uid: user.uid, p_user_id: user.id, p_sender: "user", p_body: body, p_topic: "deposit", p_images: [], ...extra }).then(ok);
  const sent = await Promise.all([post("one"), post("two"), post("three")]);
  assert.equal(new Set(sent.map((item) => item.ticket.id)).size, 1);
  const { id } = sent[0].ticket;
  assert.equal((await post("reply", { p_sender: "admin", p_ticket_id: id })).ticket.status, "in_progress");
  refused(await admin.from("support_messages").delete().eq("ticket_id", id), /cannot be deleted/);
  ok(await admin.from("support_tickets").update({ status: "closed" }).eq("id", id).neq("status", "closed").select("id"));
  assert.equal((await post("late", { p_sender: "admin", p_ticket_id: id })).error, "ticket_closed");
  assert.notEqual((await post("again")).ticket.id, id);
});

test("filters, paging, upsert and optimistic updates behave like the hosted data service", async () => {
  const page = await admin.from("site_games").select("id,name", { count: "exact" }).order("sort_order").order("id").range(0, 4);
  assert.equal(page.data.length, 5);
  assert.ok(page.count >= 200);
  const user = await member();
  assert.equal(ok(await admin.from("app_accounts").select("uid").or(`phone.ilike.%${user.login.slice(4)}%,nickname.ilike.%none%`)).length, 1);
  assert.equal(ok(await admin.from("app_accounts").select("uid").or(`uid.in.(${user.uid},55555),and(uid.eq.1,balance.gt.5)`)).length, 1);
  const theme = (version) => admin.from("website_theme_settings").update({ version: version + 1 }).eq("id", "default").eq("version", version).select("version").maybeSingle();
  const { version } = ok(await admin.from("website_theme_settings").select("version").eq("id", "default").single());
  const race = await Promise.all([theme(version), theme(version)]);
  assert.equal(race.filter((item) => item.data).length, 1);
  ok(await admin.from("withdrawal_resets").upsert({ phone: "1", reset_at: "2026-01-02T03:04:05.123+00:00" }, { onConflict: "phone" }));
  ok(await admin.from("withdrawal_resets").upsert({ phone: "1", reset_at: "2026-01-03T00:00:00Z" }, { onConflict: "phone" }));
  assert.equal(ok(await admin.from("withdrawal_resets").select("reset_at").eq("phone", "1").single()).reset_at, "2026-01-03T00:00:00+00:00");
  refused(await admin.from("deposit_orders").delete(), /WHERE/);
});

test("sign-in uses a secure cookie, rejects other sites and ends old sessions on password change", async () => {
  const email = `mobile-880${phone += 1}@app.local`;
  const signedUp = await call("signup", { email, password: "secret-1" });
  assert.equal(signedUp.status, 200);
  assert.match(signedUp.headers.get("set-cookie"), /^__Host-rdx_member=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax/);
  const cookie = signedUp.headers.get("set-cookie").split(";")[0];
  assert.equal((await (await call("session", null, { cookie })).json()).user.email, email);
  assert.equal((await call("signup", { email, password: "secret-1" })).status, 409);
  assert.equal((await call("signin", { email, password: "wrong-1" })).status, 401);
  assert.equal((await call("signin", { email, password: "secret-1" }, { origin: "https://evil.test" })).status, 403);
  assert.equal((await call("password", { currentPassword: "wrong-1", password: "secret-2" }, { cookie })).status, 401);
  assert.equal((await call("password", { currentPassword: "secret-1", password: "secret-2" }, { cookie })).status, 200);
  assert.equal((await (await call("session", null, { cookie })).json()).user, null);
  assert.equal((await call("signin", { email, password: "secret-2" })).status, 200);
});


test("recent winners persist, refuse stale writes, delete individually and clear without changing wallets", async () => {
  const user = await member({ balance: 125 });
  const rows = [{ id: "winner-0", game: "JILI", nickname: "*****BRN", amount: 78.5, image: "", winTime: "" }, { id: "winner-1", game: "K3 1 min", nickname: "*****HXB", amount: 300, image: "", winTime: "" }];
  const saved = ok(await admin.from("recent_winners_settings").update({ payload: rows, version: 1 }).eq("id", "default").eq("version", 0).select("version").maybeSingle());
  assert.equal(saved.version, 1);
  assert.deepEqual(ok(await admin.from("recent_winners_settings").select("payload").eq("id", "default").single()).payload, rows);
  assert.equal(ok(await admin.from("recent_winners_settings").update({ payload: [], version: 1 }).eq("id", "default").eq("version", 0).select("version").maybeSingle()), null);
  refused(await user.client.from("recent_winners_settings").update({ payload: [] }).eq("id", "default"), /Permission|permission|not allowed/);
  ok(await admin.from("recent_winners_settings").update({ payload: rows.slice(1), version: 2 }).eq("id", "default").eq("version", 1).select("version").single());
  assert.equal(ok(await admin.from("recent_winners_settings").select("payload").eq("id", "default").single()).payload.length, 1);
  assert.equal(await installDatabase(db, path.resolve(import.meta.dirname, "../database")), false);
  assert.equal(ok(await admin.from("recent_winners_settings").select("payload").eq("id", "default").single()).payload.length, 1);
  ok(await admin.from("recent_winners_settings").update({ payload: [], version: 3 }).eq("id", "default").eq("version", 2).select("version").single());
  assert.deepEqual(ok(await admin.from("recent_winners_settings").select("payload").eq("id", "default").single()).payload, []);
  assert.equal(await balance(user.id), 125);
});
