import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** AstroPay server-to-server settlement webhook. */
export const Route = createFileRoute("/api/public/astropay/notify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const { handleAstroWebhook } = await import("@/lib/astropay-webhook.server");
        return handleAstroWebhook(request);
      },
      GET: async ({ request }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const { handleAstroWebhook } = await import("@/lib/astropay-webhook.server");
        return handleAstroWebhook(request);
      },
    },
  },
});
