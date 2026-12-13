import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** KimiPayHQ callback alias: https://trclub.com/kimiwebhook.php */
export const Route = createFileRoute("/kimiwebhook.php")({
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
