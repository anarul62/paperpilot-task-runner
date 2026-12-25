import { AdminPanelPage } from "@/components/admin/AdminPanelPage";

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

















import { AdminLoginForm } from "@/components/admin/AdminLoginForm";



import { isAdmin } from "@/lib/admin-data";
















const adminSearchSchema = z.object({
  websiteSection: z.string().optional(),
  auditBefore: z.number().int().positive().optional(),
  auditAction: z.string().max(100).optional(),
  rewardTab: z.string().default("dashboard").catch("dashboard"),
  rewardQ: z.string().default("").catch(""),
  rewardType: z.string().default("").catch(""),
  rewardStatus: z.string().default("").catch(""),
  rewardFrom: z.string().default("").catch(""),
  rewardTo: z.string().default("").catch(""),
  rewardPage: z.number().int().default(1).catch(1),
});

export const Route = createFileRoute("/jdckkenffiejdnekcneei")({
  validateSearch: adminSearchSchema,
  component: AdminPanelRoute,
  head: () => ({
    meta: [
      { title: "Admin Panel" },
      { name: "author", content: "raxclub1.world" },
      { name: "description", content: "Internal raxclub1.world admin panel. Not intended for public access." },
      { name: "robots", content: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
      { name: "googlebot", content: "noindex, nofollow" },
      { property: "og:site_name", content: "raxclub1.world" },
      { property: "og:title", content: "Admin Panel" },
      {
        property: "og:description",
        content: "Internal raxclub1.world admin panel. Not intended for public access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Admin Panel" },
      {
        name: "twitter:description",
        content: "Internal raxclub1.world admin panel. Not intended for public access.",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      },
    ],
  }),
});




function AdminPanelRoute() {
  const [authed, setAuthed] = useState(false);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    // The panel only exists on the bare path. Any hash suffix (e.g. #trust) is
    // not the admin link and must never open the panel.
    if (typeof window !== "undefined" && window.location.hash) {
      setLocked(true);
      setReady(true);
      return;
    }


    // One login stays signed in on this device: the saved session is restored
    // automatically and the password is only asked again after logout/expiry.
    setAuthed(isAdmin());
    setReady(true);

    const tick = window.setInterval(() => {
      if (!isAdmin()) setAuthed(false);
    }, 1000);

    return () => {
      window.clearInterval(tick);
    };
  }, []);

  if (!ready) return null;
  if (locked) return <LockedRedirect />;
  if (!authed || !isAdmin())
    return (
      <AdminLoginForm onSuccess={() => setAuthed(true)} onDeviceLocked={() => setLocked(true)} />
    );
  return <AdminPanelPage />;
}

/** A blocked phone/PC is bounced to the normal site — the panel simply does not exist for it. */
function LockedRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/home", replace: true });
  }, [navigate]);
  return null;
}
