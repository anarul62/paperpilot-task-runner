import { adminSignOut, adminUnlock } from "./admin-auth.functions";
import { supabase } from "@/integrations/supabase/client";
import { adminLoginError, ADMIN_ACCOUNT_LOGIN_REQUIRED } from "./admin-login-error";

// Bumping this key logs out every device that is currently signed in to the panel.
const ADMIN_SESSION_KEY = "rdx_admin_session_v2";
const LEGACY_ADMIN_SESSION_KEYS = ["rdx_admin_session"];
const ADMIN_CREDS_KEY = "rdx_admin_creds";
const ADMIN_SETTINGS_KEY = "rdx_admin_settings";

export type AdminSettings = {
  blockEnabled: boolean;
  blockAmount: number;
  blockMessage: string;
};

export const DEFAULT_SETTINGS: AdminSettings = {
  blockEnabled: false,
  blockAmount: 1000,
  blockMessage: "আপনার ban খুলতে হলে 1500 টাকা ডিপোজিট করুন",
};

function read(key: string) {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/**
 * Admin session. No panel username/password exists in the client bundle any
 * more — the server issues `token.csrf` after password login and that pair is
 * the only credential admin calls carry. The pair is kept in localStorage so
 * one login keeps the panel open on this device until logout/expiry.
 */
/** Current session format: "<expiry>-<nonce>-<signature>.<csrf>". */
function looksLikeCurrentSession(value: string) {
  const [token = "", csrf = ""] = value.split(".");
  return Boolean(csrf) && token.split("-").length === 3;
}

let adminCredential = (() => {
  const saved = read(ADMIN_SESSION_KEY) ?? "";
  if (saved && !looksLikeCurrentSession(saved)) {
    try {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      /* ignore */
    }
    return "";
  }
  return saved;
})();

export function adminPass() {
  return adminCredential;
}

export async function adminLogin(password: string, username = "") {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) return { ok: false as const, error: ADMIN_ACCOUNT_LOGIN_REQUIRED, locked: false as const };
    const name = username.trim();
    const res = await adminUnlock({ data: { password, ...(name ? { username: name } : {}) } });
    if (!res?.ok) return { ok: false as const, error: "অ্যাডমিন ব্যবহারকারীর নাম বা পাসওয়ার্ড সঠিক নয়। মূল অ্যাডমিন হলে ব্যবহারকারীর নাম খালি রাখুন।", locked: false as const };
    clearLegacySessions();
    adminCredential = `${res.token}.${res.csrf}`;
    write(ADMIN_SESSION_KEY, adminCredential);
    return { ok: true as const, locked: false as const };
  } catch (error) {
    return { ok: false as const, error: adminLoginError(error), locked: false as const };
  }
}

function clearLegacySessions() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_CREDS_KEY);
    for (const key of LEGACY_ADMIN_SESSION_KEYS) window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function adminLogout() {
  const credential = adminCredential;
  adminCredential = "";
  if (credential) {
    void adminSignOut({ data: { credential } })
      .catch(() => undefined);
  }
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    /* ignore */
  }
  clearLegacySessions();
}

export function isAdmin() {
  if (!adminCredential) clearLegacySessions();
  return Boolean(adminCredential);
}


export function getSettings(): AdminSettings {
  const raw = read(ADMIN_SETTINGS_KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...(parseMigrationValue0(JSON.parse(raw))) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(patch: Partial<AdminSettings>) {
  const next = { ...getSettings(), ...patch };
  write(ADMIN_SETTINGS_KEY, JSON.stringify(next));
  return next;
}

/** Withdrawal is locked when the block is on and balance is above the limit. */
export function isWithdrawalLocked(balance: number) {
  const s = getSettings();
  return s.blockEnabled && balance > s.blockAmount;
}

function parseMigrationValue0(input: unknown): Partial<AdminSettings> {
  
  if (!migrationScoped13(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped13(value: unknown): value is Partial<AdminSettings> { return (migrationRecord(value) && (value["blockEnabled"] === undefined || typeof value["blockEnabled"] === "boolean") && (value["blockAmount"] === undefined || (typeof value["blockAmount"] === "number" && Number.isFinite(value["blockAmount"]))) && (value["blockMessage"] === undefined || typeof value["blockMessage"] === "string")); }
