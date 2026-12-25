import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCircle2, Clock, Play, Save, Send, Wallet, BadgeCheck, History as HistoryIcon, Bot } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { Switch } from "@/components/ui/switch";
import { adminPass } from "@/lib/admin-data";
import {
  getFinanceBot,
  listFinanceBotLogs,
  processFinanceBot,
  saveFinanceBot,
  testFinanceBot,
} from "@/lib/finance-bot.functions";

type Overview = Awaited<ReturnType<typeof getFinanceBot>>["overview"];
type Logs = Awaited<ReturnType<typeof listFinanceBotLogs>>;

const money = (n: number) => `৳${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const short = (s: string) => (s.length > 14 ? `${s.slice(0, 14)}…` : s);
const fmt = (iso: string) => {
  const d = new Date(iso);
  
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

const PILL: Record<string, [string, "ok" | "bad" | "wait"]> = {
  paid: ["Success", "ok"],
  success: ["Success", "ok"],
  sent: ["Completed", "ok"],
  failed: ["Rejected", "bad"],
  rejected: ["Rejected", "bad"],
  sendfail: ["Failed", "bad"],
  sending: ["Sending", "wait"],
  pending: ["Pending", "wait"],
};

function Pill({ status }: { status: string }) {
  const [label, tone] = PILL[status] ?? [status, "wait"];
  return (
    <span
      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
        tone === "ok" ? "bg-adm-green" : tone === "bad" ? "bg-destructive text-destructive-foreground" : "bg-adm-amber text-adm-ink"
      }`}
    >
      {label}
    </span>
  );
}

function StatCard({ value, label, Icon, tone }: { value: number; label: string; Icon: typeof Bell; tone: "green" | "blue" }) {
  return (
    <div
      className={`flex items-center justify-between rounded-xl border-l-4 p-4 ${
        tone === "green" ? "border-adm-green bg-adm-green/10" : "border-adm-blue bg-adm-blue/10"
      }`}
    >
      <div>
        <p className="text-[24px] font-semibold leading-none">{value}</p>
        <p className="mt-2 text-[13px] text-adm-ink/70">{label}</p>
      </div>
      <Icon className={`h-6 w-6 ${tone === "green" ? "text-adm-green" : "text-adm-blue"}`} />
    </div>
  );
}

export function AdminFinanceBot() {
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [depOn, setDepOn] = useState(true);
  const [wdOn, setWdOn] = useState(true);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [logs, setLogs] = useState<Logs>({ rows: [], total: 0 });
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<"" | "save" | "process" | "test">("");
  const [loaded, setLoaded] = useState(false);

  const loadLogs = useCallback(
    (p: number) =>
      listFinanceBotLogs({ data: { password: adminPass(), page: p } })
        .then(setLogs)
        .catch(() => undefined),
    [],
  );

  const load = useCallback(async () => {
    try {
      const res = await getFinanceBot({ data: { password: adminPass() } });
      setOverview(res.overview);
      if (!loaded) {
        setToken(res.settings.bot_token);
        setChatId(res.settings.chat_id);
        setDepOn(res.settings.deposit_enabled);
        setWdOn(res.settings.withdrawal_enabled);
        setLoaded(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Load failed");
    }
  }, [loaded]);

  useEffect(() => {
    void load();
    void loadLogs(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  

  const save = async () => {
    if (!token.trim() || !chatId.trim()) {
      toast.error("Enter Bot Token and Chat ID");
      return;
    }
    setBusy("save");
    try {
      const r = await saveFinanceBot({
        data: { password: adminPass(), bot_token: token, chat_id: chatId, deposit_enabled: depOn, withdrawal_enabled: wdOn },
      });
      toast.success("Settings saved");
      report(r);
      await Promise.all([load(), loadLogs(1)]);
      setPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
    setBusy("");
  };

  const processNow = async () => {
    setBusy("process");
    try {
      report(await processFinanceBot({ data: { password: adminPass() } }));
      await Promise.all([load(), loadLogs(page)]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
    setBusy("");
  };

  const test = async () => {
    setBusy("test");
    try {
      await testFinanceBot({ data: { password: adminPass() } });
      toast.success("Test message sent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test failed");
    }
    setBusy("");
  };

  const pages = Math.max(1, Math.ceil(logs.total / 50));
  const box = "rounded-xl border border-adm-border bg-adm-panel p-4 sm:p-5";
  const th = "whitespace-nowrap px-3 py-2.5 text-left text-[11px] font-bold uppercase text-adm-ink/70";
  const td = "whitespace-nowrap px-3 py-2.5 text-[13px]";

  return (
    <div className="space-y-4 text-adm-ink">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[20px] font-semibold">
          <Bot className="h-5 w-5" /> Finance Bot Notification System
        </h2>
        <button
          type="button"
          onClick={processNow}
          disabled={busy !== ""}
          className="inline-flex items-center gap-2 rounded-lg bg-adm-blue px-4 py-2.5 text-[14px] font-bold disabled:opacity-50"
        >
          <Play className="h-4 w-4" /> {busy === "process" ? "Processing…" : "Process Now"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard value={overview?.pendingDeposits ?? 0} label="Pending Deposits" Icon={Clock} tone="green" />
        <StatCard value={overview?.completedDeposits ?? 0} label="Completed Deposits" Icon={CheckCircle2} tone="green" />
        <StatCard value={overview?.pendingWithdrawals ?? 0} label="Pending Withdrawals" Icon={Wallet} tone="blue" />
        <StatCard value={overview?.completedWithdrawals ?? 0} label="Completed Withdrawals" Icon={BadgeCheck} tone="blue" />
      </div>

      <SetupGuide />

      <section className={box}>
        <h3 className="text-[16px] font-semibold">Bot Settings</h3>

        <div className="mt-4 rounded-xl border border-adm-border p-4">
          <h4 className="flex items-center gap-2 text-[15px] font-semibold text-adm-blue">
            <Send className="h-4 w-4" /> Telegram Bot Settings
          </h4>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-[13px] font-semibold">Bot Token *</span>
              <input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="123456789:AA..."
                className="mt-1 h-11 w-full rounded-lg border px-3 text-[14px] outline-none"
              />
              <span className="mt-1 block text-[12px] text-adm-blue">Get this from @BotFather on Telegram</span>
            </label>
            <label className="block">
              <span className="text-[13px] font-semibold">Chat ID *</span>
              <input
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="-1001234567890"
                className="mt-1 h-11 w-full rounded-lg border px-3 text-[14px] outline-none"
              />
              <span className="mt-1 block text-[12px] text-adm-blue">Channel/Group ID</span>
            </label>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-adm-border p-4">
          <h4 className="flex items-center gap-2 text-[15px] font-semibold text-adm-blue">
            <Bell className="h-4 w-4" /> Notification Settings
          </h4>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <label className="flex items-start gap-3">
              <Switch checked={depOn} onCheckedChange={setDepOn} aria-label="Deposit Notifications" />
              <span>
                <span className="block text-[14px] font-semibold">Deposit Notifications</span>
                <span className="block text-[12px] text-adm-ink/60">Send notifications for deposit status changes</span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <Switch checked={wdOn} onCheckedChange={setWdOn} aria-label="Withdrawal Notifications" />
              <span>
                <span className="block text-[14px] font-semibold">Withdrawal Notifications</span>
                <span className="block text-[12px] text-adm-ink/60">Send notifications for withdrawal status changes</span>
              </span>
            </label>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-adm-border p-4">
          <h4 className="flex items-center gap-2 text-[15px] font-semibold text-adm-blue">
            <Clock className="h-4 w-4" /> Recent Transactions
          </h4>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {(["deposit", "withdrawal"] as const).map((k) => {
              const list = k === "deposit" ? overview?.recentDeposits ?? [] : overview?.recentWithdrawals ?? [];
              return (
                <div key={k}>
                  <p className={`text-[13px] font-semibold ${k === "deposit" ? "text-adm-green" : "text-adm-blue"}`}>
                    {k === "deposit" ? "Recent Deposits" : "Recent Withdrawals"}
                  </p>
                  <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-adm-border">
                    <table className="w-full">
                      <thead className="sticky top-0 bg-adm-red-dark">
                        <tr>
                          <th className={th}>Order No</th>
                          <th className={th}>User ID</th>
                          <th className={th}>Amount</th>
                          <th className={th}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {list.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-6 text-center text-[13px] text-adm-ink/60">
                              Nothing here
                            </td>
                          </tr>
                        ) : null}
                        {list.map((r) => (
                          <tr key={r.order_sn} className="border-t border-adm-border">
                            <td className={td} title={r.order_sn}>{short(r.order_sn)}</td>
                            <td className={td}>{r.uid}</td>
                            <td className={td}>{money(r.amount)}</td>
                            <td className={td}><Pill status={r.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={test}
            disabled={busy !== ""}
            className="inline-flex items-center gap-2 rounded-lg border border-adm-blue px-4 py-2.5 text-[14px] font-bold text-adm-blue disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {busy === "test" ? "Sending…" : "Send Test Message"}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy !== ""}
            className="inline-flex items-center gap-2 rounded-lg bg-adm-blue px-4 py-2.5 text-[14px] font-bold disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {busy === "save" ? "Saving…" : "Save Settings & Process"}
          </button>
        </div>
      </section>

      <section className={box}>
        <h3 className="flex items-center gap-2 text-[16px] font-semibold">
          <HistoryIcon className="h-4 w-4" /> Notification History
        </h3>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-adm-ink/70">
            Showing {logs.total ? (page - 1) * 50 + 1 : 0} to {Math.min(page * 50, logs.total)} of {logs.total} entries
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="rounded-lg bg-adm-red-dark px-3 py-1.5 text-[13px] font-bold disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-[13px] font-bold">
              {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
              className="rounded-lg bg-adm-red-dark px-3 py-1.5 text-[13px] font-bold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto rounded-lg border border-adm-border">
          <table className="w-full min-w-[900px]">
            <thead className="bg-adm-ink">
              <tr>
                {["#", "Type", "Order No", "User ID", "Amount", "Withdraw Type", "Notification", "Status", "Date"].map((h) => (
                  <th key={h} className={`${th} text-adm-panel`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-[13px] text-adm-ink/60">
                    No notifications sent yet
                  </td>
                </tr>
              ) : null}
              {logs.rows.map((r, i) => (
                <tr key={r.id} className="border-t border-adm-border">
                  <td className={td}>{(page - 1) * 50 + i + 1}</td>
                  <td className={td}>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-bold ${r.kind === "deposit" ? "bg-adm-green" : "bg-adm-blue"}`}>
                      {r.kind === "deposit" ? "Deposit" : "Withdrawal"}
                    </span>
                  </td>
                  <td className={td}>{r.order_sn}</td>
                  <td className={td}>{r.uid || "—"}</td>
                  <td className={td}>{money(r.amount)}</td>
                  <td className={td}>{r.withdraw_type || "N/A"}</td>
                  <td className={td} title={r.error || undefined}><Pill status={r.status === "failed" ? "sendfail" : r.status} /></td>
                  <td className={td}><Pill status={r.event} /></td>
                  <td className={td}>{fmt(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SetupGuide() {
  const [open, setOpen] = useState(false);
  const domain = typeof window !== "undefined" ? window.location.origin : "https://yourdomain.com";
  const cmd = `curl -s -X POST -H "Authorization: Bearer YOUR_SECRET" ${domain}/api/public/finance-bot/process > /dev/null 2>&1`;
  const steps: { t: string; d: string[] }[] = [
    { t: "1. Create Telegram Bot", d: ["Open @BotFather on Telegram → type /newbot → enter name.", "Paste the Bot Token provided by BotFather into the Bot Token box below."] },
    { t: "2. Get Chat ID", d: ["Create a group, add the bot as Admin, and send any message to the group.", "Add @RawDataBot to the group to get Chat ID (starts with -100… for groups).", "Enter Chat ID, enable Deposit / Withdrawal, and click Save."] },
    { t: "3. Add Secret in cPanel", d: ["cPanel → Setup Node.js App → Your App → Environment variables.", "Name: LOVABLE_CRON_SECRET, Value: Your own long password → Save → Restart."] },
    { t: "4. Set up cPanel Cron Job", d: ["cPanel → Cron Jobs → Common Settings: Once Per Minute (* * * * *)।", "Enter the line below in the Command box, replace YOUR_SECRET with the step 3 password → Add New Cron Job."] },
    { t: "5. Test", d: ["Process Now click, or in cPanel Terminal run the command (without the last > /dev/null 2>&1 run without)।", '{"ok":true…} = ok · Unauthorized = Password mismatch · Server configuration error = Secret Add/Restart failed।'] },
  ];
  return (
    <section className="rounded-xl border border-adm-border p-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
        <h3 className="text-[16px] font-semibold">Setup Guide (cPanel + Telegram)</h3>
        <span className="text-[13px] text-adm-blue">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <div className="mt-3 space-y-3 text-[14px]">
          {steps.map((s) => (
            <div key={s.t}>
              <p className="font-semibold">{s.t}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-adm-ink/80">
                {s.d.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="font-semibold">Cron Command</p>
            <div className="mt-1 flex items-start gap-2">
              <code className="flex-1 break-all rounded-lg border border-adm-border p-2 text-[12px]">{cmd}</code>
              <button type="button" onClick={() => void navigator.clipboard.writeText(cmd)} className="rounded-lg bg-adm-blue px-3 py-2 text-[13px] font-bold">
                Copy
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const p = (n: number) => String(n).padStart(2, "0");

const report = (r: { sent: number; failed: number }) => {
    if (r.failed) toast.error(`${r.sent} sent, ${r.failed} failed`);
    else toast.success(r.sent ? `${r.sent} notifications sent` : "Nothing new to send");
  };
