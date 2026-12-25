import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, Heart, Search, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { listGameCategories, listSiteGames } from "@/lib/site.functions";
import { allCategories } from "@/lib/game-center";
import { gameSlug } from "@/lib/game-slug";
import { getCurrentAccount } from "@/lib/user-data";
import { useLanguage } from "@/lib/i18n/context";

export const Route = createFileRoute("/game-center")({
  loader: async () => {
    const [games, custom] = await Promise.all([
      listSiteGames().catch(() => [] as Awaited<ReturnType<typeof listSiteGames>>),
      listGameCategories().catch(() => []),
    ]);
    return { games, custom };
  },
  head: () => ({
    meta: [
      { title: "Game Center — All Games" },
      { name: "description", content: "Browse every slot, fish, crash and live game by provider and category." },
      { property: "og:title", content: "Game Center — All Games" },
      { property: "og:description", content: "Browse every slot, fish, crash and live game by provider and category." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GameCenterPage,
});

const FAV_KEY = "gc_favorites";
const RECENT_KEY = "gc_recent";
const readList = (k: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

type Tab = "all" | "hot" | "recent" | "fav";

function GameCenterPage() {
  const { games, custom } = Route.useLoaderData();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const cats = allCategories(custom);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [vendor, setVendor] = useState("");
  const [cat, setCat] = useState("");
  const [sheet, setSheet] = useState(false);
  const [draftVendor, setDraftVendor] = useState("");
  const [draftCat, setDraftCat] = useState("");
  const [favs, setFavs] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    setFavs(readList(FAV_KEY));
    setRecent(readList(RECENT_KEY));
  }, []);

  const vendors = useMemo(
    () => Array.from(new Set(games.map((g) => (g.vendor_code ?? "").trim()).filter(Boolean))).toSorted(),
    [games],
  );
  const usedCats = cats.filter((c) => games.some((g) => g.category === c.key));

  const shown = useMemo(() => {
    let list = games.filter(
      (g) =>
        (!vendor || (g.vendor_code ?? "") === vendor) &&
        (!cat || g.category === cat) &&
        (!q || g.name.toLowerCase().includes(q.toLowerCase())),
    );
    if (tab === "hot") list = list.filter((g) => g.hot || g.category === "hot");
    if (tab === "fav") list = list.filter((g) => favs.includes(g.id));
    if (tab === "recent")
      list = recent.map((id) => list.find((g) => g.id === id)).filter((g): g is (typeof list)[number] => Boolean(g));
    return list;
  }, [games, vendor, cat, q, tab, favs, recent]);

  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs];
    setFavs(next);
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  };

  const play = (g: (typeof games)[number]) => {
    if (g.locked) {
      toast.info(t("এই গেমটি এখন বন্ধ আছে"));
      return;
    }
    if (!getCurrentAccount()) {
      void navigate({ to: "/login" });
      return;
    }
    const next = [g.id, ...recent.filter((x) => x !== g.id)].slice(0, 40);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    void navigate({ to: "/game/$slug", params: { slug: gameSlug(g.name, g.id) } });
  };

  const title = vendor || cats.find((c) => c.key === cat)?.label || "All";
  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: "All" },
    { key: "hot", label: "Hot" },
    { key: "recent", label: "Recent game" },
    { key: "fav", label: "My favorite" },
  ];
  

  return (
    <div className="min-h-screen bg-home-bg text-foreground">
      <header className="sticky top-0 z-20 bg-gradient-to-b from-home-surface-2 to-home-surface">
        <div className="relative flex h-12 items-center justify-center">
          <button type="button" aria-label="Back" onClick={() => window.history.back()} className="absolute left-2 p-2">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftVendor(vendor);
              setDraftCat(cat);
              setSheet(true);
            }}
            className="flex items-center gap-1 text-[17px] font-bold"
          >
            {t(title)} <ChevronDown className="h-4 w-4" />
          </button>
        </div>
        <div className="px-3 pb-1">
          <label className="flex h-9 items-center gap-2 rounded-full bg-home-bg px-3">
            <Search className="h-4 w-4 text-home-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("গেম খুঁজুন...")}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            {q ? (
              <button type="button" aria-label="Clear" onClick={() => setQ("")}>
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>
        </div>
        <div className="flex justify-around px-2 text-[14px]">
          {tabs.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => setTab(x.key)}
              className={`border-b-2 px-2 py-2 ${tab === x.key ? "border-home-gold font-bold text-home-gold" : "border-transparent"}`}
            >
              {t(x.label)}
            </button>
          ))}
        </div>
      </header>

      <main className="grid grid-cols-4 gap-2 p-2">
        {shown.map((g) => (
          <div key={g.id} className="min-w-0">
            <button type="button" onClick={() => play(g)} className="relative block w-full">
              <img
                src={g.image_url}
                alt={g.name}
                loading="lazy"
                className="aspect-square w-full rounded-lg object-cover"
              />
            </button>
            <button
              type="button"
              aria-label="Favorite"
              onClick={() => toggleFav(g.id)}
              className="relative -mt-6 ml-auto mr-1 block"
            >
              <Heart className={`h-5 w-5 ${favs.includes(g.id) ? "fill-home-gold text-home-gold" : "fill-foreground text-foreground"}`} />
            </button>
            {g.vendor_code ? <p className="truncate text-center text-[10px] text-home-gold">{g.vendor_code}</p> : null}
            <p className="truncate text-center text-[10px]">{g.name}</p>
          </div>
        ))}
        {shown.length === 0 ? <p className="col-span-4 py-10 text-center text-home-muted">{t("কোনো গেম নেই")}</p> : null}
      </main>

      {sheet ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { setSheet(false); } }} onKeyDown={(event) => { if (event.key === "Escape") { setSheet(false); } }}>
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-home-surface p-3"

          >
            <div className="relative mb-2 text-center text-[16px] font-bold">
              {t("Category")}
              <button type="button" aria-label="Close" onClick={() => setSheet(false)} className="absolute right-0 top-0">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-1.5 text-[13px] font-bold">{t("Providers")}</p>
            <div className="grid grid-cols-3 gap-1.5">
              {["", ...vendors].map((v) => (
                <button key={v || "all"} type="button" onClick={() => setDraftVendor(v)} className={chip(draftVendor === v)}>
                  {v || t("All")}
                </button>
              ))}
            </div>
            <p className="mb-1.5 mt-3 text-[13px] font-bold">{t("Game classify")}</p>
            <div className="grid grid-cols-3 gap-1.5">
              {[{ key: "", label: "All" }, ...usedCats].map((c) => (
                <button key={c.key || "all"} type="button" onClick={() => setDraftCat(c.key)} className={chip(draftCat === c.key)}>
                  {t(c.label)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setVendor(draftVendor);
                setCat(draftCat);
                setSheet(false);
              }}
              className="mt-4 w-full rounded-full bg-gradient-to-r from-home-gold to-home-gold/80 py-2.5 font-bold text-home-bg"
            >
              {t("Confirm")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const chip = (active: boolean) =>
    `rounded-lg px-1.5 py-2 text-[12px] font-semibold leading-tight active:scale-95 ${
      active ? "bg-home-gold text-home-bg" : "bg-home-surface-2 text-foreground"
    }`;
