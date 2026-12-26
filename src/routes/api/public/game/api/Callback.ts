import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleApiGameCallback, readCallbackPayload } = await import("@/lib/game-callback.server");
  return handleApiGameCallback(await readCallbackPayload(request));
}

/** Uppercase API endpoint; manual games retain Callback.php. */
export const Route = createFileRoute("/api/public/game/api/Callback")({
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