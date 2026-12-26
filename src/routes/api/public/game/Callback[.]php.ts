import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleManualGameCallback, readCallbackPayload } = await import("@/lib/game-callback.server");
  return handleManualGameCallback(await readCallbackPayload(request));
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
