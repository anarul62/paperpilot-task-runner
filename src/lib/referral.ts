import { getSignupRefLink, getUid } from "./user-data";

const REF_KEY = "rdx_referral";
const CLAIM_KEY = "rdx_referral_claims";
const RESCUE_KEY = "rdx_rescue";

export type ReferralState = {
  registers: number;
  valid: number;
  depositors: number;
  todayIncome: number;
  yesterdayIncome: number;
  invitationRewards: number;
  achievementRewards: number;
  depositRebate: number;
  bettingRebate: number;
  records: { date: string; username: string; amount: number; kind: RecordKind }[];
};

export type RecordKind =
  | "Invitation Rewards"
  | "Achievement Rewards"
  | "Deposit Rebate"
  | "Betting Rebate";

const empty: ReferralState = {
  registers: 0,
  valid: 0,
  depositors: 0,
  todayIncome: 0,
  yesterdayIncome: 0,
  invitationRewards: 0,
  achievementRewards: 0,
  depositRebate: 0,
  bettingRebate: 0,
  records: [],
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function getReferral(): ReferralState {
  return read<ReferralState>(REF_KEY, empty);
}

export function setReferral(patch: Partial<ReferralState>) {
  const next = { ...getReferral(), ...patch };
  write(REF_KEY, next);
  return next;
}

/** Total income across all reward buckets. */
export function totalIncome(s: ReferralState) {
  return s.invitationRewards + s.achievementRewards + s.depositRebate + s.bettingRebate;
}

/** Referral link that the QR code encodes. */
export function getRefLink() {
  return getSignupRefLink();
}

/**
 * Same referral link plus a small cache-busting parameter so chat apps
 * (Telegram/WhatsApp/Facebook) re-fetch the preview card instead of showing
 * an old cached one.
 */
export function getShareLink() {
  const base = getRefLink();
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}v=${Date.now().toString(36)}`;
}




export function getQrUrl(size = 220) {
  const data = encodeURIComponent(getRefLink());
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=0&data=${data}`;
}

/** Achievement tiers — valid referral milestones. */
export const tiers = [
  { need: 5, amount: 500 },
  { need: 20, amount: 2000 },
  { need: 50, amount: 5000 },
  { need: 100, amount: 10000 },
  { need: 200, amount: 20000 },
  { need: 500, amount: 50000 },
  { need: 1000, amount: 100000 },
];

function readClaims(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLAIM_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed) : [];
  } catch {
    return [];
  }
}

export function getClaims() {
  return readClaims();
}

export function isClaimed(need: number) {
  return readClaims().includes(need);
}

/** Claim a milestone when the valid-referral requirement is met. */
export function claimTier(need: number) {
  const state = getReferral();
  const tier = tiers.find((t) => t.need === need);
  if (!tier) return { ok: false as const, error: "রিওয়ার্ড পাওয়া যায়নি" };
  if (state.valid < need) return { ok: false as const, error: "পর্যাপ্ত valid referral নেই" };
  if (isClaimed(need)) return { ok: false as const, error: "আগেই ক্লেইম করা হয়েছে" };
  write(CLAIM_KEY, [...readClaims(), need]);
  const today = new Date().toISOString().slice(0, 10);
  setReferral({
    achievementRewards: state.achievementRewards + tier.amount,
    todayIncome: state.todayIncome + tier.amount,
    records: [
      {
        date: today,
        username: getUid(),
        amount: tier.amount,
        kind: "Achievement Rewards",
      },
      ...state.records,
    ],
  });
  return { ok: true as const, amount: tier.amount };
}

/** Rescue fund — accumulated negative profit turns into a claimable bonus. */
export type RescueState = {
  negative: number;
  claimable: number;
  claimedToday: string;
  totalClaimed: number;
};

const emptyRescue: RescueState = {
  negative: 0,
  claimable: 0,
  claimedToday: "",
  totalClaimed: 0,
};

export function getRescue(): RescueState {
  return read<RescueState>(RESCUE_KEY, emptyRescue);
}

/** Bonus ratio by net loss band: >=300 → 5%, >=3,000 → 6%, >=30,000 → 7%. */
export function rescueRatio(loss: number) {
  if (loss >= 30000) return 7;
  if (loss >= 3000) return 6;
  if (loss >= 300) return 5;
  return 0;
}

export function refreshRescue(negative: number) {
  const state = getRescue();
  const ratio = rescueRatio(negative);
  const claimable = Math.round(((negative * ratio) / 100) * 100) / 100;
  const next = { ...state, negative, claimable };
  write(RESCUE_KEY, next);
  return next;
}

export function claimRescue() {
  const state = getRescue();
  const today = new Date().toISOString().slice(0, 10);
  if (state.claimedToday === today)
    return { ok: false as const, error: "আজকের রেসকিউ বোনাস নেওয়া হয়েছে" };
  if (state.claimable <= 0) return { ok: false as const, error: "ক্লেইমযোগ্য পরিমাণ নেই" };
  const amount = state.claimable;
  write(RESCUE_KEY, {
    ...state,
    claimable: 0,
    negative: 0,
    claimedToday: today,
    totalClaimed: state.totalClaimed + amount,
  });
  return { ok: true as const, amount };
}
