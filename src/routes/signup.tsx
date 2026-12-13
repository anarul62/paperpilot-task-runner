import { createFileRoute, redirect } from "@tanstack/react-router";
import { seoHead } from "@/lib/seo";
import { loadPageSeo } from "@/lib/seo-loader";

export const Route = createFileRoute("/signup")({
  loader: () => loadPageSeo("/register"),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/register", search: search as Record<string, string> });
  },
  head: ({ loaderData }) => {
    const base = seoHead("/register", loaderData);
    return {
      ...base,
      meta: base.meta.map((m) =>
        "property" in m && m.property === "og:url"
           ? { property: "og:url", content: "https://raxclub1.world/signup" }
          : m,
      ),
       links: [{ rel: "canonical", href: "https://raxclub1.world/signup" }],
    };
  },
  component: () => null,
});
