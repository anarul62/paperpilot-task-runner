import { createFileRoute } from "@tanstack/react-router";

async function answer({ request }: { request: Request }) {
  const { handleFile } = await import("@/selfhost/app/runtime.mjs");
  return handleFile(request);
}
export const Route = createFileRoute("/api/local/files/$")({ server: { handlers: { GET: answer, PUT: answer } } });
