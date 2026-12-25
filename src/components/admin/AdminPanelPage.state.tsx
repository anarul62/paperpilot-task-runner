import { adminPass } from "@/lib/admin-data";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useRef } from "react";
import { toast } from "@/lib/i18n/toast";
import { type AdminSection } from "@/components/admin/AdminShell";






import { type ManualWithdrawal } from "@/components/admin/AdminDemo";











import { adminLogout, getSettings, type AdminSettings } from "@/lib/admin-data";
import { getBlockSettings } from "@/lib/site.functions";
import { addWithdrawal, generateOrderNumber, getDeposits, getWithdrawals, listAccounts, setDepositStatus, setWithdrawalStatus, resetWithdrawals, applyGlobalReset, updateAccountByPhone, type Account, type MoneyRecord } from "@/lib/user-data";
import { listAppAccounts, patchAppAccount, resetAllBalancesAndRecords } from "@/lib/accounts.functions";
import { getPaySettings, listPayOrders, setPayOrderStatus } from "@/lib/lgpay.functions";
import { createWithdrawalRequest, listAllWithdrawals, setWithdrawalStatusRemote } from "@/lib/withdrawals.functions";





import { adminWhoAmI } from "@/lib/admin-users.functions";
import { sectionAllowed } from "@/lib/admin-permissions";
export function playAlertSound() {
  try {
    const Ctx = window.AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.25].forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.2, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
    window.setTimeout(() => void ctx.close(), 800);
  } catch {
    /* sound is optional */
  }
}

export const isManual = (r: MoneyRecord) => /send\s*money/i.test(r.channel || "");
export function useAdminPanelPageState() {
const navigate = useNavigate();
const [section, setSection] = useState<AdminSection>("dashboard");
const [me, setMe] = useState<{ owner: boolean; username: string; permissions: string[] } | null>(null);
useEffect(() => {
    adminWhoAmI({ data: { credential: adminPass() } })
      .then((r) => {
        setMe(r);
        if (!sectionAllowed("dashboard", r.permissions)) {
          const first = (["deposits", "withdrawals", "users", "payment", "rewards", "games", "website", "adminPassword"] as AdminSection[]).find((x) => sectionAllowed(x, r.permissions));
          if (first) setSection(first);
        }
      })
      .catch(() => {
        adminLogout();
        window.location.reload();
      });
  }, []);
const can = (s: AdminSection) => (me ? sectionAllowed(s, me.permissions) || (s === "adminPassword") : false);
const [users, setUsers] = useState<Account[]>([]);
const [deposits, setDeposits] = useState<MoneyRecord[]>([]);
const [withdrawals, setWithdrawals] = useState<MoneyRecord[]>([]);
const [settings, setSettings] = useState<AdminSettings>(getSettings());
const reqSeq = useRef(0);
const [resetting, setResetting] = useState(false);
const resetAll = async (adminPassword: string) => {
    setResetting(true);
    try {
      const res = await resetAllBalancesAndRecords({
        data: { password: adminPass(), adminPassword },
      });
      applyGlobalReset(res.resetAt);
      resetWithdrawals();
      setDeposits([]);
      setWithdrawals([]);
      setUsers((prev) => prev.map((u) => ({ ...u, balance: 0 })));
      toast.success("All balances and history reset");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed");
    }
    setResetting(false);
  };
const reload = () => {
    // Without a live admin session every admin call would fail with "Unauthorized".
    if (!adminPass()) return;
    const local = listAccounts();
    const localDeposits = getDeposits();
    const localWithdrawals = getWithdrawals();
    const seq = (reqSeq.current += 1);

    // Seed from local only on the first pass so polling never blanks the list.
    setUsers((prev) => (prev.length ? prev : local));
    setDeposits((prev) => (prev.length ? prev : localDeposits));
    setWithdrawals((prev) => (prev.length ? prev : localWithdrawals));

    // Deposit orders (manual send-money + gateway) live in the database.
    void Promise.all([
      listPayOrders({ data: { password: adminPass() } }),
      getPaySettings({ data: { password: adminPass() } }),
    ])
      .then(([orders, pay]) => {
        if (seq !== reqSeq.current) return;
        const byOrder = new Map(localDeposits.map((r) => [r.order ?? r.id, r]));
        for (const o of orders) {
          const label = (o.method_label || o.trade_type || "").toLowerCase();
          const isNagad = label.includes("nagad") || label.includes("cash");
          byOrder.set(o.order_sn, {
            id: o.order_sn,
            channel: o.method_label || o.trade_type || "bKash",
            amount: o.amount ?? 0,
            createdAt: o.created_at,
            status:
              o.status === "paid" ? "success" : o.status === "failed" ? "failed" : "pending",
            order: o.order_sn,
            type: "E-wallet",
            phone: o.phone,
            trxId: o.trx_id ?? "",
            wallet:
              o.pay_wallet || (isNagad ? pay.manual_nagad_number : pay.manual_bkash_number),
            clientUid: o.client_uid || "",
            approvedBy: o.approved_by ?? "",
            remote: true,
          });
        }
        setDeposits(
          [...byOrder.values()].toSorted(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
      })
      .catch(() => setDeposits((prev) => (prev.length ? prev : localDeposits)));
    void getBlockSettings()
      .then((s) => setSettings((prev) => ({ ...prev, ...s })))
      .catch(() => undefined);

    // Withdrawal requests live in the database so requests made on any device show up here.
    listAllWithdrawals({ data: { password: adminPass() } })
      .then((rows) => {
        if (seq !== reqSeq.current) return;
        const byOrder = new Map(localWithdrawals.map((r) => [r.order ?? r.id, r]));
        for (const r of rows) {
          byOrder.set(r.order_sn, {
            id: r.order_sn,
            channel: r.channel,
            amount: r.amount ?? 0,
            createdAt: r.created_at,
            status:
              r.status === "success" ? "success" : r.status === "failed" ? "failed" : "pending",
            order: r.order_sn,
            type: "E-wallet",
            phone: r.phone,
            wallet: r.wallet ?? "",
            remote: true,
          });
        }
        setWithdrawals(
          [...byOrder.values()].toSorted(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
      })
      .catch(() => setWithdrawals((prev) => (prev.length ? prev : localWithdrawals)));

    listAppAccounts({ data: { password: adminPass() } })
      .then((rows) => {
        const byPhone = new Map(local.map((u) => [u.phone, u]));
        for (const r of rows) {
          const existing = byPhone.get(r.phone);
          byPhone.set(r.phone, {
            uid: r.uid || existing?.uid || "",
            phone: r.phone,
            password: existing?.password || r.password || "",
            nickname: r.nickname || existing?.nickname || "",
            avatar: existing?.avatar ?? "",
            joined: r.joined || existing?.joined || "",
            balance: r.balance ?? existing?.balance ?? 0,
            demo: r.demo ?? existing?.demo,
            test: r.test_account ?? existing?.test,
            wallet: r.wallet || existing?.wallet || "",
            manualBlocked: r.manual_deposit_blocked ?? existing?.manualBlocked,
            cashoutCharge:
              r.cashout_charge === null || r.cashout_charge === undefined
                ? null
                : r.cashout_charge,
          });
        }
        setUsers([...byPhone.values()]);
      })
      .catch(() => setUsers((prev) => (prev.length ? prev : local)));
  };
useEffect(() => {
    reload();
    const timer = window.setInterval(reload, 3000);
    const onFocus = () => reload();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [navigate]);
const manualDeposits = useMemo(() => deposits.filter(isManual), [deposits]);
const gatewayDeposits = useMemo(() => deposits.filter((r) => !isManual(r)), [deposits]);
const uidByPhone = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) if (u.phone && u.uid) map[u.phone] = u.uid;
    return map;
  }, [users]);
const credit = (phone: string | undefined, delta: number) => {
    if (!phone) return;
    const local = listAccounts().find((u) => u.phone === phone);
    const remote = users.find((u) => u.phone === phone)?.balance;
    const current = remote ?? local?.balance ?? 0;
    const next = Math.max(0, current + delta);
    if (local) updateAccountByPhone(phone, { balance: next });
    void patchAppAccount({ data: { password: adminPass(), phone, balance: next } }).catch(
      () => undefined,
    );
  };
const approve = (kind: "deposit" | "withdrawal") => (rec: MoneyRecord, approvedBy = "") => {
    if (kind === "deposit") {
      // Gateway/remote orders are credited on the server by setPayOrderStatus.
      if (!(rec.remote && rec.order)) credit(rec.phone, rec.amount);
      setDepositStatus(rec.id, "success");
      setDeposits((prev) =>
        prev.map((d) => (d.id === rec.id ? { ...d, status: "success", approvedBy } : d)),
      );
      if (rec.remote && rec.order) {
        void setPayOrderStatus({
          data: { password: adminPass(), orderSn: rec.order, status: "paid", approvedBy },
        })
          .then((r) => {
            if (!r.credited) toast.error("Wallet credit failed — account not found");
          })
          .catch(() => toast.error("Wallet credit failed"));
      }
    } else {
      // The amount was already deducted when the user submitted the request.
      setWithdrawalStatus(rec.id, "success");
      if (rec.order) {
        void setWithdrawalStatusRemote({
          data: { password: adminPass(), order: rec.order, status: "success" },
        }).catch(() => undefined);
      }
    }
    toast.success("Approved");
    reload();
  };
const reject = (kind: "deposit" | "withdrawal") => (rec: MoneyRecord, remark = "") => {
    if (kind === "deposit") {
      setDepositStatus(rec.id, "failed");
      if (rec.remote && rec.order) {
        void setPayOrderStatus({
          data: { password: adminPass(), orderSn: rec.order, status: "failed" },
        }).catch(() => undefined);
      }
    } else {
      setWithdrawalStatus(rec.id, "failed");
      credit(rec.phone, rec.amount); // refund a rejected withdrawal
      if (rec.order) {
        void setWithdrawalStatusRemote({
          data: { password: adminPass(), order: rec.order, status: "failed", remark },
        }).catch(() => undefined);
      }
    }
    toast.success("Rejected");
    reload();
  };
const manual = (rec: ManualWithdrawal) => {
    const order = generateOrderNumber();
    addWithdrawal({
      phone: rec.phone,
      channel: rec.channel,
      amount: rec.amount,
      status: rec.status,
      type: "E-wallet",
      order,
      createdAt: rec.createdAt,
    });
    void createWithdrawalRequest({
      data: {
        order,
        phone: rec.phone,
        channel: rec.channel,
        amount: rec.amount,
        status: rec.status,
      },
    }).catch(() => undefined);
    toast.success("Added to withdrawal history");
    reload();
  };
const mountedAt = useRef(0);
useEffect(() => { mountedAt.current = Date.now(); }, []);
const seenWithdrawals = useRef<Set<string>>(new Set());
useEffect(() => {
    for (const w of withdrawals) {
      if (w.status !== "pending" || seenWithdrawals.current.has(w.id)) continue;
      seenWithdrawals.current.add(w.id);
      const created = Date.parse(w.createdAt);
      if (!Number.isFinite(created) || created < mountedAt.current - 60_000) continue;
      const who = w.clientUid || w.phone || "";
      const text = `৳${w.amount.toFixed(2)} • ${w.channel}${who ? ` • UID ${who}` : ""}`;
      toast.warning("New Withdrawal Request", {
        description: text,
        duration: 15000,
        action: {
          label: "View",
          onClick: () => setSection(/usdt|trc|bep/i.test(w.channel || "") ? "usdtWithdrawals" : "withdrawals"),
        },
      });
      playAlertSound();
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
        try {
          const notification = new Notification("New Withdrawal Request", { body: text });
          notification.addEventListener("click", () => window.focus());
        } catch {
          /* some mobile browsers block page notifications */
        }
      }
    }
  }, [withdrawals]);
const pendingWithdrawals = withdrawals.filter((w) => w.status === "pending").length;
return { section, setSection, me, can, users, deposits, withdrawals, settings, setSettings, resetting, resetAll, reload, manualDeposits, gatewayDeposits, uidByPhone, credit, approve, reject, manual, pendingWithdrawals };
}
