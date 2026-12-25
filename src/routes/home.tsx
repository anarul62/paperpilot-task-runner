import { loadPageSeo } from "@/lib/seo-loader";
import { seoHead } from "@/lib/seo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Flame, ChevronLeft, ChevronRight, Flame as FlameSmall, Search, X } from "lucide-react";
import noticeIcon from "@/assets/v8-notice-speaker.png.asset.json";
import appDownloadIcon from "@/assets/v8-download-icon.png.asset.json";
import { DownloadAppBar, HomeHeader } from "@/components/home/TopBars";
import { showAccountCreated } from "@/lib/auth-toast";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import { InstallAppSheet } from "@/components/home/InstallAppSheet";
import { useHomeRewardPopup } from "@/components/home/use-home-reward-popup";
import { DailyRewards } from "@/components/home/DailyRewards";
import { ExtraRewardClaims } from "@/components/home/ExtraRewardClaims";
import { DailyRewardsLauncher } from "@/components/home/DailyRewardsLauncher";
import { PromotionMessagePopup } from "@/components/home/PromotionMessagePopup";
import { selectFeaturedGames } from "@/lib/promotion-message";
import { PromoPopups } from "@/components/home/PromoPopups";
import type { DailyGame } from "@/components/home/daily-reward-art";
import { listSiteGames } from "@/lib/site.functions";
import { gameSlug } from "@/lib/game-slug";
import { getCurrentAccount } from "@/lib/user-data";
import { DepositRequiredModal } from "@/components/DepositRequiredModal";
import { GameRecommendations } from "@/components/home/GameRecommendations";
import { PrizeArtwork } from "@/components/home/PrizeArtwork";
import { SiteFooter } from "@/components/home/SiteFooter";
import { HomeSlider } from "@/components/home/HomeSlider";
import { HomeSpecials } from "@/components/home/HomeSpecials";
import { autoCategory, normalizeVendor, splitSpecials } from "@/lib/home-specials";

import { resolveBranding, useBranding } from "@/lib/branding";
import { useLanguage } from "@/lib/i18n/context";

import { resolveHomeCategories } from "@/lib/home-categories";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/home")({
  loader: async () => {
    const [seo, games] = await Promise.all([
      loadPageSeo("/home"),
      listSiteGames().catch(() => [] as Awaited<ReturnType<typeof listSiteGames>>),
    ]);
    return { seo, games };
  },
  head: ({ loaderData }) => {
    const head = seoHead("/home", loaderData?.seo);
    const banner1 = resolveBranding(undefined).banners[0];
    return {
      ...head,
      links: [
        ...(head.links ?? []),
        { rel: "preload", as: "image", href: banner1, fetchPriority: "high" },
      ],
    };
  },
  staleTime: 60_000,
  component: HomePage,
});


const BANNER_ALTS = [
  "ওয়েলকাম বোনাস অফার — নতুন সদস্যদের জন্য সাইন আপ বোনাস",
  "লাইভ ক্যাসিনো — রিয়েল ডিলার বাকারা, রুলেট ও ব্ল্যাকজ্যাক",
  "মেগা স্লট — জ্যাকপট সহ ১,০০০+ স্লট গেম",
  "ক্র্যাশ ও অ্যাভিয়েটর গেম — দ্রুত রাউন্ড, বড় মাল্টিপ্লায়ার",
];





const IMG = "https://images.3332395.com//TCG_PROD_IMAGES/RNG_LIST_VENDOR/";
// Slot providers. Logo-less ones show their name until a picture is supplied.
const slotVendors: { key: string; label: string; img?: string; codes: string[] }[] = [
  { key: "jili", label: "JILI", img: `${IMG}JL-COLOR.png`, codes: ["jili", "tadagaming"] },
  { key: "spribe", label: "SPRIBE", img: `${IMG}SPB-COLOR.png`, codes: ["spribe"] },
  { key: "pg", label: "PG", img: `${IMG}PG-COLOR.png`, codes: ["pg", "pgsoft"] },
  { key: "jdb", label: "JDB", img: `${IMG}JDB-COLOR.png`, codes: ["jdb"] },
  { key: "avt", label: "AVIATRIX", img: `${IMG}AVT-COLOR.png`, codes: ["avt", "aviatrix"] },
  { key: "io", label: "IO", img: `${IMG}IO-COLOR.png`, codes: ["io"] },
  { key: "cq9", label: "CQ9", codes: ["cq9"] },
  { key: "mg", label: "MG", codes: ["mg", "microgaming", "mg_fish"] },
  { key: "ag", label: "AG", codes: ["ag"] },
  { key: "evo", label: "EVO", codes: ["evo_electronic"] },
  { key: "g9", label: "G9", codes: ["g9"] },
  { key: "365", label: "365", codes: ["365"] },
  { key: "v8", label: "V8", codes: ["v8card"] },
];

type GameItem = {
  id?: string;
  name: string;
  img: string;
  hot: boolean;
  cat: string;
  locked?: boolean | undefined;

  gameId?: string;
  vendor?: string;
};

function HomePage() {
  const navigate = useNavigate();
  const brand = useBranding();
  const { t } = useLanguage();
  const { games: initialGames } = Route.useLoaderData();
  const dbGames: GameItem[] = initialGames.map(r => ({ id: r.id, name: r.name, img: r.image_url, hot: r.hot, cat: autoCategory(r.category, r.name, r.vendor_code), locked: r.locked, gameId: r.game_id, vendor: normalizeVendor(r.vendor_code) }));
  const categories = resolveHomeCategories(brand.categories);
  const [catPick, setCat] = useState<string>("hot");
  // A disabled category can't stay selected; fall back to the first active one.
  const cat = categories.some((c) => c.key === catPick) ? catPick : (categories[0]?.key ?? "hot");
  const [vendor, setVendor] = useState<string | null>(null);
  const vendorRowRef = useRef<HTMLDivElement>(null);
  
  const [locked, setLocked] = useState<string | null>(null);
  const [dailyGame, setDailyGame] = useState<DailyGame | null>(null);
  const checkingRewardPopup = useHomeRewardPopup(setDailyGame);
  const [promotionOpen, setPromotionOpen] = useState(false);
  const [promotionEventRequest, setPromotionEventRequest] = useState(0);
  const headRef = useRef<HTMLDivElement>(null);
  const [headH, setHeadH] = useState(56);
  useEffect(() => {
    const header = headRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() => setHeadH(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);



  const openGame = async (game: GameItem) => {
    if (game.locked) {
      setLocked(game.name);
      return;
    }
    const account = getCurrentAccount();
    if (!account) {
      void navigate({ to: "/login" });
      return;
    }
    void navigate({ to: "/game/$slug", params: { slug: gameSlug(game.name, game.id) } });
  };


  const loadingGames = dbGames === null;
  const special = splitSpecials(dbGames);
  const allGames: GameItem[] = special.games;
  // Vendor tabs in Slot mode: fixed list first, then any new vendor found in slot games.
  const slotVendorsAll = (() => {
    const extra: { key: string; label: string; img?: string; codes: string[] }[] = [];
    const known = new Set(slotVendors.flatMap((v) => v.codes.map(normalizeVendor)));
    for (const g of allGames) {
      const vc = normalizeVendor(g.vendor);
      if (!vc || vc === "manual" || g.cat !== "jili" || known.has(vc)) continue;
      known.add(vc);
      extra.push({ key: vc, label: vc.toUpperCase(), codes: [vc] });
    }
    return [...slotVendors, ...extra];
  })();
  const providerTiles = (() => {
    const providers = new Map<string, { key: string; label: string; img?: string; codes: string[]; names: Set<string> }>();
    for (const game of allGames) {
      if (game.cat !== cat || !game.vendor || game.vendor === "manual") continue;
      const code = normalizeVendor(game.vendor);
      const known = slotVendorsAll.find((item) => item.codes.some((value) => normalizeVendor(value) === code));
      const key = known?.key ?? code;
      const logo = special.providers.get(code) ?? special.providers.get(key);
      const image = logo?.img || known?.img;
      const item = providers.get(key) ?? { key, label: logo?.label || known?.label || code.toUpperCase(), ...(image ? { img: image } : {}), codes: (known?.codes ?? [code]).map(normalizeVendor), names: new Set<string>() };
      item.names.add(game.name);
      providers.set(key, item);
    }
    return [...providers.values()];
  })();
  const showProviders = cat !== "hot" && vendor === null && providerTiles.length > 0;
  const selectCategory = (key: string) => { setCat(key); setVendor(null); setSearchQ(""); };
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");

  const isManual = (g: GameItem) => g.vendor === "manual";
  const filtered =
    cat === "hot"
      ? [...allGames]
          .filter((g) => g.cat !== "live_casino")
          .toSorted((a, b) => Number(b.hot || b.cat === "hot" || isManual(b)) - Number(a.hot || a.cat === "hot" || isManual(a)))
      : vendor !== null
        ? (() => {
            const codes = providerTiles.find((v) => v.key === vendor)?.codes ?? [];
            const seen = new Set<string>();
            return allGames.filter((g) => {
              if (g.cat !== cat || seen.has(g.name)) return false;
              const manual = isManual(g);
              if (!manual && !codes.includes(normalizeVendor(g.vendor))) return false;
              seen.add(g.name);
              return true;
            });
          })()
        : allGames.filter((g) => g.cat === cat);
  // Admin's manual games always come first in every list.
  const baseGames = [...filtered.filter(isManual), ...filtered.filter((g) => !isManual(g))];
  const q = searchQ.trim().toLowerCase();
  const visibleGames = q ? baseGames.filter((g) => g.name.toLowerCase().includes(q)) : baseGames;



  useEffect(() => {
    let flagged = false;
    try {
      flagged = window.sessionStorage.getItem("rdx_registered") === "1";
      if (flagged) window.sessionStorage.removeItem("rdx_registered");
    } catch {
      /* ignore */
    }
    if (flagged) window.setTimeout(() => showAccountCreated(), 250);
  }, []);


  return (
    <div className="neon-page min-h-screen bg-home-bg pb-32 font-body">
      <PromotionMessagePopup deferred={checkingRewardPopup || dailyGame !== null} eventRequest={promotionEventRequest} onOpenChange={setPromotionOpen} />
      <InstallAppSheet deferred={checkingRewardPopup || dailyGame !== null || promotionOpen} />
      {dailyGame ? <DailyRewards key={dailyGame} start={dailyGame} onClose={() => setDailyGame(null)} /> : null}
      <DownloadAppBar />
      <div ref={headRef} className="sticky top-0 z-[60]">
        <HomeHeader />
      </div>

      <main className="mx-auto w-full max-w-md px-3">
        <h1 className="sr-only">
          {brand.siteName} — বাংলাদেশের অনলাইন গেমিং ও লাইভ ক্যাসিনো প্ল্যাটফর্ম ({brand.siteName} online gaming and
          live casino platform in Bangladesh)
        </h1>
        <HomeSlider banners={brand.banners.map((url, i) => ({ url, alt: `${brand.siteName} ${BANNER_ALTS[i] ?? "প্রোমো ব্যানার"}` }))} />
        <PromoPopups />
        <ExtraRewardClaims />
        <HomeSpecials matches={special.matches} events={special.events} games={allGames} onPlay={(game) => void openGame(game)} />

        <div className="mt-3 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 neon-pill rounded-full px-3 py-2">
            <img src={noticeIcon.url} alt="" aria-hidden="true" className="h-5 w-5 shrink-0 object-contain" />
            <div className="min-w-0 flex-1 overflow-hidden text-[12px] text-foreground">
              <p className="flex w-max animate-notice-marquee whitespace-nowrap">
                <span className="pr-12">{brand.notice}</span>
                <span className="pr-12" aria-hidden="true">{brand.notice}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Download APP"
            onClick={(e) => {
              e.preventDefault();
              void (async () => {
                const { promptInstall } = await import("@/lib/pwa-install");
                if (await promptInstall()) return;
                const { toast } = await import("sonner");
                toast.info("ব্রাউজার মেনু থেকে \"Add to Home Screen\" চাপুন");
              })();
            }}
            className="app-dl-btn relative grid h-10 w-12 shrink-0 place-items-center overflow-hidden neon-gold-btn rounded-xl active:scale-95"
          >
            <img src={appDownloadIcon.url} alt="APP" className="app-dl-icon h-8 w-8 object-contain" />
          </button>
        </div>

        <div style={{ top: headH }} className="home-cat-sticky sticky z-30 -mx-3 mt-4 px-3 py-1">
          <ul className="flex gap-2 overflow-x-auto px-1.5 pt-1.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categories.map(({ key, label, img }) => (
              <li key={key} className="w-[76px] shrink-0">

                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => selectCategory(key)}
                  aria-pressed={cat === key}
                  aria-label={label}
                  className="flex h-auto w-full flex-col items-center gap-1.5 rounded-none p-0 hover:bg-transparent"
                >
                  <span
                    className={`relative flex h-16 items-center justify-center transition-all ${
                      key === "hot"
                        ? `w-16 rounded-3xl border ${
                            cat === key
                              ? "scale-105 neon-hot-active"
                              : "neon-tile"
                          }`
                        : "w-full rounded-2xl"
                    } ${key !== "hot" ? "neon-tile" : ""} ${cat === key ? "ring-run z-10 neon-tile-active" : ""}`}
                  >

                    <img
                      src={img}
                      alt={`${label} games category`}
                      width={612}
                      height={408}
                      loading="lazy"
                      className={`${key === "hot" ? "h-11 w-11" : "h-full w-full"} object-contain transition-transform ${
                        cat === key ? "scale-110" : ""
                      }`}
                    />
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      cat === key ? "text-home-gold" : "text-home-muted"
                    }`}
                  >
                    {label}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </div>



        {cat === "hot" ? <GameRecommendations games={allGames} categories={categories} onCategory={selectCategory} onPlay={(game) => void openGame(game)} /> : null}

        {cat === "jili" && vendor !== null ? (
          <div className="relative mt-4 flex items-center rounded-lg bg-home-bg px-1.5 py-1.5">
            <button
              type="button"
              aria-label="আগের প্রোভাইডার"
              onClick={() => vendorRowRef.current?.scrollBy({ left: -160, behavior: "smooth" })}
              className="z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-home-bg"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div ref={vendorRowRef} className="mx-1.5 flex flex-1 overflow-x-auto [scrollbar-width:none]">
              {slotVendorsAll.map((v) => {
                const on = vendor === v.key;
                return (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setVendor(v.key)}
                    aria-pressed={on}
                    className={`flex h-14 w-[5.5rem] shrink-0 items-center justify-center px-2 ${on ? "bg-vendor-active" : ""}`}
                  >
                    {v.img ? (
                      <img
                        src={v.img}
                        alt={v.label}
                        className={`max-h-9 w-auto max-w-full object-contain ${on ? "brightness-125 grayscale" : ""}`}
                      />
                    ) : (
                      <span className="font-display text-sm text-foreground">{v.label}</span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              aria-label="পরের প্রোভাইডার"
              onClick={() => vendorRowRef.current?.scrollBy({ left: 160, behavior: "smooth" })}
              className="z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground text-home-bg"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {vendor !== null && cat !== "hot" ? <button type="button" onClick={() => setVendor(null)} className="mt-4 flex items-center gap-1 rounded-full border border-home-gold/50 bg-home-surface px-3 py-1.5 text-xs font-bold text-home-gold"><ChevronLeft className="h-3.5 w-3.5" /> {t("সব প্রোভাইডার")}</button> : null}

        <h2 className="mt-5 flex items-center gap-2 font-display text-base italic tracking-wider text-foreground">
          <span className="h-4 w-1 rounded-full bg-home-neon shadow-[0_0_8px_var(--home-neon)]" />
          {cat === "hot" ? "MOST PLAYED" : categories.find((c) => c.key === cat)?.label}
          <FlameSmall className="h-4 w-4 text-home-neon" />
          <button
            type="button"
            aria-label={t("গেম খুঁজুন")}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((v) => !v);
              setSearchQ("");
            }}
            className={`ml-auto flex h-8 w-8 items-center justify-center rounded-full border transition-colors active:scale-95 ${
              searchOpen
                ? "border-home-gold/70 bg-home-gold/15 text-home-gold"
                : "border-home-blue/25 bg-home-surface text-home-muted"
            }`}
          >
            <Search className="h-4 w-4" />
          </button>
        </h2>
        {searchOpen ? (
          <div className="mt-2.5 flex h-10 items-center gap-2 rounded-full border border-home-gold/50 bg-home-surface px-4 shadow-[0_0_12px_-6px_var(--home-gold)]">
            <Search className="h-4 w-4 shrink-0 text-home-gold" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder={t("গেম খুঁজুন...")}
              autoFocus
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {searchQ ? (
              <button
                type="button"
                aria-label={t("সার্চ মুছুন")}
                onClick={() => setSearchQ("")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-home-bg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}

        {showProviders ? <ul aria-label="Game providers" className="mt-2.5 grid grid-cols-3 gap-2">
          {providerTiles.filter((item) => !q || item.label.toLowerCase().includes(q)).map((item) => <li key={item.key}>
            <button type="button" aria-label={`${item.label} games`} onClick={() => { setVendor(item.key); setSearchQ(""); }} className="neon-tile provider-tile flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl p-2 active:scale-95">
              {item.img ? <img src={item.img} alt={item.label} width={100} height={40} loading="lazy" className="max-h-10 w-auto max-w-full object-contain" /> : <span className="font-display text-base text-foreground">{item.label}</span>}
              <span className="text-[10px] font-bold text-home-gold">{item.names.size} Games</span>
            </button>
          </li>)}
          {providerTiles.every((item) => q && !item.label.toLowerCase().includes(q)) ? <li className="col-span-3 py-8 text-center text-sm text-muted-foreground">{t("কোনো গেম পাওয়া যায়নি")}</li> : null}
        </ul> : <ul className="mt-2.5 grid grid-cols-3 gap-2">
          {loadingGames
            ? Array.from({ length: 6 }).map((_, i) => (
                <li key={`skeleton-${i}`} className="min-w-0">
                  <div className="aspect-[4/5] w-full animate-pulse rounded-xl bg-home-surface" />
                  <div className="mx-auto mt-1.5 h-3 w-3/4 animate-pulse rounded bg-home-surface" />
                </li>
              ))
            : null}
          {visibleGames.length === 0 && !loadingGames ? (
            <li className="col-span-3 py-8 text-center text-sm text-muted-foreground">
              {q ? `${t("কোনো গেম পাওয়া যায়নি")} — "${searchQ}"` : t("কোনো গেম নেই")}
            </li>
          ) : null}
          {visibleGames.map((game, gi) => (
            <li key={game.id ?? `${game.vendor}-${game.name}-${gi}`} className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  void openGame(game);
                }}
                className="w-full text-left"
              >
                <div className="game-card-gold relative overflow-hidden rounded-xl">
                  <img
                    src={game.img}
                    alt={`${game.name} game tile`}
                    loading={gi < 6 ? "eager" : "lazy"}
                    decoding="async"

                    width={512}
                    height={640}
                    className="aspect-[4/5] w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-home-bg/90 via-transparent to-transparent" />
                  {game.hot ? (
                    <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-home-hot px-2 py-0.5 text-[10px] font-bold text-foreground">
                      <Flame className="h-3 w-3" /> HOT
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 truncate text-center text-[11px] font-bold tracking-wide text-foreground">
                  {game.name}
                </p>
              </button>
            </li>
          ))}
        </ul>}

        {cat === "jili" || cat === "hot" ? <PrizeArtwork /> : null}

        <section className="mt-6 rounded-2xl border border-home-blue/20 bg-home-surface-2/40 p-4 text-[13px] leading-relaxed text-muted-foreground">
          <h2 className="mb-2 font-display text-sm tracking-wider text-foreground">
            {brand.siteName} সম্পর্কে | About {brand.siteName}
          </h2>
          <p>
            {brand.siteName} বাংলাদেশের খেলোয়াড়দের জন্য একটি অনলাইন গেমিং প্ল্যাটফর্ম। এখানে
            রয়েছে হট গেম, স্লট, ফিশিং গেম এবং ক্র্যাশ ও অ্যাভিয়েটর সহ ১,০০০+ গেম। bKash ও Nagad
            দিয়ে ইনস্ট্যান্ট ডিপোজিট, দ্রুত উত্তোলন এবং ২৪/৭ বাংলা কাস্টমার সাপোর্ট পাবেন।
          </p>
          <p className="mt-2">
            {brand.siteName} is an online gaming site for players in Bangladesh, offering hot games, slots,
            fishing games and crash titles such as Aviator, with instant bKash and Nagad deposits,
            fast withdrawals and 24/7 customer support in Bangla and English.
          </p>
        </section>

        <SiteFooter />
      </main>

      {locked ? (
        <DepositRequiredModal
          onClose={() => setLocked(null)}
          message="গেমটি খেলতে আপনার অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই। দয়া করে ডিপোজিট করুন।"
        />
      ) : null}

      <DailyRewardsLauncher featured={selectFeaturedGames(allGames)} events={special.events} onEvent={() => setPromotionEventRequest((value) => value + 1)} onOpen={setDailyGame} onPlay={(game) => void openGame(game)} />
      <SupportButton />
      <BottomNav />
    </div>
  );
}
