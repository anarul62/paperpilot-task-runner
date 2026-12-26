import { loadPageSeo } from "@/lib/seo-loader";
import { seoHead } from "@/lib/seo";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, FileText, Headphones, Paperclip, Send, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FileUIPart } from "ai";
import { toast } from "@/lib/i18n/toast";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import { LanguageSelector } from "@/components/LanguageSelector";
import { useLanguage } from "@/lib/i18n/context";
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { getCurrentAccount } from "@/lib/user-data";
import { createSupportUpload, getEarlierSupportMessages, getSupportConfig, getSupportMessages, sendSupportMessage, type SupportChatMessage } from "@/lib/support-chat.functions";
import { ChatImage, imageName } from "@/components/support/ChatImage";
import { CopyMessageButton, MessageBody } from "@/components/support/MessageBody";
import { SUPPORT_IMAGE_MAX_BYTES, SUPPORT_IMAGE_TYPES, SUPPORT_MAX_IMAGES, TICKET_STATUS_LABEL, conversationReset, type SupportImage, type SupportTicket } from "@/lib/support-tickets";
import { blobFromUrl, uploadSupportImage } from "@/lib/support-upload";
import { DEFAULT_SUPPORT_CONFIG, type SupportConfig, type SupportOption } from "@/lib/support-config";

import { brandText, useBranding } from "@/lib/branding";
import { useSupportLive } from "@/hooks/use-support-live";

export const Route = createFileRoute("/support")({
  component: SupportPage,
  loader: () => loadPageSeo("/support"),
  head: ({ loaderData }) => seoHead("/support", loaderData),
});

function SupportPage() {
  const brand = useBranding();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [uid, setUid] = useState("");
  const [draftUid, setDraftUid] = useState("");
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [replying, setReplying] = useState(false);
  const [config, setConfig] = useState<SupportConfig>(DEFAULT_SUPPORT_CONFIG);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ticketRef = useRef("");
  const revisionRef = useRef(0);
  const historyCompleteRef = useRef(false);

  useEffect(() => {
    const accountUid = getCurrentAccount()?.uid ?? "";
    getSupportConfig().then(setConfig).catch(() => undefined);
    setUid(accountUid);
    setDraftUid(accountUid);
    window.localStorage.removeItem(SUPPORT_CHAT_KEY);
    window.localStorage.removeItem(SUPPORT_UID_KEY);
    window.localStorage.removeItem(SUPPORT_TICKET_KEY);
    setMessages([welcomeMessage()]);
    setReady(true);
  }, []);

  useEffect(() => {
    if (uid && !replying) inputRef.current?.focus();
  }, [uid, replying, messages.length]);

  // Re-fetch only the authenticated member's active conversation.
  const pull = useCallback(() => {
    if (!ready || replying) return;
    const revision = ++revisionRef.current;
    getSupportMessages({ data: {} }).then((res) => {
      if (revision !== revisionRef.current || !res.ok) return;
      const reset = conversationReset(ticketRef.current, res.ticket?.id ?? null);
      if (reset && !res.ticket) toast.info(t("আপনার টিকিটটি বন্ধ করা হয়েছে। নতুন মেসেজ পাঠালে নতুন টিকিট খুলবে।"));
      ticketRef.current = res.ticket?.id ?? "";
      setUid(res.uid);
      setTicket(res.ticket);
      if (reset || !res.ticket) historyCompleteRef.current = false;
      if (!res.hasMore) historyCompleteRef.current = true;
      setHasMore(!historyCompleteRef.current && res.hasMore);
      setMessages((current) => {
        const local = reset ? [welcomeMessage()] : current.filter((m) => !res.messages.some((next) => `srv-${next.id}` === m.id));
        return [...local, ...res.messages.map(fromServer)].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
      });
    }).catch(() => undefined);
  }, [ready, replying, t]);

  useEffect(() => {
    pull();
    return () => { revisionRef.current += 1; };
  }, [pull]);
  useSupportLive(pull, ready);

  const sendMessage = useCallback(async (text: string, files: FileUIPart[] = [], option?: SupportOption) => {
    const clean = text.trim();
    if ((!clean && files.length === 0) || replying) return;
    revisionRef.current += 1;
    const userMessage: SupportMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: clean,
      files,
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, userMessage]);
    // Deliver it to support: images are uploaded first, then the message joins
    // the active ticket (or opens a new one when the last ticket was closed).
    setReplying(true);
    try {
        const images: string[] = [];
        for (const file of files) {
          const blob = await blobFromUrl(file.url);
          images.push(await uploadSupportImage(blob, (meta) => createSupportUpload({ data: meta })));
        }
        const res = await sendSupportMessage({
          data: { text: clean, images, ...(option ? { topic: option.topic } : {}) },
        });
        if (!res.ok) throw new Error(res.error);
        const changed = conversationReset(ticketRef.current, res.ticket.id);
        if (changed) historyCompleteRef.current = false;
        ticketRef.current = res.ticket.id;
        setTicket(res.ticket);
        setMessages((current) => {
          const rest = changed ? [welcomeMessage()] : current.filter((m) => m.id !== userMessage.id && m.id !== `srv-${res.message.id}`);
          return [...rest, fromServer(res.message)].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
        });
        if (images.length > 0) toast.success(t("ছবি পাঠানো হয়েছে"));
      const replyText = option
        ? option.reply
        : files.length > 0 && !clean
        ? "আপনার ছবি/ফাইলটি পেয়েছি। raxclub1.world Official Support দ্রুত এটি যাচাই করবে।"
        : replyFor(clean);
      setMessages((current) => {
        // Each automatic reply is sent only once per chat, so it doesn't repeat after every message.
        if (!replyText) return current;
        const alreadySent = current.some((m) => m.role === "assistant" && m.text === replyText);
        if (alreadySent) return current;
        return [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: replyText,
            createdAt: new Date().toISOString(),
          },
        ];
      });
    } catch (error) {
      setMessages((current) => current.filter((m) => m.id !== userMessage.id));
      toast.error(error instanceof Error && files.length > 0 ? error.message : t("মেসেজ পাঠানো যায়নি। লগইন করে আবার চেষ্টা করুন।"));
      throw error;
    } finally {
      setReplying(false);
    }
  }, [replying, t]);

  const loadOlder = async () => {
    const first = messages.find((m) => m.server);
    if (!first || !ticket || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await getEarlierSupportMessages({ data: { ticketId: ticket.id, before: { createdAt: first.createdAt, id: first.id.slice(4) } } });
      if (ticketRef.current !== ticket.id) return;
      historyCompleteRef.current = !page.hasMore;
      setHasMore(page.hasMore);
      setMessages((current) => [...page.messages.map(fromServer).filter((m) => !current.some((next) => next.id === m.id)), ...current].toSorted((a,b) => a.createdAt.localeCompare(b.createdAt)));
    } catch { toast.error(t("আগের মেসেজ লোড করা যায়নি")); }
    finally { setLoadingOlder(false); }
  };

  const submitUid = () => {
    const clean = draftUid.trim();
    if (!clean) return;
    window.localStorage.setItem(SUPPORT_UID_KEY, clean);
    setUid(clean);
  };

  if (!ready) return <div className="min-h-screen bg-support-bg" />;

  if (!uid) {
    return (
      <main className="support-reference relative flex min-h-screen items-center justify-center overflow-hidden bg-support-bg px-5 py-10 text-support-ink">
        <div className="absolute inset-x-0 top-0 h-48 bg-support-blue" />
        <section className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-support-panel shadow-xl">
          <div className="flex min-h-48 flex-col items-center justify-center bg-support-blue px-6 py-7 text-support-on-blue">
            <img src={brand.icon} alt={brand.siteName} className="h-24 w-24 object-contain" />
            <p className="mt-2 text-lg font-bold">{brand.siteName}</p>
            <p className="text-sm opacity-90">Official Customer Support</p>
            <LanguageSelector />
          </div>
          <form
            className="space-y-5 px-5 py-7"
            onSubmit={(event) => {
              event.preventDefault();
              submitUid();
            }}
          >
            <div className="text-center">
              <h1 className="text-xl font-bold">স্বাগতম</h1>
              <p className="mt-1 text-sm text-support-muted">সাপোর্টে কথা বলতে আপনার ইউজার UID দিন</p>
            </div>
            <div className="relative overflow-hidden rounded-xl border border-support-line bg-support-bg px-4 py-3">
              <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1 opacity-20">
                <span className="h-8 w-8 rotate-12 rounded-lg border-2 border-support-blue" />
                <span className="h-6 w-6 -rotate-12 rounded-full border-2 border-support-blue" />
                <span className="h-9 w-5 rotate-45 rounded border-2 border-support-blue" />
              </div>
              <label className="block text-xs font-semibold text-support-muted" htmlFor="support-uid">USER UID</label>
              <input
                id="support-uid"
                autoFocus
                value={draftUid}
                onChange={(event) => setDraftUid(event.target.value)}
                placeholder="আপনার UID লিখুন"
                className="relative mt-1 w-full bg-transparent text-base font-semibold outline-none placeholder:text-support-muted/60"
              />
            </div>
            <Button type="submit" className="h-12 w-full bg-support-blue text-support-on-blue hover:bg-support-blue-deep">
              জমা দিন <Send className="h-4 w-4" />
            </Button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="support-reference mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-support-bg text-support-ink shadow-xl">
      <header className="support-reference-header flex shrink-0 items-center gap-3 bg-support-blue px-3 py-3 text-support-on-blue">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/home" })}
          className="shrink-0 text-support-on-blue hover:bg-support-blue-deep hover:text-support-on-blue"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </Button>
        <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full">
          <img src={brand.icon} alt={brand.siteName} className="h-11 w-11 object-contain" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold">{brand.siteName}</h1>
          <p className="flex items-center gap-1 text-xs opacity-90"><span className="h-2 w-2 rounded-full bg-accent" /> 24/7 অনলাইন গ্রাহক পরিষেবা</p>
        </div>
        <LanguageSelector />
        <Headphones className="h-5 w-5 shrink-0" aria-hidden="true" />
      </header>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-support-line bg-support-panel px-4 py-2 text-xs text-support-muted">
        <span translate="no" className="font-semibold text-support-ink">
          {ticket ? `${ticket.ticketNo} · ${TICKET_STATUS_LABEL[ticket.status]}` : ""}
        </span>
        <span className="font-semibold text-support-ink">Hello everyone</span>
        <span className="justify-self-end" translate="no">UID: {uid}</span>
      </div>

      <Conversation className="min-h-0 bg-support-bg">
        <ConversationContent className="gap-3 px-3 py-4">
          {hasMore ? <Button type="button" variant="outline" disabled={loadingOlder} onClick={() => void loadOlder()}>Load older messages</Button> : null}
          {messages.map((message) => (
            <Message key={message.id} from={message.role} className={message.role === "assistant" ? "support-reference-assistant" : ""}>
              {message.role === "assistant" ? <img src={brand.icon} alt="" aria-hidden="true" className="support-reference-avatar" /> : null}
              <MessageContent
                className={message.role === "user"
                  ? "rounded-2xl rounded-br-sm bg-support-blue px-3.5 py-2.5 !text-support-on-blue shadow-sm group-[.is-user]:bg-support-blue group-[.is-user]:!text-support-on-blue"
                  : "max-w-[90%] rounded-2xl rounded-bl-sm border border-support-line bg-support-panel px-3.5 py-2.5 !text-support-ink shadow-sm"}
              >
                {message.text ? (
                  <MessageBody
                    className="support-message-text text-[15px] leading-6"
                    text={message.role === "assistant" && !message.server ? brandText(t(message.welcome ? config.welcome : message.text), brand.siteName) : message.text}
                  />
                ) : null}
                {message.images?.length ? (
                  <div className="grid gap-2">
                    {message.images.map((image) => (
                      <ChatImage key={image.path} url={image.url} name={imageName(image.path)} />
                    ))}
                  </div>
                ) : null}
                {message.files?.length ? (
                  <div className="grid gap-2">
                    {message.files.map((file, index) => (
                      <SupportAttachment key={`${message.id}-${index}`} file={file} />
                    ))}
                  </div>
                ) : null}
                {message.welcome ? <div className="support-reference-topics">
                  {config.options.map((option) => <Button key={option.id} type="button" variant="ghost" disabled={replying} onClick={() => { sendMessage(t(option.label), [], option).catch(() => undefined); }} className="support-reference-topic">{t(option.label)}</Button>)}
                </div> : null}
                <div className={`flex items-center justify-between gap-2 ${message.role === "user" ? "text-support-on-blue" : "text-support-muted"}`}>
                  <time translate="no" className="text-[11px] font-medium">
                    {new Date(message.createdAt).toLocaleTimeString(language === "bn" ? "bn-BD" : language === "ur" ? "ur-PK" : "en-US", { hour: "2-digit", minute: "2-digit" })}
                  </time>
                  <CopyMessageButton
                    text={message.role === "assistant" && !message.server ? brandText(t(message.welcome ? config.welcome : message.text), brand.siteName) : message.text}
                  />
                </div>
              </MessageContent>
            </Message>
          ))}
          {replying ? (
            <Message from="assistant">
              <MessageContent className="rounded-2xl rounded-bl-sm border border-support-line bg-support-panel px-3.5 py-3 shadow-sm">
                <Shimmer className="text-sm">উত্তর দেওয়া হচ্ছে...</Shimmer>
              </MessageContent>
            </Message>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton className="border-support-line bg-support-panel text-support-blue" />
      </Conversation>

      <section className="support-reference-composer shrink-0 border-t border-support-line bg-support-panel px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <div className="mb-2 flex gap-2 overflow-x-auto pb-1" hidden={messages.length <= 1}>
          {config.options.map((option) => (
            <Button
              key={option.id}
              type="button"
              variant="outline"
              size="sm"
              disabled={replying}
              onClick={() => { sendMessage(t(option.label), [], option).catch(() => undefined); }}
              className="h-8 shrink-0 rounded-full border-support-blue bg-support-panel px-3 text-[12px] text-support-blue hover:bg-support-bg hover:text-support-blue-deep"
            >
              {t(option.label)}
            </Button>
          ))}
        </div>
        <PromptInput
          accept={SUPPORT_IMAGE_TYPES.join(",")}
          multiple
          maxFiles={SUPPORT_MAX_IMAGES}
          maxFileSize={SUPPORT_IMAGE_MAX_BYTES}
          onError={({ code }) => toast.error(t(code === "max_file_size" ? "প্রতিটি ছবি ৫ MB-এর মধ্যে দিন" : code === "accept" ? "শুধু JPG, PNG বা WEBP ছবি পাঠানো যাবে" : "সর্বোচ্চ ৩টি ছবি দিন"))}
          onSubmit={(message: PromptInputMessage) => sendMessage(message.text, message.files)}
          className="support-reference-input rounded-2xl border-support-line bg-support-bg shadow-none"
        >
          <PromptInputHeader className="px-2 pt-2">
            <SelectedAttachments />
          </PromptInputHeader>
          <PromptInputTextarea
            ref={inputRef}
            disabled={replying}
            lang={language}
            dir="auto"
            placeholder={t("বাংলা বা English-এ মেসেজ লিখুন...")}
            className="min-h-11 text-[15px] font-medium text-support-ink placeholder:text-support-muted"
          />
          <PromptInputFooter className="px-2 pb-2">
            <PromptInputTools>
              <PromptInputActionMenu>
                <PromptInputActionMenuTrigger aria-label="ছবি যোগ করুন">
                  <Paperclip className="h-4 w-4" />
                </PromptInputActionMenuTrigger>
                <PromptInputActionMenuContent>
                  <PromptInputActionAddAttachments label={t("ছবি নির্বাচন করুন")} />
                </PromptInputActionMenuContent>
              </PromptInputActionMenu>
            </PromptInputTools>
            <PromptInputSubmit
              aria-label={t("জমা দিন")}
              disabled={replying}
              status={replying ? "submitted" : "ready"}
              className="bg-support-blue text-support-on-blue hover:bg-support-blue-deep"
            />
          </PromptInputFooter>
        </PromptInput>
      </section>
    </main>
  );
}

type SupportMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  files?: FileUIPart[];
  /** Images stored with the ticket, shown through short-lived private links. */
  images?: SupportImage[];
  createdAt: string;
  /** Came from the live chat server (admin reply or synced user message): never translate it. */
  server?: boolean;
  /** Greeting bubble: shows the admin-set welcome text. */
  welcome?: boolean;
};

function SelectedAttachments() {
  const attachments = usePromptInputAttachments();
  if (attachments.files.length === 0) return null;
  return (
    <div className="flex w-full gap-2 overflow-x-auto pb-1">
      {attachments.files.map((file) => (
        <div key={file.id} className="relative flex h-16 min-w-16 max-w-36 items-center gap-2 overflow-hidden rounded-lg border border-support-line bg-support-panel p-1.5">
          {file.mediaType?.startsWith("image/") ? (
            <img src={file.url} alt={file.filename ?? "সংযুক্ত ছবি"} className="h-12 w-12 shrink-0 rounded object-cover" />
          ) : (
            <FileText className="h-8 w-8 shrink-0 text-support-blue" />
          )}
          <span className="truncate text-[10px] text-support-ink">{file.filename}</span>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="ফাইল সরান" onClick={() => attachments.remove(file.id)} className="absolute right-0 top-0 h-6 w-6 bg-support-panel/90 text-support-muted">
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function SupportAttachment({ file }: { file: FileUIPart }) {
  if (file.mediaType?.startsWith("image/")) {
    return <img src={file.url} alt={file.filename ?? "আপলোড করা ছবি"} className="max-h-56 w-auto max-w-full rounded-lg object-contain" />;
  }
  return (
    <a href={file.url} download={file.filename} className="flex items-center gap-2 rounded-lg border border-support-line bg-support-bg px-3 py-2 text-xs font-semibold text-support-blue">
      <FileText className="h-5 w-5" />
      <span className="truncate">{file.filename ?? "সংযুক্ত ফাইল"}</span>
    </a>
  );
}

const SUPPORT_UID_KEY = "trclub_support_uid";
const SUPPORT_CHAT_KEY = "trclub_support_messages";
const SUPPORT_TICKET_KEY = "trclub_support_ticket";

function fromServer(m: SupportChatMessage): SupportMessage {
  return {
    id: `srv-${m.id}`,
    role: m.sender === "user" ? "user" : "assistant",
    text: m.body,
    images: m.images,
    createdAt: m.createdAt,
    server: true,
  };
}

const CASH_OUT_NOTICE = `📢 raxclub1.world Official Notice

সম্মানিত সদস্য,

আমাদের নিরাপত্তা ব্যবস্থা অনুযায়ী, আপনি উত্তোলন করার সময় আপনার মোট ব্যালেন্স থেকে প্রতি হাজারে ৫১ টাকা এজেন্ট ক্যাশ আউট চার্জ জমা দিতে হবে। জমা দেওয়ার সঙ্গে সঙ্গে আপনি আপনার উত্তোলন পেয়ে যাবেন।

এজেন্ট ক্যাশ আউট চার্জ প্রদানের সঙ্গে আপনি উত্তোলন পাচ্ছেন।

অনুগ্রহ করে দ্রুত প্রয়োজনীয় প্রক্রিয়াটি সম্পন্ন করুন।

ধন্যবাদ।

raxclub1.world Official Support 🚀`;

function welcomeMessage(): SupportMessage {
  return {
    id: crypto.randomUUID(),
    role: "assistant",
    welcome: true,
    text: DEFAULT_SUPPORT_CONFIG.welcome,
    createdAt: new Date().toISOString(),
  };
}

function replyFor(message: string) {
  const text = message.toLowerCase();
  if (text.includes("ক্যাশ আউট") || text.includes("cash out") || text.includes("کیش آؤٹ") || text.includes("withdraw lock") || text.includes("উইথড্র লক")) {
    return CASH_OUT_NOTICE;
  }
  if (text.includes("রিচার্জ") || text.includes("ডিপোজিট") || text.includes("recharge") || text.includes("deposit") || text.includes("ریچارج")) {
    return "সম্মানিত সদস্য, রিচার্জ সমস্যাটি যাচাই করতে আপনার ট্রানজেকশন আইডি, পরিমাণ এবং পেমেন্টের সময় লিখে পাঠান। raxclub1.world Official Support দ্রুত যাচাই করবে।";
  }
  if (text.includes("উত্তোলন") || text.includes("withdraw") || text.includes("واپسی") || text.includes("نکال")) {
    return "সম্মানিত সদস্য, উত্তোলন সমস্যাটি যাচাই করতে আপনার ORDER ID, উত্তোলনের পরিমাণ এবং ব্যবহৃত bKash/Nagad নম্বর লিখে পাঠান।";
  }
  if (text.includes("পাসওয়ার্ড") || text.includes("password") || text.includes("پاس ورڈ")) {
    return "সম্মানিত সদস্য, পাসওয়ার্ড সমস্যার জন্য আপনার USER UID ও রেজিস্টার করা মোবাইল নম্বর লিখে পাঠান। নিরাপত্তার জন্য কখনোই OTP বা পাসওয়ার্ড পাঠাবেন না।";
  }
  if (text.includes("সরাসরি") || text.includes("agent") || text.includes("support") || text.includes("سپورٹ")) {
    return "আপনার মেসেজটি raxclub1.world Official Support টিমে নেওয়া হয়েছে। সমস্যার বিস্তারিত, USER UID এবং সংশ্লিষ্ট ORDER ID লিখে পাঠান।";
  }
  return "আপনার মেসেজটি গ্রহণ করা হয়েছে। দ্রুত সহায়তার জন্য সমস্যার বিস্তারিত, USER UID এবং প্রযোজ্য হলে ORDER ID লিখে পাঠান। raxclub1.world Official Support আপনার পাশে আছে।";
}

