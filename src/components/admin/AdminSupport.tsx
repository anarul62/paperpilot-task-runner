import { useLanguage } from "@/lib/i18n/context";
import { useCallback, useEffect, useState } from "react";
import { Headphones, MessagesSquare, Search, Wallet } from "lucide-react";
import type { SupportCounts, SupportTopic } from "@/lib/support-config";
import { adminPass } from "@/lib/admin-data";
import { AdminCard, admInput } from "@/components/admin/AdminShell";
import { AutoReplyEditor } from "@/components/admin/AdminSupportAutoReply";
import { AdminSupportTicket, TicketStatusBadge } from "@/components/admin/AdminSupportTicket";
import { listSupportTickets, type SupportTicket } from "@/lib/support-chat.functions";

import { useSupportLive } from "@/hooks/use-support-live";

export function AdminSupport() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [counts, setCounts] = useState<SupportCounts>({ deposit: 0, withdraw: 0, members: 0 });
  const [filter, setFilter] = useState<"" | SupportTopic>("");
  const { locale } = useLanguage();
  const [tab, setTab] = useState<"inbox" | "replies">("inbox");
  const [view, setView] = useState<"active" | "closed">("active");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [openId, setOpenId] = useState("");

  const reload = useCallback(() => {
    if (!adminPass()) return;
    listSupportTickets({ data: { password: adminPass(), view, search, offset, ...(filter ? { topic: filter } : {}) } })
      .then((res) => {
        setTickets(res.tickets);
        setCounts(res.counts);
        setNextOffset(res.nextOffset);
        setHasMore(res.hasMore);
      })
      .catch(() => undefined);
  }, [view, search, offset, filter]);

  useEffect(() => {
    if (openId) return;
    const first = window.setTimeout(reload, search ? 300 : 0);
    return () => {
      window.clearTimeout(first);
    };
  }, [reload, openId, search]);

  useSupportLive(reload, !openId, true);

  if (openId) return <AdminSupportTicket ticketId={openId} onBack={() => setOpenId("")} />;

  const shown = filter ? tickets.filter((t) => t.topic === filter) : tickets;
  const cards = [
    { key: "deposit" as const, title: "Deposit Not Received", n: counts.deposit, unit: "requests", cls: "bg-gradient-to-br from-adm-green to-adm-green/70", Icon: Wallet },
    { key: "withdraw" as const, title: "Withdrawal Problem", n: counts.withdraw, unit: "requests", cls: "bg-gradient-to-br from-destructive to-destructive/70", Icon: Wallet },
    { key: "" as const, title: "Online Service", n: counts.members, unit: "members messaged", cls: "bg-gradient-to-br from-adm-blue to-adm-blue/70", Icon: MessagesSquare },
  ];
  return (
    <>
    <div className="mb-3 flex gap-2">
      {(["inbox", "replies"] as const).map((k) => (
        <button key={k} type="button" onClick={() => setTab(k)} className={`flex-1 rounded-lg border border-adm-border px-3 py-2 text-[14px] font-bold ${tab === k ? "bg-adm-blue text-white" : ""}`}>
          {k === "inbox" ? "Chat Dashboard" : "Auto Reply"}
        </button>
      ))}
    </div>
    {tab === "replies" ? <AutoReplyEditor /> : (
    <>
    <div className="mb-3 grid gap-3 sm:grid-cols-3">
      {cards.map((c) => (
        <button key={c.title} type="button" onClick={() => { setFilter(c.key); setOffset(0); }} className={`${c.cls} rounded-2xl p-4 text-left text-white shadow ${filter === c.key ? "ring-2 ring-white" : ""}`}>
          <span className="flex items-center gap-2 text-[15px] font-semibold"><c.Icon className="h-5 w-5" /> {c.title}</span>
          <span className="mt-1 block text-4xl font-bold">{c.n}</span>
          <span className="text-[13px] opacity-90">{c.unit}</span>
        </button>
      ))}
    </div>
    <AdminCard title={filter ? `Customer Service — ${filter === "deposit" ? "Deposit" : "Withdrawal"} Tickets` : "Customer Service — Tickets"}>
      <div className="mb-3 flex gap-2">
        {(["active", "closed"] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setView(k); setOffset(0); }} className={`flex-1 rounded-lg border border-adm-border px-3 py-2 text-[13px] font-bold ${view === k ? "bg-adm-blue text-white" : ""}`}>
            {k === "active" ? "Active Tickets" : "Closed Tickets"}
          </button>
        ))}
      </div>
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60" />
        <input
          value={search}
          onChange={(event) => { setSearch(event.target.value); setOffset(0); }}
          placeholder="Search by Ticket ID, UID, phone or name"
          aria-label="Search tickets"
          className={`${admInput} pl-9`}
        />
      </label>
      {shown.length === 0 ? (
        <p className="py-6 text-center text-[14px] opacity-60">{view === "active" ? "No active tickets" : "No closed tickets"}</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((ticket) => (
            <li key={ticket.id}>
              <button
                type="button"
                onClick={() => setOpenId(ticket.id)}
                className="flex w-full items-center gap-3 rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2.5 text-left active:scale-[0.98]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-adm-border bg-adm-red">
                  <Headphones className="h-5 w-5 text-adm-blue" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span translate="no" className="shrink-0 text-[13px] font-bold">{ticket.ticketNo}</span>
                    <TicketStatusBadge status={ticket.status} />
                    {ticket.unread > 0 ? (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
                        {ticket.unread > 99 ? "99+" : ticket.unread}
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-[14px] font-bold">
                    {ticket.nickname || "Player"} · UID {ticket.uid}
                  </span>
                  <span translate="no" className="block truncate text-[13px] opacity-70">
                    {ticket.lastSender === "admin" ? "You: " : ""}
                    {ticket.lastMessage}
                  </span>
                </span>
                <time translate="no" className="shrink-0 text-[11px] opacity-60">
                  {new Date(ticket.lastAt).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))} className="rounded-lg border border-adm-border px-3 py-2 text-sm disabled:opacity-40">Previous</button>
        <span className="text-xs">{offset + 1}–{offset + tickets.length}</span>
        <button type="button" disabled={!hasMore} onClick={() => setOffset(nextOffset)} className="rounded-lg border border-adm-border px-3 py-2 text-sm disabled:opacity-40">Next</button>
      </div>
    </AdminCard>
    </>
    )}
    </>
  );
}
