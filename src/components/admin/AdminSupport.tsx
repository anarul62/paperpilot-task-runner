import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Headphones, MessagesSquare, Plus, Send, Trash2, Wallet } from "lucide-react";
import { DEFAULT_SUPPORT_CONFIG, type SupportConfig, type SupportCounts, type SupportTopic } from "@/lib/support-config";
import { toast } from "sonner";
import { adminPass } from "@/lib/admin-data";
import { useBranding } from "@/lib/branding";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import {
  getSupportChat,
  listSupportChats,
  sendSupportReply,
  getSupportConfig,
  saveSupportConfig,
  type SupportChatMessage,
  type SupportChatSummary,
} from "@/lib/support-chat.functions";

const POLL_MS = 4000;

export function AdminSupport() {
  const brand = useBranding();
  const [chats, setChats] = useState<SupportChatSummary[]>([]);
  const [counts, setCounts] = useState<SupportCounts>({ deposit: 0, withdraw: 0, members: 0 });
  const [filter, setFilter] = useState<"" | SupportTopic>("");
  const [tab, setTab] = useState<"inbox" | "replies">("inbox");
  const [openUid, setOpenUid] = useState("");
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const reloadChats = useCallback(() => {
    if (!adminPass()) return;
    listSupportChats({ data: { password: adminPass() } })
      .then((res) => {
        setChats(res.chats);
        setCounts(res.counts);
      })
      .catch(() => undefined);
  }, []);

  const reloadChat = useCallback((uid: string) => {
    if (!adminPass() || !uid) return;
    getSupportChat({ data: { password: adminPass(), uid } })
      .then(setMessages)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    reloadChats();
    const timer = window.setInterval(reloadChats, POLL_MS);
    return () => window.clearInterval(timer);
  }, [reloadChats]);

  useEffect(() => {
    if (!openUid) return;
    reloadChat(openUid);
    const timer = window.setInterval(() => reloadChat(openUid), POLL_MS);
    return () => window.clearInterval(timer);
  }, [openUid, reloadChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, openUid]);

  const openChat = (uid: string) => {
    setMessages([]);
    setOpenUid(uid);
    // The fetch marks the chat read; refresh the list so the badge clears.
    window.setTimeout(reloadChats, 500);
  };

  const reply = () => {
    const text = draft.trim();
    if (!text || !openUid || sending) return;
    setSending(true);
    sendSupportReply({ data: { password: adminPass(), uid: openUid, text } })
      .then((res) => {
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        setDraft("");
        setMessages((prev) =>
          prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
        );
        reloadChats();
      })
      .catch(() => toast.error("Could not send reply"))
      .finally(() => setSending(false));
  };

  const open = chats.find((c) => c.uid === openUid);

  // Chat view (on mobile it replaces the list).
  if (openUid) {
    return (
      <AdminCard title={open ? `${open.nickname || "Player"} · UID ${open.uid}` : `UID ${openUid}`}>
        <div className="flex h-[70vh] flex-col">
          <div className="mb-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenUid("")}
              className="flex items-center gap-1 rounded-lg border border-adm-border px-2 py-1 text-[13px] font-semibold active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" /> All Chats
            </button>
            {open?.phone ? <span className="text-[13px] opacity-70">{open.phone}</span> : null}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-adm-border bg-adm-red-dark p-3">
            {messages.length === 0 ? (
              <p className="pt-6 text-center text-[14px] opacity-60">No messages</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex ${m.sender === "admin" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] leading-6 shadow-sm ${
                      m.sender === "admin"
                        ? "rounded-br-sm bg-adm-blue text-white"
                        : "rounded-bl-sm border border-adm-border bg-adm-red"
                    }`}
                  >
                    <p translate="no" dir="auto" className="whitespace-pre-wrap break-words">
                      {m.body}
                    </p>
                    <time
                      translate="no"
                      className={`mt-0.5 block text-[10px] ${m.sender === "admin" ? "text-white/70" : "opacity-60"}`}
                    >
                      {m.sender === "admin" ? brand.siteName : "Player"} ·{" "}
                      {new Date(m.createdAt).toLocaleString("bn-BD", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              reply();
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Type a reply..."
              className={admInput}
            />
            <button type="submit" disabled={sending || !draft.trim()} className={`${admBtn} flex items-center gap-1`}>
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </div>
      </AdminCard>
    );
  }

  // Inbox list: one row per player, so chats never mix.
  const shown = filter ? chats.filter((c) => c.topics.includes(filter)) : chats;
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
        <button key={c.title} type="button" onClick={() => setFilter(c.key)} className={`${c.cls} rounded-2xl p-4 text-left text-white shadow ${filter === c.key ? "ring-2 ring-white" : ""}`}>
          <span className="flex items-center gap-2 text-[15px] font-semibold"><c.Icon className="h-5 w-5" /> {c.title}</span>
          <span className="mt-1 block text-4xl font-bold">{c.n}</span>
          <span className="text-[13px] opacity-90">{c.unit}</span>
        </button>
      ))}
    </div>
    <AdminCard title={filter ? `Customer Service — ${filter === "deposit" ? "Deposit" : "Withdrawal"} Chat` : "Customer Service — Player Chat"}>
      {shown.length === 0 ? (
        <p className="py-6 text-center text-[14px] opacity-60">No messages received yet</p>
      ) : (
        <ul className="space-y-2">
          {shown.map((chat) => (
            <li key={chat.uid}>
              <button
                type="button"
                onClick={() => openChat(chat.uid)}
                className="flex w-full items-center gap-3 rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2.5 text-left active:scale-[0.98]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-adm-border bg-adm-red">
                  <Headphones className="h-5 w-5 text-adm-blue" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-bold">
                      {chat.nickname || "Player"} · UID {chat.uid}
                    </span>
                    {chat.unread > 0 ? (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
                        {chat.unread > 99 ? "99+" : chat.unread}
                      </span>
                    ) : null}
                  </span>
                  <span translate="no" className="block truncate text-[13px] opacity-70">
                    {chat.lastSender === "admin" ? "You: " : ""}
                    {chat.lastMessage}
                  </span>
                </span>
                <time translate="no" className="shrink-0 text-[11px] opacity-60">
                  {new Date(chat.lastAt).toLocaleString("bn-BD", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
    </AdminCard>
    </>
    )}
    </>
  );
}

const TOPIC_LABEL: Record<SupportTopic, string> = { deposit: "Deposit", withdraw: "Withdrawal", other: "Other" };

/** Admin editor for the chat welcome text and menu options with their auto replies. */
function AutoReplyEditor() {
  const [cfg, setCfg] = useState<SupportConfig | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    getSupportConfig().then(setCfg).catch(() => setCfg(DEFAULT_SUPPORT_CONFIG));
  }, []);
  if (!cfg) return <AdminCard title="Auto Reply"><p className="py-6 text-center opacity-60">Loading...</p></AdminCard>;
  const setOpt = (i: number, patch: Partial<SupportConfig["options"][number]>) =>
    setCfg({ ...cfg, options: cfg.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const save = () => {
    setSaving(true);
    saveSupportConfig({ data: { password: adminPass(), config: cfg } })
      .then(() => toast.success("has been saved"))
      .catch(() => toast.error("Not saved — fill in all fields"))
      .finally(() => setSaving(false));
  };
  return (
    <AdminCard title="Auto Reply — Welcome message and options">
      <label htmlFor="support-welcome" className="mb-1 block text-[13px] font-semibold">Welcome message</label>
      <textarea id="support-welcome" value={cfg.welcome} onChange={(e) => setCfg({ ...cfg, welcome: e.target.value })} rows={3} className={admInput} />
      <p className="mt-3 text-[13px] opacity-70">An auto-reply will be sent if the player selects an option below। "Type will open" If enabled, players will be able to send messages।</p>
      <div className="mt-2 space-y-3">
        {cfg.options.map((o, i) => (
          <div key={o.id} className="space-y-2 rounded-xl border border-adm-border bg-adm-red-dark p-3">
            <div className="flex gap-2">
              <input value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} placeholder="Option Name" className={admInput} />
              <button type="button" aria-label="Delete" disabled={cfg.options.length <= 1} onClick={() => setCfg({ ...cfg, options: cfg.options.filter((_, j) => j !== i) })} className="rounded-lg border border-adm-border px-2 disabled:opacity-40">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea value={o.reply} onChange={(e) => setOpt(i, { reply: e.target.value })} rows={3} placeholder="Auto Reply" className={admInput} />
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              {(parseMigrationValue0(Object.keys(TOPIC_LABEL))).map((tp) => (
                <button key={tp} type="button" onClick={() => setOpt(i, { topic: tp })} className={`rounded-full border border-adm-border px-3 py-1 ${o.topic === tp ? "bg-adm-blue text-white" : ""}`}>
                  {TOPIC_LABEL[tp]}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-1">
                <input type="checkbox" checked={o.unlock} onChange={(e) => setOpt(i, { unlock: e.target.checked })} /> Type will open
              </label>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={cfg.options.length >= 12} onClick={() => setCfg({ ...cfg, options: [...cfg.options, { id: crypto.randomUUID().slice(0, 8), label: "New Option", reply: "", topic: "other", unlock: true }] })} className="flex items-center gap-1 rounded-lg border border-adm-border px-3 py-2 text-[14px] font-semibold">
          <Plus className="h-4 w-4" /> Add Option
        </button>
        <button type="button" onClick={() => setCfg(DEFAULT_SUPPORT_CONFIG)} className="rounded-lg border border-adm-border px-3 py-2 text-[14px]">Default</button>
        <button type="button" disabled={saving} onClick={save} className={`${admBtn} ml-auto`}>SAVE</button>
      </div>
    </AdminCard>
  );
}

function parseMigrationValue0(input: unknown): SupportTopic[] {
  
  if (!migrationScoped5(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped5(value: unknown): value is SupportTopic[] { return (Array.isArray(value) && value.every((item0: unknown) => (item0 === "deposit" || item0 === "withdraw" || item0 === "other"))); }
