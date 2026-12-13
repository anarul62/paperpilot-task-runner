import { adjustBalance, getCurrentAccount, getDeposits, getWallet, isDemoAccount } from "./user-data";

const KEY = "rdx_reward_claims";
export const CLAIM_LIMIT = 5;
export const CYCLE_MS = 24 * 60 * 60 * 1000;
export const MIN_DEPOSIT = 500;

export type ClaimCycle = {
  phone: string;
  startedAt: number;
  amounts: number[];
};

function read(): ClaimCycle | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = parseMigrationValue0(JSON.parse(raw));
    return parsed && typeof parsed.startedAt === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function write(cycle: ClaimCycle) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cycle));
  } catch {
    /* ignore */
  }
}

/** Start of today (local midnight). */
function dayStart(at = Date.now()) {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Next local midnight. */
function nextMidnight() {
  return dayStart() + CYCLE_MS;
}

/** Current cycle for the signed-in user; resets every day at midnight. */
export function getCycle(): ClaimCycle {
  const phone = getCurrentAccount()?.phone ?? "guest";
  const cur = read();
  const today = dayStart();
  if (cur && cur.phone === phone && cur.startedAt >= today) return cur;
  const fresh: ClaimCycle = { phone, startedAt: today, amounts: [] };
  write(fresh);
  return fresh;
}

export function claimsLeft() {
  // Demo accounts can claim endlessly.
  if (isDemoAccount()) return CLAIM_LIMIT;
  return Math.max(0, CLAIM_LIMIT - getCycle().amounts.length);
}

/** Time left until the daily reset at midnight. */
export function msUntilReset() {
  return Math.max(0, nextMidnight() - Date.now());
}

/** Total of the user's completed (success) deposits. */
export function depositedTotal() {
  return getDeposits()
    .filter((d) => d.status === "success")
    .reduce((sum, d) => sum + d.amount || 0, 0);
}

export function hasDeposit() {
  return depositedTotal() >= MIN_DEPOSIT;
}

export function hasWithdrawalNumber() {
  return Boolean(getWallet());
}

export function canClaim() {
  if (!getCurrentAccount()) return false;
  // Demo accounts skip the deposit / wallet tasks entirely.
  if (isDemoAccount()) return true;
  return hasDeposit() && hasWithdrawalNumber();
}

/** Credits a random 100–10000 BDT reward and records it in the 24h cycle. */
export function claimCard(): { ok: boolean; amount?: number } {
  if (!canClaim()) return { ok: false };
  // Wins stay between 508.01 and 1586.99 BDT.
  const amount = Math.round((508.01 + Math.random() * (1586.99 - 508.01)) * 100) / 100;
  if (isDemoAccount()) {
    // Unlimited claims, nothing recorded against the daily cycle.
    adjustBalance(amount);
    return { ok: true, amount };
  }
  const cycle = getCycle();
  if (cycle.amounts.length >= CLAIM_LIMIT) return { ok: false };
  write({ ...cycle, amounts: [...cycle.amounts, amount] });
  adjustBalance(amount);
  return { ok: true, amount };
}

export function formatCountdown(ms: number) {
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return { h, m, s };
}

function parseMigrationValue0(input: unknown): ClaimCycle {
  
  if (!migrationScoped26(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped26(value: unknown): value is ClaimCycle { return (migrationRecord(value) && typeof value["phone"] === "string" && (typeof value["startedAt"] === "number" && Number.isFinite(value["startedAt"])) && (Array.isArray(value["amounts"]) && value["amounts"].every((item1: unknown) => (typeof item1 === "number" && Number.isFinite(item1))))); }
