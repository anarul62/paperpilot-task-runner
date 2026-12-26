import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { gameLaunchCode } from "@/lib/game-slug";
import { getGameLaunchUrl } from "@/lib/game-launch.functions";
import { GameTopBar } from "@/components/game/GameTopBar";
import { getCurrentAccount, refreshBalanceFromDb, restoreSessionFromDb } from "@/lib/user-data";

export const Route = createFileRoute("/play")({
  validateSearch: (search: Record<string, unknown>) => ({
    game: gameLaunchCode(search["game"]),
    name: typeof search["name"] === "string" ? (search["name"]) : "",

  }),
  head: () => ({
    meta: [
      { title: "গেম খেলুন | raxclub1.world" },
      { name: "description", content: "raxclub1.world-এ সরাসরি সাইটের ভিতরেই গেম খেলুন, ব্যালেন্স রিয়েল-টাইমে আপডেট হয়।" },
      { property: "og:title", content: "গেম খেলুন | raxclub1.world" },
      { property: "og:description", content: "raxclub1.world-এ সরাসরি সাইটের ভিতরেই গেম খেলুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlayPage,
});

function PlayPage() {
  const { game } = Route.useSearch();
  const navigate = useNavigate();
  const launch = useServerFn(getGameLaunchUrl);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    let active = true;
    setUrl("");
    setError("");
    const openGame = async () => {
      const account = getCurrentAccount() ?? await restoreSessionFromDb();
      if (!active) return;
      if (!account) {
        await navigate({ to: "/login" });
        return;
      }
      setBalance(account.balance ?? 0);
      const result = await launch({ data: { phone: account.phone, gameId: game, origin: window.location.origin } });
      if (active) { setUrl(result.url); setBalance(result.balance); }
    };
    openGame().catch((err: unknown) => {
      if (active) setError(err instanceof Error && err.message ? err.message : "গেম ওপেন করা যায়নি");
    });
    return () => { active = false; };
  }, [game, navigate, launch]);

  useEffect(() => {
    const tick = () => {
      void refreshBalanceFromDb().then((b) => {
        if (typeof b === "number") setBalance(b);
      }).catch(() => undefined);
    };
    const id = window.setInterval(tick, 5000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0b1226]">
      <GameTopBar balance={balance} />

      <div className="relative flex-1 bg-black">
        {error ? (
          <p className="p-6 text-center text-sm text-red-300">{error}</p>
        ) : url ? (
          <iframe
              sandbox="allow-scripts allow-forms allow-popups"
            src={url}
            title="Game"
            className="h-full w-full border-0"
            allow="autoplay; fullscreen; clipboard-write; payment"
            allowFullScreen
          />
        ) : (
          <p className="p-6 text-center text-sm text-white/70">লোড হচ্ছে…</p>
        )}
      </div>
    </div>
  );
}
