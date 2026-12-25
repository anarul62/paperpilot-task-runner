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
import { toast } from "@/lib/i18n/toast";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadMyVip } from "@/lib/vip.functions";
import { vipLevel } from "@/lib/vip";
import { InstallAppSheet } from "@/components/home/InstallAppSheet";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import avatar from "@/assets/v81-restored-profile-picture.webp.asset.json";
import rewardCenter from "@/assets/v81-day7Bg-ada1d750.png.asset.json";
import bettingRecord from "@/assets/v81-restored-betting-record.svg.asset.json";
import profitLoss from "@/assets/v81-restored-profit-loss.svg.asset.json";
import depositRecord from "@/assets/v81-restored-deposit-record.svg.asset.json";
import withdrawalRecord from "@/assets/v81-restored-withdrawal-record.svg.asset.json";
import accountRecord from "@/assets/v81-lottyWallet-qYG3PQeg.svg.asset.json";
import myAccount from "@/assets/v81-gif_profile_style1.webp.asset.json";
import securityCenter from "@/assets/v81-restored-security-center.svg.asset.json";
import inviteFriend from "@/assets/v81-icon_05-CWtBSiiz.svg.asset.json";
import internalMessage from "@/assets/v81-restored-internal-message.svg.asset.json";
import logoutIcon from "@/assets/v81-restored-logout.svg.asset.json";
import downloadApp from "@/assets/v81-restored-icon_download-VlzZNvdm.svg.asset.json";
import missionGift from "@/assets/v81-restored-public-promo-icons-gift-box.webp.asset.json";
import rebateIcon from "@/assets/v81-restored-rebate.svg.asset.json";
import helpCenter from "@/assets/v81-restored-help-center.svg.asset.json";
import vipBadge from "@/assets/v81-restored-badge.png.asset.json";
import vipMedal from "@/assets/v81-restored-vip-medal.png.asset.json";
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
  const loadVip = useServerFn(loadMyVip);
  const vip = useQuery({ queryKey: ["my-vip"], queryFn: () => loadVip(), retry: false });
  const [installRequest, setInstallRequest] = useState(0);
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
      setInstallRequest((value) => value + 1);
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
    <div className="neon-page min-h-screen pb-32 text-foreground">
      <header className="neon-header relative px-3 pb-16 pt-3">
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
        <section className="player-profile-panel relative overflow-hidden rounded-2xl p-3">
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
            fetchPriority="high"
            width={816}
            height={816}
            className="pointer-events-none absolute -bottom-10 -right-5 h-48 w-48 opacity-30"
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
              <button type="button" onClick={() => navigate({ to: "/vip" }).catch(() => undefined)} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-home-blue px-3 py-0.5 text-[13px] font-bold text-dep-card">
                <img src={vipBadge.url} alt="" aria-hidden="true" className="h-4 w-4 object-contain" /> VIP{vip.data ? vipLevel(vip.data.control, vip.data.totals) : 0}<ChevronRight className="h-3 w-3" />
              </button>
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
                className="neon-gold-btn rounded-full py-2 text-[13px] font-bold text-home-gold transition-transform active:translate-y-[3px]"
              >
                {b.label}
              </button>
            ))}
          </div>
        </section>

        <span className="mt-4 inline-block rounded-full bg-home-surface-2 px-3 py-1.5 text-[14px] font-bold text-dep-text">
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
                  <span className="player-icon-panel relative grid h-14 w-14 place-items-center rounded-full transition-transform active:translate-y-1">
                    {item.img ? (
                      <img src={item.img} alt="" aria-hidden="true" width={40} height={40} className={`h-7 w-7 object-contain ${["Betting Record", "Profit And Loss", "Deposit Record", "Withdrawal Record", "Live Withdrawal", "Security Center", "Rebate", "Internal Message", "Download APP", "Customer Service", "Logout"].includes(item.label) ? "player-line-icon" : ""}`} />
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
      {installRequest > 0 ? <InstallAppSheet request={installRequest} /> : null}
      <BottomNav />
    </div>
  );
}
