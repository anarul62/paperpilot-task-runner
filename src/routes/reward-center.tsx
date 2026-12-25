import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Copy, Pencil, RotateCw } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { BottomNav } from "@/components/home/BottomNav";
import { RewardWalletSummary } from "@/components/home/RewardWalletSummary";
import { PromoPopups } from "@/components/home/PromoPopups";
import { TurnoverSummary } from "@/components/home/TurnoverSummary";
import { loadMyRewards } from "@/lib/rewards.functions";
import { loadMyVip } from "@/lib/vip.functions";
import { vipLevel } from "@/lib/vip";
import vipMedal from "@/assets/vip-reference-medal.png.asset.json";
import { SupportButton } from "@/components/SupportButton";
import avatar from "@/assets/v81-restored-profile-picture.webp.asset.json";
import giftIcon from "@/assets/v81-restored-gift-icon.png.asset.json";
import inviteIcon from "@/assets/v81-restored-invite-icon.png.asset.json";
import temuIcon from "@/assets/v81-restored-temu-icon.png.asset.json";
import coinsIcon from "@/assets/v81-restored-rebate.svg.asset.json";
import { getJoined, getNickname, getUid, setNickname as saveNickname } from "@/lib/user-data";

export const Route = createFileRoute("/reward-center")({
  component: RewardCenterPage,
  head: () => ({
    meta: [
      { title: "Reward Center — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Reward Center — Bonus, Rescue fund, Invite Friends ও Temu Coupon সব এক জায়গায়।",
      },
      { property: "og:title", content: "Reward Center — raxclub1.world" },
      { property: "og:description", content: "বোনাস, রেসকিউ ফান্ড, ইনভাইট ও কুপন রিওয়ার্ড।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const cards: {
  label: string;
  icon: string;
  badge?: number;
  className: string;
  to?: "/invite-friends" | "/rescue-fund" | "/claim-offer" | "/temu-coupon";
}[] = [
  {
    label: "Bonus",
    icon: giftIcon.url,
    badge: 2,
    to: "/claim-offer",
    className: "reward-original-bonus",
  },
  {
    label: "Rescue fund",
    icon: coinsIcon.url,
    to: "/rescue-fund",
    className: "reward-original-rescue",
  },
  {
    label: "Invite Friends",
    icon: inviteIcon.url,
    to: "/invite-friends",
    className: "reward-original-invite",
  },
  {
    label: "Temu Coupon",
    icon: temuIcon.url,
    to: "/temu-coupon",
    className: "reward-original-coupon",
  },
];


function RewardCenterPage() {
  const navigate = useNavigate();
  const [uid, setUid] = useState("");
  const [nickname, setNick] = useState("");
  const [spin, setSpin] = useState(false);
  const loadRewards = useServerFn(loadMyRewards);
  const loadVip = useServerFn(loadMyVip);
  const vipQuery = useQuery({ queryKey: ["my-vip"], queryFn: () => loadVip(), retry: false });
  const currentVip = vipQuery.data ? vipLevel(vipQuery.data.control, vipQuery.data.totals) : 0;
  const rewardQuery = useQuery({ queryKey: ["daily-rewards"], queryFn: () => loadRewards(), retry: false });
  const balance = rewardQuery.data?.summary.account?.demo === false ? rewardQuery.data.summary.account.balance : 0;

  useEffect(() => {
    setUid(getUid());
    setNick(getNickname());
  }, []);

  const refresh = async () => {
    setSpin(true);
    try {
      const next = await rewardQuery.refetch();
      if (next.error) toast.error("ব্যালেন্স আপডেট করা যায়নি");
      else toast.success("ব্যালেন্স আপডেট হয়েছে");
    } finally {
      setSpin(false);
    }
  };

  return (
    <div className="neon-page min-h-screen pb-32 text-dep-text">
      <div className="reward-original-header px-3 pb-32 pt-3">
        <div className="mx-auto flex w-full max-w-md items-center gap-2">
          <button
            type="button"
            aria-label="ব্যাক"
            onClick={() => navigate({ to: "/account" })}
            className="active:scale-90"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={3} />
          </button>
          <h1 className="flex-1 text-center text-[17px] font-bold">
            Reward Center
          </h1>
          <span className="h-6 w-6" />
        </div>
      </div>

      <div className="mx-auto -mt-20 w-full max-w-md px-3">
        <section className="player-profile-panel relative rounded-2xl p-3">
          <div className="flex items-start gap-3">
            <img
              src={avatar.url}
              alt="প্রোফাইল ছবি"
              width={128}
              height={128}
              className="h-16 w-16 shrink-0 rounded-full border-2 border-dep-card object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[16px] font-extrabold">
                <span className="truncate">{uid}</span>
                <button
                  type="button"
                  aria-label="আইডি কপি"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(uid);
                      toast.success("আইডি কপি হয়েছে");
                    } catch {
                      toast.error("কপি করা যায়নি");
                    }
                  }}
                  className="active:scale-90"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-dep-text/80">
                Nickname: {nickname}
                <button
                  type="button"
                  aria-label="Nickname এডিট"
                  onClick={() => {
                    const next = window.prompt("নতুন nickname লিখুন", nickname);
                    if (next && next.trim()) {
                      setNick(next.trim());
                      saveNickname(next.trim());
                      toast.success("Nickname আপডেট হয়েছে");
                    }
                  }}
                  className="active:scale-90"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </p>
              <p className="mt-1 flex items-center gap-2 text-[20px] font-extrabold">
                ৳ {balance.toFixed(2)}
                <button
                  type="button"
                  aria-label="ব্যালেন্স রিফ্রেশ"
                  onClick={() => void refresh()}
                  className="active:scale-90"
                >
                  <RotateCw className={`h-4 w-4 ${spin ? "animate-spin" : ""}`} />
                </button>
              </p>
              <p className="sr-only">Joined: {getJoined()}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <Link to="/vip" className="flex min-h-11 items-center gap-1.5 text-[15px] font-bold" data-testid="reward-center-vip-link">
              <img src={vipMedal.url} alt="" width={28} height={32} className="h-8 w-7 object-contain" /> VIP{currentVip}
            </Link>
            <Link
              to="/vip"
              className="flex items-center gap-0.5 text-[14px] text-dep-muted active:scale-95"
            >
              Benefits <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="reward-center-progress-line h-1.5 flex-1 rounded-full" data-testid="reward-center-progress-line" />
            <span className="text-[13px] text-dep-muted">0 / 2</span>
          </div>
        </section>

        {rewardQuery.data ? <RewardWalletSummary summary={rewardQuery.data.summary} /> : null}
        <PromoPopups />
        <TurnoverSummary />

        <div className="mt-3 grid grid-cols-2 gap-3">
          {cards.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() =>
                c.to
                  ? navigate({ to: c.to })
                  : toast.success(`${c.label} শীঘ্রই যুক্ত হচ্ছে`)
              }

              className={`relative flex h-32 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl ${c.className} active:scale-95`}
            >
              <span className="relative grid h-14 w-14 place-items-center rounded-full bg-dep-card">
                <img src={c.icon} alt="" aria-hidden="true" className={`h-8 w-8 object-contain ${c.label === "Rescue fund" ? "player-line-icon" : ""}`} />
                {c.badge ? (
                  <span className="reward-original-badge absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold">
                    {c.badge}
                  </span>
                ) : null}
              </span>
              <span className="reward-original-label text-[15px] font-bold">{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
