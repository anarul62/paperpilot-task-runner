import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { SupportButton } from "@/components/SupportButton";
import { addWithdrawal, generateOrderNumber, isDemoAccount } from "@/lib/user-data";


export const Route = createFileRoute("/manual-withdrawal")({
  component: ManualWithdrawalPage,
  head: () => ({
    meta: [
      { title: "Manual Withdraw Request — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world ম্যানুয়াল উইথড্র রিকোয়েস্ট — অ্যামাউন্ট, চ্যানেল, তারিখ-সময় ও স্ট্যাটাস দিয়ে রেকর্ড যোগ করুন।",
      },
      { property: "og:title", content: "Manual Withdraw Request — raxclub1.world" },
      { property: "og:description", content: "ম্যানুয়াল উইথড্র রেকর্ড তৈরি করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const pad = (n: number) => String(n).padStart(2, "0");
const nowLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function ManualWithdrawalPage() {
  const navigate = useNavigate();
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<"bKash" | "Nagad">("bKash");
  const [when, setWhen] = useState(nowLocal());
  const [status, setStatus] = useState<"success" | "pending">("success");
  const [order, setOrder] = useState(() => generateOrderNumber("W"));

  useEffect(() => {
    if (!isDemoAccount()) {
      toast.error("এই অপশন শুধু ডেমো অ্যাকাউন্টের জন্য");
      navigate({ to: "/account" }).catch(() => undefined);
    }
  }, [navigate]);


  const submit = () => {
    const value = Number(amount);
    if (!value || value <= 0) {
      toast.error("সঠিক অ্যামাউন্ট দিন");
      return;
    }
    if (!when) {
      toast.error("তারিখ ও সময় সিলেক্ট করুন");
      return;
    }
    addWithdrawal({
      channel,
      amount: value,
      status,
      order,
      type: "E-Wallet",
      createdAt: new Date(when).toISOString(),
    });
    toast.success("উত্তোলন রেকর্ড যোগ হয়েছে");
    navigate({ to: "/withdrawal-record" }).catch(() => undefined);
  };

  return (
    <div className="min-h-screen bg-[oklch(0.96_0.002_250)] pb-10 text-dep-text">
      <header className="flex items-center gap-2 bg-dep-card px-3 py-3.5">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-dep-text active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <h1 className="flex-1 pr-8 text-center text-[18px] font-extrabold">Manual Withdraw Request</h1>
      </header>

      <div className="mx-auto w-full max-w-md space-y-3 px-3 pt-3">
        <div className="rounded-2xl bg-dep-card p-3">
          <p className="text-[13px] font-semibold text-dep-muted">Amount (৳)</p>
          <input
            type="number"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="mt-1 w-full rounded-xl bg-[oklch(0.96_0.002_250)] px-3 py-3 text-[17px] font-bold outline-none"
          />
        </div>

        <div className="rounded-2xl bg-dep-card p-3">
          <p className="text-[13px] font-semibold text-dep-muted">Channel</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["bKash", "Nagad"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`rounded-xl py-3 text-[15px] font-bold ${
                  channel === c
                    ? "bg-gradient-to-r from-[oklch(0.68_0.15_155)] to-[oklch(0.75_0.17_160)] text-dep-card"
                    : "bg-[oklch(0.96_0.002_250)] text-dep-muted"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-dep-card p-3">
          <p className="text-[13px] font-semibold text-dep-muted">Date &amp; Time</p>
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="mt-1 w-full rounded-xl bg-[oklch(0.96_0.002_250)] px-3 py-3 text-[15px] font-semibold outline-none"
          />
        </div>

        <div className="rounded-2xl bg-dep-card p-3">
          <p className="text-[13px] font-semibold text-dep-muted">Order ID</p>
          <div className="mt-1 flex items-center gap-2">
            <input
              readOnly
              value={order}
              className="w-full rounded-xl bg-[oklch(0.96_0.002_250)] px-3 py-3 text-[13px] font-semibold outline-none"
            />
            <button
              type="button"
              aria-label="নতুন অর্ডার আইডি"
              onClick={() => setOrder(generateOrderNumber("W"))}
              className="rounded-xl bg-[oklch(0.96_0.002_250)] p-3 active:scale-90"
            >
              <RefreshCw className="h-5 w-5 text-dep-muted" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-dep-card p-3">
          <p className="text-[13px] font-semibold text-dep-muted">Status</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStatus("success")}
              className={`rounded-xl py-3 text-[15px] font-bold ${
                status === "success"
                  ? "bg-rec-green text-dep-card"
                  : "bg-[oklch(0.96_0.002_250)] text-dep-muted"
              }`}
            >
              Complete
            </button>
            <button
              type="button"
              onClick={() => setStatus("pending")}
              className={`rounded-xl py-3 text-[15px] font-bold ${
                status === "pending"
                  ? "bg-[oklch(0.65_0.16_255)] text-dep-card"
                  : "bg-[oklch(0.96_0.002_250)] text-dep-muted"
              }`}
            >
              Pending
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={submit}
          className="w-full rounded-xl bg-gradient-to-r from-[oklch(0.68_0.15_155)] to-[oklch(0.75_0.17_160)] py-3.5 text-[16px] font-extrabold text-dep-card active:scale-[0.98]"
        >
          Submit
        </button>
      </div>

      <SupportButton />
    </div>
  );
}
