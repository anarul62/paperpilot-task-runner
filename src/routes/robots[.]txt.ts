import { createFileRoute } from "@tanstack/react-router";


const DISALLOW = [
  "/admin-panel", "/sajibvaiCodexxxvip", "/api/", "/Callback", "/Callback.php", "/lgwebhook.php",
  "/payment-callback", "/send-money", "/play", "/game/", "/withdrawal", "/withdrawal-charge",
  "/withdrawal-record", "/manual-withdrawal", "/link-withdrawal", "/deposit-record", "/betting-record",
  "/account-record", "/agent-record", "/profit-loss", "/my-cards", "/my-account", "/internal-message",
  "/security-center", "/temu-coupon",
];

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let base = `https://${new URL(request.url).host}`;
        try {
          const { siteBase } = await import("@/lib/gsc.server");
          base = await siteBase(request);
        } catch {
          /* fall back to visiting host */
        }
        const body = [
          "User-agent: Googlebot", "Allow: /", "",
          "User-agent: Bingbot", "Allow: /", "",
          "User-agent: *", "Allow: /", ...DISALLOW.map((p) => `Disallow: ${p}`), "",
          `Sitemap: ${base}/sitemap.xml`, "",
        ].join("\n");
        return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=600" } });
      },
    },
  },
});
