import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/i18n/toast";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { adminPass } from "@/lib/admin-data";
import { getAdminPromotionAnnouncements, savePromotionAnnouncements } from "@/lib/promotion-message.functions";
import { uploadWebsiteImage } from "@/lib/branding.functions";
import { EMPTY_PROMOTION_MESSAGE, type PromotionAnnouncement } from "@/lib/promotion-message";

export function AdminPromotionMessage() {
  const client = useQueryClient();
  const load = useServerFn(getAdminPromotionAnnouncements);
  const save = useServerFn(savePromotionAnnouncements);
  const upload = useServerFn(uploadWebsiteImage);
  const [draft, setDraft] = useState<PromotionAnnouncement[] | null>(null);
  const query = useQuery({ queryKey: ["admin-promotion-message"], queryFn: () => load({ data: { password: adminPass() } }), retry: false });
  const messages = draft ?? query.data ?? [];
  const change = (id: string, fields: Partial<PromotionAnnouncement>) => setDraft((current) => (current ?? query.data ?? []).map((message) => message.id === id ? { ...message, ...fields } : message));
  const saving = useMutation({ mutationFn: () => save({ data: { password: adminPass(), messages: messages.map((message, position) => ({ ...message, position })) } }), onSuccess: async (saved) => {
    setDraft(saved); await client.invalidateQueries({ queryKey: ["admin-promotion-message"] }); await client.invalidateQueries({ queryKey: ["member-promotion-message"] }); toast.success("Promotion messages saved");
  }, onError: (error) => toast.error(error.message) });
  const uploading = useMutation({ mutationFn: async ({ file, id }: { file: File; id: string }) => {
    if (file.size > 8 * 1024 * 1024) throw new Error("Image must be under 8 MB");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader(); reader.addEventListener("error", () => reject(new Error("Could not read image"))); reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Invalid image"))); reader.readAsDataURL(file);
    });
    const result = await upload({ data: { password: adminPass(), dataUrl } });
    return { ...result, id };
  }, onSuccess: ({ url, id }) => change(id, { image_url: url }), onError: (error) => toast.error(error.message) });
  const busy = saving.isPending || uploading.isPending;
  return <AdminCard title="Promotion Message Popup">
    {query.isPending ? <p>Loading promotion settings…</p> : query.isError ? <p role="alert">{query.error.message}</p> : <div className="space-y-4">
      <p className="text-sm">Add up to 30 popups. Leave UID empty for all members. Each popup keeps its own image and destination.</p>
      {messages.map((message, index) => <fieldset key={message.id} disabled={busy} className="min-w-0 space-y-3 rounded-xl border border-current/20 p-3">
        <legend className="px-2 font-bold">Popup {index + 1}</legend>
        <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={message.enabled} onChange={(event) => change(message.id, { enabled: event.target.checked })} />Enable popup</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={message.show_login} onChange={(event) => change(message.id, { show_login: event.target.checked })} />Show after login / registration</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={message.show_event} onChange={(event) => change(message.id, { show_event: event.target.checked })} />Show in Reward Event</label>
        <label className="block text-sm">Target member UID (optional)<input className={`${admInput} mt-1`} inputMode="numeric" maxLength={9} value={message.target_uid} onChange={(event) => change(message.id, { target_uid: event.target.value })} placeholder="All members" /></label>
        <label className="block text-sm">Popup title<input className={`${admInput} mt-1`} value={message.title} onChange={(event) => change(message.id, { title: event.target.value })} maxLength={100} /></label>
        <label className="block text-sm">Popup image URL<input className={`${admInput} mt-1`} value={message.image_url} onChange={(event) => change(message.id, { image_url: event.target.value })} /></label>
        <label className="block text-sm">Upload popup image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="mt-2 block w-full" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) uploading.mutate({ file, id: message.id }); }} /></label>
        {message.image_url ? <img src={message.image_url} alt={`Popup ${index + 1} preview`} width={360} height={480} loading="lazy" className="mx-auto max-h-64 w-full object-contain" /> : null}
        <label className="block text-sm">Destination page path (optional)<input className={`${admInput} mt-1`} placeholder="/deposit" value={message.destination} onChange={(event) => change(message.id, { destination: event.target.value })} /></label>
        <button type="button" className={admBtn} onClick={() => setDraft(messages.filter((item) => item.id !== message.id))}>Remove popup {index + 1}</button>
      </fieldset>)}
      <p className="text-xs opacity-80">Paths: /home, /promotion, /deposit, /withdrawal, /invite-friends, /claim-offer, /account, /reward-center. Leave empty for an image-only notice.</p>
      <div className="flex flex-wrap gap-3"><button type="button" className={admBtn} disabled={busy || messages.length >= 30} onClick={() => setDraft([...messages, { ...EMPTY_PROMOTION_MESSAGE, id: crypto.randomUUID(), target_uid: "", show_login: true, show_event: true, position: messages.length }])}>Add popup</button>
      <button type="button" className={admBtn} disabled={busy} onClick={() => saving.mutate()}>{busy ? "Saving…" : "Save promotion messages"}</button></div>
    </div>}
  </AdminCard>;
}
