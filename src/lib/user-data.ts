import { supabase } from "@/integrations/supabase/client";
import { loadCloudAccount } from "./cloud-account.functions";
import { refCodeOf } from "./referral-code";
import { mobileLoginEmail } from "./phone-auth";
import { randomMemberUid } from "./member-uid";
import { cloudProfilePatch } from './cloud-profile';
import {
  getAccountState,
  
  
  
  
} from "./accounts.functions";

const BETS_KEY = "rdx_bets";
const DEPOSITS_KEY = "rdx_deposits";
const WITHDRAWALS_KEY = "rdx_withdrawals";
const ACCOUNTS_KEY = "rdx_accounts";
const SESSION_KEY = "rdx_session";


const temporaryCache = new Map<string, string>();
function read(key: string) { return temporaryCache.get(key) ?? null; }
function write(key: string, value: string) { temporaryCache.set(key, value); }

function writeSession(phone: string) { write(SESSION_KEY, phone); }
function clearSession() { temporaryCache.clear(); }
function readSession() { return read(SESSION_KEY); }
export function generateUid() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return randomMemberUid(values[0] ?? 0);
}
export async function restoreSessionFromDb(): Promise<Account | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { clearSession(); return null; }
  const row = await loadCloudAccount();
  const account: Account = { uid: row.uid, phone: row.phone, password: '', nickname: row.nickname, avatar: '', joined: row.joined, wallet: row.wallet, balance: row.balance, demo: row.demo, test: row.test_account };
  writeAccounts({ [row.phone]: account }); writeSession(row.phone);
  return account;
}

export type Account = {
  uid: string;
  phone: string;
  password: string;
  nickname: string;
  avatar: string;
  joined: string;
  wallet?: string;
  walletAt?: string;
  walletBkash?: string;
  walletBkashAt?: string;
  walletNagad?: string;
  walletNagadAt?: string;

  balance?: number;
  demo?: boolean;
  test?: boolean;
  manualBlocked?: boolean;
  cashoutCharge?: number | null;
};


type AccountMap = Record<string, Account>;

function readAccounts(): AccountMap {
  const raw = read(ACCOUNTS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parseMigrationValue1(parsed)) : {};
  } catch {
    return {};
  }
}

function writeAccounts(map: AccountMap) {
  write(ACCOUNTS_KEY, JSON.stringify(map));
}

/** Profile changes go through verified Cloud ownership; balances never come from this cache. */
export function syncToDb(account: Account | null | undefined) {
  if (!account) return;
  // The row is owned by the signed-in identity; the numeric member UID is only a display number.
  void supabase.auth.getSession().then(async ({ data }) => {
    const userId = data.session?.user.id;
    if (!userId) return;
    const { error } = await supabase.from('app_accounts').update(cloudProfilePatch(account)).eq('user_id', userId);
    if (error) console.error('Could not save profile');
  });
}
export function registerAccount() { return { ok: false as const, error: 'Use verified mobile registration.', account: undefined }; }
export function loginAccount() { return { ok: false as const, error: 'Use verified mobile sign-in.' }; }
export async function loginAccountRemote(phone: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: mobileLoginEmail(phone), password });
  if (error) return { ok: false as const, error: error.message };
  const account = await restoreSessionFromDb();
  return account ? { ok: true as const, account } : { ok: false as const, error: 'Verify your mobile number first.' };
}
export async function registerAccountRemote(phone: string, password: string): Promise<
  { ok: false; error: string } | { ok: true; needsVerification: boolean }
> {
  const { data, error } = await supabase.auth.signUp({ email: mobileLoginEmail(phone), password });
  if (error) return { ok: false, error: error.message };
  if (!data.session) return { ok: false, error: 'Confirmation required' };
  const account = await restoreSessionFromDb();
  return account
    ? { ok: true, needsVerification: false }
    : { ok: false, error: 'Verify your mobile number first.' };
}

/** Remembers the ?ref= code from the invite link until signup finishes. */
export function rememberRefFromUrl() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const ref = params.get("ref") || params.get("referral") || params.get("code");
  if (ref) window.localStorage.setItem("rdx_pending_ref", ref.slice(0, 40));
}

export function logout() {
 clearSession();
 supabase.auth.signOut().catch(() => console.error('Could not sign out'));
}

export function getCurrentAccount(): Account | null {
  const phone = readSession();
  if (!phone) return null;
  return readAccounts()[phone] ?? null;
}

export function updateCurrentAccount(patch: Partial<Omit<Account, "uid" | "phone">>) {
  const phone = readSession();
  if (!phone) return null;
  const map = readAccounts();
  const account = map[phone];
  if (!account) return null;
  map[phone] = { ...account, ...patch };
  writeAccounts(map);
  syncToDb(map[phone]);
  return map[phone];
}

/** Legacy helper: returns a stable guest UID (never regenerated on refresh). */
export function createAccount() { return getCurrentAccount()?.uid ?? ""; }

export function getUid() {
  return getCurrentAccount()?.uid ?? "";
}

export function getPhone() {
  return getCurrentAccount()?.phone ?? "";
}

export function getAvatar() {
  return getCurrentAccount()?.avatar ?? "";
}

export function getNickname() {
  const a = getCurrentAccount();
  return a?.nickname || a?.uid || "";
}

export function setNickname(value: string) {
  updateCurrentAccount({ nickname: value });
}

export function getJoined() {
  return getCurrentAccount()?.joined ?? new Date().toISOString().slice(0, 10);
}

/** Withdrawal wallet number (75% of security score). */
/** Updates the locally cached password after a successful server change. */
export function setLocalPassword(password: string) {
  const a = getCurrentAccount();
  if (!a) return;
  const map = readAccounts();
  if (map[a.phone]) {
    map[a.phone] = { ...map[a.phone]!, password };
    writeAccounts(map);
  }
}

/** Verifies the account password used at registration/login. */
export function verifyPassword() {
  const a = getCurrentAccount();
  if (!a) return false;
  return false;
}

export type WalletMethod = "bkash" | "nagad";

/** Per-method wallet number; legacy single wallet is treated as bKash. */
export function getWallet(method?: WalletMethod) {
  const a = getCurrentAccount();
  if (!a) return "";
  if (!method) return a.walletBkash || a.walletNagad || a.wallet || "";
  if (method === "nagad") return a.walletNagad ?? "";
  return a.walletBkash ?? (a.walletNagad === undefined ? a.wallet ?? "" : "");
}

export function getWalletAt(method?: WalletMethod) {
  const a = getCurrentAccount();
  if (!a) return "";
  if (method === "nagad") return a.walletNagadAt ?? "";
  if (method === "bkash") return a.walletBkashAt ?? a.walletAt ?? "";
  return a.walletAt ?? "";
}

export function setWallet(value: string, method: WalletMethod = "bkash") {
  const at = new Date().toISOString();
  updateCurrentAccount(
    method === "nagad"
      ? { walletNagad: value, walletNagadAt: at, wallet: value, walletAt: at }
      : { walletBkash: value, walletBkashAt: at, wallet: value, walletAt: at },
  );
}

export function clearWallet(method: WalletMethod = "bkash") {
  const a = getCurrentAccount();
  const patch: Partial<Account> =
    method === "nagad"
      ? { walletNagad: "", walletNagadAt: "" }
      : { walletBkash: "", walletBkashAt: "" };
  const other = method === "nagad" ? a?.walletBkash ?? "" : a?.walletNagad ?? "";
  updateCurrentAccount({ ...patch, wallet: other, walletAt: other ? a?.walletAt ?? "" : "" });
}


/** Nickname counts as changed when it differs from the default (phone). */
export function isNicknameChanged() {
  const a = getCurrentAccount();
  if (!a) return false;
  return Boolean(a.nickname) && a.nickname !== a.phone;
}

export function getSecurityScore() {
  return (getWallet() ? 75 : 0) + (isNicknameChanged() ? 25 : 0);
}

export type BetRecord = {
  id: string;
  game: string;
  provider: string;
  stake: number;
  payout: number;
  createdAt: string;
  status: "settled" | "pending";
};

export type MoneyRecord = {
  id: string;
  channel: string;
  amount: number;
  createdAt: string;
  status: "success" | "pending" | "failed";
  order?: string;
  type?: string;
  phone?: string;
  /** TrxID submitted by the user for a manual send-money deposit. */
  trxId?: string;
  /** Wallet number the money was sent to (admin manual number). */
  wallet?: string;
  /** Game UID of the member who created the request. */
  clientUid?: string;
  /** True when the row came from the database (deposit_orders). */
  remote?: boolean;
  /** Admin name selected when approving (SAJIB / SUMON / entry). */
  approvedBy?: string;
};



/** Withdrawals use an ID that starts with W followed by 10 digits; other payment flows retain their prefixed format. */
export function generateOrderNumber(prefix = "W") {
  if (prefix === "W") {
    const digits = String(Math.floor(10_000_000_000 + Math.random() * 90_000_000_000));
    return `W${digits}`;
  }
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  let rand = "";
  for (let i = 0; i < 14; i += 1) rand += Math.floor(Math.random() * 10);
  return `${prefix}${stamp}${rand}`;
}

/** Keeps legacy long order values stable while presenting every order as W + 10 digits. */
export function displayOrderId(value: string) {
  if (/^W\d{10}$/.test(value)) return value;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const digits = String(10_000_000_000 + ((hash >>> 0) % 90_000_000_000));
  return `W${digits}`;
}


function readList<T>(key: string): T[] {
  const raw = read(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed) : [];
  } catch {
    return [];
  }
}

export const getBets = () => readList<BetRecord>(BETS_KEY);
export const getDeposits = () => readList<MoneyRecord>(DEPOSITS_KEY);
export const getWithdrawals = () => readList<MoneyRecord>(WITHDRAWALS_KEY);

export function addBet(bet: Omit<BetRecord, "id" | "createdAt">) {
  const list = getBets();
  list.unshift({
    ...bet,
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    createdAt: new Date().toISOString(),
  });
  write(BETS_KEY, JSON.stringify(list));
}

export function addDeposit(rec: Omit<MoneyRecord, "id" | "createdAt"> & { createdAt?: string }) {
  const list = getDeposits();
  list.unshift({
    ...(readSession() ? { phone: parseMigrationValue2(readSession()) } : {}),
    ...rec,
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    createdAt: rec.createdAt ?? new Date().toISOString(),
  });
  write(DEPOSITS_KEY, JSON.stringify(list));
}

export function addWithdrawal(rec: Omit<MoneyRecord, "id" | "createdAt"> & { createdAt?: string }) {
  const list = getWithdrawals();
  list.unshift({
    ...(readSession() ? { phone: parseMigrationValue3(readSession()) } : {}),
    ...rec,
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    createdAt: rec.createdAt ?? new Date().toISOString(),
  });
  write(WITHDRAWALS_KEY, JSON.stringify(list));
}

/* ---------------- balance + admin helpers ---------------- */

export function listAccounts(): Account[] {
  return Object.values(readAccounts());
}

export function updateAccountByPhone(
  phone: string,
  patch: Partial<Omit<Account, "uid" | "phone">>,
) {
  const map = readAccounts();
  const account = map[phone];
  if (!account) return null;
  map[phone] = { ...account, ...patch };
  writeAccounts(map);
  syncToDb(map[phone]);
  return map[phone];
}

export function deleteAccount(phone: string) {
  const map = readAccounts();
  delete map[phone];
  writeAccounts(map);
}

/** Admin-created demo account: instant deposits/withdrawals, no session change. */
export function createDemoAccount(phone: string, password: string, balance = 0) {
  const map = readAccounts();
  if (map[phone]) return { ok: false as const, error: "এই নাম্বারে অ্যাকাউন্ট আছে" };
  map[phone] = {
    uid: generateUid(),
    phone,
    password,
    nickname: "",
    avatar: "",
    joined: new Date().toISOString().slice(0, 10),
    balance: Math.max(0, balance),
    demo: true,
  };
  writeAccounts(map);
  syncToDb(map[phone]);
  return { ok: true as const, account: map[phone] };
}

export function getBalance() {
  return getCurrentAccount()?.balance ?? 0;
}

const RESET_KEY = "rdx_global_reset_at";

/** Drops locally cached deposit/withdrawal/bet rows created before an admin reset. */
export function applyGlobalReset(iso: string) {
  if (!iso) return;
  if (read(RESET_KEY) === iso) return;
  const cut = new Date(iso).getTime();
  const keep = <T extends { createdAt: string }>(rows: T[]) =>
    rows.filter((r) => new Date(r.createdAt).getTime() > cut);
  write(DEPOSITS_KEY, JSON.stringify(keep(getDeposits())));
  write(WITHDRAWALS_KEY, JSON.stringify(keep(getWithdrawals())));
  write(BETS_KEY, JSON.stringify(keep(getBets())));
  write(RESET_KEY, iso);
}

/** Pulls the authoritative balance from the database (admin edits included). */
export async function refreshBalanceFromDb(): Promise<number | null> {
  const phone = readSession();
  if (!phone) return null;
  try {
    const res = await getAccountState({ data: { phone } });
    if (res.resetAt) applyGlobalReset(res.resetAt);
    if (!res.exists) return null;

    const balance = res.balance ?? 0;
    const map = readAccounts();
    const account = map[phone];
    if (!account) {
      // localStorage was wiped but the session survived — still report the
      // authoritative balance instead of falling back to 0.
      await restoreSessionFromDb();
      return balance;
    }
    map[phone] = {
      ...account,
      balance,
      demo: res.demo,
      test: res.testAccount,
    };
    writeAccounts(map);
    return balance;

  } catch {
    return null;
  }
}

export function adjustBalance(delta: number) {
  const a = getCurrentAccount();
  if (!a) return 0;
  const next = Math.max(0, (a.balance ?? 0) + delta);
  updateAccountByPhone(a.phone, { balance: next });
  return next;
}

export function isDemoAccount() {
  return Boolean(getCurrentAccount()?.demo);
}

/** Admin-flagged test account: instant withdrawals, no agent cash-out charge page. */
export function isTestAccount() {
  return Boolean(getCurrentAccount()?.test);
}

export function setDepositStatus(id: string, status: MoneyRecord["status"]) {
  const list = getDeposits().map((r) => (r.id === id ? { ...r, status } : r));
  write(DEPOSITS_KEY, JSON.stringify(list));
}

export function setWithdrawalStatus(id: string, status: MoneyRecord["status"]) {
  const list = getWithdrawals().map((r) => (r.id === id ? { ...r, status } : r));
  write(WITHDRAWALS_KEY, JSON.stringify(list));
}

export function resetWithdrawals(phone?: string) {
  const list = phone ? getWithdrawals().filter((r) => r.phone !== phone) : [];
  write(WITHDRAWALS_KEY, JSON.stringify(list));
}

export function resetDeposits(phone?: string) {
  const list = phone ? getDeposits().filter((r) => r.phone !== phone) : [];
  write(DEPOSITS_KEY, JSON.stringify(list));
}



/** Drops locally stored withdrawals created before an admin reset cut-off. */
export function purgeWithdrawalsBefore(phone: string, iso: string) {
  const cut = new Date(iso).getTime();
  const list = getWithdrawals();
  const next = list.filter(
    (r) => !((r.phone || phone) === phone && new Date(r.createdAt).getTime() <= cut),
  );
  if (next.length !== list.length) write(WITHDRAWALS_KEY, JSON.stringify(next));
  return next.length !== list.length;
}

export type RangeTab = "today" | "yesterday" | "7days";

export function rangeFor(tab: RangeTab) {
  const end = new Date();
  const start = new Date();
  if (tab === "today") {
    start.setHours(0, 0, 0, 0);
    // End of day, so records timestamped a few minutes ahead (manual entries)
    // still show up instead of being filtered out.
    end.setHours(23, 59, 59, 999);
  } else if (tab === "yesterday") {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }
  return { start, end };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function rangeLabel(tab: RangeTab) {
  const { start, end } = rangeFor(tab);
  return `${pad(start.getMonth() + 1)}/${pad(start.getDate())}- ${pad(
    end.getMonth() + 1,
  )}/${pad(end.getDate())}`;
}

export function inRange(iso: string, tab: RangeTab) {
  const t = new Date(iso).getTime();
  const { start, end } = rangeFor(tab);
  return t >= start.getTime() && t <= end.getTime();
}

export function formatTime(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

/** Deterministic per-account referral code — one unique code per account, never reused. */
export function getRefCode() {
  const uid = getUid();
  return uid ? refCodeOf(uid) : "REF-000000";
}

/** Referral base domain (site origin at runtime). */
export function getRefOrigin() {
  if (typeof window === "undefined") return "https://ffgame.lovable.app";
  return window.location.origin;
}

/** Full referral link: <domain>/signup?ref=<code> */
export function getSignupRefLink() {
  return `${getRefOrigin()}/signup?ref=${getUid() || getRefCode()}`;
}


/** Mark a deposit (matched by its order number) with a new status; returns true when found. */
export function setDepositStatusByOrder(order: string, status: MoneyRecord["status"]) {
  const list = getDeposits();
  let found = false;
  const next = list.map((r) => {
    if (r.order === order) {
      found = true;
      return { ...r, status };
    }
    return r;
  });
  if (found) write(DEPOSITS_KEY, JSON.stringify(next));
  return found;
}

const CHARGE_KEY = "rdx_cashout_charge";

export type LockedCharge = { phone: string; balance: number; charge: number; at: string };

/** Charge rate: ৳51 for every ৳1,000 of the balance snapshot. */
export function chargeFor(balance: number) {
  return Math.round(balance * (51 / 1000));
}

/**
 * Locks the agent cash-out charge the first time the summary page is opened.
 * Later balance changes never move the locked amount for that account.
 */
export function lockCashoutCharge(): LockedCharge {
  const phone = getPhone();
  const raw = read(CHARGE_KEY);
  if (raw) {
    try {
      const parsed = parseMigrationValue4(JSON.parse(raw));
      if (parsed && parsed.phone === phone && typeof parsed.charge === "number") return parsed;
    } catch {
      /* ignore */
    }
  }
  const balance = getBalance();
  const locked: LockedCharge = {
    phone,
    balance,
    charge: chargeFor(balance),
    at: new Date().toISOString(),
  };
  // ২০০০+ ব্যালেন্সেই প্রথমবার স্ন্যাপশট লক হয়; পরে ব্যালেন্স বাড়লেও চার্জ বদলাবে না।
  if (balance > 2000) write(CHARGE_KEY, JSON.stringify(locked));
  return locked;
}

export function getLockedCharge(): LockedCharge | null {
  const raw = read(CHARGE_KEY);
  if (!raw) return null;
  try {
    const parsed = parseMigrationValue5(JSON.parse(raw));
    return parsed?.phone === getPhone() ? parsed : null;
  } catch {
    return null;
  }
}

/* ---------------- Agent cash-out charge records ---------------- */

const AGENT_PENDING_KEY = "rdx_agent_pending";
const AGENT_RECORDS_KEY = "rdx_agent_records";

export type AgentPending = {
  order: string;
  charge: number;
  withdrawAmount: number;
  channel: string;
};

export type AgentRecord = AgentPending & {
  id: string;
  createdAt: string;
};

/** Remembers that this LG Pay order is an agent cash-out charge payment. */
export function addAgentPending(rec: AgentPending) {
  const list = readList<AgentPending>(AGENT_PENDING_KEY).filter((p) => p.order !== rec.order);
  list.unshift(rec);
  write(AGENT_PENDING_KEY, JSON.stringify(list.slice(0, 50)));
}

export function findAgentPending(order: string) {
  return readList<AgentPending>(AGENT_PENDING_KEY).find((p) => p.order === order) ?? null;
}

export const getAgentRecords = () => readList<AgentRecord>(AGENT_RECORDS_KEY);

/** Called only after the payment callback confirms the charge was paid. */
export function addAgentRecord(rec: AgentPending) {
  const list = getAgentRecords();
  if (list.some((r) => r.order === rec.order)) return;
  list.unshift({
    ...rec,
    id: `${Date.now()}${Math.floor(Math.random() * 1000)}`,
    createdAt: new Date().toISOString(),
  });
  write(AGENT_RECORDS_KEY, JSON.stringify(list));
  const rest = readList<AgentPending>(AGENT_PENDING_KEY).filter((p) => p.order !== rec.order);
  write(AGENT_PENDING_KEY, JSON.stringify(rest));
}


function parseMigrationValue1(input: unknown): AccountMap {
  
  if (!migrationScoped21(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): string {
  
  if (!migrationScoped22(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): string {
  
  if (!migrationScoped23(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue4(input: unknown): LockedCharge {
  
  if (!migrationScoped24(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue5(input: unknown): LockedCharge {
  
  if (!migrationScoped25(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped21(value: unknown): value is AccountMap { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => (migrationRecord(entry0) && typeof entry0["uid"] === "string" && typeof entry0["phone"] === "string" && typeof entry0["password"] === "string" && typeof entry0["nickname"] === "string" && typeof entry0["avatar"] === "string" && typeof entry0["joined"] === "string" && (entry0["wallet"] === undefined || typeof entry0["wallet"] === "string") && (entry0["walletAt"] === undefined || typeof entry0["walletAt"] === "string") && (entry0["walletBkash"] === undefined || typeof entry0["walletBkash"] === "string") && (entry0["walletBkashAt"] === undefined || typeof entry0["walletBkashAt"] === "string") && (entry0["walletNagad"] === undefined || typeof entry0["walletNagad"] === "string") && (entry0["walletNagadAt"] === undefined || typeof entry0["walletNagadAt"] === "string") && (entry0["balance"] === undefined || (typeof entry0["balance"] === "number" && Number.isFinite(entry0["balance"]))) && (entry0["demo"] === undefined || typeof entry0["demo"] === "boolean") && (entry0["test"] === undefined || typeof entry0["test"] === "boolean") && (entry0["manualBlocked"] === undefined || typeof entry0["manualBlocked"] === "boolean") && (entry0["cashoutCharge"] === undefined || (entry0["cashoutCharge"] === null || (typeof entry0["cashoutCharge"] === "number" && Number.isFinite(entry0["cashoutCharge"]))))))); }

function migrationScoped22(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped23(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped24(value: unknown): value is LockedCharge { return (migrationRecord(value) && typeof value["phone"] === "string" && (typeof value["balance"] === "number" && Number.isFinite(value["balance"])) && (typeof value["charge"] === "number" && Number.isFinite(value["charge"])) && typeof value["at"] === "string"); }

function migrationScoped25(value: unknown): value is LockedCharge { return (migrationRecord(value) && typeof value["phone"] === "string" && (typeof value["balance"] === "number" && Number.isFinite(value["balance"])) && (typeof value["charge"] === "number" && Number.isFinite(value["charge"])) && typeof value["at"] === "string"); }
