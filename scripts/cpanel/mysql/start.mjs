import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";
import { assertSupportedNode } from "./config.mjs";
import { openDatabase } from "./database.mjs";
import { installDatabase } from "./install.mjs";

const SECRETS = ["APP_SECRET", "ADMIN_SESSION_SECRET", "GAME_TOKEN_SECRET", "LOVABLE_CRON_SECRET"];
const REASONS = {
  ER_ACCESS_DENIED_ERROR: "DB_USER অথবা DB_PASSWORD ভুল।",
  ER_DBACCESS_DENIED_ERROR: "ডেটাবেস ইউজারকে এই ডেটাবেসে ALL PRIVILEGES দিন।",
  ER_BAD_DB_ERROR: "DB_NAME নামে কোনো ডেটাবেস নেই।",
  ECONNREFUSED: "MySQL সার্ভারে সংযোগ হচ্ছে না। DB_HOST ও DB_PORT দেখুন।",
  ENOTFOUND: "DB_HOST সঠিক নয়।",
};

/** Random secrets are made once and kept in a private file, unless .env supplies them. */
function prepareSecrets(root) {
  const folder = path.resolve(root, process.env["STORAGE_DIR"] || "storage");
  const file = path.join(folder, "secrets.json");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const complete = { ...Object.fromEntries(SECRETS.map((name) => [name, randomBytes(32).toString("hex")])), ...saved };
  if (Object.keys(complete).length !== Object.keys(saved).length) writeFileSync(file, JSON.stringify(complete), { mode: 0o600 });
  for (const name of SECRETS) if (!process.env[name]) process.env[name] = complete[name];
}

/** Shown in the browser because many hosting plans have no terminal. Never prints a value. */
function showProblem(problems) {
  const items = problems.map((text) => `<li>${text}</li>`).join("");
  const page = `<!doctype html><html lang="bn"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Setup</title>
<body style="font:18px/1.7 sans-serif;max-width:640px;margin:40px auto;padding:0 16px"><h1>সেটআপ বাকি আছে</h1><ul>${items}</ul>
<p>.env ফাইল ঠিক করে cPanel থেকে Node.js অ্যাপ Restart দিন।</p></body></html>`;
  createServer((_request, response) => {
    response.writeHead(503, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(page);
  }).listen(Number(process.env["PORT"]) || 3000, process.env["HOST"] || undefined);
}

/** True when the website may start. */
export async function prepareWebsite(root) {
  assertSupportedNode(process.versions.node);
  const file = path.join(root, ".env");
  if (existsSync(file)) process.loadEnvFile(file);
  const problems = ["DB_NAME", "DB_USER", "ADMIN_PANEL_PASSWORD"].filter((name) => !process.env[name]?.trim()).map((name) => `${name} খালি আছে।`);
  if (!/^https?:\/\/[^/]+$/.test(process.env["SITE_URL"] ?? "")) problems.push("SITE_URL দিন, যেমন https://example.com (শেষে / ছাড়া)।");
  if (problems.length === 0) {
    prepareSecrets(root);
    const db = openDatabase(process.env);
    try {
      if (await installDatabase(db, path.join(root, "database"))) console.log("Database prepared.");
    } catch (error) {
      console.error("[setup]", error?.code ?? "", error?.message ?? error);
      problems.push(REASONS[error?.code] ?? "ডেটাবেস প্রস্তুত করা যায়নি। বিস্তারিত stderr.log-এ আছে।");
    } finally { await db.close(); }
  }
  if (problems.length > 0) showProblem(problems);
  return problems.length === 0;
}
