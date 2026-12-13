import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/app/download")({
  server: {
    handlers: {
      GET: async () => {
        const { readApk } = await import("@/lib/site.server");
        try {
          const buffer = await readApk();
          return new Response(buffer, {
            headers: {
              "Content-Type": "application/vnd.android.package-archive",
              "Content-Disposition": 'attachment; filename="trclub.apk"',
              "Cache-Control": "public, max-age=300",
            },
          });
        } catch {
          return new Response("APK not available", { status: 404 });
        }
      },
    },
  },
});
