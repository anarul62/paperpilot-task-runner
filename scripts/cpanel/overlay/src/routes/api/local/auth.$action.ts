import { createFileRoute } from "@tanstack/react-router";

async function answer({ request }: { request: Request }) {
  const { handleAuth } = await import("@/selfhost/app/runtime.mjs");
  return handleAuth(request);
}
export const Route = createFileRoute("/api/local/auth/$action")({ server: { handlers: { GET: answer, POST: answer } } });
