import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { restoreSessionFromDb } from "@/lib/user-data";
import { getMemberPromotionMessage } from "@/lib/promotion-message.functions";
import { visiblePromotions } from "@/lib/promotion-message";

export function PromotionMessagePopup({ deferred, onOpenChange, eventRequest = 0 }: { deferred: boolean; onOpenChange: (open: boolean) => void; eventRequest?: number }) {
  const [uid, setUid] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [trigger, setTrigger] = useState<"login" | "event">("login");
  const [handledEvent, setHandledEvent] = useState(0);
  const [loginChecked, setLoginChecked] = useState(false);
  const load = useServerFn(getMemberPromotionMessage);
  const query = useQuery({ queryKey: ["member-promotion-message", uid], queryFn: () => load(), enabled: Boolean(uid), retry: false, staleTime: 0 });
  const messages = visiblePromotions(query.data ?? [], uid, trigger);
  useEffect(() => {
    let active = true;
    restoreSessionFromDb().then((account) => { if (active) setUid(account?.uid ?? ""); }).catch(() => { if (active) setUid(""); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!uid || query.isError) { onOpenChange(false); return; }
    if (query.isPending) { onOpenChange(true); return; }
    if (deferred) return;
    if (eventRequest > handledEvent) {
      setHandledEvent(eventRequest); setLoginChecked(true); setTrigger("event"); setIndex(0);
      const available = visiblePromotions(query.data ?? [], uid, "event").length > 0;
      setOpen(available); onOpenChange(available); return;
    }
    if (loginChecked) return;
    setLoginChecked(true);
    try {
      const key = `promotion_message_seen_${uid}`;
      const requested = window.sessionStorage.getItem("promotion_message_requested") === "1";
      const seen = !requested && window.sessionStorage.getItem(key) === "1";
      const available = !seen && visiblePromotions(query.data ?? [], uid, "login").length > 0;
      setTrigger("login"); setIndex(0); setOpen(available); onOpenChange(available);
      if (available) window.sessionStorage.setItem(key, "1");
      window.sessionStorage.removeItem("promotion_message_requested");
    } catch { onOpenChange(false); }
  }, [uid, query.data, query.isPending, query.isError, deferred, onOpenChange, loginChecked, eventRequest, handledEvent]);
  const message = messages[index];
  if (!message) return null;
  return <Dialog.Root open={open} onOpenChange={(value) => { setOpen(value); onOpenChange(value); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-[90] bg-background/75 backdrop-blur-md" />
    <Dialog.Content className="promotion-message-card fixed left-1/2 top-1/2 z-[95] w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl p-4 outline-none">
      <Dialog.Close aria-label="Close promotion message" className="popup-close-control"><X className="h-5 w-5" /></Dialog.Close>
      <Dialog.Title className="mb-4 text-center text-lg font-bold">{message.title || "Promotion"}</Dialog.Title>
      <Dialog.Description className="sr-only">Member promotion announcement</Dialog.Description>
      <div className="max-h-[50dvh] overflow-y-auto"><img src={message.image_url} alt={message.title || "Promotion message"} width={600} height={800} className="h-auto w-full object-contain" /></div>
      {message.destination ? <Dialog.Close asChild><Link to={message.destination} className="promotion-reference-action mt-4 block rounded-full px-5 py-3 text-center font-bold">পরবর্তী →</Link></Dialog.Close> : null}
      <nav aria-label="Promotion images" className="promotion-reference-navigation">
        <button type="button" aria-label="Previous popup" disabled={index === 0} onClick={() => setIndex((value) => value - 1)} className="promotion-reference-action"><ArrowLeft aria-hidden="true" className="h-5 w-5" />পূর্ববর্তী</button>
        <span className="sr-only">{index + 1} / {messages.length}</span>
        <button type="button" aria-label="Next popup" disabled={index === messages.length - 1} onClick={() => setIndex((value) => value + 1)} className="promotion-reference-action">পরবর্তী<ArrowRight aria-hidden="true" className="h-5 w-5" /></button>
      </nav>
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
