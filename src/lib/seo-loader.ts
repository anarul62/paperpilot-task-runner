import { getPageSeo } from "./seo.functions";

/**
 * Route-loader safe SEO fetch. A network hiccup on the server-fn call must never
 * blank the page — fall back to the static defaults in seo.ts.
 */
export async function loadPageSeo(path: string) {
  try {
    return await getPageSeo({ data: { path } });
  } catch {
    return null;
  }
}
