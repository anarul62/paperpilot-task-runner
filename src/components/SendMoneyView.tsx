import { useEffect, useRef, useState } from "react";
import { logSendMoneyEvent, logSendMoneyOpen } from "@/lib/send-money-log.functions";
import { ChevronLeft, X } from "lucide-react";
import copyIcon from "@/assets/v81-restored-copy-icon.png.asset.json";
import { toast } from "@/lib/i18n/toast";
import { addDeposit, getPhone, getUid } from "@/lib/user-data";
import { createManualDeposit, getGatewayStatus } from "@/lib/lgpay.functions";
import bkashRing from "@/assets/v81-restored-bkash-circle-v2.png.asset.json";
import nagadRing from "@/assets/v81-restored-nagad-circle-v2.png.asset.json";
import smBkashIcon from "@/assets/v81-restored-sm-bkash-icon.jpg.asset.json";
import smNagadIcon from "@/assets/v81-restored-sm-nagad-icon.jpg.asset.json";
import bkashCashoutCross from "@/assets/v81-restored-cashout-cross.png.asset.json";
import nagadCashoutCross from "@/assets/v81-restored-nagad-cashout-disable.jpg.asset.json";
import bkashTrxSteps from "@/assets/v81-restored-bkash-trx-steps.jpg.asset.json";
import nagadTrxSteps from "@/assets/v81-restored-nagad-trx-steps.png.asset.json";
import linkExpired from "@/assets/v81-restored-link-expired.webp.asset.json";

export type MethodKey = "bkash" | "nagad";

/** Send-money link lifetime: 8 minutes, then the page expires automatically. */
const LIFETIME_MS = 8 * 60 * 1000;

/**
 * Rotating wallet number (Random ON): numbers come out in a random order, never
 * in a fixed sequence.
 */
function pickWallet(
  method: MethodKey,
  s: {
    manualNumbers: Record<string, string>;
    manualRandom?: Record<string, boolean>;
    manualPools?: Record<string, string[]>;
  },
) {
  const pool = (s.manualPools?.[method] ?? []).filter((n) => n && n.trim() !== "");
  if (!s.manualRandom?.[method] || pool.length === 0) return s.manualNumbers[method] ?? "";
  if (pool.length === 1) return pool[0] ?? "";

  const bagKey = `sm_wallet_bag_${method}`;
  const lastKey = `sm_wallet_last_${method}`;

  
  

  

  const last = read(lastKey) ?? "";
  let bag: string[] = [];
  try {
    const raw = read(bagKey);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (Array.isArray(parsed)) bag = parsed.filter((n): n is string => pool.includes(parseMigrationValue5(n)));
  } catch {
    bag = [];
  }

  if (bag.length === 0) {
    bag = shuffle(pool);
    if (bag.length > 1 && bag[0] === last) {
      const swapAt = 1 + Math.floor(Math.random() * (bag.length - 1));
      [bag[0], bag[swapAt]] = [parseMigrationValue6(bag[swapAt]), bag[0]];
    }
  }

  const idx = Math.floor(Math.random() * bag.length);
  const chosen = bag[idx] ?? pool[0] ?? "";
  bag.splice(idx, 1);
  write(bagKey, JSON.stringify(bag));
  write(lastKey, chosen);
  return chosen;
}

const CONF = {
  bkash: {
    name: "BKASH",
    logo: bkashRing.url,
    sm: smBkashIcon.url,
    cashoutCross: bkashCashoutCross.url,
    bar: "bg-[#BB2A94]",
    guide: bkashTrxSteps.url,
  },
  nagad: {
    name: "NAGAD",
    logo: nagadRing.url,
    sm: smNagadIcon.url,
    cashoutCross: nagadCashoutCross.url,
    bar: "bg-[#E15743]",
    guide: nagadTrxSteps.url,
  },
} as const;

const T = {
  BN: {
    notice: "কম বা বেশি সেন্ড মানি করবেন না",
    warnAmount: (a: number) =>
      `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন ( BDT ${a}.00 ),  আপনি ক্রেডিট পেতে সক্ষম হবেন না।`,
    walletNo: "ওয়ালেট নং",
    walletHint: (n: string) => `এই ${n} নাম্বারে শুধুমাত্র সেন্ড মানি গ্রহণ করা হয়`,
    sendMoney: "সেন্ড মানি",
    cashOut: "ক্যাশ আউট",
    provider: "ওয়ালেট প্রদানকারী",
    deposit: "Deposit",
    trxLabel: "সেন্ড মানি TrxID নাম্বারটি লিখুন",
    required: "(প্রয়োজন)",
    howTo: "কিভাবে TrxID পেতে হয় তা দেখতে ক্লিক করুন",
    placeholder: "TrxID অবশ্যই পূরণ করতে হবে!",
    expires: "মেয়াদ শেষঃ",
    confirm: "নিশ্চিত",
    waiting: "অপেক্ষা করুন...",
    cautionTitle: "সতর্কতাঃ",
    cautionRed: "লেনদেন আইডি সঠিকভাবে পূরণ করতে হবে, অন্যথায় স্কোর ব্যর্থ হবে!",
    cautionBody: (n: string) =>
      `অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি ${n} deposit . ওয়ালেট নাম্বারে ক্যাশ আউট করছেন। এই নাম্বারের অন্য কোন ওয়ালেট থেকে ক্যাশ আউট করলে সেই টাকা পাওয়ার কোন সম্ভাবনা নাই`,
    copied: "নাম্বার কপি হয়েছে",
    needTrx: "ট্রানজেকশন আইডি দিন",
    submitted: "ডিপোজিট রিকোয়েস্ট জমা হয়েছে",
    failed: "জমা হয়নি",
    expiredKicker: "পেমেন্ট অনুপলব্ধ",
    expiredTitle: "এই লিংকের মেয়াদ শেষ হয়েছে",
    expiredBody: "অনুগ্রহ করে ফিরে গিয়ে নতুন পেমেন্ট শুরু করুন",
  },
  EN: {
    notice: "Do not send money more or less",
    warnAmount: (a: number) =>
      `If you change the amount ( BDT ${a}.00 ), you will not be able to receive credit.`,
    walletNo: "Wallet No",
    walletHint: (n: string) => `This ${n} number only accepts Send Money`,
    sendMoney: "Send Money",
    cashOut: "Cash Out",
    provider: "Wallet provider",
    deposit: "Deposit",
    trxLabel: "Enter the Send Money TrxID number",
    required: "(required)",
    howTo: "Click to see how to get the TrxID",
    placeholder: "TrxID must be filled in!",
    expires: "Expires:",
    confirm: "Confirm",
    waiting: "Please wait...",
    cautionTitle: "Caution:",
    cautionRed: "The transaction ID must be filled in correctly, otherwise it will fail!",
    cautionBody: (n: string) =>
      `Please make sure you are cashing out to this ${n} deposit wallet number. If you cash out from another wallet to a different number, there is no chance of receiving the funds.`,
    copied: "Number copied",
    needTrx: "Enter the Transaction ID",
    submitted: "Deposit request submitted",
    failed: "Submission failed",
    expiredKicker: "Payment unavailable",
    expiredTitle: "This link has expired",
    expiredBody: "Please go back and start a new payment",
  },
} as const;

export function SendMoneyView({
  method,
  amount,
  charge,
  onBack,
  onDone,
}: {
  method: MethodKey;
  amount: number;
  charge?: boolean;
  onBack: () => void;
  onDone: (target: "/withdrawal" | "/deposit-record") => void;
}) {
  const conf = CONF[method];
  const [wallet, setWallet] = useState("");
  const [trx, setTrx] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<"EN" | "BN">("BN");
  const [guideOpen, setGuideOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [expiresAt] = useState(() => Date.now() + LIFETIME_MS);
  const [expired, setExpired] = useState(false);
  /** Admin log id for this page view (page open + expiry tracking). */
  const [sessionId] = useState(
    () => `sm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
  );

  const t = T[lang];

  useEffect(() => {
    const id = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const tick = () => {
      if (Date.now() >= expiresAt) setExpired(true);
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  // Log the expiry moment once, so the admin panel shows when the link died.
  const loggedExpiry = useRef(false);
  useEffect(() => {
    if (!expired || loggedExpiry.current) return;
    loggedExpiry.current = true;
    void logSendMoneyEvent({ data: { sessionId, event: "expired" } }).catch(() => undefined);
  }, [expired, sessionId]);

  useEffect(() => {
    getGatewayStatus()
      .then((s) => {
        const picked = pickWallet(method, s);
        setWallet(picked);
        void logSendMoneyOpen({
          data: {
            sessionId,
            method,
            amount,
            wallet: picked,
            phone: getPhone(),
            clientUid: getUid(),
          },
        }).catch(() => undefined);
      })
      .catch(() => setWallet(""));
  }, [method, amount, sessionId]);

  const expiryText = new Date(expiresAt).toLocaleString("en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const copy = () => {
    if (!wallet) return;
    void navigator.clipboard?.writeText(wallet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const submit = async () => {
    if (trx.trim().length < 3) {
      toast.error(t.needTrx);
      return;
    }
    setBusy(true);
    try {
      const res = await createManualDeposit({
        data: {
          amount,
          phone: getPhone(),
          method,
          trxId: trx.trim(),
          wallet,
          clientUid: getUid(),
        },
      });
      void logSendMoneyEvent({
        data: { sessionId, event: "submitted", trxId: trx.trim(), wallet },
      }).catch(() => undefined);
      if (charge) {
        onDone("/withdrawal");
        return;
      }
      addDeposit({
        channel: res.label,
        amount,
        status: "pending",
        type: res.label,
        order: res.orderSn,
      });
      toast.success(t.submitted);
      onDone("/deposit-record");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.failed);
    } finally {
      setBusy(false);
    }
  };

  if (expired) {
    return (
      <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-white px-8 text-center">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="fixed left-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 shadow active:scale-95"
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={2.5} />
        </button>
        <img src={linkExpired.url} alt={t.expiredTitle} className="h-40 w-40 object-contain" />
        <p className="mt-4 text-[15px] font-bold text-[oklch(0.6_0.12_55)]">{t.expiredKicker}</p>
        <h1 className="mt-2 text-[26px] font-extrabold leading-tight text-slate-900">
          {t.expiredTitle}
        </h1>
        <p className="mt-3 text-[16px] text-slate-500">{t.expiredBody}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="bg-[oklch(0.36_0.09_162)] px-3 py-2 text-white">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="h-6 w-6 shrink-0" aria-hidden />
            <p className="text-[19px] font-extrabold leading-none">BDT {amount}.00</p>
          </div>
          <p className="flex items-center gap-1.5 text-[14px] font-medium tracking-[0.2em]">
            <span className="rounded bg-white px-1.5 py-0.5 text-[12px] font-extrabold tracking-normal text-[oklch(0.36_0.09_162)]">
              PAY
            </span>
            SERVICE
          </p>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <p className="text-[13px] font-semibold">{t.notice}</p>
          <div className="flex overflow-hidden rounded text-[12px] font-semibold">
            {(["EN", "BN"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-2 py-0.5 ${
                  lang === l
                    ? "bg-[oklch(0.72_0.01_160)] text-white"
                    : "bg-[oklch(0.42_0.08_162)] text-white/80"
                }`}
              >
                {l === "EN" ? "EN" : "ভাষা"}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-md px-3 pb-8 pt-4">
        <p className="text-[15px] font-bold leading-7 text-[oklch(0.58_0.23_25)]">
          {t.warnAmount(amount)}
        </p>

        <p className="mt-2 text-[15px] font-bold">
          {t.walletNo} <span className="text-[oklch(0.55_0.22_300)]">*</span>
        </p>
        <p className="mt-1.5 text-[13px] leading-6 text-slate-800">{t.walletHint(conf.name)}</p>

        <div className="mt-1.5 flex items-center justify-between rounded bg-slate-100 px-3 py-2.5">
          <span className="flex-1 text-center text-[19px] font-bold tracking-wider">
            {wallet || "—"}
          </span>
          <button
            type="button"
            aria-label="copy number"
            onClick={copy}
            className="flex h-9 w-12 items-center justify-center rounded active:scale-95"
          >
            <img src={copyIcon.url} alt="" className="h-6 w-6 object-contain" />
          </button>
        </div>

        <div className="mt-1.5 grid grid-cols-2 items-start">
          <div className="flex flex-col items-center">
            <img
              src={conf.sm}
              alt={t.sendMoney}
              className="animate-sm-throb h-[72px] w-[72px] rounded-2xl object-contain"
            />
            <p className="mt-1 text-[15px] font-extrabold text-[oklch(0.55_0.24_25)]">
              {t.sendMoney}
            </p>
          </div>
          <div className="flex flex-col items-center">
            <img
              src={conf.cashoutCross}
              alt={t.cashOut}
              className="h-[72px] w-[72px] object-contain"
            />
            <p className="mt-1 text-[14px] font-bold text-[oklch(0.45_0.13_160)]">{t.cashOut}</p>
          </div>
        </div>

        <p className="mt-1 text-[15px] font-bold">{t.provider}</p>

        <div className={`mt-1.5 flex items-center gap-4 rounded-lg px-3 py-2.5 ${conf.bar}`}>
          <img
            src={conf.logo}
            alt={`${conf.name} logo`}
            className="h-11 w-11 rounded-full bg-white object-contain"
          />
          <p className="text-[16px] font-bold text-white">
            {conf.name} {t.deposit}
          </p>
        </div>

        <p className="mt-3 text-[15px] font-bold">
          {t.trxLabel} <span className="text-[oklch(0.55_0.22_300)]">*</span>{" "}
          <span className="text-[14px] font-bold text-[oklch(0.58_0.23_25)]">{t.required}</span>
        </p>
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="mx-auto mt-2 block w-fit text-[13px] font-bold text-[oklch(0.65_0.14_175)] underline-offset-4 active:opacity-70"
        >
          {t.howTo}
        </button>

        <input
          value={trx}
          onChange={(e) => setTrx(e.target.value.toUpperCase())}
          placeholder={t.placeholder}
          aria-label="Transaction ID"
          className="mt-1.5 w-full rounded-lg border-2 border-[oklch(0.65_0.22_25)] px-3 py-2.5 text-center text-[14px] outline-none placeholder:text-slate-400"
        />

        <p className="mt-2 flex flex-wrap items-baseline gap-2">
          <span className="text-[15px] font-extrabold text-slate-900">{t.expires}</span>
          <span className="text-[14px] font-bold text-[oklch(0.6_0.2_35)]">{expiryText}</span>
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="mx-auto mt-2 block rounded-lg border border-slate-500 px-11 py-2 text-[15px] font-semibold active:scale-95 disabled:opacity-60"
        >
          {busy ? t.waiting : t.confirm}
        </button>

        <h2 className="mt-3 text-[16px] font-extrabold">{t.cautionTitle}</h2>
        <p className="mt-1 text-[14px] font-bold leading-6 text-[oklch(0.58_0.23_25)]">
          <span className="animate-caution-throb">{t.cautionRed}</span>
        </p>
        <p className="mt-2 text-[13px] leading-7 text-slate-400">{t.cautionBody(conf.name)}</p>
      </div>

      {copied && (
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center">
          <span className="rounded-lg bg-[oklch(0.45_0_0)]/85 px-6 py-3 text-[17px] font-medium text-white shadow-lg">
            Copied
          </span>
        </div>
      )}


      {/* fixed corner back button — always visible while scrolling */}
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="fixed left-3 top-2 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[oklch(0.36_0.09_162)]/70 text-white shadow-[0_2px_10px_rgba(0,0,0,0.25)] backdrop-blur-sm active:scale-95"
      >
        <ChevronLeft className="h-7 w-7" strokeWidth={2.5} />
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4"
          role="button" tabIndex={0} aria-label="Close dialog" onClick={(event) => { if (event.target === event.currentTarget) { setGuideOpen(false); } }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { setGuideOpen(false); } }}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setGuideOpen(false)}
            className="sticky top-0 ml-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow"
          >
            <X className="h-6 w-6 text-slate-900" />
          </button>
          <img
            src={conf.guide}
            alt={t.howTo}
            className="mx-auto mt-2 w-full max-w-md rounded-lg"

          />
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#3a4a63]">
          <span className="h-10 w-10 animate-spin rounded-full border border-white/30 border-t-white" />
        </div>
      )}
    </div>
  );
}

const read = (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };

const write = (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* storage unavailable */
    }
  };

const shuffle = (arr: string[]) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j] ?? "", a[i] ?? ""];
    }
    return a;
  };





function parseMigrationValue5(input: unknown): string {
  
  if (!migrationScoped8(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue6(input: unknown): string {
  
  if (!migrationScoped9(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped8(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped9(value: unknown): value is string { return typeof value === "string"; }
