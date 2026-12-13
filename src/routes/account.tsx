import { loadPageSeo } from "@/lib/seo-loader";
import { seoHead } from "@/lib/seo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  RotateCw,
  CheckSquare,
  ShieldCheck,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";
import { getSiteConfig } from "@/lib/site.functions";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import avatar from "@/assets/profile-picture.webp.asset.json";
import rewardCenter from "@/assets/em-nav-reward.png.asset.json";
import bettingRecord from "@/assets/betting-record.svg.asset.json";
import profitLoss from "@/assets/profit-loss.svg.asset.json";
import depositRecord from "@/assets/deposit-record.svg.asset.json";
import withdrawalRecord from "@/assets/withdrawal-record.svg.asset.json";
import accountRecord from "@/assets/em-nav-account.png.asset.json";
import myAccount from "@/assets/em-profile.png.asset.json";
import securityCenter from "@/assets/security-center.svg.asset.json";
import inviteFriend from "@/assets/em-nav-promo.png.asset.json";
import internalMessage from "@/assets/internal-message.svg.asset.json";
import logoutIcon from "@/assets/logout.svg.asset.json";
import downloadApp from "@/assets/icon_download-VlzZNvdm.svg.asset.json";
import missionGift from "@/assets/public/promo-icons/gift-box.webp.asset.json";
import rebateIcon from "@/assets/rebate.svg.asset.json";
import helpCenter from "@/assets/help-center.svg.asset.json";
import vipBadge from "@/assets/badge.png.asset.json";
import vipMedal from "@/assets/vip-medal.png.asset.json";
import {
  getAvatar,
  getAgentRecords,
  getBalance,
  getJoined,
  getNickname,
  getCurrentAccount,
  getPhone,
  isDemoAccount,
  resetDeposits,
  getWallet,
  logout,
  refreshBalanceFromDb,
  resetWithdrawals,
} from "@/lib/user-data";
import { resetMyDemoDeposits } from "@/lib/lgpay.functions";


export const Route = createFileRoute("/account")({
  component: AccountPage,
  loader: () => loadPageSeo("/account"),
  head: ({ loaderData }) => seoHead("/account", loaderData),
});

type Item = {
  label: string;
  img?: string;
  Icon?: typeof MessageSquare;
  badge?: number;
  to?:
    | "/deposit"
    | "/home"
    | "/"
    | "/reward-center"
    | "/betting-record"
    | "/profit-loss"
    | "/deposit-record"
    | "/withdrawal-record"
    | "/live-withdrawal"
    | "/agent-record"
    | "/withdrawal"
    | "/account-record"
    | "/my-account"
    | "/security-center"
    | "/promotion"
    | "/internal-message"
    | "/my-cards"
    | "/invite-friends"
    | "/manual-withdrawal"
    | "/manual-deposit";

  msg?: string;
  demoOnly?: boolean;
  agentOnly?: boolean;
};


const items: Item[] = [
  { label: "Reward Center", img: rewardCenter.url, to: "/reward-center" },
  { label: "Betting Record", img: bettingRecord.url, to: "/betting-record" },
  { label: "Profit And Loss", img: profitLoss.url, to: "/profit-loss" },
  { label: "Deposit Record", img: depositRecord.url, to: "/deposit-record" },
  { label: "Withdrawal Record", img: withdrawalRecord.url, to: "/withdrawal-record" },
  { label: "Live Withdrawal", img: withdrawalRecord.url, to: "/live-withdrawal" },
  { label: "Agent Record", img: withdrawalRecord.url, to: "/agent-record", agentOnly: true },
  { label: "Transaction History", img: accountRecord.url, to: "/account-record" },
  { label: "My Account", img: myAccount.url, to: "/my-account" },
  { label: "Security Center", img: securityCenter.url, to: "/security-center" },
  { label: "Invite Friends", img: inviteFriend.url, to: "/invite-friends" },
  { label: "Mission", img: missionGift.url, badge: 1, to: "/promotion" },
  { label: "Rebate", img: rebateIcon.url, to: "/promotion" },

  { label: "Internal Message", img: internalMessage.url, to: "/internal-message" },
  { label: "Suggestion", Icon: MessageSquare },
  { label: "Download APP", img: downloadApp.url },
  { label: "Customer Service", img: helpCenter.url },
  { label: "Logout", img: logoutIcon.url, to: "/", msg: "লগআউট হয়েছে" },
  {
    label: "Manual Withdraw Request",
    img: withdrawalRecord.url,
    to: "/manual-withdrawal",
    demoOnly: true,
  },
  {
    label: "Manual Deposit Request",
    img: depositRecord.url,
    to: "/manual-deposit",
    demoOnly: true,
  },
  { label: "Reset", Icon: RotateCw, demoOnly: true },


];

function AccountPage() {
  const navigate = useNavigate();
  const [spin, setSpin] = useState(false);
  const [balance, setBalance] = useState(0);
  const [nickname, setNickname] = useState("");
  const [userId, setUserId] = useState("");
  const [joined, setJoined] = useState("");
  const [photo, setPhoto] = useState("");
  const [demo, setDemo] = useState(false);
  const [verified, setVerified] = useState(false);
  const [hasAgent, setHasAgent] = useState(false);

  useEffect(() => {
    const account = getCurrentAccount();
    if (!account) {
      navigate({ to: "/login", replace: true }).catch(() => undefined);
      return;
    }
    setUserId(account.uid);
    setNickname(getNickname());
    setJoined(getJoined());
    setPhoto(getAvatar());
    setBalance(getBalance());
    setDemo(isDemoAccount());
    setVerified(Boolean(getWallet()));
    // Agent record shows up only after an agent charge payment was confirmed.
    setHasAgent(getAgentRecords().length > 0);
    void refreshBalanceFromDb().then((v) => {
      if (v !== null) setBalance(v);
    });
  }, [navigate]);


  const refresh = () => {
    setSpin(true);
    void refreshBalanceFromDb().then((v) => {
      setBalance(v !== null ? v : getBalance());
    });
    window.setTimeout(() => {
      setSpin(false);
      toast.success("ব্যালেন্স আপডেট হয়েছে");
    }, 700);
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      toast.success("আইডি কপি হয়েছে");
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

  const editNickname = () => {
    navigate({ to: "/security-center", search: { focus: "personal" } }).catch(() => undefined);
  };

  const onItem = (item: Item) => {
    if (item.label === "Download APP") {
      getSiteConfig()
        .then((c) => {
          if (c.apkUrl) window.location.href = c.apkUrl;
          else toast.info("অ্যাপ শীঘ্রই আসছে");
        })
        .catch(() => toast.error("ডাউনলোড লিংক পাওয়া যায়নি"));
      return;
    }
    if (item.label === "Reset") {
      const phone = getPhone();
      resetWithdrawals(phone);
      resetDeposits(phone);
      if (phone && isDemoAccount()) {
        void resetMyDemoDeposits({ data: { phone } }).catch(() => undefined);
      }
      toast.success("ডিপোজিট ও উত্তোলন রেকর্ড ডিলিট হয়েছে");
      return;
    }
    if (item.label === "Customer Service" || item.label === "Suggestion") {
      navigate({ to: "/support" }).catch(() => undefined);
      return;
    }
    if (item.to) {
      if (item.label === "Logout") logout();
      if (item.msg) toast.success(item.msg);
      navigate({ to: item.to }).catch(() => undefined);
      return;
    }
    toast.success(`${item.label} শীঘ্রই যুক্ত হচ্ছে`);
  };



  return (
    <div className="min-h-screen bg-dep-card pb-24">
      <header className="relative bg-home-bg px-3 pb-16 pt-3">
        <button
          type="button"
          aria-label="পিছনে যান"
          onClick={() => navigate({ to: "/home" })}
          className="absolute left-2 top-3 text-foreground active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <h1 className="text-center text-lg font-bold text-foreground">My Account</h1>
      </header>

      <div className="mx-auto -mt-14 w-full max-w-md px-3">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[oklch(0.97_0.006_255)] to-[oklch(0.85_0.014_255)] p-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),inset_0_-3px_6px_rgba(0,0,0,0.12),0_6px_0_oklch(0.72_0.015_255),0_14px_24px_-8px_rgba(0,0,0,0.5)]">
          {verified ? (
            <span className="absolute -right-1 top-2 flex items-center gap-1 rounded-l-md bg-dep-red px-3 py-1.5 text-[13px] font-bold text-dep-card">
              <ShieldCheck className="h-4 w-4" /> Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ to: "/security-center" })}
              className="absolute -right-1 top-2 flex items-center gap-1 rounded-l-md bg-dep-red px-3 py-1.5 text-[13px] font-bold text-dep-card active:scale-95"
            >
              <CheckSquare className="h-4 w-4" /> Sign In
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <img
            src={vipMedal.url}
            alt=""
            aria-hidden="true"
            loading="lazy"
            width={816}
            height={816}
            className="pointer-events-none absolute -bottom-6 right-2 h-40 w-40 opacity-30"
          />

          <div className="relative flex items-start gap-3 pt-6">
            <img
              src={photo || avatar.url}
              alt="প্রোফাইল ছবি"
              width={128}
              height={128}
              className="h-16 w-16 shrink-0 rounded-full border-2 border-dep-card object-cover"
            />
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(0.5_0.01_260)] px-2 py-0.5 text-[11px] font-bold text-dep-card">
                <img src={vipBadge.url} alt="" aria-hidden="true" className="h-3.5 w-3.5 object-contain" /> VIP0
              </span>
              <p className="mt-1 flex items-center gap-1.5 text-[15px] font-extrabold text-dep-text">
                <span className="truncate">{userId}</span>
                <button type="button" aria-label="আইডি কপি" onClick={copyId} className="active:scale-90">
                  <Copy className="h-4 w-4 text-dep-text" />
                </button>
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-dep-text/80">
                Nickname: {nickname}
                <button type="button" aria-label="Nickname এডিট" onClick={editNickname} className="active:scale-90">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </p>
              <p className="text-[12px] text-dep-text/80">Joined: {joined}</p>
            </div>
          </div>

          <div className="relative mt-2 flex items-center gap-2">
            <p className="text-2xl font-extrabold text-dep-text">
              ৳ {balance.toFixed(2)}
            </p>
            <button
              type="button"
              aria-label="ব্যালেন্স রিফ্রেশ"
              onClick={refresh}
              className="ml-auto active:scale-90"
            >
              <RotateCw className={`h-5 w-5 text-dep-text ${spin ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="relative mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "Deposit", to: "/deposit" as const },
              { label: "Withdrawal", to: "/withdrawal" as const },
              { label: "My Cards", to: "/my-cards" as const },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => navigate({ to: b.to })}
                className="rounded-full bg-gradient-to-b from-dep-card to-[oklch(0.9_0.01_255)] py-2 text-[13px] font-bold text-dep-text shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_3px_0_oklch(0.72_0.015_255),0_6px_8px_-2px_rgba(0,0,0,0.3)] transition-transform active:translate-y-[3px] active:shadow-[0_0_0_oklch(0.72_0.015_255)]"
              >
                {b.label}
              </button>
            ))}
          </div>
        </section>

        <span className="mt-4 inline-block rounded-full bg-[oklch(0.94_0.004_255)] px-3 py-1.5 text-[14px] font-bold text-dep-text">
          Member Center
        </span>

        <ul className="mt-3 grid grid-cols-4 gap-y-4">
          {items
            .filter((item) => (!item.demoOnly || demo) && (!item.agentOnly || hasAgent))
            .map((item) => (
              <li key={item.label} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onItem(item)}
                  className="flex w-full flex-col items-center gap-1.5 active:scale-95"
                >
                  <span className="relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-b from-[oklch(0.96_0.05_80)] to-[oklch(0.84_0.07_70)] shadow-[inset_0_2px_2px_rgba(255,255,255,0.9),inset_0_-3px_4px_rgba(120,80,20,0.35),0_4px_0_oklch(0.7_0.08_65),0_7px_10px_-2px_rgba(0,0,0,0.35)] transition-transform active:translate-y-1 active:shadow-[inset_0_2px_2px_rgba(255,255,255,0.9),0_1px_0_oklch(0.7_0.08_65)]">
                    {item.img ? (
                      <img src={item.img} alt="" aria-hidden="true" width={40} height={40} className="h-7 w-7 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]" />
                    ) : item.Icon ? (
                      <item.Icon className="h-7 w-7 text-dep-text" strokeWidth={1.6} />
                    ) : null}
                    {item.badge ? (
                      <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-dep-red text-[11px] font-bold text-dep-card">
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex h-8 items-center justify-center text-center text-[12px] font-medium leading-tight text-dep-text">
                    {item.label}
                  </span>
                </button>
              </li>
            ))}

        </ul>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
