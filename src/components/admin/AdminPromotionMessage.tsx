import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { adminPass } from "@/lib/admin-data";
import { getAdminPromotionMessage, savePromotionMessage } from "@/lib/promotion-message.functions";
import { uploadWebsiteImage } from "@/lib/branding.functions";
import { EMPTY_PROMOTION_MESSAGE, type PromotionMessage } from "@/lib/promotion-message";

export function AdminPromotionMessage() {
  const client = useQueryClient();
  const load = useServerFn(getAdminPromotionMessage);
  const save = useServerFn(savePromotionMessage);
  const upload = useServerFn(uploadWebsiteImage);
  const [draft, setDraft] = useState<PromotionMessage | null>(null);
  const query = useQuery({ queryKey: ["admin-promotion-message"], queryFn: () => load({ data: { password: adminPass() } }), retry: false });
  const message = draft ?? query.data ?? EMPTY_PROMOTION_MESSAGE;
  const saving = useMutation({ mutationFn: () => save({ data: { password: adminPass(), message } }), onSuccess: async (saved) => {
    setDraft(saved); await client.invalidateQueries({ queryKey: ["admin-promotion-message"] }); await client.invalidateQueries({ queryKey: ["member-promotion-message"] }); toast.success("Promotion message saved");
  }, onError: (error) => toast.error(error.message) });
  const uploading = useMutation({ mutationFn: async (file: File) => {
    if (file.size > 8 * 1024 * 1024) throw new Error("Image must be under 8 MB");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader(); reader.addEventListener("error", () => reject(new Error("Could not read image"))); reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Invalid image"))); reader.readAsDataURL(file);
    });
    return upload({ data: { password: adminPass(), dataUrl } });
  }, onSuccess: ({ url }) => setDraft({ ...message, image_url: url }), onError: (error) => toast.error(error.message) });
  const busy = saving.isPending || uploading.isPending;
  return <AdminCard title="Promotion Message Popup">
    {query.isPending ? <p>Loading promotion settings…</p> : query.isError ? <p role="alert">{query.error.message}</p> : <div className="space-y-3">
      <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={message.enabled} disabled={busy} onChange={(event) => setDraft({ ...message, enabled: event.target.checked })} />Enable after login / registration</label>
      <label className="block text-sm">Popup title<input className={`${admInput} mt-1`} value={message.title} onChange={(event) => setDraft({ ...message, title: event.target.value })} maxLength={100} /></label>
      <label className="block text-sm">Popup image URL<input className={`${admInput} mt-1`} value={message.image_url} onChange={(event) => setDraft({ ...message, image_url: event.target.value })} /></label>
      <label className="block text-sm">Upload popup image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} className="mt-2 block w-full" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) uploading.mutate(file); }} /></label>
      {message.image_url ? <img src={message.image_url} alt="Promotion popup preview" width={360} height={480} className="mx-auto max-h-80 w-full object-contain" /> : null}
      <label className="block text-sm">Destination page path (optional)<input className={`${admInput} mt-1`} placeholder="/deposit" value={message.destination} onChange={(event) => setDraft({ ...message, destination: event.target.value })} /></label>
      <p className="text-xs opacity-80">Paths: /home, /promotion, /deposit, /withdrawal, /invite-friends, /claim-offer, /account, /reward-center. Leave empty for an image-only notice.</p>
      <button type="button" className={admBtn} disabled={busy} onClick={() => saving.mutate()}>{busy ? "Saving…" : "Save promotion message"}</button>
    </div>}
  </AdminCard>;
}
