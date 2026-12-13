import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Crown, Pencil, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import avatar from "@/assets/profile-picture.webp.asset.json";
import giftIcon from "@/assets/gift-icon.png.asset.json";
import inviteIcon from "@/assets/invite-icon.png.asset.json";
import temuIcon from "@/assets/temu-icon.png.asset.json";
import coinsIcon from "@/assets/rebate.svg.asset.json";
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
    className: "bg-gradient-to-br from-[oklch(0.78_0.17_150)] to-[oklch(0.66_0.16_155)]",
  },
  {
    label: "Rescue fund",
    icon: coinsIcon.url,
    to: "/rescue-fund",
    className: "bg-gradient-to-br from-[oklch(0.85_0.16_85)] to-[oklch(0.74_0.19_60)]",
  },
  {
    label: "Invite Friends",
    icon: inviteIcon.url,
    to: "/invite-friends",
    className: "bg-gradient-to-br from-[oklch(0.75_0.15_25)] to-[oklch(0.62_0.19_5)]",
  },
  {
    label: "Temu Coupon",
    icon: temuIcon.url,
    to: "/temu-coupon",
    className: "bg-gradient-to-br from-[oklch(0.74_0.18_45)] to-[oklch(0.66_0.2_30)]",
  },
];


function RewardCenterPage() {
  const navigate = useNavigate();
  const [uid, setUid] = useState("");
  const [nickname, setNick] = useState("");
  const [spin, setSpin] = useState(false);
  const [balance] = useState(0);

  useEffect(() => {
    setUid(getUid());
    setNick(getNickname());
  }, []);

  const refresh = () => {
    setSpin(true);
    window.setTimeout(() => {
      setSpin(false);
      toast.success("ব্যালেন্স আপডেট হয়েছে");
    }, 700);
  };

  return (
    <div className="min-h-screen bg-dep-bg pb-24 text-dep-text">
      <div className="bg-gradient-to-b from-[oklch(0.78_0.17_55)] to-[oklch(0.72_0.19_45)] px-3 pb-24 pt-3">
        <div className="mx-auto flex w-full max-w-md items-center gap-2">
          <button
            type="button"
            aria-label="ব্যাক"
            onClick={() => navigate({ to: "/account" })}
            className="text-dep-card active:scale-90"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={3} />
          </button>
          <h1 className="flex-1 text-center text-[17px] font-bold text-dep-card">
            Reward Center
          </h1>
          <span className="h-6 w-6" />
        </div>
      </div>

      <div className="mx-auto -mt-20 w-full max-w-md px-3">
        <section className="rounded-2xl bg-gradient-to-b from-[oklch(0.94_0.008_255)] to-[oklch(0.88_0.012_255)] p-3 shadow-[0_6px_18px_-8px_rgba(0,0,0,0.35)]">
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
                  onClick={refresh}
                  className="active:scale-90"
                >
                  <RotateCw className={`h-4 w-4 ${spin ? "animate-spin" : ""}`} />
                </button>
              </p>
              <p className="sr-only">Joined: {getJoined()}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[15px] font-bold">
              <Crown className="h-5 w-5" /> VIP0
            </span>
            <button
              type="button"
              onClick={() => toast.success("Benefits শীঘ্রই যুক্ত হচ্ছে")}
              className="flex items-center gap-0.5 text-[14px] text-dep-muted active:scale-95"
            >
              Benefits <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-dep-card" />
            <span className="text-[13px] text-dep-muted">0 / 2</span>
          </div>
        </section>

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
                <img src={c.icon} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
                {c.badge ? (
                  <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-dep-red text-[12px] font-bold text-dep-card">
                    {c.badge}
                  </span>
                ) : null}
              </span>
              <span className="text-[15px] font-bold text-dep-card">{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
