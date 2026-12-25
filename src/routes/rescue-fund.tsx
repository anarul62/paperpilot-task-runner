import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, RotateCw, Sparkles } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import rescueBox from "@/assets/v81-restored-rescue-box.png.asset.json";
import avatar from "@/assets/v81-restored-profile-picture.webp.asset.json";
import { claimRescue, getRescue, refreshRescue, rescueRatio } from "@/lib/referral";
import { getAvatar, getBets, getPhone, inRange } from "@/lib/user-data";

export const Route = createFileRoute("/rescue-fund")({
  component: RescueFundPage,
  head: () => ({
    meta: [
      { title: "রেসকিউ ফান্ড — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Rescue Fund — স্লট ও ফিশ গেমে নেট লসের উপর ৫%-৭% পর্যন্ত রেসকিউ বোনাস অটো ক্লেইম করুন।",
      },
      { property: "og:title", content: "রেসকিউ ফান্ড — raxclub1.world" },
      { property: "og:description", content: "নেট লসের উপর দৈনিক রেসকিউ বোনাস।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const money = (n: number) => `৳ ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

const cycle = [
  { label: "Deposit Amounts", values: ["0.00", "0.00", "0.00"] },
  { label: "Net loss ≥", values: ["≥300.00", "≥3,000.00", "≥30,000.00"] },
  { label: "Bonus Giving Ratio %", values: ["5", "6", "7"] },
  { label: "Points Giving Ratio %", values: ["—", "—", "—"] },
  { label: "Voucher", values: ["—", "—", "—"] },
];

function RescueFundPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState("");
  const [negative, setNegative] = useState(0);
  const [claimable, setClaimable] = useState(0);
  const [spin, setSpin] = useState(false);

  const sync = () => {
    const loss = getBets()
      .filter((b) => inRange(b.createdAt, "today"))
      .reduce((sum, b) => sum + Math.max(0, b.stake - b.payout), 0);
    const next = refreshRescue(Math.round(loss * 100) / 100);
    setNegative(next.negative);
    setClaimable(next.claimable);
  };

  useEffect(() => {
    setPhone(getPhone());
    setPhoto(getAvatar());
    const state = getRescue();
    setNegative(state.negative);
    setClaimable(state.claimable);
    sync();
  }, []);

  const refresh = () => {
    setSpin(true);
    window.setTimeout(() => {
      setSpin(false);
      sync();
      toast.success("রেসকিউ ফান্ড আপডেট হয়েছে");
    }, 700);
  };

  const onClaim = () => {
    const res = claimRescue();
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setClaimable(0);
    setNegative(0);
    toast.success(`${money(res.amount)} রেসকিউ বোনাস যোগ হয়েছে`);
  };

  const ratio = rescueRatio(negative);

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="relative bg-gradient-to-b from-[oklch(0.72_0.13_240)] to-[oklch(0.86_0.08_235)] px-3 pb-20 pt-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/reward-center" })}
          className="text-dep-card active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <div className="mx-auto mt-1 flex w-full max-w-md items-center gap-3">
          <img
            src={photo || avatar.url}
            alt="প্রোফাইল ছবি"
            width={128}
            height={128}
            className="h-16 w-16 rounded-full border-2 border-dep-card object-cover"
          />
          <div className="text-dep-card">
            <p className="text-[16px] font-bold">{phone}</p>
            <p className="flex items-center gap-2 text-[26px] font-extrabold">
              ৳ 0.00
              <button
                type="button"
                aria-label="রিফ্রেশ"
                onClick={refresh}
                className="active:scale-90"
              >
                <RotateCw className={`h-5 w-5 ${spin ? "animate-spin" : ""}`} />
              </button>
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <h1 className="text-center text-[22px] font-extrabold text-dep-text">
          রেসকিউ ফান্ড
        </h1>
        <h2 className="mt-5 text-center text-[19px] font-extrabold">Today</h2>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[oklch(0.97_0.012_255)] px-3 py-4 text-center">
            <p className="flex items-center justify-center gap-1 text-[15px] font-bold">
              <Sparkles className="h-4 w-4 text-rec-blue" /> Accumulated Negative Profit
            </p>
            <p className="mt-2 text-[20px] font-extrabold text-rec-blue">{money(negative)}</p>
          </div>
          <div className="rounded-2xl bg-[oklch(0.97_0.012_255)] px-3 py-4 text-center">
            <p className="flex items-center justify-center gap-1 text-[15px] font-bold">
              <Sparkles className="h-4 w-4 text-rec-blue" /> Claimable Amount
            </p>
            <p className="mt-2 text-[20px] font-extrabold text-rec-blue">{money(claimable)}</p>
          </div>
        </div>

        <div className="relative mt-4">
          <img
            src={rescueBox.url}
            alt="রেসকিউ ফান্ড ভল্ট"
            width={640}
            height={340}
            className="mx-auto w-full max-w-[340px]"
          />
          <button
            type="button"
            onClick={onClaim}
            disabled={claimable <= 0}
            className={`mx-auto -mt-6 block w-[220px] rounded-full py-3 text-[17px] font-bold text-dep-card active:scale-95 ${
              claimable > 0
                ? "bg-gradient-to-r from-[oklch(0.7_0.16_240)] to-[oklch(0.66_0.18_250)] shadow-[0_10px_24px_-12px_oklch(0.6_0.18_245)]"
                : "bg-[oklch(0.85_0.01_260)]"
            }`}
          >
            Claim
          </button>
        </div>

        <p className="mt-5 text-center text-[18px] font-extrabold">
          Game type : <span className="font-extrabold">Slot or Fish</span>
        </p>

        <h3 className="mt-3 text-[17px] font-bold text-rec-blue">Reward Cycle</h3>
        <div className="mt-2 overflow-x-auto rounded-xl border border-dep-border">
          <table className="w-full min-w-[420px] text-[14px]">
            <tbody>
              {cycle.map((row, i) => (
                <tr key={row.label} className={i % 2 ? "bg-dep-card" : "bg-[oklch(0.97_0.006_260)]"}>
                  <th
                    scope="row"
                    className={`w-[42%] px-3 py-3 text-left font-bold ${
                      i === 0 ? "bg-rec-blue text-dep-card" : ""
                    }`}
                  >
                    {row.label}
                  </th>
                  {row.values.map((v, j) => (
                    <td
                      key={`${row.label}-${j}`}
                      className="border-l border-dep-border px-3 py-3 text-center"
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-2 text-[13px] text-dep-muted">
          আজকের নেট লস {money(negative)} — বর্তমান বোনাস রেশিও {ratio}%। লস ৳300 ছাড়ালেই Claim
          অটো চালু হয়ে যাবে।
        </p>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
