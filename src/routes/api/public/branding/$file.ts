import { createFileRoute } from "@tanstack/react-router";

/** Serves logo / banner / splash images uploaded from Website Settings. Read-only, images only. */
export const Route = createFileRoute("/api/public/branding/$file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { BRANDING_FILE_RE, readBrandingImage } = await import("@/lib/branding.server");
        if (!BRANDING_FILE_RE.test(params.file)) return new Response("Not found", { status: 404 });
        const img = await readBrandingImage(params.file);
        if (!img) return new Response("Not found", { status: 404 });
        return new Response(img.buffer, {
          headers: {
            "Content-Type": img.type,
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
