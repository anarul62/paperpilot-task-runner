import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** PHP-style alias: https://trclub.com/gopay_notify.php */
export const Route = createFileRoute("/gopay_notify.php")({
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
