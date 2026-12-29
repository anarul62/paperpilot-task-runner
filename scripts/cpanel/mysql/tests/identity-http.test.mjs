import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalOrigin, identityHttpHandler } from "../identity-http.mjs";

function request(path, data, origin = "https://members.example") {
  return new Request(`http://localhost:3000${path}`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data) });
}

test("configured public HTTPS origin supports a proxy without accepting forged origins", async () => {
  const handler = identityHttpHandler({}, "https://members.example");
  assert.equal((await handler(request("/api/member/login", {}, "https://other.example"))).status, 403);
  const forged = request("/api/member/login", {}, "https://other.example");
  forged.headers.set("x-forwarded-host", "members.example");
  forged.headers.set("x-forwarded-proto", "https");
  assert.equal((await handler(forged)).status, 403);
  assert.throws(() => canonicalOrigin("http://members.example"));
  assert.throws(() => canonicalOrigin("https://owner:private@members.example"));
});

test("registration places the opaque session only in a secure HttpOnly cookie", async () => {
  const handler = identityHttpHandler({ async register() {
    return { account: { uid: "1000000" }, token: "a".repeat(64), expiresIn: 86400 };
  } }, "https://members.example");
  const result = await handler(request("/api/member/register", { phone: "01712345678", password: "123456" }));
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { account: { uid: "1000000" } });
  assert.match(result.headers.get("set-cookie"), /__Host-rdx_member=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax;/);
  assert.equal(result.headers.get("cache-control"), "no-store");
});

test("rejects visitor-supplied identity and balance fields before any service call", async () => {
  const handler = identityHttpHandler({}, "https://members.example");
  assert.equal((await handler(request("/api/member/profile", { balance: "1000" }))).status, 400);
  assert.equal((await handler(request("/api/member/login", { phone: "01712345678", password: "123456", userId: "victim" }))).status, 400);
  assert.equal((await handler(request("/api/member/login", { phone: "01712345678", password: "x".repeat(9000) }))).status, 400);
});

test("unknown service errors do not expose database details", async () => {
  const handler = identityHttpHandler({ async account() { throw new Error("private SQL connection information"); } }, "https://members.example");
  const result = await handler(new Request("https://members.example/api/member/session"));
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { error: "Account service is unavailable" });
});