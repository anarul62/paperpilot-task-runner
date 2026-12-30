import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** Members are recognised by their HttpOnly session cookie, checked in MySQL on every call. */
export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { requestMember } = await import("@/selfhost/app/runtime.mjs");
  const member = await requestMember(getRequest());
  if (!member) throw new Error("Unauthorized: Sign in required");
  return next({ context: member });
});
