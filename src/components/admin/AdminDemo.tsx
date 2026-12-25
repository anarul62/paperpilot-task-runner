import { useEffect, useState } from "react";
import { toast } from "@/lib/i18n/toast";
import { Minus, Plus, RotateCcw, Send, Trash2, UserPlus } from "lucide-react";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import type { Account } from "@/lib/user-data";

export type ManualWithdrawal = {
  phone: string;
  amount: number;
  channel: string;
  status: "pending" | "success";
  createdAt: string;
};

export type ManualDeposit = {
  phone: string;
  amount: number;
  method: "bkash" | "nagad";
  status: "pending" | "success";
  createdAt: string;
};

export function AdminDemo({
  users,
  onCreate,
  onManual,
  onManualDeposit,
  onReset,
  onUidReset,
  onBalance,
  onDelete,
}: {
  users: Account[];
  onCreate: (phone: string, password: string, balance: number) => void;
  onManual: (rec: ManualWithdrawal) => void;
  onManualDeposit?: (rec: ManualDeposit) => void;
  onReset: (phone: string) => void;
  onUidReset?: (phone: string) => void;
  onBalance?: (phone: string, delta: number) => void;
  onDelete?: (phone: string) => void;
}) {

  const demoUsers = users.filter((u) => u.demo);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [startBalance, setStartBalance] = useState("");

  const [edit, setEdit] = useState<Record<string, string>>({});
  const [target, setTarget] = useState(demoUsers[0]?.phone ?? "");
  const [mode, setMode] = useState<"withdrawal" | "deposit">("withdrawal");
  const [amount, setAmount] = useState("");

  const [channel, setChannel] = useState("bKash");
  const [status, setStatus] = useState<"pending" | "success">("success");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  useEffect(() => {
    const now = new Date();
    setDate(now.toISOString().slice(0, 10));
    setTime(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
  }, []);

  const selected = target || demoUsers[0]?.phone || "";

  return (
    <>
      <AdminCard title="Create Demo Account">
        <div className="space-y-2">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone / any number"
            aria-label="Demo phone"
            className={admInput}
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            aria-label="Demo password"
            className={admInput}
          />
          <input
            value={startBalance}
            onChange={(e) => setStartBalance(e.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            placeholder="Balance Amount (৳)"
            aria-label="Demo balance"
            className={admInput}
          />
          <button
            type="button"
            onClick={() => {
              if (!phone.trim() || !password) {
                toast.error("Enter number and password");
                return;
              }
              onCreate(phone.trim(), password, Number(startBalance) || 0);
              setPhone("");
              setPassword("");
              setStartBalance("");
            }}
            className={`flex w-full items-center justify-center gap-2 ${admBtn}`}
          >
            <UserPlus className="h-5 w-5" /> Create Demo Account
          </button>
          <p className="text-[13px] text-foreground/75">
            In demo accounts, deposits and withdrawals are completed immediately, with no pending status।
          </p>
        </div>
      </AdminCard>

      <AdminCard title="Demo Accounts">
        {demoUsers.length === 0 ? (
          <p className="text-[14px] text-foreground/75">No demo accounts available yet.</p>
        ) : (
          <ul className="space-y-3">
            {demoUsers.map((u) => {
              const amt = edit[u.phone] ?? "";
              const delta = Number(amt) || 0;
              return (
                <li key={u.phone} className="rounded-xl bg-adm-bg p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-bold">{u.phone}</p>
                      <p className="text-[13px] text-foreground/80">
                        Password: {u.password || "-"}
                      </p>
                      <p className="text-[13px] text-foreground/80">UID: {u.uid}</p>
                      <button
                        type="button"
                        onClick={() => onUidReset?.(u.phone)}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-adm-green px-2.5 py-1 text-[12px] font-bold text-adm-bg active:scale-95"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> UID Reset
                      </button>
                      <p className="mt-1 text-[16px] font-extrabold">
                        ৳ {(u.balance ?? 0).toFixed(2)}
                      </p>
                    </div>
                    {onDelete ? (
                      <button
                        type="button"
                        aria-label={`Delete ${u.phone}`}
                        onClick={() => onDelete(u.phone)}
                        className="text-foreground/80 active:scale-90"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    ) : null}
                  </div>
                  {onBalance ? (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        value={amt}
                        onChange={(e) =>
                          setEdit((s) => ({
                            ...s,
                            [u.phone]: e.target.value.replace(/[^\d]/g, ""),
                          }))
                        }
                        inputMode="numeric"
                        placeholder="Amount"
                        aria-label={`${u.phone} Balance`}
                        className={admInput}
                      />
                      <button
                        type="button"
                        aria-label={`Add ${u.phone} balance`}
                        onClick={() => delta > 0 && onBalance(u.phone, delta)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-adm-green text-adm-bg active:scale-95"
                      >
                        <Plus className="h-5 w-5" strokeWidth={3} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Deduct ${u.phone} balance`}
                        onClick={() => delta > 0 && onBalance(u.phone, -delta)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-adm-red-dark text-foreground active:scale-95"
                      >
                        <Minus className="h-5 w-5" strokeWidth={3} />
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </AdminCard>

      <AdminCard
        title={mode === "withdrawal" ? "Manual Withdrawal (Demo)" : "Manual Deposit (Demo)"}
      >
        <div className="mb-3 flex gap-2">
          {([
            ["withdrawal", "Withdrawal Request"],
            ["deposit", "Deposit Request"],
          ] as const).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`flex-1 rounded-xl py-2 text-[14px] font-bold ${
                mode === m ? "bg-adm-green text-adm-bg" : "bg-adm-red-dark text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {demoUsers.length === 0 ? (
          <p className="text-[14px] text-foreground/75">Create a demo account first.</p>
        ) : (

          <div className="space-y-2">
            <select
              value={selected}
              onChange={(e) => setTarget(e.target.value)}
              aria-label="Demo account"
              className={admInput}
            >
              {demoUsers.map((u) => (
                <option key={u.phone} value={u.phone}>
                  {u.phone}
                </option>
              ))}
            </select>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              placeholder={mode === "withdrawal" ? "Withdrawal Amount" : "Deposit Amount"}
              aria-label={mode === "withdrawal" ? "Withdrawal Amount" : "Deposit Amount"}
              className={admInput}
            />

            <div className="flex gap-2">
              {["bKash", "cash"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChannel(c)}
                  className={`flex-1 rounded-xl py-2.5 text-[15px] font-bold ${
                    channel === c ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark text-foreground"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Date"
                className={admInput}
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Time"
                className={admInput}
              />
            </div>
            <div className="flex gap-2">
              {(["success", "pending"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`flex-1 rounded-xl py-2.5 text-[15px] font-bold ${
                    status === s ? "bg-adm-blue text-adm-bg" : "bg-adm-red-dark text-foreground"
                  }`}
                >
                  {s === "success" ? "Complete" : "Pending"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const value = Number(amount);
                if (!value) {
                  toast.error("Enter amount");
                  return;
                }
                const createdAt = new Date(`${date}T${time}:00`).toISOString();
                if (mode === "deposit") {
                  if (!onManualDeposit) return;
                  onManualDeposit({
                    phone: selected,
                    amount: value,
                    method: channel === "cash" ? "nagad" : "bkash",
                    status,
                    createdAt,
                  });
                } else {
                  onManual({ phone: selected, amount: value, channel, status, createdAt });
                }
                setAmount("");
              }}
              className={`flex w-full items-center justify-center gap-2 ${admBtn}`}
            >
              <Send className="h-5 w-5" /> Submit
            </button>
            <button
              type="button"
              onClick={() => onReset(selected)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-adm-bg py-2.5 text-[15px] font-bold text-foreground active:scale-95"
            >
              <RotateCcw className="h-5 w-5" /> Deposit + Withdrawal History Reset
            </button>

          </div>
        )}
      </AdminCard>
    </>
  );
}
