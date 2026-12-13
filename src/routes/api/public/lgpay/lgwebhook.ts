import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** Alias of the LG Pay notify endpoint, matching the provider's lgwebhook.php path. */
export const Route = createFileRoute("/api/public/lgpay/lgwebhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const { handleLgWebhook } = await import("@/lib/lgpay-webhook.server");
        return handleLgWebhook(request);
      },
      GET: async ({ request }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const { handleLgWebhook } = await import("@/lib/lgpay-webhook.server");
        return handleLgWebhook(request);
      },
    },
  },
});
