import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, Calculator, Percent, Wallet, ShieldAlert, ClipboardList, Timer, BadgeDollarSign } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import {
  addAgentPending,
  generateOrderNumber,
  getBalance,
  getPhone,
  getWallet,
  lockCashoutCharge,
} from "@/lib/user-data";
import { createWithdrawalRequest } from "@/lib/withdrawals.functions";
import { confirmPendingWithdrawal, withdrawalSubmissionError } from "@/lib/withdrawal-submission";

import { getCashoutCharge, getManualDepositBlocked } from "@/lib/accounts.functions";
import { createPayOrder, getGatewayStatus } from "@/lib/lgpay.functions";
import { SupportButton } from "@/components/SupportButton";
import smBkash from "@/assets/v81-restored-send-money-bkash.png.asset.json";
import smNagad from "@/assets/v81-restored-send-money-nagad.png.asset.json";


const PAY_ICONS = {
  bkash: "https://ossimg.amarclubpicture.com/amarclub/payNameIcon/payNameIcon_20250608124025w4fa.png",
  nagad: "https://ossimg.amarclubpicture.com/amarclub/payNameIcon/payNameIcon2_20250608124005qngu.png",
  "sm-bkash": smBkash.url,
  "sm-nagad": smNagad.url,
} as const;

const PAY_LABELS = {
  bkash: "bKash",
  nagad: "নগদ",
  "sm-bkash": "Send Money Bkash",
  "sm-nagad": "Send Money Nagad",
} as const;

type PayChannel = keyof typeof PAY_ICONS;


type Search = { channel?: string; amount?: number; free?: number };

export const Route = createFileRoute("/withdrawal-charge")({
  component: WithdrawalChargePage,
  validateSearch: (search: Record<string, unknown>): Search => ({
    channel: typeof search["channel"] === "string" ? (search["channel"]) : "nagad",
    amount: Number(search["amount"]) || 0,
    free: Number(search["free"]) || 0,
  }),

  head: () => ({
    meta: [
      { title: "উত্তোলন সারাংশ — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world উত্তোলন সারাংশ — এজেন্ট ক্যাশআউট চার্জ হিসাব করে উত্তোলনের জন্য আবেদন করুন।",
      },
      { property: "og:title", content: "উত্তোলন সারাংশ — raxclub1.world" },
      { property: "og:description", content: "এজেন্ট ক্যাশআউট চার্জ হিসাব ও উত্তোলন আবেদন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const bn = (n: number) =>
  n.toLocaleString("en-US").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);

function WithdrawalChargePage() {
  const navigate = useNavigate();
  const submitRequest = useServerFn(createWithdrawalRequest);
  const submission = useMutation({ mutationFn: (input: Parameters<typeof submitRequest>[0]) => confirmPendingWithdrawal(() => submitRequest(input)) });
  const { channel = "nagad", amount = 0, free = 0 } = Route.useSearch();
  const isFree = free === 1;
  const isBkash = channel === "bkash";
  const [wallet, setWallet] = useState("");
  const [balance, setBalance] = useState(0);
  const [totalCharge, setTotalCharge] = useState(0);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [payChannel, setPayChannel] = useState<PayChannel>(isBkash ? "bkash" : "nagad");
  const [busy, setBusy] = useState(false);
  const [manualOn, setManualOn] = useState(false);
  const [normalOn, setNormalOn] = useState(true);
  const [gatewayOn, setGatewayOn] = useState(true);
  const [manualMethods, setManualMethods] = useState({ bkash: false, nagad: false });
  const [manualBlocked, setManualBlocked] = useState(false);
  const [customCharge, setCustomCharge] = useState<number | null>(null);


  useEffect(() => {
    const load = () => {
      getManualDepositBlocked({ data: { phone: getPhone() } })
        .then((r) => setManualBlocked(r.blocked))
        .catch(() => {});
      getGatewayStatus()
        .then((s) => {
          setManualOn(s.manualEnabled);
          setNormalOn(s.normalEnabled);
          setGatewayOn(s.enabled);
          setManualMethods(s.manualMethods);
        })
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 3000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);


  // নরমাল gateway অফ থাকলে ডিফল্ট চার্জ মাধ্যম Send Money অপশনে সরে যাবে।
  useEffect(() => {
    if (normalOn && gatewayOn) return;
    if (payChannel !== "bkash" && payChannel !== "nagad") return;
    if (!manualBlocked && manualOn && manualMethods.nagad) setPayChannel("sm-nagad");
    else if (!manualBlocked && manualOn && manualMethods.bkash) setPayChannel("sm-bkash");
  }, [normalOn, gatewayOn, payChannel, manualBlocked, manualOn, manualMethods]);

  useEffect(() => {
    setWallet(getWallet());
    if (isFree) {
      setBalance(getBalance());
      setTotalCharge(0);
      return;
    }
    const locked = lockCashoutCharge();
    setBalance(locked.balance);
    setTotalCharge(locked.charge);
    // অ্যাডমিন এই আইডির জন্য নির্দিষ্ট চার্জ বসালে ঠিক সেই এমাউন্টই দেখাবে।
    getCashoutCharge({ data: { phone: getPhone() } })
      .then((r) => {
        if (r.charge != null && r.charge > 0) {
          setCustomCharge(r.charge);
          setTotalCharge(r.charge);
        }
      })
      .catch(() => {});


    // Coming back from the payment page (or bfcache) must never leave the
    // button stuck on "অপেক্ষা করুন…" — a new order can be created any time.
    const reset = () => {
      setBusy(false);
      setOpen(false);
    };
    window.addEventListener("pageshow", reset);
    window.addEventListener("focus", reset);
    return () => {
      window.removeEventListener("pageshow", reset);
      window.removeEventListener("focus", reset);
    };
  }, [isFree]);



  return (
    <div className="min-h-screen bg-[oklch(0.97_0.003_250)] pb-10 text-dep-text">
      <header className="flex items-center gap-2 bg-[oklch(0.36_0.09_155)] px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/withdrawal" })}
          className="text-white active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-[17px] font-bold text-white">উত্তোলন সারাংশ</h1>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pt-4">
        <p className="text-[15px] font-bold leading-6 text-dep-red">
          শুধুমাত্র আমাদের তালিকাভুক্ত এজেন্ট নম্বরে চার্জ পাঠাবেন, অন্যথায় উত্তোলন সফল হবে না।
        </p>

        <div
          className={`mt-4 flex items-center gap-3 rounded-2xl px-4 py-4 ${
            isBkash ? "bg-[oklch(0.55_0.24_340)]" : "bg-[oklch(0.63_0.2_35)]"
          }`}
        >
          <img
            src={isBkash ? PAY_ICONS.bkash : PAY_ICONS.nagad}
            alt={isBkash ? "bKash" : "নগদ"}
            className="h-12 w-12 rounded-full bg-white object-contain p-1"
          />
          <p className="text-[20px] font-semibold text-white">
            {isBkash ? "bKash Withdraw" : "Nagad Withdraw"}
          </p>
        </div>

        <h2 className="mt-5 text-[17px] font-bold">
          অ্যাকাউন্ট নম্বর<span className="text-dep-red">*</span>
        </h2>
        <p className="text-[14px] text-dep-muted">এই নম্বরে উত্তোলন পাঠানো হবে</p>
        <div className="mt-2 rounded-xl bg-[oklch(0.95_0.004_250)] px-4 py-4 text-[17px]">
          {wallet || "—"}
        </div>

        <h2 className="mt-5 text-[17px] font-bold">উত্তোলনের পরিমাণ</h2>
        <div className="mt-2 rounded-xl bg-[oklch(0.95_0.004_250)] px-4 py-4 text-[19px] font-bold text-dep-red">
          ৳{bn(amount)}
        </div>

        {!isFree ? (
          <>
            <h2 className="mt-5 flex items-center gap-2 text-[17px] font-bold">
              <ShieldAlert className="h-5 w-5 text-dep-red" /> এজেন্ট ক্যাশআউট চার্জ{" "}
              <span className="text-dep-red">*</span>
            </h2>
            {customCharge == null ? (
              <p className="mt-1 text-[14px]">
                ৳{bn(balance)} × (৳৫১/৳১,০০০) = ৳{bn(totalCharge)}
              </p>
            ) : null}
            <div className="mt-2 rounded-xl bg-[oklch(0.95_0.004_250)] px-4 py-4 text-[19px] font-bold text-dep-red">
              ৳{bn(totalCharge)}
            </div>
          </>
        ) : null}

        <section className="mt-4 rounded-2xl border border-dep-border bg-dep-card p-4">
          <h3 className="flex items-center gap-2 text-[16px] font-bold">
            <ClipboardList className="h-5 w-5" /> উত্তোলন নিয়মাবলী
          </h3>
          <ol className="mt-3 space-y-2 text-[14px]">
            <li>1. সঠিক {isBkash ? "bKash" : "Nagad"} অ্যাকাউন্ট নম্বর দিন</li>
            <li>2. সর্বোচ্চ ৳50,000 প্রতি লেনদেন</li>
            {isFree ? (
              <li>3. ১০ মিনিটের মধ্যে টাকা পাঠানো হবে</li>
            ) : (
              <>
                <li className="text-dep-red">
                  3. এজেন্ট ক্যাশআউট চার্জ মোট ওয়ালেট ব্যালেন্সের উপর হিসাব করা হয়
                </li>
                {customCharge == null ? (
                  <li className="text-dep-red">4. প্রতি ৳১,০০০ ব্যালেন্সে ৳৫১ চার্জ</li>
                ) : null}
                <li className="text-dep-red">5. সম্পূর্ণ চার্জ একবারে পরিশোধ করতে হবে</li>
                <li>6. ১০ মিনিটের মধ্যে টাকা পাঠানো হবে</li>
              </>
            )}
          </ol>
        </section>

        {!isFree ? (
          <section className="mt-4 rounded-2xl border border-dep-border bg-dep-card p-4">
            <h3 className="flex items-center gap-2 text-[16px] font-bold text-dep-red">
              <Calculator className="h-5 w-5" /> চার্জ হিসাব
            </h3>
            <div className="mt-3 space-y-2 text-[14px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Wallet className="h-4 w-4" /> আপনার ব্যালেন্স
                </span>
                <span>৳{bn(balance)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Percent className="h-4 w-4" /> চার্জ রেট
                </span>
                <span>প্রতি ৳১,০০০ এ ৳৫১</span>
              </div>
              <div className="flex items-center justify-between font-bold text-dep-red">
                <span className="flex items-center gap-2">
                  <BadgeDollarSign className="h-4 w-4" /> মোট চার্জ
                </span>
                <span>৳{bn(totalCharge)}</span>
              </div>
            </div>
          </section>
        ) : null}

        <button
          type="button"
          onClick={() => (isFree ? setConfirm(true) : setOpen(true))}
          className="mt-5 w-full rounded-xl border border-black/10 bg-white py-4 text-[17px] font-bold text-[oklch(0.22_0.02_260)] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.35)] active:scale-95"
        >
          উত্তোলনের জন্য আবেদন করুন
        </button>



        <h3 className="mt-5 text-[15px] font-bold">সতর্কতাঃ</h3>
        <p className="text-[14px] font-semibold text-dep-red">
          {isFree
            ? "অ্যাকাউন্ট নম্বর ভুল হলে টাকা ফেরত পাওয়া যাবে না।"
            : "এজেন্ট ক্যাশআউট চার্জ পরিশোধ ছাড়া উত্তোলন প্রসেস হবে না।"}
        </p>
        <p className="mt-1 flex items-start gap-2 text-[14px] text-dep-muted">
          <Timer className="mt-0.5 h-4 w-4 shrink-0" />
          {isFree
            ? "অনুরোধ জমা দেওয়ার ১০ মিনিটের মধ্যে আপনার অ্যাকাউন্টে টাকা পাঠানো হবে।"
            : "চার্জ গ্রহণের পর ১০ মিনিটের মধ্যে আপনার অ্যাকাউন্টে টাকা পাঠানো হবে।"}
        </p>
      </main>

      <SupportButton />

      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-6">
          <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-dep-card">
            <div className="flex items-start justify-between gap-3 bg-[oklch(0.42_0.11_155)] px-4 py-3">
              <div>
                <p className="text-[18px] font-bold text-white">উত্তোলন নিশ্চিত করুন</p>
                <p className="text-[13px] text-white/85">নিচের তথ্য যাচাই করে নিশ্চিত করুন</p>
              </div>
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setConfirm(false)}
                className="text-white active:scale-90"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 px-4 py-4 text-[15px]">
              <div className="flex items-center justify-between">
                <span className="text-dep-muted">মেথড</span>
                <span className="font-bold">{isBkash ? "bKash" : "নগদ"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-dep-muted">অ্যাকাউন্ট নম্বর</span>
                <span className="font-bold">{wallet || "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-dep-muted">পরিমাণ</span>
                <span className="text-[18px] font-extrabold text-dep-red">৳{bn(amount)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-dep-border pt-3">
                <span className="text-dep-muted">চার্জ</span>
                <span className="font-bold text-[oklch(0.45_0.13_155)]">প্রযোজ্য নয়</span>
              </div>
              <p className="flex items-center gap-2 text-[14px] text-dep-muted">
                <Timer className="h-4 w-4 shrink-0" /> ১০ মিনিটের মধ্যে টাকা পাঠানো হবে
              </p>
            </div>
            <div className="flex gap-3 border-t border-dep-border px-4 py-4">
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="flex-1 rounded-xl border border-dep-border bg-dep-card py-3 text-[15px] font-bold active:scale-95"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (busy || submission.isPending) return;
                  setBusy(true);
                  const ch = isBkash ? "bKash" : "নগদ";
                  const order = generateOrderNumber();
                  try {
                  await submission.mutateAsync({
                    data: {
                      order,
                      phone: getPhone(),
                      wallet: (() => {
                        const n = localStorage.getItem(`wd-name-${getPhone()}-${isBkash ? "bkash" : "nagad"}`) ?? "";
                        return n ? `${wallet} | ${n}`.slice(0, 80) : wallet;
                      })(),
                      channel: ch,
                      amount,
                      status: "pending",
                    },
                  });
                  setConfirm(false);
                  toast.success("উত্তোলন রিকোয়েস্ট জমা হয়েছে");
                  navigate({ to: "/withdrawal-record" }).catch(() => undefined);
                  } catch (error) {
                    toast.error(withdrawalSubmissionError(error));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex-1 rounded-xl bg-[oklch(0.42_0.11_155)] py-3 text-[15px] font-bold text-white active:scale-95 disabled:opacity-60"
              >
                নিশ্চিত করুন
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {open ? (

        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-6">
          <div className="w-full max-w-sm rounded-2xl bg-dep-card p-5">
            <p className="text-[17px] font-bold">চার্জ পরিশোধের মাধ্যম</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(parseMigrationValue0([
                ...(normalOn && gatewayOn ? ["bkash", "nagad"] : []),
                ...(!manualBlocked && manualOn && manualMethods.nagad ? ["sm-nagad"] : []),
                ...(!manualBlocked && manualOn && manualMethods.bkash ? ["sm-bkash"] : []),
              ])).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPayChannel(c)}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-3 ${
                    payChannel === c ? "border-dep-red" : "border-dep-border"
                  }`}
                >
                  <img src={PAY_ICONS[c]} alt={PAY_LABELS[c]} className="h-12 w-12 object-contain" />
                  <span className="text-center text-[13px] font-bold leading-4">{PAY_LABELS[c]}</span>
                </button>
              ))}

            </div>

            <p className="mt-4 text-[15px] font-bold">আপনার এজেন্ট ক্যাশআউট চার্জ</p>
            <input
              value={totalCharge}
              readOnly
              disabled
              inputMode="numeric"
              aria-label="এজেন্ট ক্যাশআউট চার্জ"
              className="mt-2 w-full cursor-not-allowed rounded-xl border border-dep-border bg-[oklch(0.95_0.004_250)] px-4 py-3 text-[15px] font-bold text-dep-red outline-none"
            />

            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-xl bg-[oklch(0.93_0.006_250)] py-3 text-[15px] font-bold active:scale-95"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const value = totalCharge;
                  if (!value) {
                    toast.error("চার্জ অ্যামাউন্ট পাওয়া যায়নি");
                    return;
                  }
                  if (payChannel === "sm-bkash" || payChannel === "sm-nagad") {
                    setOpen(false);
                    navigate({
                      to: "/send-money",
                      search: {
                        method: payChannel === "sm-nagad" ? "nagad" : "bkash",
                        amount: value,
                        charge: 1,
                      },
                    }).catch(() => undefined);

                    return;
                  }
                  setBusy(true);
                  try {

                    const res = await createPayOrder({
                      data: { amount: value, phone: getPhone(), method: payChannel },
                    });
                    // Tagged so the payment callback can add it to Agent record
                    // once the gateway confirms the charge was actually paid.
                    addAgentPending({
                      order: res.orderSn,
                      charge: value,
                      withdrawAmount: amount,
                      channel: payChannel === "bkash" ? "bKash" : "Nagad",
                    });
                    setBusy(false);
                    setOpen(false);
                    window.location.href = res.payUrl;
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "পেমেন্ট শুরু করা যায়নি");
                    setBusy(false);
                  }

                }}
                className="flex-1 rounded-xl bg-dep-red py-3 text-[15px] font-bold text-dep-card active:scale-95 disabled:opacity-60"
              >
                {busy ? "অপেক্ষা করুন..." : "আবেদন করুন"}
              </button>

            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function parseMigrationValue0(input: unknown): PayChannel[] {
  
  if (!migrationScoped16(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped16(value: unknown): value is PayChannel[] { return (Array.isArray(value) && value.every((item0: unknown) => (item0 === "nagad" || item0 === "bkash" || item0 === "sm-bkash" || item0 === "sm-nagad"))); }
