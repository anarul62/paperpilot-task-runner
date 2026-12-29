import { test } from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "../database.mjs";
import { memberIdentity } from "../identity.mjs";
import { migrate } from "../migrate.mjs";
import { identityHttpHandler } from "../identity-http.mjs";

test("real MySQL identity, isolation, concurrency, expiry and rollback", async () => {
  assert.match(process.env["DB_NAME"] ?? "", /^rdx_test_[a-z0-9_]+$/, "Requires an explicitly isolated test database");
  assert.deepEqual(await migrate(process.env), { complete: true, migrations: 1 });
  assert.deepEqual(await migrate(process.env), { complete: true, migrations: 1 });
  let db = openDatabase(process.env);
  let identity = memberIdentity(db);
  try {
    const first = await identity.register({ phone: "01712345678", password: "123456" });
    const second = await identity.register({ phone: "+919876543210", password: "test-pass-2" });
    assert.equal(first.account.uid, "1000000");
    assert.equal(second.account.uid, "1000001");
    assert.equal(first.account.balance, "0.00");
    const stored = await db.read("SELECT password_hash FROM rdx_members WHERE id=?", [first.account.userId]);
    assert.ok(stored[0].password_hash.startsWith("scrypt$"));
    assert.ok(!stored[0].password_hash.includes("123456"));
    const tokens = await db.read("SELECT token_hash FROM rdx_member_sessions WHERE user_id=?", [first.account.userId]);
    assert.notEqual(tokens[0].token_hash, first.token);
    assert.equal((await identity.account(first.token)).userId, first.account.userId);
    await assert.rejects(identity.register({ phone: "+8801712345678", password: "new-pass" }), { code: "account_exists" });
    assert.equal((await db.read("SELECT COUNT(*) AS n FROM rdx_members"))[0].n, "2");
    const race = await Promise.allSettled([
      identity.register({ phone: "+14155552671", password: "race-pass-1" }),
      identity.register({ phone: "+14155552671", password: "race-pass-2" }),
    ]);
    assert.equal(race.filter((result) => result.status === "fulfilled").length, 1);
    assert.equal(race.filter((result) => result.status === "rejected" && result.reason.code === "account_exists").length, 1);
    await assert.rejects(identity.login({ phone: "+919876543210", password: "wrong" }), { code: "invalid_credentials" });
    await assert.rejects(identity.login({ phone: "+919999999999", password: "wrong" }), { code: "invalid_credentials" });
    await assert.rejects(identity.updateProfile(first.token, { userId: second.account.userId }), { code: "invalid_profile" });
    await assert.rejects(identity.updateProfile(first.token, { balance: 1000 }), { code: "invalid_profile" });
    await identity.updateProfile(first.token, { nickname: "Member one", wallet: "wallet-one" });
    assert.equal((await identity.account(first.token)).nickname, "Member one");
    assert.equal((await identity.account(second.token)).wallet, "");
    const login = await identity.login({ phone: "01712345678", password: "123456" });
    await db.close();
    db = openDatabase(process.env);
    identity = memberIdentity(db);
    assert.equal((await identity.account(login.token)).nickname, "Member one", "A new pool retains the MySQL session");
    await identity.logout(login.token);
    await assert.rejects(identity.account(login.token), { code: "unauthorized" });
    await identity.changePassword(first.token, "123456", "new-pass-123");
    await assert.rejects(identity.account(first.token), { code: "unauthorized" });
    await assert.rejects(identity.login({ phone: "01712345678", password: "123456" }), { code: "invalid_credentials" });
    const changed = await identity.login({ phone: "01712345678", password: "new-pass-123" });
    assert.equal(changed.account.userId, first.account.userId);
    await db.read("UPDATE rdx_member_sessions SET expires_at=DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 SECOND) WHERE user_id=?", [first.account.userId]);
    await assert.rejects(identity.account(changed.token), { code: "unauthorized" });
    await db.read("UPDATE rdx_members SET active=FALSE WHERE id=?", [second.account.userId]);
    await assert.rejects(identity.account(second.token), { code: "unauthorized" });
    const failed = await Promise.allSettled(Array.from({ length: 6 }, () => identity.login({ phone: "+447700900123", password: "wrong" }, "test-device")));
    assert.equal(failed.filter((result) => result.status === "rejected" && result.reason.code === "attempts_exceeded").length, 1);
    await assert.rejects(db.transaction(async (connection) => {
      await connection.execute("UPDATE rdx_accounts SET nickname='SHOULD ROLLBACK' WHERE user_id=?", [first.account.userId]);
      throw new Error("deliberate failure");
    }), /deliberate failure/);
    assert.equal((await db.read("SELECT nickname FROM rdx_accounts WHERE user_id=?", [first.account.userId]))[0].nickname, "Member one");
    const http = identityHttpHandler(identity, "https://members.example");
    const shortPassword = await http(new Request("http://localhost:3000/api/member/register", {
      method: "POST", headers: { origin: "https://members.example", "content-type": "application/json" },
      body: JSON.stringify({ phone: "+33123456789", password: "12345" }),
    }));
    assert.equal(shortPassword.status, 400);
    assert.equal((await shortPassword.json()).code, "invalid_password");
    const registerResponse = await http(new Request("http://localhost:3000/api/member/register", {
      method: "POST", headers: { origin: "https://members.example", "content-type": "application/json" },
      body: JSON.stringify({ phone: "+33123456789", password: "http-pass-123" }),
    }));
    assert.equal(registerResponse.status, 201);
    const accountResponse = await registerResponse.json();
    assert.ok(!("token" in accountResponse));
    const cookie = registerResponse.headers.get("set-cookie").split(";")[0];
    const sessionResponse = await http(new Request("http://localhost:3000/api/member/session", { headers: { cookie } }));
    assert.equal(sessionResponse.status, 200);
    assert.equal((await sessionResponse.json()).account.userId, accountResponse.account.userId);
    await db.read("UPDATE rdx_schema_migrations SET checksum=REPEAT('0',64) WHERE name='001_identity.sql'");
    await assert.rejects(migrate(process.env), /changed or is incomplete/);
    assert.equal((await db.read("SELECT COUNT(*) AS n FROM rdx_members"))[0].n, "4", "A changed migration never erases existing records");
  } finally { await db.close(); }
});