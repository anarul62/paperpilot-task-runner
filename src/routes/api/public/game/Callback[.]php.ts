import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleGameCallback, readCallbackPayload } = await import("@/lib/game-callback.server");
  return handleGameCallback(await readCallbackPayload(request));
}

/** Alias so providers can post to /api/public/game/Callback.php as well. */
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
