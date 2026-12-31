import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleManualGameRequest } = await import("@/lib/game-callback.server");
  return handleManualGameRequest(request);
}

/** Manual PHP-compatible callback; independent of the API provider handler. */
export const Route = createFileRoute("/api/public/game/Callback.php")({
  server: {
    handlers: {
      OPTIONS: async () => {
        const { callbackOptions } = await import("@/lib/game-callback.server");
        return callbackOptions();
      },
      GET: async ({ request }) => run(request),
      POST: async ({ request }) => run(request),
    },
  },
});
