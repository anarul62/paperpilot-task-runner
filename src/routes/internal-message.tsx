import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bell, ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { BottomNav } from "@/components/home/BottomNav";
import { listMemberNotifications } from "@/lib/notifications.functions";
import { getCurrentAccount } from "@/lib/user-data";

export const Route = createFileRoute("/internal-message")({
  component: InternalMessagePage,
  head: () => ({
    meta: [
      { title: "Internal Message — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Internal Message — অ্যাকাউন্টের নোটিফিকেশন ও আপডেট এক জায়গায় দেখুন।",
      },
      { property: "og:title", content: "Internal Message — raxclub1.world" },
      { property: "og:description", content: "নোটিফিকেশন ও আপডেট দেখুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Note = { id: string; title: string; body: string; created_at: string };

function InternalMessagePage() {
  const navigate = useNavigate();
  const [notes, setNotes] = useState<Note[] | null>(null);

  useEffect(() => {
    const uid = getCurrentAccount()?.uid ?? "";
    if (!uid) {
      setNotes([]);
      return;
    }
    listMemberNotifications({ data: { uid } })
      .then((rows) => setNotes(rows as Note[]))
      .catch(() => setNotes([]));
  }, []);

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/home" })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">Internal Message</h1>
        <span className="w-6" />
      </header>

      <main className="mx-auto w-full max-w-md px-4 pt-4">
        <h2 className="text-[17px] font-bold">নোটিফিকেশন</h2>

        {notes && notes.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {notes.map((n) => (
              <li key={n.id} className="rounded-2xl border border-dep-border bg-white/70 p-3">
                <div className="flex items-start gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[oklch(0.96_0.004_250)]">
                    <Bell className="h-4 w-4 text-dep-muted" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold">{n.title || "নোটিফিকেশন"}</p>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px]">{n.body}</p>
                    <p className="mt-1 text-[11px] text-dep-muted">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-dep-border px-4 py-16 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[oklch(0.96_0.004_250)]">
              <Bell className="h-7 w-7 text-dep-muted" />
            </span>
            <p className="mt-3 text-[16px] font-bold">
              {notes === null ? "লোড হচ্ছে..." : "কোনো নোটিফিকেশন নেই"}
            </p>
            <p className="mt-1 text-[14px] text-dep-muted">নতুন আপডেট পেলে এখানে দেখাবে</p>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
