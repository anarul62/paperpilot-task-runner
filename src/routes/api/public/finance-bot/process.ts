import { providerVerificationReady } from "@/lib/provider-readiness";
import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/finance-bot/process")({
  server: {
    handlers: {
      POST: async ({ request }) => {
          if (!providerVerificationReady()) return new Response("Provider integration is not enabled", { status: 503 });

        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { runFinanceBot } = await import("@/lib/finance-bot.server");
        const result = await runFinanceBot();
        return Response.json({ ok: true, ...result });
      },
    },
  },
});
