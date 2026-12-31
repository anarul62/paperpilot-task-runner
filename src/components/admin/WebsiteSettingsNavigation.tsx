import { Link, useSearch } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { admBtn } from "./AdminShell";

const sections = [
  ["colors", "Color Change / Theme & Colors"],
  ["promotion", "Promotion Message Popup"],
  ["recent-winners", "Recent Winners"],
  ["google", "Google Login"],
  ["languages", "Website Languages"],
  ["notice", "Notice / Announcement"],
  ["name", "Site Name"],
  ["currency", "Site Currency"],
  ["logo", "Logo"],
  ["icon", "App Icon"],
  ["splash", "Splash Image (Site launch screen)"],
  ["navigation", "Bottom Nav Bar Image"],
  ["promotion-banner", "Promotion Page Banner"],
  ["footer-payment", "Footer: Payment Method"],
  ["footer-provider", "Footer: Game Provider"],
  ["footer-certificates", "Footer: Certificates"],
  ["categories", "Game Categories (Home Page)"],
  ["banners", "Home Banners"],
] as const;

export function useWebsiteSection() {
  const search = useSearch({ strict: false });
  return sections.find(([id]) => id === search.websiteSection)?.[0] ?? "";
}

export function WebsiteSettingsNavigation({ selected }: { selected: string }) {
  const current = sections.find(([id]) => id === selected);
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-adm-border bg-adm-red-dark p-4">
        <h2 className="text-lg font-bold">{current?.[1] ?? "Website Settings"}</h2>
        {!current ? <p className="mt-1 text-sm opacity-70">Select a section to manage its settings.</p> : null}
      </div>
      {current ? (
        <Link from="/jdckkenffiejdnekcneei" search={(prev) => ({ ...prev, websiteSection: "" })} className={`${admBtn} inline-flex items-center gap-2`}>
          <ArrowLeft className="h-4 w-4" /> All Website Settings
        </Link>
      ) : (
        <nav aria-label="Website settings sections" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {sections.map(([id, label]) => (
            <Link key={id} from="/jdckkenffiejdnekcneei" search={(prev) => ({ ...prev, websiteSection: id })} className={`${admBtn} flex min-h-20 min-w-0 items-center justify-between gap-2 text-left`}>
              <span className="min-w-0 break-words">{label}</span><ChevronRight className="h-4 w-4 shrink-0" />
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function WebsiteSettingsSection({ id, selected, children }: { id: string; selected: string; children: ReactNode }) {
  return <div hidden={selected !== id}>{children}</div>;
}