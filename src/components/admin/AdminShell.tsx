import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Headphones,
  Gamepad2,
  Gift,
  Globe,
  History as HistoryIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  CreditCard,
  Smartphone,
  TestTube,
  Users,
  Wallet,
  ShieldCheck,
  Search,
  Settings,
  Send,
  ChevronDown,
  CircleDollarSign,
  WalletCards,
  X,
  UserCog,
} from "lucide-react";
import { adminLogout } from "@/lib/admin-data";
import { useBranding } from "@/lib/branding";
import { LanguageSelector } from "@/components/LanguageSelector";

export type AdminSection =
  | "dashboard"
  | "deposits"
  | "manualDeposits"
  | "withdrawals"
  | "withdrawSent"
  | "withdrawRejected"
  | "usdtWithdrawals"
  | "usdtWithdrawSent"
  | "usdtWithdrawRejected"
  | "modBank"
  | "modUsdt"
  | "modEwallet"
  | "modUpi"
  | "financeBot"
  | "users"
  | "demo"
  | "payment"
  | "rewards"
  | "withdrawSettings"
  | "games"
  | "app"
  | "seo"
  | "gsc"
  | "notify"
  | "block"
  | "smLogs"
  | "support"
  | "security"
  | "apiGame"
  | "website"
  | "adminPassword"
  | "addAdmin"
  | "agentManage"
  | "agentDownline";

type MenuItem = { id: AdminSection; label: string; Icon: typeof Users };
type MenuGroup = { group: string; Icon: typeof Users; children: { id: AdminSection; label: string }[] };

const items: (MenuItem | MenuGroup)[] = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "deposits", label: "Deposit Request", Icon: ArrowDownToLine },
  { id: "manualDeposits", label: "Manual Deposit Request", Icon: Wallet },
  {
    group: "Withdraw E-Wallet",
    Icon: ArrowUpFromLine,
    children: [
      { id: "withdrawals", label: "Withdraw Apply E-Wallet" },
      { id: "withdrawSent", label: "Withdraw Sent E-Wallet" },
      { id: "withdrawRejected", label: "Withdraw Reject E-Wallet" },
    ],
  },
  {
    group: "Withdraw USDT",
    Icon: CircleDollarSign,
    children: [
      { id: "usdtWithdrawals", label: "Withdraw Apply USDT" },
      { id: "usdtWithdrawSent", label: "Withdraw Sent USDT" },
      { id: "usdtWithdrawRejected", label: "Withdraw Reject USDT" },
    ],
  },
  {
    group: "Modify Wallet Address",
    Icon: WalletCards,
    children: [
      { id: "modBank", label: "Modify Bank" },
      { id: "modUsdt", label: "Modify USDT" },
      { id: "modEwallet", label: "Modify E-Wallet" },
      { id: "modUpi", label: "Modify UPI" },
    ],
  },
  { id: "financeBot", label: "Finance TG Bot", Icon: Send },
  { id: "users", label: "Manage Users", Icon: Users },
  { id: "demo", label: "Demo Account", Icon: TestTube },
  { id: "payment", label: "Deposit Settings", Icon: CreditCard },
  { id: "rewards", label: "Reward Control", Icon: Gift },
  { id: "withdrawSettings", label: "Withdrawal Settings", Icon: CreditCard },
  { id: "games", label: "Fake Game Add", Icon: Gamepad2 },
  { id: "app", label: "App Download APK", Icon: Smartphone },
  { id: "seo", label: "Page SEO", Icon: Globe },
  { id: "gsc", label: "Google Search Data", Icon: Search },
  { id: "notify", label: "Member Notification", Icon: Bell },
  { id: "block", label: "Withdrawal Block", Icon: Lock },
  { id: "smLogs", label: "Send Money Page Log", Icon: HistoryIcon },
  { id: "support", label: "Customer Service", Icon: Headphones },
  { id: "security", label: "Security", Icon: ShieldCheck },
  { id: "apiGame", label: "Api Game Settings", Icon: Gamepad2 },
  { id: "website", label: "Website Settings", Icon: Settings },
  {
    group: "Agent Settings",
    Icon: UserCog,
    children: [
      { id: "agentManage", label: "Agent Management" },
      { id: "agentDownline", label: "Downline Details" },
    ],
  },
  {
    group: "Admin Manager",
    Icon: UserCog,
    children: [
      { id: "adminPassword", label: "Admin Password" },
      { id: "addAdmin", label: "Add Admin" },
    ],
  },
];


export function AdminShell({
  section,
  onSection,
  children,
  alertCount = 0,
  onAlertClick,
  allowed,
}: {
  allowed?: (s: AdminSection) => boolean;
  section: AdminSection;
  onSection: (s: AdminSection) => void;
  children: React.ReactNode;
  alertCount?: number;
  onAlertClick?: () => void;
}) {
  const navigate = useNavigate();
  const brand = useBranding();
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const can = (id: AdminSection) => (allowed ? allowed(id) : true);
  const visibleItems = items
    .map((i) => ("group" in i ? { ...i, children: i.children.filter((c) => can(c.id)) } : i))
    .filter((i) => ("group" in i ? i.children.length > 0 : can(i.id)));
  const menu = (
          <ul className="mt-5 space-y-1.5">
            {visibleItems.map((item) =>
              "group" in item ? (
                <li key={item.group}>
                  <button
                    type="button"
                    onClick={() => setClosed((p) => ({ ...p, [item.group]: !p[item.group] }))}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-semibold ${
                      item.children.some((c) => c.id === section) ? "bg-adm-red-dark" : ""
                    }`}
                  >
                    <item.Icon className="h-5 w-5" />
                    <span className="flex-1">{item.group}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${!closed[item.group] ? "rotate-180" : ""}`} />
                  </button>
                  {!closed[item.group] ? (
                    <ul className="mt-1 space-y-0.5">
                      {item.children.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSection(c.id);
                              setOpen(false);
                            }}
                            className={`flex w-full items-center gap-3 rounded-lg py-2.5 pl-6 pr-3 text-left text-[14px] ${
                              section === c.id ? "font-bold text-adm-blue" : "font-medium"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${section === c.id ? "bg-adm-blue" : "bg-adm-ink/40"}`} />
                            {c.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ) : (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSection(item.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-semibold ${
                      section === item.id ? "bg-adm-red-dark" : ""
                    }`}
                  >
                    <item.Icon className="h-5 w-5" /> {item.label}
                  </button>
                </li>
              ),
            )}
            <li>
              <button
                type="button"
                onClick={() => navigate({ to: "/home" })}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-semibold"
              >
                <Globe className="h-5 w-5" /> Go To Website
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  adminLogout();
                  window.location.href = "/jdckkenffiejdnekcneei";
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-semibold"
              >
                <LogOut className="h-5 w-5" /> Logout
              </button>
            </li>
          </ul>
  );
  const title =
    items
      .flatMap((i) => ("group" in i ? i.children : [i]))
      .find((i) => i.id === section)?.label ?? "Dashboard";

  return (
    <div className="admin-theme min-h-screen bg-adm-red-dark pb-10 text-foreground">
      <header className="flex items-center gap-3 border-b border-adm-border bg-adm-panel px-3 py-3 text-adm-ink">

        <button
          type="button"
          aria-label="Menu"
          onClick={() => setOpen(true)}
          className="active:scale-90 lg:hidden"
        >
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="flex-1 text-[17px] font-bold">{title}</h1>
        <LanguageSelector />
        <button
          type="button"
          aria-label="Withdrawal notifications"
          onClick={onAlertClick}
          className="relative active:scale-90"
        >
          <Bell className={`h-5 w-5 ${alertCount > 0 ? "animate-pulse" : ""}`} />
          {alertCount > 0 ? (
            <span className="absolute -right-2 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold leading-none text-destructive-foreground">
              {alertCount > 99 ? "99+" : alertCount}
            </span>
          ) : null}
        </button>
      </header>

      <div className="lg:flex">
        <aside className="hidden w-64 shrink-0 border-r border-adm-border bg-adm-red px-4 py-5 lg:block lg:min-h-[calc(100vh-56px)]">
          <p className="text-[18px] font-extrabold">{brand.siteName} ADMIN</p>
          {menu}
        </aside>
        <main className="mx-auto min-w-0 w-full max-w-md px-3 pt-4 md:max-w-3xl lg:max-w-none lg:flex-1 lg:px-6">
          {can(section) ? children : <p className="mt-10 text-center text-[15px] opacity-70">No permission for this page</p>}
        </main>
      </div>

      <div className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-black/40 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        />
        <nav
          className={`absolute inset-y-0 left-0 w-[76%] max-w-xs overflow-y-auto border-r border-adm-border bg-adm-red px-4 py-5 transition-transform duration-300 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[18px] font-extrabold">{brand.siteName} ADMIN</p>
            <button type="button" aria-label="off" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </button>
          </div>

          {menu}
        </nav>
      </div>
    </div>
  );
}

export function AdminCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-2xl border border-adm-border bg-adm-red p-4 shadow-[0_2px_10px_-6px_rgba(0,0,0,0.25)]">
      <h2 className="text-[15px] font-bold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export const admInput =
  "w-full rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2.5 text-[15px] text-foreground outline-none placeholder:text-foreground/50";
export const admBtn =
  "rounded-xl bg-adm-blue px-4 py-2.5 text-[15px] font-bold text-white active:scale-95";
