import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Info } from "lucide-react";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import { DepositRequiredModal } from "@/components/DepositRequiredModal";
import avatar from "@/assets/profile-picture.webp.asset.json";
import { getAvatar, getPhone } from "@/lib/user-data";

export const Route = createFileRoute("/claim-offer")({
  component: ClaimOfferPage,
  head: () => ({
    meta: [
      { title: "Claim Offer — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Claim Offer — Temu Coupon ও Lucky Draw রিওয়ার্ড ভাউচার নির্দিষ্ট সময়ের মধ্যে ক্লেইম করুন।",
      },
      { property: "og:title", content: "Claim Offer — raxclub1.world" },
      { property: "og:description", content: "রিওয়ার্ড ভাউচার ক্লেইম করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Voucher = {
  name: string;
  date: string;
  reward: string;
  days: number;
  seconds: number;
  tile: string;
  band: string;
};

const vouchers: Voucher[] = [
  {
    name: "Temu Coupon",
    date: "2026.06.24",
    reward: "শেয়ার করে জিতুন",
    days: 3,
    seconds: 76596,
    tile: "bg-gradient-to-br from-[oklch(0.72_0.19_45)] to-[oklch(0.65_0.21_35)]",
    band: "bg-gradient-to-b from-[oklch(0.96_0.03_60)] to-[oklch(0.99_0.005_60)]",
  },
  {
    name: "Lucky Draw",
    date: "2026.06.20",
    reward: "দৈনিক পুরস্কার",
    days: 0,
    seconds: 4912,
    tile: "bg-gradient-to-br from-[oklch(0.68_0.24_350)] to-[oklch(0.62_0.24_345)]",
    band: "bg-gradient-to-b from-[oklch(0.95_0.03_350)] to-[oklch(0.99_0.006_350)]",
  },
];

function clock(total: number) {
  const s = Math.max(0, total);
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

function ClaimOfferPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState("");
  const [ticks, setTicks] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    setPhone(getPhone());
    setPhoto(getAvatar());
    const id = window.setInterval(() => setTicks((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-dep-bg pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-dep-card px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/reward-center" })}
          className="active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[18px] font-bold">Claim Offer</h1>
        <span className="h-6 w-6" />
      </header>

      <div className="mx-auto w-full max-w-md px-3 py-3">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[oklch(0.72_0.16_240)] to-[oklch(0.62_0.19_250)] px-4 py-5">
          <span className="absolute -right-6 top-2 h-20 w-20 rounded-full bg-dep-card/10" />
          <span className="absolute bottom-0 right-10 h-14 w-14 rounded-full bg-dep-card/10" />
          <div className="relative flex items-center gap-4">
            <img
              src={photo || avatar.url}
              alt="প্রোফাইল ছবি"
              width={128}
              height={128}
              className="h-16 w-16 rounded-full border-2 border-dep-card object-cover"
            />
            <div className="text-dep-card">
              <p className="text-[18px] font-bold">{phone}</p>
              <p className="text-[24px] font-extrabold">৳ 0.00</p>
            </div>
          </div>
        </section>
      </div>

      {vouchers.map((v) => (
        <section key={v.name} className={`${v.band} mb-2 py-4`}>
          <div className="mx-auto flex w-full max-w-md items-center gap-3 px-3">
            <div
              className={`grid h-32 w-28 shrink-0 place-items-center rounded-2xl px-2 text-center text-dep-card ${v.tile}`}
            >
              <span>
                <span className="block text-[13px] font-bold leading-4">REWARD</span>
                <span className="block text-[13px] font-bold leading-4">VOUCHER</span>
                <span className="mt-1 block text-[15px] font-extrabold">{v.name}</span>
                <span className="mt-1 block text-[12px]">{v.date}</span>
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[15px] text-dep-muted">Reward :</p>
              <p className="mt-0.5 text-[16px] font-bold">{v.reward}</p>
              <button
                type="button"
                onClick={() => setInfo(v.name)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-dep-card px-3 py-1.5 text-[13px] font-semibold shadow-sm active:scale-95"
              >
                Description
                <Info className="h-4 w-4 text-[oklch(0.72_0.19_45)]" />
              </button>
              {info === v.name ? (
                <p className="mt-2 text-[12px] leading-5 text-dep-muted">
                  ডিপোজিট করে এই ভাউচারটি ক্লেইম করলে বোনাস সরাসরি আপনার ব্যালেন্সে যোগ হবে।
                </p>
              ) : null}
            </div>

            <div className="shrink-0 text-center">
              <p className="text-[12px] text-dep-muted">Due Date</p>
              <p className="text-[24px] font-extrabold leading-7">
                {v.days}
                <span className="ml-0.5 text-[12px] font-bold">Day</span>
              </p>
              <p className="text-[13px] text-dep-muted">{clock(v.seconds - ticks)}</p>
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="mt-2 rounded-lg bg-[oklch(0.65_0.17_150)] px-4 py-2 text-[15px] font-bold text-dep-card active:scale-95"
              >
                Claim
              </button>
            </div>
          </div>
        </section>
      ))}

      {showModal ? <DepositRequiredModal onClose={() => setShowModal(false)} /> : null}

      <SupportButton />
      <BottomNav />
    </div>
  );
}
