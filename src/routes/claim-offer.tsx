import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Info } from "lucide-react";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import avatar from "@/assets/v81-restored-profile-picture.webp.asset.json";
import envelope from "@/assets/source-card-red.png.asset.json";
import wheel from "@/assets/v81-reward-symbol-wheel.png.asset.json";
import { getAvatar, restoreSessionFromDb } from "@/lib/user-data";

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
  reward: string;
  artwork: string;
  theme: string;
};

const vouchers: Voucher[] = [
  {
    name: "Temu Coupon",
    reward: "শেয়ার করে জিতুন",
    artwork: envelope.url,
    theme: "claim-voucher-envelope",
  },
  {
    name: "Lucky Draw",
    reward: "দৈনিক পুরস্কার",
    artwork: wheel.url,
    theme: "claim-voucher-wheel",
  },
];

function ClaimOfferPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState("");
  const [balance, setBalance] = useState<number | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      try {
        const account = await restoreSessionFromDb();
        if (!active || current !== request) return;
        setPhone(account?.phone ?? "");
        setPhoto(account ? getAvatar() : "");
        setBalance(account?.balance ?? null);
      } catch {
        if (active && current === request) setBalance(null);
      }
    };
    const onFocus = () => { void refresh(); };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return (
    <div className="claim-offer-page min-h-screen pb-24 text-dep-text">
      <header className="claim-offer-header flex items-center gap-2 px-3 py-3">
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

      <main className="claim-offer-content">
        <section className="claim-profile">
          <img
            src={photo || avatar.url}
            alt="প্রোফাইল ছবি"
            width={64}
            height={64}
            fetchPriority="high"
            className="claim-profile-avatar"
          />
          <div className="min-w-0">
            <p className="claim-profile-phone" data-no-translate>{phone}</p>
            <p className="claim-profile-balance" data-testid="claim-account-balance" data-no-translate>
              ৳ {balance === null ? "—" : balance.toFixed(2)}
            </p>
          </div>
        </section>

        <div className="claim-voucher-list">
          {vouchers.map((v) => (
            <section key={v.name} className={`claim-voucher ${v.theme}`} aria-label={v.name}>
              <div className="claim-voucher-ticket">
                <span className="claim-voucher-name">{v.name}</span>
                <img src={v.artwork} alt="" width={72} height={76} />
                <span className="claim-voucher-caption">{v.reward}</span>
              </div>
              <div className="claim-voucher-details">
                <div className="claim-voucher-due">
                  <span>Due Date</span>
                  <strong>যাচাই অপেক্ষমাণ</strong>
                </div>
                <div className="claim-voucher-clock" aria-label="যাচাই অপেক্ষমাণ">
                  <span>--</span><b>:</b><span>--</span><b>:</b><span>--</span>
                </div>
                <button type="button" disabled className="claim-voucher-button">Claim unavailable</button>
                <button
                  type="button"
                  onClick={() => setInfo(info === v.name ? null : v.name)}
                  aria-expanded={info === v.name}
                  className="claim-voucher-description"
                >
                  Description <Info className="h-3 w-3" />
                </button>
                {info === v.name ? (
                  <p className="claim-voucher-info">
                    ভাউচারের শর্ত ও পুরস্কার প্রদান যাচাই না হওয়া পর্যন্ত দাবি বন্ধ রয়েছে।
                  </p>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </main>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
