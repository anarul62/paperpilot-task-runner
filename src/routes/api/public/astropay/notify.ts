import { createFileRoute } from "@tanstack/react-router";

/** AstroPay server-to-server settlement webhook; the handler verifies the signature. */
export const Route = createFileRoute("/api/public/astropay/notify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleAstroWebhook } = await import("@/lib/astropay-webhook.server");
        return handleAstroWebhook(request);
      },
    },
  },
});
