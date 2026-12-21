import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Plus, X } from "lucide-react";
import bkashLogo from "@/assets/v81-restored-bkash-logo.png.asset.json";
import nagadLogo from "@/assets/v81-restored-nagad-logo.png.asset.json";
import { getWallet } from "@/lib/user-data";

export const Route = createFileRoute("/my-cards")({
  component: MyCardsPage,
  head: () => ({
    meta: [
      { title: "My Cards — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world My Cards — উইথড্রয়াল ই-ওয়ালেট (bKash / নগদ) লিংক করুন ও দেখুন।",
      },
      { property: "og:title", content: "My Cards — raxclub1.world" },
      { property: "og:description", content: "উইথড্রয়াল ই-ওয়ালেট লিংক করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function MyCardsPage() {
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(false);
  const [wallet, setWalletNumber] = useState("");

  useEffect(() => {
    setWalletNumber(getWallet());
  }, []);

  const linked = wallet ? 1 : 0;

  return (
    <div className="min-h-screen bg-[oklch(0.96_0.003_250)] text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">My Cards</h1>
        <span className="w-6" />
      </header>

      <main className="mx-auto w-full max-w-md px-4 pt-3">
        <p className="flex items-center gap-2 text-[15px]">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-rec-gold" />
          E-wallet Linked: {linked}
        </p>

        {wallet ? (
          <div className="mt-4 rounded-2xl bg-dep-card p-4">
            <p className="text-[14px] text-dep-muted">E-wallet</p>
            <p className="mt-1 text-[16px] font-bold">{wallet}</p>
          </div>
        ) : null}
      </main>

      <button
        type="button"
        aria-label="নতুন ই-ওয়ালেট যোগ করুন"
        onClick={() => setSheet(true)}
        className="fixed bottom-10 left-1/2 grid h-16 w-16 -translate-x-1/2 place-items-center rounded-full bg-dep-red text-dep-card shadow-[0_0_0_10px_oklch(0.6_0.21_21/0.18)] active:scale-95"
      >
        <Plus className="h-8 w-8" strokeWidth={3} />
      </button>

      {sheet ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="বন্ধ"
            onClick={() => setSheet(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-dep-card pb-6">
            <p className="py-4 text-center text-[17px] font-bold">Add New</p>
            {[
              { logo: bkashLogo.url, label: "E wallet" },
              { logo: nagadLogo.url, label: "E wallet" },
            ].map((m, i) => (
              <button
                key={i}
                type="button"
                onClick={() => navigate({ to: "/link-withdrawal" })}
                className="flex w-full items-center gap-4 border-t border-dep-border px-5 py-4 text-left active:bg-[oklch(0.96_0.004_250)]"
              >
                <img src={m.logo} alt="" aria-hidden="true" className="h-6 w-8 object-contain" />
                <span className="text-[16px]">{m.label}</span>
              </button>
            ))}
            <div className="mt-4 grid place-items-center">
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setSheet(false)}
                className="grid h-12 w-12 place-items-center rounded-full border-2 border-dep-red text-dep-text active:scale-95"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
