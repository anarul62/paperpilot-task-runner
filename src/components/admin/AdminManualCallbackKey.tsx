import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import { adminPass } from "@/lib/admin-data";
import { saveManualGameCallbackKey } from "@/lib/manual-game-settings.functions";
import { toast } from "@/lib/i18n/toast";

export function AdminManualCallbackKey() {
  const [key, setKey] = useState("");
  const save = useServerFn(saveManualGameCallbackKey);
  const mutation = useMutation({
    mutationFn: async (value: string) => save({ data: { password: adminPass(), key: value } }),
    onSuccess: () => { setKey(""); toast.success("Manual callback key সংরক্ষণ হয়েছে"); },
    onError: () => toast.error("Callback key সংরক্ষণ করা যায়নি"),
  });
  return <AdminCard title="Manual game callback key">
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); mutation.mutate(key); }}>
      <p className="text-sm leading-6">Key ঐচ্ছিক; manual গেম key ছাড়াও চলে। গেমের সার্ভার key পাঠাতে পারলে বেশি নিরাপদ। Key browser-এর code-এ রাখবেন না। কমপক্ষে ৩২ অক্ষর দিন; সংরক্ষিত key পরে দেখা যাবে না।</p>
      <label className="block text-sm font-medium" htmlFor="manual-callback-key">নতুন callback key</label>
      <input id="manual-callback-key" className={admInput} type="password" value={key} minLength={32} maxLength={256} required autoComplete="new-password" onChange={(event) => setKey(event.target.value)} placeholder="কমপক্ষে ৩২ অক্ষরের গোপন key" />
      <button type="submit" className={admBtn} disabled={mutation.isPending || key.trim().length < 32}>{mutation.isPending ? "সংরক্ষণ হচ্ছে…" : "Callback key সংরক্ষণ"}</button>
    </form>
  </AdminCard>;
}
