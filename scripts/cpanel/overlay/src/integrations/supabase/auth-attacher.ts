import { createMiddleware } from "@tanstack/react-start";

/** The browser sends the session cookie by itself; nothing to attach. */
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(({ next }) => next());
