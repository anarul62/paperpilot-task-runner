import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const COST = 32768;
const BLOCK = 8;
const PARALLEL = 1;

function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: COST, r: BLOCK, p: PARALLEL, maxmem: 64 * 1024 * 1024 },
      (error, key) => { if (error) reject(error); else resolve(key); });
  });
}

export function validatePassword(password, minimum = 6) {
  // The owner explicitly retained the existing six-character member rule.
  if (typeof password !== "string" || password.length < minimum || Buffer.byteLength(password) > 1024) {
    throw new Error(`Password must contain at least ${minimum} characters and at most 1024 bytes`);
  }
}

export async function hashPassword(password, minimum = 6) {
  validatePassword(password, minimum);
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${COST}$${BLOCK}$${PARALLEL}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== "string" || Buffer.byteLength(password) > 1024 || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6) return false;
  const [algorithm, cost, block, parallel, salt, expected] = parts;
  if (algorithm !== "scrypt" || cost !== String(COST) || block !== String(BLOCK)
    || parallel !== String(PARALLEL) || !/^[a-f0-9]{32}$/.test(salt ?? "")
    || !/^[a-f0-9]{128}$/.test(expected ?? "")) return false;
  const key = await derive(password, Buffer.from(salt, "hex"));
  return timingSafeEqual(key, Buffer.from(expected, "hex"));
}

/** Use the same slow path for an unknown account without storing a fake account. */
export async function checkUnknownPassword(password) {
  if (typeof password === "string" && Buffer.byteLength(password) <= 1024) await derive(password, Buffer.alloc(16));
  return false;
}