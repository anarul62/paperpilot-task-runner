import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isDuplicate, records } from "../database.mjs";
import { checkUnknownPassword, hashPassword, validatePassword, verifyPassword } from "../passwords.mjs";
import { isoNow, toSqlTime } from "./values.mjs";

const COOKIE = "__Host-rdx_member";
const SESSION_SECONDS = 7 * 86400;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const later = (seconds) => toSqlTime(new Date(Date.now() + seconds * 1000));

/** Messages match the ones the login form already translates. */
export class MemberError extends Error {
  constructor(message, status = 400) { super(message); this.name = "MemberError"; this.status = status; }
}

/** Mobile numbers are login names (E.164), never proof of phone ownership. */
export function loginName(value) {
  const compact = String(value ?? "").trim().replace(/[\s()-]/g, "");
  const local = /^01\d{9}$/.test(compact) ? `880${compact.slice(1)}` : compact.replace(/^(\+|00)/, "");
  if (!/^[1-9]\d{7,14}$/.test(local)) throw new MemberError("Invalid login credentials");
  return `+${local}`;
}

function checkPassword(password) {
  try { validatePassword(password); } catch { throw new MemberError("Password should be at least 6 characters"); }
}

export function memberAccounts(db) {
  /** Counted in the database before the password check, so restarts and extra processes cannot reset it. */
  async function takeAttempt(name, maximum, seconds) {
    const key = digest(name);
    const attempts = await db.transaction(async (connection) => {
      const start = toSqlTime(new Date(Date.now() - seconds * 1000));
      await connection.execute(`INSERT INTO rdx_sign_in_attempts(attempt_key,attempts,window_start) VALUES (?,1,?)
        ON DUPLICATE KEY UPDATE attempts=IF(window_start<=?,1,LEAST(attempts+1,100000)), window_start=IF(window_start<=?,VALUES(window_start),window_start)`,
      [key, toSqlTime(isoNow()), start, start]);
      return Number((await records(connection, "SELECT attempts FROM rdx_sign_in_attempts WHERE attempt_key=?", [key]))[0].attempts);
    });
    if (attempts > maximum) throw new MemberError("Too many attempts. Try again later.", 429);
    return key;
  }

  async function openSession(connection, userId, version) {
    const token = randomBytes(32).toString("hex");
    await connection.execute("DELETE FROM rdx_member_sessions WHERE expires_at<=?", [toSqlTime(isoNow())]);
    await connection.execute("INSERT INTO rdx_member_sessions(token_hash,user_id,session_version,expires_at) VALUES (?,?,?,?)",
      [digest(token), userId, version, later(SESSION_SECONDS)]);
    return token;
  }

  async function check(login, password, address) {
    const keys = [await takeAttempt(`member:${login}:${address}`, 10, 900), await takeAttempt(`member:${login}`, 50, 3600)];
    const [member] = await db.read("SELECT id,password_hash,session_version FROM rdx_members WHERE login_name=? AND active=1", [login]);
    const correct = member ? await verifyPassword(password, member.password_hash) : await checkUnknownPassword(password);
    if (!correct) throw new MemberError("Invalid login credentials", 401);
    return { member, keys };
  }

  return {
    async session(token) {
      if (!/^[a-f0-9]{64}$/.test(token ?? "")) return null;
      const [row] = await db.read(`SELECT m.id,m.login_name,m.created_at FROM rdx_member_sessions s
        JOIN rdx_members m ON m.id=s.user_id AND m.session_version=s.session_version
        WHERE s.token_hash=? AND s.expires_at>? AND m.active=1`, [digest(token), toSqlTime(isoNow())]);
      return row ? { id: row.id, login: row.login_name, createdAt: `${row.created_at.replace(" ", "T")}Z` } : null;
    },
    async signUp(login, password, address) {
      checkPassword(password);
      await takeAttempt(`signup:${address}`, 100, 3600);
      const hash = await hashPassword(password);
      try {
        return await db.transaction(async (connection) => {
          const id = randomUUID();
          await connection.execute("INSERT INTO rdx_members(id,login_name,password_hash,created_at) VALUES (?,?,?,?)", [id, login, hash, toSqlTime(isoNow())]);
          return openSession(connection, id, 1);
        });
      } catch (error) {
        if (isDuplicate(error)) throw new MemberError("User already registered", 409);
        throw error;
      }
    },
    async signIn(login, password, address) {
      const { member, keys } = await check(login, password, address);
      return db.transaction(async (connection) => {
        await connection.execute("DELETE FROM rdx_sign_in_attempts WHERE attempt_key IN (?,?)", keys);
        return openSession(connection, member.id, member.session_version);
      });
    },
    async signOut(token) { if (token) await db.read("DELETE FROM rdx_member_sessions WHERE token_hash=?", [digest(token)]); },
    async changePassword(token, current, next, address) {
      const member = await this.session(token);
      if (!member) throw new MemberError("Sign in required", 401);
      checkPassword(next);
      const { member: stored } = await check(member.login, current, address);
      const hash = await hashPassword(next);
      return db.transaction(async (connection) => {
        const [result] = await connection.execute(
          "UPDATE rdx_members SET password_hash=?,session_version=session_version+1 WHERE id=? AND session_version=?", [hash, stored.id, stored.session_version]);
        if (result.affectedRows !== 1) throw new MemberError("Sign in required", 401);
        // Every other device is signed out; this one receives a fresh session.
        await connection.execute("DELETE FROM rdx_member_sessions WHERE user_id=?", [stored.id]);
        return openSession(connection, stored.id, Number(stored.session_version) + 1);
      });
    },
  };
}

export function memberToken(request) {
  return (request.headers.get("cookie") ?? "").split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? null;
}

function publicUser(member) {
  const confirmed = member.createdAt;
  return { id: member.id, email: `mobile-${member.login.slice(1)}@app.local`, email_confirmed_at: confirmed, phone: null, phone_confirmed_at: null, created_at: confirmed };
}
export const memberUser = publicUser;

/** /api/local/auth/<action>: same-site JSON only, with an HttpOnly session cookie. */
export function memberAuthHandler(accounts, dataFor) {
  const answer = (body, status = 200, cookie) => Response.json(body, { status, headers: { "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });
  const setCookie = (token, age = SESSION_SECONDS) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
  return async (request) => {
    const url = new URL(request.url);
    const action = url.pathname.split("/").at(-1);
    try {
      const token = memberToken(request);
      if (request.method === "GET" && action === "session") {
        const member = await accounts.session(token);
        return answer({ user: member ? publicUser(member) : null });
      }
      if (request.method !== "POST") return answer({ error: "Not supported" }, 405);
      const origin = request.headers.get("origin");
      if (!origin || new URL(origin).host !== url.host || !request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "Request refused" }, 403);
      const text = await request.text();
      if (text.length > 4096) return answer({ error: "Request refused" }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return answer({ error: "Invalid request" }, 400); }
      const address = (request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",").at(-1) ?? "none").trim();
      if (action === "signout") { await accounts.signOut(token); return answer({ user: null }, 200, setCookie("", 0)); }
      if (action === "signup" || action === "signin") {
        const digits = /^mobile-([1-9]\d{7,14})@app\.local$/.exec(body?.email ?? "")?.[1];
        const next = await accounts[action === "signup" ? "signUp" : "signIn"](loginName(digits), body.password, address);
        return answer({ user: publicUser(await accounts.session(next)) }, 200, setCookie(next));
      }
      if (action === "password") {
        const next = await accounts.changePassword(token, body?.currentPassword, body?.password, address);
        return answer({ user: publicUser(await accounts.session(next)) }, 200, setCookie(next));
      }
      if (action === "profile") {
        const member = await accounts.session(token);
        if (!member) return answer({ error: "Sign in required" }, 401);
        const { error } = await dataFor(member.id).from("app_accounts").update(body?.patch ?? {}).eq("user_id", member.id);
        return error ? answer({ error: error.message }, 400) : answer({ saved: true });
      }
      return answer({ error: "Not found" }, 404);
    } catch (error) {
      if (error instanceof MemberError) return answer({ error: error.message }, error.status);
      console.error("[members]", error?.code ?? "", error?.message ?? error);
      return answer({ error: "Service unavailable" }, 503);
    }
  };
}
