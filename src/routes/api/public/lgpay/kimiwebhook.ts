import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** KimiPayHQ callback alias under the public API prefix. */
export const Route = createFileRoute("/api/public/lgpay/kimiwebhook")({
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
