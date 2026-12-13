import { createFileRoute, redirect } from "@tanstack/react-router";

/** Supports /m/<page> style links (e.g. /m/home, /m/promotion) by sending them to the real page. */
export const Route = createFileRoute("/m/$")({
  beforeLoad: ({ params, location }) => {
    const rest = (params._splat ?? "").replace(/^\/+|\/+$/g, "");
    const target = !rest || rest === "home" || rest === "index" ? "/" : `/${rest}`;
    throw redirect({ href: target + (location.searchStr ?? ""), replace: true });
  },
});
