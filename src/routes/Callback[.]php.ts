import { createFileRoute } from "@tanstack/react-router";

async function run(request: Request) {
  const { handleGameCallback, readCallbackPayload } = await import("@/lib/game-callback.server");
  return handleGameCallback(await readCallbackPayload(request));
}

/** Alias: https://trclub.com/Callback.php */
export const Route = createFileRoute("/Callback.php")({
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
