import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Check, ContactRound, CreditCard } from "lucide-react";
import bkashLogo from "@/assets/v81-restored-bkash-logo.png.asset.json";
import nagadLogo from "@/assets/v81-restored-nagad-logo.png.asset.json";
import { getCurrentAccount, getPhone, getWallet, setWallet } from "@/lib/user-data";
import { saveMyWallet } from "@/lib/wallets.functions";
import { syncMyWallets } from "@/lib/wallet-sync";

export const Route = createFileRoute("/link-withdrawal")({
  component: LinkWithdrawalPage,
  validateSearch: (s: Record<string, unknown>): { method?: string | undefined } => ({
    method: typeof s["method"] === "string" ? (s["method"]) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Link Withdrawal Account — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world — bKash বা নগদ অ্যাকাউন্ট লিংক করে উইথড্রয়াল চালু করুন।",
      },
      { property: "og:title", content: "Link Withdrawal Account — raxclub1.world" },
      { property: "og:description", content: "bKash বা নগদ অ্যাকাউন্ট লিংক করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Method = { id: string; label: string; wallet: string; logo: string };

const methods: Method[] = [
  { id: "bkash", label: "bKash", wallet: "BKash", logo: bkashLogo.url },
  { id: "nagad", label: "Nagad", wallet: "Nagad", logo: nagadLogo.url },
  { id: "easypaisa", label: "Easypaisa", wallet: "Easypaisa", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_202509012304262tyr.png" },
  { id: "jazzcash", label: "JazzCash", wallet: "JazzCash", logo: "https://ossimg.yaywinpay.com/YAYWIN/payNameIcon/payNameIcon_20250901230417jrcm.png" },
];
const isBdMethod = (id: string) => id === "bkash" || id === "nagad";

function LinkWithdrawalPage() {
  const navigate = useNavigate();
  const { method: initial } = Route.useSearch();
  const fromWithdrawal = Boolean(initial);
  const [method, setMethod] = useState<Method>(methods.find((m) => m.id === initial) ?? methods[0]!);
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [done, setDone] = useState(false);

  const [synced, setSynced] = useState(0);
  useEffect(() => {
    void syncMyWallets().then((c) => c && setSynced((n) => n + 1));
  }, []);
  useEffect(() => {
    setNumber(
      isBdMethod(method.id)
        ? getWallet(method.id)
        : (localStorage.getItem(`wd-addr-${getPhone()}-${method.id}`) ?? ""),
    );
    setName(localStorage.getItem(`wd-name-${getPhone()}-${method.id}`) ?? "");
  }, [method, synced]);
  const back = fromWithdrawal ? "/withdrawal" : "/security-center";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || number.trim().length < 6) return;
    if (isBdMethod(method.id)) setWallet(number.trim(), method.id);
    else localStorage.setItem(`wd-addr-${getPhone()}-${method.id}`, number.trim());
    localStorage.setItem(`wd-name-${getPhone()}-${method.id}`, name.trim());
    const acc = getCurrentAccount();
    if (acc)
      void saveMyWallet({
        data: { phone: acc.phone, password: acc.password || "", method: method.id, name: name.trim(), number: number.trim() },
      }).catch(() => undefined);
    setDone(true);
    window.setTimeout(() => {
      setDone(false);
      navigate({ to: back }).catch(() => undefined);
    }, 1600);
  };

  return (
    <div className="min-h-screen bg-[oklch(0.97_0.003_250)] text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: back })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">
          Link Withdrawal Account
        </h1>
        <span className="w-6" />
      </header>

      <form onSubmit={submit} className="relative mx-auto w-full max-w-md px-3 pt-3">
        <p className="text-[15px] text-dep-text/80">Select withdrawal method</p>

        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {methods.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMethod(m)}
              className={`flex items-center justify-center gap-2 rounded-xl bg-dep-card py-4 text-[15px] font-semibold ${
                method.id === m.id ? "border border-dep-red" : "border border-transparent"
              }`}
            >
              <img src={m.logo} alt="" aria-hidden="true" className="h-5 w-auto object-contain" />
              {m.label}
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-2xl bg-dep-card p-4">
          <p className="text-[14px] text-dep-muted">E-wallet type</p>
          <span className="mt-2 inline-block rounded-xl border border-dep-red bg-dep-red/5 px-4 py-2.5 text-[15px] font-bold">
            {method.wallet}
          </span>

          <label className="mt-4 flex items-center gap-2 rounded-xl bg-[oklch(0.96_0.004_250)] px-3 py-3.5">
            <ContactRound className="h-5 w-5 shrink-0 text-dep-muted" />
            <span className="text-dep-red">*</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name of the payee"
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-dep-muted"
            />
          </label>

          <p className="mt-3 text-[14px] leading-snug text-dep-red">
            Please ensure the name you provide matches exactly with the name registered with your
            financial provider to avoid failure. Once the name is submited, it cannot be changed
          </p>

          <label className="mt-3 flex items-center gap-2 rounded-xl bg-[oklch(0.96_0.004_250)] px-3 py-3.5">
            <CreditCard className="h-5 w-5 shrink-0 text-dep-muted" />
            <span className="text-dep-red">*</span>
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/[^\d]/g, ""))}
              inputMode="numeric"
              placeholder={`Please fill in ${method.wallet} account number`}
              className="w-full bg-transparent text-[15px] outline-none placeholder:text-dep-muted"
            />
          </label>
        </div>

        <button
          type="submit"
          className="mt-4 w-full rounded-xl bg-dep-red py-3.5 text-[16px] font-bold text-dep-card shadow-[0_10px_24px_-10px_oklch(0.6_0.21_21)] active:scale-95"
        >
          Submit
        </button>

        {done ? (
          <div className="fixed inset-0 z-40 grid place-items-center">
            <div className="rounded-2xl bg-black/75 px-8 py-6 text-center text-dep-card">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border-2 border-dep-card">
                <Check className="h-6 w-6" strokeWidth={3} />
              </span>
              <p className="mt-3 text-[16px]">Added successfully</p>
            </div>
          </div>
        ) : null}
      </form>
    </div>
  );
}
