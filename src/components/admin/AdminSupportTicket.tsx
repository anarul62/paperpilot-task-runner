import { useLanguage } from "@/lib/i18n/context";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ImagePlus, Send, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { adminPass } from "@/lib/admin-data";
import { useBranding } from "@/lib/branding";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import { ChatImage, imageName } from "@/components/support/ChatImage";
import { CopyMessageButton, MessageBody } from "@/components/support/MessageBody";
import { copyText } from "@/lib/copy-text";
import {
  createSupportAdminUpload,
  getSupportTicket,
  getEarlierSupportTicket,
  sendSupportReply,
  setSupportTicketStatus,
  type SupportChatMessage,
  type SupportTicket,
} from "@/lib/support-chat.functions";
import { SUPPORT_IMAGE_TYPES, TICKET_STATUS_LABEL, supportImageProblem, type SupportTicketStatus } from "@/lib/support-tickets";
import { uploadSupportImage } from "@/lib/support-upload";

import { useSupportLive } from "@/hooks/use-support-live";

const STATUS_CLASS: Record<SupportTicketStatus, string> = {
  open: "bg-adm-green text-white",
  in_progress: "bg-adm-blue text-white",
  closed: "bg-foreground/60 text-white",
};

export function TicketStatusBadge({ status }: { status: SupportTicketStatus }) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_CLASS[status]}`}>
      {TICKET_STATUS_LABEL[status]}
    </span>
  );
}

const when = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** One ticket: full history, reply with text or image, mark In Progress and Close Ticket. */
export function AdminSupportTicket({ ticketId, onBack }: { ticketId: string; onBack: () => void }) {
  const brand = useBranding();
  const { locale } = useLanguage();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<{ file: File; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const historyCompleteRef = useRef(false);

  const reload = useCallback(() => {
    if (!adminPass()) return;
    getSupportTicket({ data: { password: adminPass(), ticketId } })
      .then((res) => {
        if (!res.ok) return;
        setTicket(res.ticket);
        if (!res.hasMore) historyCompleteRef.current = true;
        setHasMore(!historyCompleteRef.current && res.hasMore);
        setMessages((previous) => [...previous.filter((m) => !res.messages.some((next) => next.id === m.id)), ...res.messages].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)));
      })
      .catch(() => undefined);
  }, [ticketId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useSupportLive(reload, true, true);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    const preview = image?.preview;
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [image]);

  const loadOlder = async () => {
    const first = messages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await getEarlierSupportTicket({ data: { password: adminPass(), ticketId, before: { createdAt: first.createdAt, id: first.id } } });
      historyCompleteRef.current = !page.hasMore;
      setHasMore(page.hasMore);
      setMessages((previous) => [...page.messages.filter((m) => !previous.some((next) => next.id === m.id)), ...previous]);
    } catch { toast.error("Could not load older messages"); }
    finally { setLoadingOlder(false); }
  };

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const problem = supportImageProblem(file.type, file.size);
    if (problem) {
      toast.error(problem === "size" ? "Image must be 5 MB or smaller" : "Only JPG, PNG or WEBP images are allowed");
      return;
    }
    setImage({ file, preview: URL.createObjectURL(file) });
  };

  const reply = async () => {
    const text = draft.trim();
    if ((!text && !image) || busy) return;
    setBusy(true);
    try {
      const images = image
        ? [await uploadSupportImage(image.file, (meta) => createSupportAdminUpload({ data: { password: adminPass(), ...meta } }))]
        : [];
      const res = await sendSupportReply({ data: { password: adminPass(), ticketId, text, images } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setDraft("");
      setImage(null);
      setTicket((prev) => (prev ? { ...prev, status: res.ticket.status } : prev));
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      if (images.length > 0) toast.success("Image sent");
    } catch (error) {
      toast.error(error instanceof Error && image ? error.message : "Could not send reply");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (status: "in_progress" | "closed") => {
    if (busy) return;
    if (status === "closed" && !window.confirm("Close this ticket? The member's chat will be cleared and their next message opens a new ticket.")) return;
    setBusy(true);
    try {
      const res = await setSupportTicketStatus({ data: { password: adminPass(), ticketId, status } });
      if (!res.ok) toast.error("Ticket is already closed");
      else toast.success(status === "closed" ? "Ticket closed" : "Ticket marked In Progress");
      reload();
    } catch {
      toast.error("Could not update the ticket");
    } finally {
      setBusy(false);
    }
  };

  const closed = ticket?.status === "closed";

  return (
    <AdminCard title={ticket ? `${ticket.ticketNo} · ${ticket.nickname || "Player"} · UID ${ticket.uid}` : "Ticket"}>
      <div className="flex h-[78vh] flex-col">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 rounded-lg border border-adm-border px-2 py-1 text-[13px] font-semibold active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" /> All Tickets
          </button>
          {ticket ? <TicketStatusBadge status={ticket.status} /> : null}
          {ticket?.phone ? <span className="text-[13px] opacity-70">{ticket.phone}</span> : null}
          {ticket && !closed ? (
            <span className="ml-auto flex gap-2">
              {ticket.status === "open" ? (
                <button type="button" disabled={busy} onClick={() => void changeStatus("in_progress")} className="rounded-lg border border-adm-border px-3 py-1.5 text-[13px] font-bold active:scale-95">
                  Mark In Progress
                </button>
              ) : null}
              <button type="button" disabled={busy} onClick={() => void changeStatus("closed")} className="rounded-lg bg-destructive px-3 py-1.5 text-[13px] font-bold text-destructive-foreground active:scale-95">
                Close Ticket
              </button>
            </span>
          ) : null}
        </div>
        {ticket ? (
          <dl className="mb-2 grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-adm-border bg-adm-red-dark p-2 text-[12px] sm:grid-cols-4">
            <div><dt className="opacity-60">Ticket ID</dt><dd><button type="button" className="select-text font-bold underline decoration-dotted" onClick={() => void copyText(ticket.ticketNo)}>{ticket.ticketNo}</button></dd></div>
            <div className="min-w-0"><dt className="opacity-60">Session ID</dt><dd><button type="button" className="block max-w-full select-text truncate font-bold underline decoration-dotted" onClick={() => void copyText(ticket.sessionId)}>{ticket.sessionId}</button></dd></div>
            <div><dt className="opacity-60">Created</dt><dd className="font-bold">{when(ticket.createdAt, locale)}</dd></div>
            <div><dt className="opacity-60">Closed</dt><dd className="font-bold">{ticket.closedAt ? when(ticket.closedAt, locale) : "—"}</dd></div>
          </dl>
        ) : null}
        <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-adm-border bg-adm-red-dark p-3">
          {hasMore ? <button type="button" disabled={loadingOlder} onClick={() => void loadOlder()} className="w-full rounded-lg border border-adm-border p-2 text-sm">Load older messages</button> : null}
          {messages.length === 0 ? (
            <p className="pt-6 text-center text-[14px] opacity-60">No messages</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === "admin" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] leading-6 shadow-sm ${
                    m.sender === "admin" ? "rounded-br-sm bg-adm-blue text-white" : "rounded-bl-sm border border-adm-border bg-adm-red"
                  }`}
                >
                  {m.body ? <MessageBody text={m.body} /> : null}
                  {m.images.length > 0 ? (
                    <div className="mt-1 grid gap-2">
                      {m.images.map((img) => (
                        <ChatImage key={img.path} url={img.url} name={imageName(img.path)} />
                      ))}
                    </div>
                  ) : null}
                  <div className={`mt-0.5 flex items-center justify-between gap-2 text-[10px] ${m.sender === "admin" ? "text-white/70" : "opacity-60"}`}>
                    <time translate="no">
                      {m.sender === "admin" ? brand.siteName : "Player"} · {when(m.createdAt, locale)}
                    </time>
                    <CopyMessageButton text={m.body} />
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
        {closed ? (
          <p className="mt-2 rounded-xl border border-adm-border p-3 text-center text-[13px] font-semibold opacity-80">
            This ticket is closed. The history is kept; the member's next message opens a new ticket.
          </p>
        ) : (
          <form
            className="mt-2"
            onSubmit={(event) => {
              event.preventDefault();
              void reply();
            }}
          >
            {image ? (
              <div className="mb-2 flex items-center gap-2 rounded-xl border border-adm-border p-2">
                <img src={image.preview} alt="Selected attachment preview" className="h-14 w-14 rounded object-cover" />
                <span className="min-w-0 flex-1 truncate text-[12px]">{image.file.name}</span>
                <button type="button" aria-label="Remove image" onClick={() => setImage(null)} className="rounded-lg border border-adm-border p-1">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : null}
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                accept={SUPPORT_IMAGE_TYPES.join(",")}
                className="hidden"
                aria-label="Choose image"
                onChange={(event) => {
                  pickImage(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <button type="button" aria-label="Attach image" onClick={() => fileRef.current?.click()} className="shrink-0 rounded-xl border border-adm-border px-3">
                <ImagePlus className="h-5 w-5" />
              </button>
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a reply..." aria-label="Reply" className={admInput} />
              <button type="submit" disabled={busy || (!draft.trim() && !image)} className={`${admBtn} flex shrink-0 items-center gap-1 disabled:opacity-50`}>
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminCard>
  );
}
