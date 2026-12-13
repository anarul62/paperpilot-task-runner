import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";

/** JazzCash/Easypaisa gateway callbacks: /api/public/pkpay/boompay|starpago|karopay */
export const Route = createFileRoute("/api/public/pkpay/$provider")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const p = params.provider;
        if (p !== "boompay" && p !== "starpago" && p !== "karopay") return new Response("not found", { status: 404 });
        const { handlePkWebhook } = await import("@/lib/pk-gateways.server");
        return handlePkWebhook(p, request);
      },
    },
  },
});
