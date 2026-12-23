import type { AdminSection } from "@/components/admin/AdminShell";

/** Permission keys an extra admin can be given. The main password always has all of them. */
export const ADMIN_PERMISSIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "deposits", label: "Deposit Requests" },
  { key: "withdrawals", label: "Withdrawals" },
  { key: "wallets", label: "Modify Wallet" },
  { key: "financeBot", label: "Finance TG Bot" },
  { key: "users", label: "User Management" },
  { key: "payment", label: "Deposit Settings" },
  { key: "rewards", label: "Reward Control" },
  { key: "games", label: "Game Management" },
  { key: "website", label: "Website / SEO / App" },
  { key: "notify", label: "Member Notification" },
  { key: "support", label: "Customer Service" },
  { key: "block", label: "Withdrawal Block" },
  { key: "security", label: "Security & Logs" },
  { key: "apiGame", label: "Api Game Settings" },
  { key: "admin", label: "Admin Management" },
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]["key"];
export const ALL_PERMISSION_KEYS = ADMIN_PERMISSIONS.map((p) => p.key);

const SECTION_PERMISSION: Record<AdminSection, AdminPermission> = {
  dashboard: "dashboard",
  deposits: "deposits",
  manualDeposits: "deposits",
  withdrawals: "withdrawals",
  withdrawSent: "withdrawals",
  withdrawRejected: "withdrawals",
  usdtWithdrawals: "withdrawals",
  usdtWithdrawSent: "withdrawals",
  usdtWithdrawRejected: "withdrawals",
  modBank: "wallets",
  modUsdt: "wallets",
  modEwallet: "wallets",
  modUpi: "wallets",
  financeBot: "financeBot",
  users: "users",
  demo: "users",
  payment: "payment",
  rewards: "rewards",
  withdrawSettings: "payment",
  games: "games",
  app: "website",
  seo: "website",
  gsc: "website",
  website: "website",
  notify: "notify",
  support: "support",
  block: "block",
  smLogs: "security",
  security: "security",
  apiGame: "apiGame",
  adminPassword: "admin",
  addAdmin: "admin",
  agentManage: "users",
  agentDownline: "users",
};

export function sectionAllowed(section: AdminSection, perms: readonly string[]) {
  return perms.includes(SECTION_PERMISSION[section]);
}
