import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/license/activate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { activateDomainLicense } = await import("@/lib/license-activation.server");
        return activateDomainLicense(request);
      },
    },
  },
});