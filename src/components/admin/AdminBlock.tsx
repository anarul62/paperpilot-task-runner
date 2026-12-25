import { adminPass } from "@/lib/admin-data";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import type { AdminSettings } from "@/lib/admin-data";
import { listAppAccounts, setWithdrawalBlockByUid } from "@/lib/accounts.functions";


type BlockedRow = { uid: string; phone: string; nickname: string; message: string };

function UidBlock({ fallbackMessage }: { fallbackMessage: string }) {
  const [uid, setUid] = useState("");
  const [msg, setMsg] = useState("");
  const [rows, setRows] = useState<BlockedRow[]>([]);

  const reload = useCallback(() => {
    void listAppAccounts({ data: { password: adminPass() } })
      .then((list) =>
        setRows(
          list
            .filter((r) => r.withdrawal_blocked)
            .map((r) => ({
              uid: r.uid || "",
              phone: r.phone,
              nickname: r.nickname || "",
              message: r.withdrawal_block_message || "",
            })),
        ),
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const apply = (targetUid: string, blocked: boolean, message?: string) => {
    void setWithdrawalBlockByUid({
      data: {
        password: adminPass(),
        uid: targetUid,
        blocked,
        ...(message !== undefined ? { message } : {}),
      },
    })
      .then((res) => {
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(blocked ? "Withdrawal blocked" : "Unblocked");
        setUid("");
        setMsg("");
        reload();
      })
      .catch(() => toast.error("Update failed"));
  };

  return (
    <AdminCard title="Block by Game ID">
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-[13px] text-foreground/80">Enter game ID (UID)</p>
          <input
            value={uid}
            onChange={(e) => setUid(e.target.value.trim())}
            placeholder="Game ID / UID"
            aria-label="Game ID"
            className={admInput}
          />
        </div>
        <div>
          <p className="mb-1 text-[13px] text-foreground/80">Popup message that this user will see</p>
          <textarea
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            rows={2}
            placeholder={fallbackMessage}
            aria-label="Block message"
            className={admInput}
          />
        </div>
        <button
          type="button"
          disabled={!uid}
          onClick={() => apply(uid, true, msg || fallbackMessage)}
          className={`w-full ${admBtn} disabled:opacity-50`}
        >
          Block Withdrawal
        </button>

        <div className="space-y-2">
          <p className="text-[13px] font-bold text-foreground/80">
            Blocked Users ({rows.length})
          </p>
          {rows.length === 0 ? (
            <p className="text-[13px] text-foreground/60">No one is blocked</p>
          ) : (
            rows.map((r) => (
              <div
                key={r.phone}
                className="flex items-center justify-between gap-2 rounded-xl bg-adm-red-dark px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-bold">{r.uid || "—"}</p>
                  <p className="truncate text-[12px] text-foreground/70">
                    {r.phone}
                    {r.nickname ? ` · ${r.nickname}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => apply(r.uid, false)}
                  className="shrink-0 rounded-lg bg-adm-green px-3 py-1.5 text-[13px] font-bold text-adm-bg"
                >
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </AdminCard>
  );
}

export function AdminBlock({
  settings,
  onSave,
}: {
  settings: AdminSettings;
  onSave: (patch: Partial<AdminSettings>) => void;
}) {
  const [amount, setAmount] = useState(String(settings.blockAmount));
  const [message, setMessage] = useState(settings.blockMessage);

  return (
    <>
    <AdminCard title="Withdrawal Block">
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => onSave({ blockEnabled: !settings.blockEnabled })}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-[15px] font-bold ${
            settings.blockEnabled ? "bg-adm-green text-adm-bg" : "bg-adm-red-dark text-foreground"
          }`}
        >
          Withdrawal Block
          <span>{settings.blockEnabled ? "ON" : "OFF"}</span>
        </button>

        <div>
          <p className="mb-1 text-[13px] text-foreground/80">
            Withdrawals will be locked if balance exceeds this amount
          </p>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            placeholder="Amount"
            aria-label="Blocked amount"
            className={admInput}
          />
        </div>

        <div>
          <p className="mb-1 text-[13px] text-foreground/80">Popup message that the user will see</p>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            aria-label="Block message"
            className={admInput}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            onSave({ blockAmount: Number(amount) || 0, blockMessage: message });
            toast.success("Settings saved");
          }}
          className={`w-full ${admBtn}`}
        >
          Save Settings
        </button>
      </div>
    </AdminCard>
    <div className="mt-3">
      <UidBlock fallbackMessage={settings.blockMessage} />
    </div>
    </>
  );
}
