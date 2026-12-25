import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { restoreSessionFromDb } from "@/lib/user-data";
import { getMemberPromotionMessage } from "@/lib/promotion-message.functions";
import { canShowPromotion } from "@/lib/promotion-message";

export function PromotionMessagePopup({ deferred, onOpenChange }: { deferred: boolean; onOpenChange: (open: boolean) => void }) {
  const [uid, setUid] = useState("");
  const [open, setOpen] = useState(false);
  const load = useServerFn(getMemberPromotionMessage);
  const query = useQuery({ queryKey: ["member-promotion-message", uid], queryFn: () => load(), enabled: Boolean(uid), retry: false, staleTime: 0 });
  useEffect(() => {
    let active = true;
    restoreSessionFromDb().then((account) => { if (active) setUid(account?.uid ?? ""); }).catch(() => { if (active) setUid(""); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!uid) return;
    if (query.isPending) { onOpenChange(true); return; }
    if (query.isError || !query.data) { onOpenChange(false); return; }
    if (deferred) return;
    try {
      const key = `promotion_message_seen_${uid}`;
      const requested = window.sessionStorage.getItem("promotion_message_requested") === "1";
      const seen = !requested && window.sessionStorage.getItem(key) === "1";
      if (canShowPromotion(query.data, true, seen)) { setOpen(true); onOpenChange(true); window.sessionStorage.setItem(key, "1"); }
      if (!canShowPromotion(query.data, true, seen) && !open) onOpenChange(false);
      window.sessionStorage.removeItem("promotion_message_requested");
    } catch { onOpenChange(false); }
  }, [uid, query.data, query.isPending, query.isError, deferred, onOpenChange, open]);
  const message = query.data;
  if (!message) return null;
  return <Dialog.Root open={open} onOpenChange={(value) => { setOpen(value); onOpenChange(value); }}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-[90] bg-background/75" />
    <Dialog.Content className="promotion-message-card fixed left-1/2 top-1/2 z-[95] w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl p-4 outline-none">
      <Dialog.Close aria-label="Close promotion message" className="absolute -top-12 right-0 grid h-9 w-9 place-items-center rounded-lg bg-foreground text-background"><X className="h-7 w-7" /></Dialog.Close>
      <Dialog.Title className="mb-4 text-center text-lg font-bold">{message.title || "Promotion"}</Dialog.Title>
      <Dialog.Description className="sr-only">Member promotion announcement</Dialog.Description>
      <div className="max-h-[65dvh] overflow-y-auto"><img src={message.image_url} alt={message.title || "Promotion message"} width={600} height={800} className="h-auto w-full object-contain" /></div>
      {message.destination ? <Dialog.Close asChild><Link to={message.destination} className="mt-4 block rounded-full bg-home-gold px-5 py-3 text-center font-bold text-home-bg">পরবর্তী →</Link></Dialog.Close> : null}
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>;
}
