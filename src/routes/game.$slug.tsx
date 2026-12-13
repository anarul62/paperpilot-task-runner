import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getGameLaunchBySlug } from "@/lib/game-launch.functions";
import { GameTopBar } from "@/components/game/GameTopBar";
import { getCurrentAccount, refreshBalanceFromDb } from "@/lib/user-data";

export const Route = createFileRoute("/game/$slug")({
  head: ({ params }) => {
    const pretty = params.slug.replace(/-/g, " ").toUpperCase();
    return {
      meta: [
        { title: `${pretty} | raxclub1.world` },
        {
          name: "description",
          content: `raxclub1.world-এ ${pretty} গেমটি সাইটের ভিতরেই খেলুন, ব্যালেন্স রিয়েল-টাইমে আপডেট হয়।`,
        },
        { property: "og:title", content: `${pretty} | raxclub1.world` },
        { property: "og:description", content: `raxclub1.world-এ ${pretty} খেলুন।` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: pretty,
            applicationCategory: "GameApplication",
            operatingSystem: "Web",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "BDT",
            },
            publisher: {
              "@type": "Organization",
              name: "raxclub1.world",
              url: "https://raxclub1.world",
            },
          }),
        },
      ],
    };
  },
  component: GamePage,
});

function GamePage() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    const account = getCurrentAccount();
    if (!account) {
      void navigate({ to: "/login" });
      return;
    }
    setBalance(account.balance ?? 0);
    getGameLaunchBySlug({ data: { phone: account.phone, slug, origin: window.location.origin } })
      .then((res) => {
        setUrl(res.url);
        setBalance(res.balance);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error && err.message ? err.message : "গেম ওপেন করা যায়নি"),
      );
  }, [slug, navigate]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void refreshBalanceFromDb().then((b) => {
        if (typeof b === "number") setBalance(b);
      });
    }, 5000);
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
