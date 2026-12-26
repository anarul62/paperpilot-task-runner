import type { WebsiteTheme } from "./website-theme";
import { DEFAULT_WEBSITE_THEME } from "./website-theme";

/** One entry per visual destination; aliases retain the same owner setting. */
export const THEME_PAGES = [
  { id: "home", label: "Games & Home / Home", path: "/home", aliases: ["/", "/index"] },
  { id: "game-center", label: "Games & Home / Game Center", path: "/game-center", aliases: ["/play", "/game"] },
  { id: "account", label: "Account & Profile / Account", path: "/account" },
  { id: "my-account", label: "Account & Profile / My Account", path: "/my-account" },
  { id: "invite-friends", label: "Invite Friends", path: "/invite-friends" },
  { id: "deposit-record", label: "Records & History / Deposit Record", path: "/deposit-record" },
  { id: "withdrawal-record", label: "Records & History / Withdrawal Record", path: "/withdrawal-record" },
  { id: "betting-record", label: "Records & History / Betting Record", path: "/betting-record" },
  { id: "account-record", label: "Records & History / Account Record", path: "/account-record" },
  { id: "profit-loss", label: "Records & History / Profit Loss", path: "/profit-loss" },
  { id: "security-center", label: "More & Security / Security Center", path: "/security-center" },
  { id: "change-password", label: "More & Security / Change Password", path: "/change-password" },
  { id: "internal-message", label: "More & Security / Internal Message", path: "/internal-message" },
  { id: "my-cards", label: "More & Security / My Cards", path: "/my-cards" },
  { id: "reward-center", label: "Rewards / Reward Center", path: "/reward-center" },
  { id: "reward-popup", label: "Rewards / Daily Rewards Popup", path: "/reward-center" },
  { id: "deposit", label: "Deposit & Withdrawal / Deposit", path: "/deposit", aliases: ["/manual-deposit", "/payment-callback"] },
  { id: "withdrawal", label: "Deposit & Withdrawal / Withdrawal", path: "/withdrawal", aliases: ["/manual-withdrawal", "/live-withdrawal", "/link-withdrawal", "/withdrawal-charge"] },
  { id: "login", label: "Auth / Login", path: "/login" },
  { id: "register", label: "Auth / Register", path: "/register", aliases: ["/signup"] },
  { id: "forgot-password", label: "Auth / Forgot Password", path: "/forgot-password" },
  { id: "support", label: "Customer Service", path: "/support" },
  { id: "promotion", label: "Rewards / Promotion", path: "/promotion" },
  { id: "vip", label: "Account / VIP", path: "/vip" },
  { id: "rescue-fund", label: "Rewards / Rescue Fund", path: "/rescue-fund" },
  { id: "claim-offer", label: "Rewards / Claim Offer", path: "/claim-offer" },
  { id: "temu-coupon", label: "Rewards / Coupon", path: "/temu-coupon" },
  { id: "send-money", label: "Account / Send Money", path: "/send-money" },
  { id: "agent-record", label: "Records & History / Agent Record", path: "/agent-record" },
  { id: "agent-charge-payment", label: "Account / Agent Charge Payment", path: "/agent-charge-payment" },
] as const;
export type ThemePageId = typeof THEME_PAGES[number]["id"];
export function themePageForPath(pathname: string): ThemePageId | undefined {
  const path = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  return THEME_PAGES.find((page) => page.id !== "reward-popup" && (page.path === path || ("aliases" in page && page.aliases.some((alias) => path === alias || (alias === "/game" && path.startsWith("/game/"))))))?.id;
}
export function resolvePageTheme(theme: WebsiteTheme, page?: ThemePageId): WebsiteTheme {
  const setting = page ? theme.pages?.[page] : undefined;
  if (!setting || setting.mode === "inherit") return theme;
  if (setting.mode === "default") return DEFAULT_WEBSITE_THEME;
  return setting.theme ? { ...setting.theme, enabled: true } : theme;
}
