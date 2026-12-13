import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { getDynamicPage } from "@/lib/seo.functions";
import { seoHead, SITE_ORIGIN } from "@/lib/seo";

/**
 * Admin-looking deep links (old panel links included) are answered with a plain
 * "page not found" — never a redirect. A redirect would leak the real panel path in
 * the Location header, so nothing here reveals where the panel lives.
 */
const ADMIN_PATH =
  /(codexxxvip|codex|admin|adm[in]*panel|backoffice|back-office|backend|wp-admin|cpanel|control-panel|manage(r)?|moderator|superuser|root|dashboard)/i;


/**
 * Automatic renderer for pages the admin adds in Admin → SEO Settings.
 * Any unmatched URL looks up its row in page_seo and renders heading + content.
 */
export const Route = createFileRoute("/$")({
  loader: async ({ params }) => {
    const splat = (parseMigrationValue0(params))._splat ?? "";
    const path = `/${splat}`.replace(/\/+$/, "") || "/";
    if (ADMIN_PATH.test(path)) throw notFound();
    try {
      const row = await getDynamicPage({ data: { path } });
      if (!row) throw notFound();
      return { path, row };
    } catch {
      throw notFound();
    }
  },
  notFoundComponent: MissingPage,

  head: ({ loaderData }) =>
    loaderData?.row
      ? seoHead(loaderData.path, loaderData.row)
      : {
          meta: [
            { title: "পেজ পাওয়া যায়নি — raxclub1.world" },
            { name: "robots", content: "noindex" },
          ],
          links: [{ rel: "canonical", href: `${SITE_ORIGIN}/home` }],
        },
  component: DynamicPage,
});

function MissingPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-home-bg px-6 text-center">
      <h1 className="text-[20px] font-bold text-foreground">পেজটি পাওয়া যায়নি</h1>
      <p className="text-[13px] text-foreground/70">এই লিংকে কোনো পেজ নেই।</p>
      <Link
        to="/home"
        className="mt-2 rounded-xl bg-gold px-5 py-2.5 text-[14px] font-bold text-home-bg"
      >
        হোমে ফিরে যান
      </Link>
    </div>
  );
}

function DynamicPage() {
  const { row, path } = Route.useLoaderData();
  const navigate = useNavigate();


  const heading = row.heading?.trim() || row.title?.trim() || row.label || path;
  const blocks: string[] = (row.content ?? "")
    .split(/\n{2,}/)
    .map((b: string) => b.trim())
    .filter((b: string) => b.length > 0);

  return (
    <div className="min-h-screen bg-home-bg pb-10">
      <header className="flex items-center gap-2 bg-home-surface px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/home" })}
          className="text-foreground active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <p className="flex-1 truncate text-center text-[16px] font-bold text-foreground">
          {row.label || heading}
        </p>
        <span className="w-6" />
      </header>

      <main className="px-4 pt-5">
        <h1 className="text-[22px] font-extrabold leading-snug text-gold">{heading}</h1>
        {row.description?.trim() ? (
          <p className="mt-2 text-[14px] leading-relaxed text-foreground/75">{row.description}</p>
        ) : null}

        {row.image_url?.trim() ? (
          <img
            src={row.image_url}
            alt={heading}
            loading="lazy"
            className="mt-4 w-full rounded-2xl object-cover"
          />
        ) : null}

        <div className="mt-4 space-y-3">
          {blocks.length ? (
            blocks.map((b: string, i: number) => (
              <p key={i} className="whitespace-pre-line text-[14px] leading-relaxed text-foreground/85">
                {b}
              </p>
            ))
          ) : (
            <p className="text-[14px] text-foreground/60">
              এই পেজের কনটেন্ট এখনো যোগ করা হয়নি।
            </p>
          )}
        </div>

        <Link
          to="/home"
          className="mt-6 inline-flex rounded-xl bg-gold px-5 py-2.5 text-[14px] font-bold text-home-bg"
        >
          গেম লবিতে যান
        </Link>
      </main>
    </div>
  );
}

function parseMigrationValue0(input: unknown): { _splat?: string } {
  
  if (!migrationScoped36(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped36(value: unknown): value is { _splat?: string } { return (migrationRecord(value) && (value["_splat"] === undefined || typeof value["_splat"] === "string")); }
