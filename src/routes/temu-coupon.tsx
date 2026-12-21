import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import chest from "@/assets/v81-restored-history-box.gif.asset.json";

export const Route = createFileRoute("/temu-coupon")({
  component: TemuCouponPage,
  head: () => ({
    meta: [
      { title: "Temu Coupon — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Temu Coupon — শেয়ার করে জিতুন ভাউচারের মোট ক্লেইম করা পরিমাণ ও বিস্তারিত রেকর্ড দেখুন।",
      },
      { property: "og:title", content: "Temu Coupon — raxclub1.world" },
      { property: "og:description", content: "Temu Coupon রিওয়ার্ড ভাউচারের বিস্তারিত।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const rows = [
  { label: "Date", value: "2026/08/01 22:42:02", accent: false },
  { label: "Voucher name", value: "শেয়ার করে জিতুন", accent: false },
  { label: "Condition", value: "Claim Initial Points", accent: false },
  { label: "Added amount", value: "+965.99", accent: true },
];

function TemuCouponPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-dep-card px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/reward-center" })}
          className="active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[18px] font-bold">Temu Coupon</h1>
        <span className="h-6 w-6" />
      </header>

      <section className="relative overflow-hidden bg-gradient-to-b from-[oklch(0.75_0.19_55)] to-[oklch(0.8_0.16_65)] pb-16 pt-6">
        <span className="absolute left-2 top-24 h-16 w-16 rounded-full bg-dep-card/15" />
        <span className="absolute right-4 top-12 h-10 w-10 rounded-full bg-dep-card/15" />
        <span className="absolute right-8 top-40 h-14 w-14 rounded-full bg-dep-card/10" />

        <div className="mx-auto w-full max-w-md px-3">
          <h2 className="sr-only">Temu Coupon ভাউচার</h2>
          <img
            src={chest.url}
            alt="ট্রেজার বক্স"
            width={440}
            height={440}
            className="mx-auto h-44 w-44 animate-chest object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.28)]"
          />

          <div className="mt-4 rounded-2xl bg-gradient-to-b from-[oklch(0.8_0.17_58)] to-[oklch(0.72_0.19_45)] px-4 py-4 text-center text-dep-card shadow-[0_10px_26px_-14px_rgba(0,0,0,0.5)]">
            <h2 className="text-[16px] font-bold">Total Claimed Amount</h2>
            <p className="mt-1 text-[30px] font-extrabold">
              ৳ 0.<span className="text-[18px]">00</span>
            </p>
          </div>
        </div>

        <div className="absolute -bottom-6 left-0 right-0 mx-auto h-28 w-[86%] rounded-t-3xl bg-gradient-to-b from-[oklch(0.97_0.03_75)] to-[oklch(0.99_0.01_75)]" />
      </section>

      <div className="mx-auto w-full max-w-md px-3 py-6">
        <h2 className="mb-3 text-[17px] font-bold text-dep-text">Voucher Details</h2>
        <div className="rounded-2xl bg-dep-card px-4 py-2 shadow-[0_8px_24px_-16px_rgba(0,0,0,0.4)]">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between py-3">
              <span className="text-[15px] text-[oklch(0.68_0.06_70)]">{r.label}</span>
              <span
                className={`text-[15px] font-bold ${
                  r.accent ? "text-[oklch(0.68_0.2_45)]" : ""
                }`}
              >
                {r.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
