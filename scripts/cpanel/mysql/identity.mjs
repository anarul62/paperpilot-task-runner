import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isDuplicate, records } from "./database.mjs";
import { checkUnknownPassword, hashPassword, validatePassword, verifyPassword } from "./passwords.mjs";

export class IdentityError extends Error {
  constructor(code, message) { super(message); this.name = "IdentityError"; this.code = code; }
}

export function normalizeLogin(value) {
  if (typeof value !== "string") throw new IdentityError("invalid_phone", "Invalid mobile number");
  const compact = value.trim().replace(/[\s()-]/g, "");
  const local = /^01\d{9}$/.test(compact) ? `+880${compact.slice(1)}` : compact;
  const international = local.startsWith("00") ? `+${local.slice(2)}` : local;
  const digits = international.startsWith("+") ? international.slice(1) : international;
  if (!/^[1-9]\d{7,14}$/.test(digits)) throw new IdentityError("invalid_phone", "Invalid mobile number");
  return `+${digits}`;
}

function digest(value) { return createHash("sha256").update(value).digest("hex"); }
function validateMemberPassword(password) {
  try { validatePassword(password); }
  catch { throw new IdentityError("invalid_password", "Password must contain at least 6 characters and at most 1024 bytes"); }
}
function sessionHash(token) { return typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null; }
const SESSION_DAYS = 7;

async function newSession(connection, user) {
  const token = randomBytes(32).toString("hex");
  await connection.execute(
    "INSERT INTO rdx_member_sessions(token_hash,user_id,session_version,expires_at) VALUES (?,?,?,DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 7 DAY))",
    [digest(token), user.id, user.session_version]);
  return token;
}

/** Count a check atomically before verifying a password. No in-memory attempt state. */
async function takeAttempt(db, name, maximum, seconds) {
  const key = digest(name);
  const allowed = await db.transaction(async (connection) => {
    await connection.execute(`INSERT INTO rdx_sign_in_attempts(attempt_key) VALUES (?)
      ON DUPLICATE KEY UPDATE
        attempts=IF(window_start<=DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL ? SECOND),1,LEAST(attempts+1,100000)),
        window_start=IF(window_start<=DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL ? SECOND),CURRENT_TIMESTAMP(3),window_start)`,
    [key, seconds, seconds]);
    const [row] = await records(connection, "SELECT attempts FROM rdx_sign_in_attempts WHERE attempt_key=? FOR UPDATE", [key]);
    return row && Number(row.attempts) <= maximum;
  });
  if (!allowed) throw new IdentityError("attempts_exceeded", "Too many sign-in attempts. Try again later.");
  return key;
}

async function passwordAttempts(db, login, address) {
  const first = await takeAttempt(db, `member:${login}:${address}`, 5, 15 * 60);
  const second = await takeAttempt(db, `member:${login}`, 50, 60 * 60);
  return [first, second];
}

function publicAccount(row) {
  return { userId: row.id, uid: String(row.uid), phone: row.login_name,
    nickname: row.nickname, wallet: row.wallet, balance: row.balance, joined: row.joined };
}

const ACCOUNT_SELECT = `SELECT m.id,m.login_name,m.session_version,m.active,
  a.uid,a.nickname,a.wallet,a.balance,a.joined
  FROM rdx_members m JOIN rdx_accounts a ON a.user_id=m.id`;

export function memberIdentity(db) {
  async function requireSession(token, connection) {
    const hash = sessionHash(token);
    if (!hash) throw new IdentityError("unauthorized", "Sign in required");
    const sql = `${ACCOUNT_SELECT}
      JOIN rdx_member_sessions s ON s.user_id=m.id AND s.session_version=m.session_version
      WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP(3) AND m.active=TRUE`;
    const rows = connection ? await records(connection, `${sql} FOR UPDATE`, [hash]) : await db.read(sql, [hash]);
    if (!rows[0]) throw new IdentityError("unauthorized", "Sign in required");
    return rows[0];
  }

  return {
    async register({ phone, password }, address = "none") {
      const login = normalizeLogin(phone);
      validateMemberPassword(password);
      await takeAttempt(db, `signup:${address}`, 100, 60 * 60);
      const passwordHash = await hashPassword(password);
      try {
        return await db.transaction(async (connection) => {
          const user = { id: randomUUID(), session_version: 1 };
          await connection.execute("INSERT INTO rdx_members(id,login_name,password_hash) VALUES (?,?,?)", [user.id, login, passwordHash]);
          const [sequence] = await records(connection, "SELECT next_uid FROM rdx_uid_sequence WHERE id=1 FOR UPDATE");
          const uid = Number(sequence?.next_uid);
          if (!Number.isInteger(uid) || uid < 1000000 || uid > 999999999) throw new Error("Member UID range is exhausted");
          await connection.execute("UPDATE rdx_uid_sequence SET next_uid=next_uid+1 WHERE id=1");
          await connection.execute("INSERT INTO rdx_accounts(uid,user_id,nickname,joined) VALUES (?,?,?,CURRENT_DATE())", [uid, user.id, login]);
          const [row] = await records(connection, `${ACCOUNT_SELECT} WHERE m.id=?`, [user.id]);
          if (!row) throw new Error("Account creation failed");
          return { account: publicAccount(row), token: await newSession(connection, user), expiresIn: SESSION_DAYS * 86400 };
        });
      } catch (error) {
        if (isDuplicate(error)) throw new IdentityError("account_exists", "This mobile number already has an account");
        throw error;
      }
    },

    async login({ phone, password }, address = "none") {
      const login = normalizeLogin(phone);
      const keys = await passwordAttempts(db, login, address);
      const users = await db.read("SELECT id,password_hash FROM rdx_members WHERE login_name=? AND active=TRUE", [login]);
      const user = users[0];
      const valid = user ? await verifyPassword(password, user.password_hash) : await checkUnknownPassword(password);
      if (!valid) throw new IdentityError("invalid_credentials", "Invalid login credentials");
      return db.transaction(async (connection) => {
        const [row] = await records(connection, `${ACCOUNT_SELECT} WHERE m.id=? FOR UPDATE`, [user.id]);
        // The password may have changed between the slow check and the row lock.
        const [locked] = await records(connection, "SELECT password_hash FROM rdx_members WHERE id=?", [user.id]);
        if (!row || !row.active || locked?.password_hash !== user.password_hash) {
          throw new IdentityError("invalid_credentials", "Invalid login credentials");
        }
        await connection.execute("DELETE FROM rdx_sign_in_attempts WHERE attempt_key IN (?,?)", keys);
        return { account: publicAccount(row), token: await newSession(connection, row), expiresIn: SESSION_DAYS * 86400 };
      });
    },

    async account(token) { return publicAccount(await requireSession(token)); },

    async updateProfile(token, patch) {
      if (!patch || typeof patch !== "object" || Array.isArray(patch)
        || Object.keys(patch).some((key) => key !== "nickname" && key !== "wallet")) {
        throw new IdentityError("invalid_profile", "Only nickname and wallet may be changed");
      }
      if ((patch.nickname !== undefined && (typeof patch.nickname !== "string" || patch.nickname.length > 100))
        || (patch.wallet !== undefined && (typeof patch.wallet !== "string" || patch.wallet.length > 100))) {
        throw new IdentityError("invalid_profile", "Invalid profile");
      }
      return db.transaction(async (connection) => {
        const user = await requireSession(token, connection);
        await connection.execute("UPDATE rdx_accounts SET nickname=?,wallet=? WHERE user_id=?",
          [patch.nickname ?? user.nickname, patch.wallet ?? user.wallet, user.id]);
        return { ...publicAccount(user), nickname: patch.nickname ?? user.nickname, wallet: patch.wallet ?? user.wallet };
      });
    },

    async changePassword(token, currentPassword, nextPassword, address = "none") {
      validateMemberPassword(nextPassword);
      const user = await requireSession(token);
      const keys = await passwordAttempts(db, user.login_name, address);
      const [credential] = await db.read("SELECT password_hash FROM rdx_members WHERE id=?", [user.id]);
      if (!credential || !await verifyPassword(currentPassword, credential.password_hash)) {
        throw new IdentityError("invalid_credentials", "Invalid login credentials");
      }
      const nextHash = await hashPassword(nextPassword);
      await db.transaction(async (connection) => {
        const locked = await requireSession(token, connection);
        const [credentialNow] = await records(connection, "SELECT password_hash FROM rdx_members WHERE id=?", [locked.id]);
        if (credentialNow?.password_hash !== credential.password_hash) throw new IdentityError("unauthorized", "Sign in required");
        await connection.execute("UPDATE rdx_members SET password_hash=?,session_version=session_version+1 WHERE id=?", [nextHash, user.id]);
        await connection.execute("DELETE FROM rdx_member_sessions WHERE user_id=?", [user.id]);
        await connection.execute("DELETE FROM rdx_sign_in_attempts WHERE attempt_key IN (?,?)", keys);
      });
      return { changed: true };
    },

    async logout(token) {
      const hash = sessionHash(token);
      if (hash) await db.read("DELETE FROM rdx_member_sessions WHERE token_hash=?", [hash]);
    },
  };
}