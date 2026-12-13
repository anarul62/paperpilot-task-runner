import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";
import { getPayOrder } from "@/lib/lgpay.functions";

type Search = { order: string; method: "bkash" | "nagad"; withdrawAmount: number };

export const Route = createFileRoute("/agent-charge-payment")({
  component: AgentChargePaymentPage,
  validateSearch: (search: Record<string, unknown>): Search => ({
    order: typeof search["order"] === "string" ? search["order"] : "",
    method: search["method"] === "nagad" ? "nagad" : "bkash",
    withdrawAmount: Number(search["withdrawAmount"]) || 0,
  }),
  head: () => ({
    meta: [
      { title: "এজেন্ট চার্জ পেমেন্ট — raxclub1.world" },
      {
        name: "description",
        content: "raxclub1.world উত্তোলনের এজেন্ট ক্যাশআউট চার্জ নিরাপদে পরিশোধ করুন।",
      },
      { property: "og:title", content: "এজেন্ট চার্জ পেমেন্ট — raxclub1.world" },
      {
        property: "og:description",
        content: "উত্তোলনের এজেন্ট ক্যাশআউট চার্জ পরিশোধ করুন।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type PayOrder = Awaited<ReturnType<typeof getPayOrder>>;


function AgentChargePaymentPage() {
  const navigate = useNavigate();
  const { order: orderSn, method, withdrawAmount } = Route.useSearch();
  const [order, setOrder] = useState<PayOrder>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!orderSn) {
      setFailed(true);
      return;
    }
    let active = true;
    getPayOrder({ data: { orderSn } })
      .then((result) => {
        if (active) setOrder(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [orderSn]);

  const amount = order?.amount ?? 0;

  return (
    <div className="min-h-screen bg-dep-card text-dep-text">
      <header className="sticky top-0 z-30 bg-gradient-to-b from-[#0f7a52] to-[#0a5c3e] px-3 py-3 text-white shadow-sm">
        <div className="mx-auto flex w-full max-w-md items-center gap-3">
          <button
            type="button"
            aria-label="ব্যাক"
            onClick={() =>
              navigate({
                to: "/withdrawal-charge",
                search: { channel: method, amount: withdrawAmount, free: 0 },
              })
            }
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 active:scale-95"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={3} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[19px] font-extrabold leading-tight">BDT {amount.toLocaleString("en-US")}</h1>
            <p className="text-[13px] font-semibold text-white/85">এজেন্ট ক্যাশ চার্জ জমা করুন</p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <span className="rounded-md bg-white px-2 py-0.5 text-[13px] font-extrabold tracking-tight text-[#0a5c3e]">
              PAY
            </span>
            <span className="text-[13px] font-semibold tracking-[0.22em] text-white">SERVICE</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md pb-8">
        <section className="space-y-2 px-4 py-4 text-[14px] font-bold leading-6 text-dep-red">
          <p>• আপনার উত্তোলন সম্পূর্ণ করতে এজেন্ট ক্যাশআউট চার্জ জমা করুন</p>
          <p>• এজেন্ট ক্যাশআউট চার্জ কম বেশি করলে পাবেন না, উত্তোলন হবে না</p>
        </section>

        <div className="border-y border-dep-border bg-dep-bg">
          {!order && !failed ? (
            <div className="grid h-[520px] place-items-center">
              <div className="text-center">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-dep-red" />
                <p className="mt-3 text-sm font-semibold text-dep-muted">পেমেন্ট পেজ খোলা হচ্ছে...</p>
              </div>
            </div>
          ) : order?.pay_url ? (
            <iframe
              sandbox="allow-scripts allow-forms allow-popups"
              src={order.pay_url}
              title={`${order.method_label === "nagad" ? "Nagad" : "bKash"} agent charge payment`}
              className="h-[560px] w-full border-0 bg-dep-card"
              allow="payment *"
            />
          ) : (
            <div className="grid h-[300px] place-items-center px-8 text-center">
              <p className="font-bold text-dep-red">পেমেন্ট পেজ খোলা যায়নি। ফিরে গিয়ে আবার চেষ্টা করুন।</p>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}