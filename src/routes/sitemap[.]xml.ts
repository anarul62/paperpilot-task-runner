import { createFileRoute } from "@tanstack/react-router";



interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let BASE_URL = `https://${new URL(request.url).host}`;
        try {
          const { siteBase } = await import("@/lib/gsc.server");
          BASE_URL = await siteBase(request);
        } catch {
          /* visiting host */
        }
        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "daily", priority: "1.0" },
          { path: "/home", changefreq: "daily", priority: "0.9" },
          { path: "/register", changefreq: "monthly", priority: "0.8" },
          { path: "/login", changefreq: "monthly", priority: "0.8" },
          { path: "/signup", changefreq: "monthly", priority: "0.7" },
          { path: "/account", changefreq: "weekly", priority: "0.7" },
          { path: "/promotion", changefreq: "weekly", priority: "0.7" },
          { path: "/invite-friends", changefreq: "monthly", priority: "0.6" },
          { path: "/reward-center", changefreq: "weekly", priority: "0.6" },
          { path: "/rescue-fund", changefreq: "monthly", priority: "0.5" },
          { path: "/claim-offer", changefreq: "monthly", priority: "0.5" },
          { path: "/deposit", changefreq: "monthly", priority: "0.6" },
          { path: "/support", changefreq: "monthly", priority: "0.5" },
          { path: "/forgot-password", changefreq: "yearly", priority: "0.3" },

        ];

        try {
          const { fetchSitemapPaths } = await import("@/lib/seo.server");
          const extra = await fetchSitemapPaths();
          for (const path of extra) {
            if (!entries.some((e) => e.path === path)) {
              entries.push({ path, changefreq: "weekly", priority: "0.5" });
            }
          }
        } catch {
          /* sitemap still works without admin-added pages */
        }

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${BASE_URL}${e.path}</loc>`,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
