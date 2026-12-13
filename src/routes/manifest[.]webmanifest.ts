import { createFileRoute } from "@tanstack/react-router";


/**
 * Web app manifest for Chrome "Add to Home Screen" / install.
 * Name and icon follow Website Settings, so admin changes reach the installed app.
 */
export const Route = createFileRoute("/manifest.webmanifest")({
  server: {
    handlers: {
      GET: async () => {
        let name = "raxclub1.world";
        let icon = "/favicon.png";
        try {
          const { fetchBranding } = await import("@/lib/branding.server");
          const branding = await fetchBranding();
          if (branding.siteName) name = branding.siteName;
          if (branding.iconUrl) icon = branding.iconUrl;
        } catch {
          /* fall back to defaults */
        }
        const manifest = {
          name,
          short_name: name,
          description: name,
          start_url: "/",
          scope: "/",
          display: "standalone",
          background_color: "#0a0f0a",
          theme_color: "#0a0f0a",
          icons: [
            { src: icon, sizes: "192x192", type: "image/png", purpose: "any" },
            { src: icon, sizes: "512x512", type: "image/png", purpose: "any" },
          ],
        };
        return new Response(JSON.stringify(manifest), {
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});
