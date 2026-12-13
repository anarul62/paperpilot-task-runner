import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleGameCallback, readCallbackPayload } = await import("@/lib/game-callback.server");
  return handleGameCallback(await readCallbackPayload(request));
}

/** Provider callback at the site root: https://trclub.com/Callback */
export const Route = createFileRoute("/Callback")({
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
