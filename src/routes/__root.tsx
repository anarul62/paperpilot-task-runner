import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { restoreSessionFromDb } from "@/lib/user-data";
import { supabase } from "@/integrations/supabase/client";
import { getVerificationTokens } from "@/lib/gsc.functions";
import { WebsiteTheme } from "@/components/WebsiteTheme";
import { getWebsiteTheme } from "@/lib/website-theme.functions";
import { DEFAULT_WEBSITE_THEME } from "@/lib/website-theme";
import { getBranding } from "@/lib/branding.functions";
import { brandText, resolveBranding } from "@/lib/branding";

import appCss from "../styles.css?url";
import { Toaster } from "../components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SplashScreen } from "../components/SplashScreen";
import { LanguageProvider } from '@/lib/i18n/context';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Website Settings (logo, icon, banners, site name) for every page; refreshed after admin saves.
  loader: async () => {
    try {
      const [branding, gscTokens, websiteTheme] = await Promise.all([getBranding(), getVerificationTokens().catch((): string[] => []), getWebsiteTheme().catch(() => ({ theme: DEFAULT_WEBSITE_THEME, version: 0 }))]);
      return { branding, gscTokens, websiteTheme };
    } catch {
      return { branding: null, gscTokens: [], websiteTheme: { theme: DEFAULT_WEBSITE_THEME, version: 0 } };
    }
  },
  staleTime: Infinity,
  head: ({ loaderData }) => ({
    scripts: [{ src: "/protection.js" }],
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: "raxclub1.world" },
      { name: "description", content: "raxclub1.world gaming and member platform." },
      { property: "og:title", content: "raxclub1.world" },
      { property: "og:description", content: "raxclub1.world gaming and member platform." },
      { name: "theme-color", content: "#0a0f0a" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo+Black&family=Hind:wght@400;500;600;700&display=swap",
      },
      {
        rel: "icon",
        type: "image/png",
        href: loaderData?.branding?.iconUrl || "/favicon.png",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      {
        rel: "apple-touch-icon",
        href: loaderData?.branding?.iconUrl || "/favicon.png",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Google verification tags are rendered here (not in head()) because head() keeps only
// one tag per name, while Search Console may need several.
function RootShell({ children }: { children: ReactNode }) {
  const data = Route.useLoaderData();
  const tokens = data?.gscTokens ?? [];
  return (
    <html lang="en">
      <head>
        <HeadContent />
        {tokens.map((t) => (
          <meta key={t} name="google-site-verification" content={t} />
        ))}
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { branding, websiteTheme } = Route.useLoaderData();
  const siteName = resolveBranding(branding).siteName;

  // Page titles carry the built-in name; swap in the admin-chosen site name.
  useEffect(() => {
    const fix = () => {
      const next = brandText(document.title, siteName);
      if (next !== document.title) document.title = next;
    };
    fix();
    const observer = new MutationObserver(fix);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [siteName]);

  const router = useRouter();
  useEffect(() => {
    restoreSessionFromDb().catch(() => undefined);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      restoreSessionFromDb().then(() => router.invalidate()).catch(() => undefined);
      if (event === "SIGNED_OUT") queryClient.clear();
      else queryClient.invalidateQueries().catch(() => undefined);
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider currency={resolveBranding(branding).currency} available={resolveBranding(branding).languages}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <WebsiteTheme initial={websiteTheme}>
      <Outlet />
      <SplashScreen />
      </WebsiteTheme>
      <Toaster position="top-center" />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
