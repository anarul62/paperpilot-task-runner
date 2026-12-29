import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseConfig, assertSupportedNode } from "../config.mjs";
import { hashPassword, validatePassword, verifyPassword } from "../passwords.mjs";
import { normalizeLogin } from "../identity.mjs";
import { migrationStatements } from "../migrate.mjs";

test("requires only private MySQL configuration, never Cloud credentials", () => {
  const config = databaseConfig({ DB_HOST: "localhost", DB_NAME: "test", DB_USER: "test", DB_PASSWORD: "test-only" });
  assert.equal(config.multipleStatements, false);
  assert.equal(config.port, 3306);
  assert.throws(() => databaseConfig({ DB_HOST: "localhost" }), /DB_NAME, DB_USER, DB_PASSWORD/);
  assert.throws(() => databaseConfig({ DB_HOST: "localhost", DB_NAME: "test", DB_USER: "test", DB_PASSWORD: "test-only", DB_PORT: "0" }), /port/);
});

test("requires Node 22.12 or newer", () => {
  assert.throws(() => assertSupportedNode("20.20.2"));
  assert.throws(() => assertSupportedNode("22.11.0"));
  assertSupportedNode("22.12.0");
  assertSupportedNode("24.24.0");
});

test("normalizes one mobile login consistently without OTP or ownership claims", () => {
  assert.equal(normalizeLogin("01712345678"), "+8801712345678");
  assert.equal(normalizeLogin("+880 1712-345678"), "+8801712345678");
  assert.equal(normalizeLogin("0091 9876543210"), "+919876543210");
  assert.throws(() => normalizeLogin("1' OR 1=1"));
});

test("retains the owner's six-character member minimum without strength rules", () => {
  validatePassword("123456");
  assert.throws(() => validatePassword("12345"));
  assert.throws(() => validatePassword("a".repeat(1025)));
});

test("stores distinct salted slow hashes and refuses wrong or malformed secrets", async () => {
  const first = await hashPassword("test-pass-123");
  const second = await hashPassword("test-pass-123");
  assert.notEqual(first, second);
  assert.ok(!first.includes("test-pass-123"));
  assert.equal(await verifyPassword("test-pass-123", first), true);
  assert.equal(await verifyPassword("wrong-pass", first), false);
  assert.equal(await verifyPassword("test-pass-123", "plaintext"), false);
  assert.equal(await verifyPassword("test-pass-123", first.replace("32768", "1073741824")), false);
});

test("migration parser accepts owned DDL only, not a generic SQL upload", () => {
  assert.deepEqual(migrationStatements("-- comment\nCREATE TABLE one(id INT);\nCREATE TABLE two(id INT);"), ["CREATE TABLE one(id INT)", "CREATE TABLE two(id INT)"]);
  assert.throws(() => migrationStatements("DELIMITER $$"));
});