import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, Eye, EyeOff, MessageCircle, NotepadText, Plus, RefreshCw } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import bkashLogo from "@/assets/v81-restored-bkash-logo.png.asset.json";
import nagadLogo from "@/assets/v81-restored-nagad-logo.png.asset.json";
import {
  generateOrderNumber,
  getPhone,
  getWithdrawals,


  getBalance,
  refreshBalanceFromDb,
  getWallet,
  getWalletAt,
  getCurrentAccount,
  isDemoAccount,
  isTestAccount,
  purgeWithdrawalsBefore,
  verifyPassword,
} from "@/lib/user-data";
import { getBlockSettings } from "@/lib/site.functions";
import { syncMyWallets } from "@/lib/wallet-sync";
import { saveMyWallet } from "@/lib/wallets.functions";
import { getWithdrawalBlock } from "@/lib/accounts.functions";
import {
  backfillMyWithdrawals,
  createWithdrawalRequest,
  getMyWithdrawalReset,
} from "@/lib/withdrawals.functions";
import { getWithdrawMethods, type WithdrawMethodKey, type WithdrawMethods } from "@/lib/withdraw-methods.functions";
import { TurnoverSummary } from "@/components/home/TurnoverSummary";
import { confirmPendingWithdrawal, withdrawalSubmissionError } from "@/lib/withdrawal-submission";




export const Route = createFileRoute("/withdrawal")({
  component: WithdrawalPage,
  head: () => ({
    meta: [
      { title: "Withdrawal — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world Withdrawal — bKash বা নগদ ই-ওয়ালেটে টাকা উত্তোলন করুন নিরাপদে।",
      },
      { property: "og:title", content: "Withdrawal — raxclub1.world" },
      { property: "og:description", content: "bKash বা নগদে টাকা উত্তোলন করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const USDT_LOGO = "https://images.3332395.com/mcs-images/bank_type/USDT/786_CN_1.png";
const tabs: { id: WithdrawMethodKey; label: string; logo: string; channel: string; usdt: boolean }[] = [
  { id: "nagad", label: "Nagad", logo: nagadLogo.url, channel: "নগদ", usdt: false },
  { id: "bkash", label: "bKash", logo: bkashLogo.url, channel: "bKash", usdt: false },
  { id: "easypaisa", label: "Easypaisa", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_202509012304262tyr.png", channel: "Easypaisa", usdt: false },
  { id: "jazzcash", label: "JazzCash", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_20250901230417jrcm.png", channel: "JazzCash", usdt: false },
  { id: "trc20", label: "USDT-TRC20", logo: USDT_LOGO, channel: "USDT-TRC20", usdt: true },
  { id: "bep20", label: "USDT-BEP20", logo: USDT_LOGO, channel: "USDT-BEP20", usdt: true },
];
const isBd = (t: string) => t === "bkash" || t === "nagad";
const ADDR_RE: Partial<Record<WithdrawMethodKey, RegExp>> = {
  easypaisa: /^\d{10,13}$/,
  jazzcash: /^\d{10,13}$/,
  trc20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  bep20: /^0x[0-9a-fA-F]{40}$/,
};

function WithdrawalPage() {
  const navigate = useNavigate();
  const submitRequest = useServerFn(createWithdrawalRequest);
  const submission = useMutation({ mutationFn: (input: Parameters<typeof submitRequest>[0]) => confirmPendingWithdrawal(() => submitRequest(input)) });
  const [tab, setTab] = useState<WithdrawMethodKey>("nagad");
  const [enabled, setEnabled] = useState<WithdrawMethods | null>(null);
  const visibleTabs = tabs.filter((t) => (enabled ? enabled[t.id] : isBd(t.id)));
  const cur = tabs.find((t) => t.id === tab)!;
  const [wallet, setWalletNumber] = useState("");
  const [walletTime, setWalletTime] = useState("");
  const [walletName, setWalletName] = useState("");
  const [amount, setAmount] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [spin, setSpin] = useState(false);
  const [balance, setBalance] = useState(0);
  const [blocked, setBlocked] = useState("");
  const [autoBlock, setAutoBlock] = useState({
    blockEnabled: false,
    blockAmount: 0,
    blockMessage: "",
  });
  const [uidBlock, setUidBlock] = useState<{ blocked: boolean; message: string }>({
    blocked: false,
    message: "",
  });

  useEffect(() => {
    void getWithdrawMethods()
      .then((m) => {
        setEnabled(m);
        setTab((t) => (m[t] ? t : (tabs.find((x) => m[x.id])?.id ?? t)));
      })
      .catch(() => undefined);
  }, []);

  const [walletSync, setWalletSync] = useState(0);
  useEffect(() => {
    void syncMyWallets().then((c) => c && setWalletSync((n) => n + 1));
  }, []);

  useEffect(() => {
    setWalletName(localStorage.getItem(`wd-name-${getPhone()}-${tab}`) ?? "");
    if (!isBd(tab)) {
      setWalletNumber(localStorage.getItem(`wd-addr-${getPhone()}-${tab}`) ?? "");
      setWalletTime("");
      return;
    }
    const m = tab;
    setWalletNumber(getWallet(m));
    const at = getWalletAt(m);
    setWalletTime(
      at ? new Date(at).toLocaleString("sv-SE").slice(0, 19).replace("T", " ") : "",
    );
  }, [tab, walletSync]);

  useEffect(() => {
    setBalance(getBalance());
    void refreshBalanceFromDb().then((v) => {
      if (v !== null) setBalance(v);
    });
    const loadBlocks = () => {
      void getBlockSettings()
        .then((s) => setAutoBlock(s))
        .catch(() => undefined);
      const p = getPhone();
      if (p) {
        void getWithdrawalBlock({ data: { phone: p } })
          .then((r) => setUidBlock({ blocked: r.blocked, message: r.message }))
          .catch(() => undefined);
      }
    };
    loadBlocks();
    const blockTimer = window.setInterval(loadBlocks, 3000);
    const onFocus = () => loadBlocks();
    window.addEventListener("focus", onFocus);
    const cleanup = () => {
      window.clearInterval(blockTimer);
      window.removeEventListener("focus", onFocus);
    };


    // Push withdrawal history that only lived in this browser to the server so
    // pending requests show up in the admin panel.
    const phone = getPhone();
    if (phone) {
      void getWithdrawalBlock({ data: { phone } })
        .then((r) => setUidBlock({ blocked: r.blocked, message: r.message }))
        .catch(() => undefined);
      // Admin resets clear the server rows, so honour the cut-off before pushing
      // local history back up (otherwise a reset instantly re-appears).
      void getMyWithdrawalReset({ data: { phone } })
        .catch(() => ({ reset_at: null }))
        .then(({ reset_at }) => {
          if (reset_at) purgeWithdrawalsBefore(phone, reset_at);
          const cut = reset_at ? new Date(reset_at).getTime() : 0;
          const rows = getWithdrawals()
            .filter((r) => r.order && new Date(r.createdAt).getTime() > cut)
            .slice(0, 200)
            .map((r) => ({
              order: parseMigrationValue0(r.order),
              phone: r.phone || phone,
              wallet: "",
              channel: r.channel,
              amount: r.amount ?? 0,
              status: r.status,
              createdAt: r.createdAt,
            }));
          if (rows.length) void backfillMyWithdrawals({ data: { rows } }).catch(() => undefined);
        });
    }
    return cleanup;
  }, []);



  const addrOk = isBd(tab) || Boolean(ADDR_RE[tab]?.test(wallet.trim()));
  const methodOn = enabled ? enabled[tab] : isBd(tab);
  const canSubmit = !submission.isPending && methodOn && addrOk && Boolean(wallet) && Number(amount) >= 100 && password.length > 0;

  /** Stores the player's address on this device AND on the server so admins can see/modify it. */
  const saveUsdtAddress = (notify = false) => {
    const addr = wallet.trim();
    if (isBd(tab) || !ADDR_RE[tab]?.test(addr)) {
      if (notify) toast.error("সঠিক ঠিকানা দিন");
      return;
    }
    localStorage.setItem(`wd-addr-${getPhone()}-${tab}`, addr);
    const acc = getCurrentAccount();
    if (acc)
      void saveMyWallet({
        data: { phone: acc.phone, password: acc.password || "", method: tab, name: walletName || "", number: addr },
      })
        .then(() => notify && toast.success("ঠিকানা সেভ হয়েছে"))
        .catch(() => notify && toast.error("সেভ হয়নি, আবার চেষ্টা করুন"));
  };

  const refresh = () => {
    setSpin(true);
    void refreshBalanceFromDb().then((v) => {
      setBalance(v !== null ? v : getBalance());
    });
    window.setTimeout(() => setSpin(false), 700);
    toast.success("ব্যালেন্স আপডেট হয়েছে");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // ব্লক সেটিং সবসময় সার্ভার থেকে টাটকা নিয়ে যাচাই — অন থাকলে চার্জ পেজেও যাবে না।
    const phone = getPhone();
    const [fresh, freshUid] = await Promise.all([
      getBlockSettings().catch(() => autoBlock),
      phone
        ? getWithdrawalBlock({ data: { phone } }).catch(() => uidBlock)
        : Promise.resolve(uidBlock),
    ]);
    setAutoBlock(fresh);
    setUidBlock({ blocked: freshUid.blocked, message: freshUid.message });

    if (freshUid.blocked) {
      setBlocked(freshUid.message || fresh.blockMessage);
      return;
    }
    if (
      fresh.blockEnabled &&
      (balance > fresh.blockAmount || Number(amount) > fresh.blockAmount)
    ) {
      setBlocked(fresh.blockMessage);
      return;
    }
    if (!verifyPassword()) {
      toast.error("পাসওয়ার্ড ভুল");
      return;
    }

    if (Number(amount) > balance) {
      toast.custom(
        () => (
          <div className="w-full rounded-xl bg-dep-red px-4 py-3 text-dep-card shadow-lg">
            <p className="text-[16px] font-bold">আপনার পর্যাপ্ত ব্যালেন্স নেই</p>
            <p className="text-[14px]">You don&apos;t have sufficient balance</p>
          </div>
        ),
        { position: "top-center" },
      );
      return;
    }
    const skipCharge = isDemoAccount() || isTestAccount();
    if (!isBd(tab)) saveUsdtAddress();
    // TEST/DEMO অন থাকলে চার্জ ছাড়াই সারাংশ পেজে যাবে, নাহলে চার্জ পেজ (২০০০+)।
    if (skipCharge && isBd(tab)) {
      navigate({
        to: "/withdrawal-charge",
        search: { channel: tab, amount: Number(amount), free: 1 },
      }).catch(() => undefined);
      return;
    }
    if (balance > 2000 && isBd(tab)) {
      navigate({
        to: "/withdrawal-charge",
        search: { channel: tab, amount: Number(amount) },
      }).catch(() => undefined);
      return;
    }

    const channel = cur.channel;
    const order = generateOrderNumber();
    try {
    await submission.mutateAsync({
      data: {
        order,
        phone: getPhone(),
        wallet: walletName ? `${wallet.trim()} | ${walletName}`.slice(0, 80) : wallet.trim(),
        channel,
        amount: Number(amount),
        status: "pending",
      },
    });
    toast.success("উত্তোলন রিকোয়েস্ট জমা হয়েছে");
    setAmount("");
    setPassword("");
    navigate({ to: "/withdrawal-record" }).catch(() => undefined);
    } catch (error) {
      toast.error(withdrawalSubmissionError(error));
    }
  };


  return (
    <div className="withdrawal-reference min-h-screen pb-6 text-dep-text">
      <header className="withdrawal-reference-header flex items-center gap-2 px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-withdrawal-header active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-withdrawal-header">উত্তোলন</h1>
        <button
          type="button"
          aria-label="Withdrawal Record"
          onClick={() => navigate({ to: "/withdrawal-record" })}
          className="text-withdrawal-header active:scale-90"
        >
          <NotepadText className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label="সাপোর্ট"
          onClick={() => navigate({ to: "/support" })}
          className="text-withdrawal-header active:scale-90"
        >
          <MessageCircle className="h-5 w-5" />
        </button>

      </header>

      <form onSubmit={submit} className="mx-auto w-full max-w-md">
        <TurnoverSummary />
        <div className="flex items-center overflow-x-auto border-b border-dep-border bg-dep-card [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {visibleTabs.length === 0 ? (
            <p className="flex-1 py-3 text-center text-[14px] text-dep-muted">No withdrawal method available</p>
          ) : null}
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className="withdrawal-reference-tab relative flex min-w-max shrink-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-4 py-3 text-[14px] font-semibold"
            >
              <img src={t.logo} alt="" aria-hidden="true" className="h-5 w-5 shrink-0 object-contain" />
              {t.label}
              {tab === t.id ? (
                <span className="absolute bottom-0 left-1/2 h-[3px] w-14 -translate-x-1/2 rounded-full bg-dep-red" />
              ) : null}
            </button>
          ))}
        </div>

        {cur.usdt ? (
          <section className="bg-dep-card px-4 pb-6 pt-3">
            <p className="text-[14px]">{cur.usdt ? `${cur.label} wallet address` : `${cur.label} account number`}</p>
            <input
              value={wallet}
              onChange={(e) => setWalletNumber(cur.usdt ? e.target.value.trim() : e.target.value.replace(/[^\d]/g, ""))}
              inputMode={cur.usdt ? "text" : "numeric"}
              placeholder={tab === "trc20" ? "T..." : tab === "bep20" ? "0x..." : "03XXXXXXXXX"}
              className="mt-2 w-full rounded-xl border border-dep-border bg-dep-card px-4 py-3.5 text-[15px] outline-none placeholder:text-dep-muted"
            />
            {wallet && !addrOk ? (
              <p className="mt-1 text-[13px] text-dep-red">
                {tab === "trc20" ? "T দিয়ে শুরু, ৩৪ অক্ষর" : tab === "bep20" ? "0x দিয়ে শুরু, ৪২ অক্ষর" : "১০–১৩ সংখ্যার নম্বর"}
              </p>
            ) : null}
            <button
              type="button"
              disabled={!addrOk || !wallet}
              onClick={() => saveUsdtAddress(true)}
              className="mt-3 w-full rounded-xl bg-dep-red py-3 text-[15px] font-bold text-dep-card disabled:opacity-40"
            >
              Save Address
            </button>
          </section>
        ) : (
        <section className="relative bg-dep-card px-4 pb-6 pt-3">
          <p className="text-[14px]">Bound E wallet ({wallet ? 1 : 0}/5)</p>

          {wallet ? (
            <div className="mt-3 rounded-2xl bg-gradient-to-r from-[oklch(0.65_0.17_290)] to-[oklch(0.78_0.11_205)] p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/25 text-[13px] font-bold text-white">
                    EC
                  </span>
                  <span className="text-[19px] font-semibold text-white">
                    {cur.label === "নগদ" ? "Nagad" : cur.label}
                  </span>
                </div>
              </div>
              <p className="mt-4 text-[24px] font-bold tracking-wide text-white">
                {`*******${wallet.slice(-4)}`}
              </p>
              {walletName ? <p className="mt-1 text-[15px] font-semibold text-white">{walletName}</p> : null}
              <p className="mt-1 text-[14px] text-white/90">{walletTime}</p>
            </div>
          ) : (
            <div className="grid place-items-center py-8">
              <span className="h-24 w-36 rounded-xl bg-[oklch(0.94_0.004_250)]" />
              <p className="mt-4 text-[15px] text-dep-muted">No E-Wallet linked yet</p>
            </div>
          )}


          <button
            type="button"
            aria-label="Link Withdrawal Account"
            onClick={() => navigate({ to: "/link-withdrawal", search: { method: tab } })}
            className="absolute -bottom-7 right-4 grid h-14 w-14 place-items-center rounded-full bg-dep-red text-dep-card shadow-[0_8px_20px_-6px_oklch(0.6_0.21_21)] active:scale-95"
          >
            <Plus className="h-7 w-7" strokeWidth={3} />
          </button>
        </section>
        )}

        <section className={`${cur.usdt ? "mt-4" : "mt-8"} px-4`}>
          <p className="text-[14px] text-dep-muted">
            Withdrawal time: <span className="text-dep-text">24 hours</span>
          </p>
          <p className="text-[14px] text-dep-muted">
            Daily withdrawal 99 (Times), Remaining withdrawal 99 (Times)
          </p>
          <p className="mt-1 text-[15px]">Main Wallet :৳ {balance.toFixed(2)}</p>
          <p className="text-[15px]">Available Amount : ৳ {balance.toFixed(2)}</p>

          <div className="mt-3 grid place-items-center">
            <button
              type="button"
              onClick={refresh}
              className="flex items-center gap-2 rounded-full bg-[oklch(0.95_0.03_250)] px-5 py-2 text-[15px] font-bold text-[oklch(0.6_0.19_255)] active:scale-95"
            >
              <RefreshCw className={`h-4 w-4 ${spin ? "animate-spin" : ""}`} />
              Refresh Balance
            </button>
          </div>

          <p className="mt-5 text-[15px]">Withdrawal Amount:</p>
          <label className="mt-2 flex items-center gap-3 rounded-xl border border-dep-border bg-dep-card px-4 py-3.5">
            <span className="text-[15px]">Amount</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              placeholder="100 ~ 50,000"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-dep-muted"
            />
          </label>

          <label className="mt-3 flex items-center gap-3 rounded-xl border border-dep-border bg-dep-card px-4 py-3.5">
            <span className="w-24 shrink-0 text-[15px] leading-tight">Account Password</span>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={show ? "text" : "password"}
              placeholder="Account Password"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-dep-muted"
            />
            <button
              type="button"
              aria-label={show ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"}
              onClick={() => setShow((s) => !s)}
              className="shrink-0 text-dep-muted active:scale-90"
            >
              {show ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
            </button>
          </label>

          <button
            type="submit"
            disabled={!canSubmit}
            className={`mt-5 w-full rounded-xl py-3.5 text-[16px] font-bold active:scale-95 ${
              canSubmit
                ? "bg-dep-red text-dep-card"
                : "bg-[oklch(0.92_0.006_250)] text-dep-muted"
            }`}
          >
            Submit
          </button>
        </section>
      </form>

      {blocked ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-6">
          <div className="w-full max-w-xs overflow-hidden rounded-2xl border-2 border-dep-red bg-dep-card">
            <p className="bg-dep-red px-4 py-2.5 text-[16px] font-bold text-dep-card">Error</p>
            <p className="px-4 py-5 text-center text-[15px] font-semibold leading-6">{blocked}</p>
            <button
              type="button"
              onClick={() => setBlocked("")}
              className="w-full border-t border-dep-border py-3 text-[16px] font-bold text-dep-red active:scale-95"
            >
              OK
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function parseMigrationValue0(input: unknown): string {
  
  if (!migrationScoped37(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped37(value: unknown): value is string { return typeof value === "string"; }
