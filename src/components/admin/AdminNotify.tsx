import { useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Send, Trash2 } from "lucide-react";
import { AdminCard, admBtn, admInput } from "./AdminShell";
import {
  listNotificationsForAdmin,
  removeMemberNotification,
  sendMemberNotification,
} from "@/lib/notifications.functions";

type Row = { id: string; uid: string; title: string; body: string; created_at: string };

export function AdminNotify({ password }: { password: string }) {
  const [uid, setUid] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  const load = async (target: string) => {
    if (!target.trim()) return;
    try {
      const list = await listNotificationsForAdmin({ data: { password, uid: target.trim() } });
      setRows(list);
    } catch {
      toast.error("Failed to load");
    }
  };

  const send = async () => {
    if (!uid.trim() || !body.trim()) {
      toast.error("Enter UID and message");
      return;
    }
    setBusy(true);
    try {
      await sendMemberNotification({
        data: { password, uid: uid.trim(), title: title.trim(), body: body.trim() },
      });
      toast.success("Notification sent");
      setTitle("");
      setBody("");
      await load(uid);
    } catch {
      toast.error("Could not send");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-3">
      <AdminCard title="Send Member Notification">
        <div className="space-y-2">
          <input
            className={admInput}
            placeholder="User UID"
            value={uid}
            onChange={(e) => setUid(e.target.value)}
            onBlur={() => void load(uid)}
          />
          <input
            className={admInput}
            placeholder="Title (Optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className={`${admInput} min-h-24`}
            placeholder="Type a message..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void send()}
            className={`${admBtn} flex w-full items-center justify-center gap-2`}
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </div>
      </AdminCard>

      <AdminCard title="Sent message">
        {rows.length === 0 ? (
          <p className="text-[13px] opacity-70">Enter UID — messages for that ID will be shown here.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl border border-adm-border p-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {r.title ? <p className="text-[13px] font-bold">{r.title}</p> : null}
                    <p className="whitespace-pre-wrap break-words text-[13px]">{r.body}</p>
                    <p className="mt-1 text-[11px] opacity-60">
                      {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={() => {
                      void removeMemberNotification({ data: { password, id: r.id } })
                        .then(() => setRows((prev) => prev.filter((x) => x.id !== r.id)))
                        .catch(() => toast.error("Delete failed"));
                    }}
                    className="shrink-0 text-red-500 active:scale-90"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
