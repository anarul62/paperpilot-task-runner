import crown1 from "@/assets/public/promo-icons/crown1.webp.asset.json";
import crown2 from "@/assets/public/promo-icons/crown2.webp.asset.json";
import crown3 from "@/assets/public/promo-icons/crown3.webp.asset.json";
import place1 from "@/assets/public/promo-icons/place1.webp.asset.json";
import place2 from "@/assets/public/promo-icons/place2.webp.asset.json";
import place3 from "@/assets/public/promo-icons/place3.webp.asset.json";
import media__avatars_avatar_1_png from "@/assets/public/avatars/avatar-1.png.asset.json";
import media__avatars_avatar_2_png from "@/assets/public/avatars/avatar-2.png.asset.json";
import media__avatars_avatar_4_png from "@/assets/public/avatars/avatar-4.png.asset.json";
import media__avatars_avatar_6_png from "@/assets/public/avatars/avatar-6.png.asset.json";
import media__promo_icons_cashback_png from "@/assets/public/promo-icons/cashback.png.asset.json";
import media__promo_icons_gift_box_webp from "@/assets/public/promo-icons/gift-box.webp.asset.json";
import media__promo_icons_offers_png from "@/assets/public/promo-icons/offers.png.asset.json";
import media__promo_icons_rank_stage_webp from "@/assets/public/promo-icons/rank-stage.webp.asset.json";
import media__promo_icons_refer_hand_png from "@/assets/public/promo-icons/refer-hand.png.asset.json";
import media__promo_icons_referral_png from "@/assets/public/promo-icons/referral.png.asset.json";
import media__promo_icons_trophy_png from "@/assets/public/promo-icons/trophy.png.asset.json";
import media__promo_icons_watch_gif from "@/assets/public/promo-icons/watch.gif.asset.json";
import media__promo_icons_winner_gif from "@/assets/public/promo-icons/winner.gif.asset.json";
import { loadPageSeo } from "@/lib/seo-loader";
import { seoHead } from "@/lib/seo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import { useBranding } from "@/lib/branding";
import megaphone from "@/assets/em-nav-promo.png.asset.json";
import levelPopup from "@/assets/level-popup.png.asset.json";
import { getRefCode, getRefOrigin } from "@/lib/user-data";

const winnerAvatars = [media__avatars_avatar_1_png.url, media__avatars_avatar_2_png.url, media__avatars_avatar_4_png.url, media__avatars_avatar_6_png.url];

export const Route = createFileRoute("/promotion")({
  component: PromotionPage,
  loader: () => loadPageSeo("/promotion"),
  head: ({ loaderData }) => seoHead("/promotion", loaderData),
});

const offers = [
  {
    icon: media__promo_icons_gift_box_webp.url,
    title: "ওয়েলকাম বোনাস",
    tag: "১০০% বোনাস",
    desc: "প্রথম ডিপোজিটে ১০০% বোনাস, সর্বোচ্চ ৳৫,০০০ পর্যন্ত!",
  },
  {
    icon: media__promo_icons_watch_gif.url,
    title: "ডেইলি লগইন রিওয়ার্ড",
    tag: "প্রতিদিন",
    desc: "প্রতিদিন লগইন করুন এবং ফ্রি বোনাস পান — ৳৫০ পর্যন্ত!",
  },
  {
    icon: media__promo_icons_referral_png.url,
    title: "রেফারেল বোনাস",
    tag: "৳৫/জন",
    desc: "বন্ধু সাইন আপ করে ডিপোজিট করলে ৳৫ বোনাস — সীমাহীন!",
  },
  {
    icon: media__promo_icons_cashback_png.url,
    title: "সাপ্তাহিক ক্যাশব্যাক",
    tag: "৫% ফেরত",
    desc: "প্রতি সপ্তাহে ৫% ক্যাশব্যাক — হারানো টাকা ফেরত পান!",
  },
];

const games = ["SLOTS", "AVIATOR", "ROULETTE", "MINES", "CRASH", "PLINKO", "DICE", "BACCARAT"];

const rnd = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const uid3 = () => String(rnd(100, 999));
const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)] ?? "";
const money = (n: number) => `৳${n.toLocaleString("en-US")}`;

type Row = { id: string; uid: string; game: string; amount: number };
type Winner = Row & { ago: string; avatar: string };

const agoLabels = ["এইমাত্র", "১ মিনিট আগে", "২ মিনিট আগে", "৩ মিনিট আগে"];

function makeLeaders(): Row[] {
  return Array.from({ length: 5 }, (_, i) => ({
    id: `l${i}${Math.random()}`,
    uid: uid3(),
    game: pick(games),
    amount: rnd(60000, 140000),
  })).toSorted((a, b) => b.amount - a.amount);
}

function makeWinner(): Winner {
  return {
    id: `w${Date.now()}${Math.random()}`,
    uid: uid3(),
    game: pick(games),
    amount: rnd(1000, 50000),
    ago: pick(agoLabels),
    avatar: pick(winnerAvatars),
  };
}

function PromotionPage() {
  const brand = useBranding();
  const navigate = useNavigate();
  const [code, setCode] = useState("REF-000000");
  const [popup, setPopup] = useState(false);
  const [leaders, setLeaders] = useState<Row[]>([]);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(getRefOrigin());
    setCode(getRefCode());
    setLeaders(makeLeaders());
    setWinners(Array.from({ length: 8 }, makeWinner));
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => setLeaders(makeLeaders()), 30000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => {
      setWinners((prev) => [makeWinner(), ...prev].slice(0, 8));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const link = useMemo(
    () => (origin && code ? `${origin}/signup?ref=${code}` : ""),
    [origin, code],
  );

  

  return (
    <div className="min-h-screen bg-home-bg pb-24 text-white">
      <header className="flex items-center gap-2 border-b-2 border-[oklch(0.72_0.18_150)] px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/home" })}
          className="text-white active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <img src={megaphone.url} alt="" aria-hidden="true" className="h-6 w-6 object-contain" />
        <h1 className="text-[17px] font-bold">প্রোমোশন ও বোনাস</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-3">
        <img
          src={brand.promoBanner}
          data-downloadable
          alt="সদস্য দিবস বোনাস — পুরস্কার বিতরণ প্রতি মাসের ৭, ১৭, ২৭ তারিখে"
          className="mt-3 w-full rounded-xl border border-[oklch(0.72_0.18_150)]/60 object-cover"
        />

        <h2 className="mt-4 flex items-center gap-2 text-[16px] font-bold">
          <img src={media__promo_icons_offers_png.url} alt="" className="h-7 w-7 object-contain" /> সক্রিয় অফারসমূহ
        </h2>

        <ul className="mt-3 space-y-3">
          {offers.map((o) => (
            <li
              key={o.title}
              className="rounded-xl border-l-4 border-home-gold bg-home-surface p-3"
            >
              <div className="flex gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-[oklch(0.72_0.18_150)]/50 bg-[oklch(0.72_0.18_150)]/10">
                  <img src={o.icon} alt="" aria-hidden="true" className="h-10 w-10 object-contain" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-bold">{o.title}</span>
                    <span className="rounded-full border border-home-gold/70 px-2 py-0.5 text-[12px] font-semibold text-home-gold">
                      {o.tag}
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] text-home-muted">{o.desc}</p>
                  <button
                    type="button"
                    onClick={() => setPopup(true)}
                    className="mt-2 rounded-lg bg-[oklch(0.68_0.18_155)] px-5 py-2 text-[14px] font-bold text-white active:scale-95"
                  >
                    দাবি করুন
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <h2 className="mt-5 flex items-center gap-2 text-[16px] font-bold">
          <img src={media__promo_icons_gift_box_webp.url} alt="" className="h-7 w-7 object-contain" /> আয়ের সারাংশ
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            { label: "মোট রেফারেল আয়", value: "৳0" },
            { label: "মোট রেফারেল", value: "৳0" },
            { label: "রেফারেল বোনাস/জন", value: "৳5" },
            { label: "আপনার কোড", value: "৳0" },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-[oklch(0.72_0.18_150)]/40 bg-home-surface p-3"
            >
              <p className="text-[12px] text-home-muted">{s.label}</p>
              <p className="mt-1 text-[18px] font-extrabold text-home-gold">{s.value}</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => copy(code, "কোড কপি হয়েছে")}
          className="mt-3 w-full rounded-xl border border-home-gold/60 bg-[oklch(0.5_0.2_25)] py-3 text-center text-[14px] font-semibold text-white active:scale-[0.99]"
        >
          আপনার কোড: <span className="font-extrabold text-home-gold">{code}</span>
        </button>

        <div className="mt-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[16px] font-bold">
            <img src={media__promo_icons_trophy_png.url} alt="" className="h-6 w-6 object-contain" /> টপ উইনার লিডারবোর্ড
          </h2>
          <span className="flex items-center gap-1.5 rounded-lg bg-[oklch(0.68_0.18_155)] px-3 py-1.5 text-[12px] font-bold">
            <span className="h-2 w-2 rounded-full bg-white/80" /> LIVE
          </span>
        </div>
        {leaders.length >= 3 && (
          <div className="relative mt-14 w-full" style={{ aspectRatio: "1920 / 683" }}>
            <img src={media__promo_icons_rank_stage_webp.url} alt="" className="absolute inset-0 h-full w-full object-contain" />
            {[
              { r: leaders[1]!, n: 2, left: "1%", width: "29%", top: "44%", av: "-58%", badge: "bg-[oklch(0.75_0.08_250)]", crown: "grayscale" },
              { r: leaders[0]!, n: 1, left: "30.5%", width: "39%", top: "21%", av: "-62%", badge: "bg-[oklch(0.82_0.16_85)]", crown: "" },
              { r: leaders[2]!, n: 3, left: "70%", width: "29%", top: "44%", av: "-58%", badge: "bg-[oklch(0.72_0.13_55)]", crown: "hue-rotate-[-25deg]" },
            ].map((p) => (
              <div
                key={p.n}
                className="absolute flex flex-col items-center"
                style={{ left: p.left, width: p.width, top: p.top, bottom: "18%" }}
              >
                <div className="absolute flex flex-col items-center" style={{ top: p.av }}>
                  <div className="relative">
                    <img src={rankCrowns[p.n]} alt="" className="absolute -top-4 left-1/2 h-6 w-auto -translate-x-1/2 -rotate-12 object-contain" />
                    <img
                      src={winnerAvatars[p.n - 1]}
                      alt=""
                      className={`${p.n === 1 ? "h-14 w-14" : "h-12 w-12"} rounded-full border-2 border-home-gold object-cover`}
                    />
                  </div>
                  <img src={rankPlaces[p.n]} alt={`NO${p.n}`} className="-mt-2 h-4 w-auto object-contain" />
                </div>
                <div className="mt-auto flex w-full flex-col items-center gap-1 pb-1">
                  <span className="text-[12px] font-bold">UID***{p.r.uid}</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-extrabold text-home-gold">
                    {money(p.r.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        <ul className="mt-3 overflow-hidden rounded-xl bg-home-surface">
          {leaders.map((r, i) => (
            <li
              key={r.id}
              className="flex items-center gap-3 border-b border-home-surface-2/60 px-3 py-3 last:border-0"
            >
              <span className="w-6 text-center text-[15px] font-bold">
                {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
              </span>
              <span className="text-[15px] font-bold">UID***{r.uid}</span>
              <span className="text-[12px] text-home-muted">{r.game}</span>
              <span className="ml-auto text-[15px] font-extrabold text-home-gold">
                {money(r.amount)}
              </span>
            </li>
          ))}
        </ul>

        <h2 className="mt-5 flex items-center gap-2 text-[16px] font-bold">
          <img src={media__promo_icons_refer_hand_png.url} alt="" className="h-6 w-6 object-contain" /> রেফার করুন ও আয় করুন
        </h2>
        <div className="mt-3 rounded-xl bg-home-surface p-3">
          <p className="text-[13px] text-home-muted">
            আপনার রেফারেল লিংক শেয়ার করুন — বন্ধু ডিপোজিট করলেই ৳৫ বোনাস পান!
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-home-surface-2 p-2">
            <span className="min-w-0 flex-1 truncate text-[13px] text-home-muted">{link}</span>
            <button
              type="button"
              aria-label="লিংক কপি"
              onClick={() => copy(link, "লিংক কপি হয়েছে")}
              className="grid h-9 w-9 place-items-center rounded-lg bg-[oklch(0.68_0.18_155)] active:scale-90"
            >
              <Copy className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "FACEBOOK", url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` },
              { label: "TELEGRAM", url: `https://t.me/share/url?url=${encodeURIComponent(link)}` },
              { label: "WHATSAPP", url: `https://wa.me/?text=${encodeURIComponent(link)}` },
            ].map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-home-surface-2 py-3 text-center text-[13px] font-bold active:scale-95"
              >
                {s.label}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[16px] font-bold">
            <img src={media__promo_icons_winner_gif.url} alt="" className="h-7 w-7 object-contain" /> সাম্প্রতিক বিজয়ীরা
          </h2>
          <span className="flex items-center gap-1.5 rounded-lg bg-[oklch(0.68_0.18_155)] px-3 py-1.5 text-[12px] font-bold">
            <span className="h-2 w-2 rounded-full bg-white/80" /> LIVE
          </span>
        </div>
        <ul className="mt-3 space-y-2">
          {winners.map((w) => (
            <li
              key={w.id}
              className="flex items-center gap-2 rounded-xl bg-home-surface px-3 py-3"
            >
              <img
                src={w.avatar}
                alt=""
                aria-hidden="true"
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
              <span className="text-[15px] font-bold">UID***{w.uid}</span>
              <span className="text-[12px] text-home-muted">{w.game}</span>
              <span className="ml-auto text-right">
                <span className="block text-[15px] font-extrabold text-home-gold">
                  +{money(w.amount)}
                </span>
                <span className="block text-[11px] text-home-muted">{w.ago}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {popup ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 px-6">
          <div className="relative w-full max-w-xs text-center">
            <button
              type="button"
              aria-label="বন্ধ করুন"
              onClick={() => setPopup(false)}
              className="absolute -top-6 right-0 text-white active:scale-90"
            >
              <X className="h-6 w-6" />
            </button>
            <img
              src={levelPopup.url}
              alt=""
              aria-hidden="true"
              className="mx-auto w-56 object-contain"
            />
            <p className="mt-4 text-[16px] font-bold">
              আপনি এখনও লেভেল আপ করেননি এইগুলো উপভোগ করার জন্য
            </p>
            <button
              type="button"
              onClick={() => setPopup(false)}
              className="mt-4 w-full rounded-xl bg-[oklch(0.68_0.18_155)] py-3 text-[16px] font-bold text-white active:scale-95"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      ) : null}

      <SupportButton />
      <BottomNav />
    </div>
  );
}

const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(msg);
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

const rankCrowns: Record<number, string> = { 1: crown1.url, 2: crown2.url, 3: crown3.url };
const rankPlaces: Record<number, string> = { 1: place1.url, 2: place2.url, 3: place3.url };
