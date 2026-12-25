import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { SupportButton } from "@/components/SupportButton";
import { getPayOrder, submitTrxId, claimPaidOrder } from "@/lib/lgpay.functions";
import {
  addAgentRecord,
  addDeposit,
  adjustBalance,
  refreshBalanceFromDb,
  findAgentPending,
  setDepositStatusByOrder,
} from "@/lib/user-data";

export const Route = createFileRoute("/payment-callback")({
  component: PaymentCallbackPage,
  head: () => ({
    meta: [
      { title: "পেমেন্ট স্টেটাস — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world পেমেন্ট স্টেটাস পেজ — ট্রানজেকশন আইডি সাবমিট করুন, সাকসেসফুল হলে ব্যালেন্স অটো যোগ হবে।",
      },
      { property: "og:title", content: "পেমেন্ট স্টেটাস — raxclub1.world" },
      {
        property: "og:description",
        content: "ট্রানজেকশন আইডি দিন, পেমেন্ট কনফার্ম হলে ব্যালেন্স যোগ হবে।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

type Order = Awaited<ReturnType<typeof getPayOrder>>;

function PaymentCallbackPage() {
  const navigate = useNavigate();
  const [orderSn, setOrderSn] = useState("");
  const [order, setOrder] = useState<Order>(null);
  const [trx, setTrx] = useState("");
  const [busy, setBusy] = useState(false);
  const creditedRef = useRef(false);

  useEffect(() => {
    const sn = new URLSearchParams(window.location.search).get("order") ?? "";
    setOrderSn(sn);
  }, []);

  const credit = useCallback(
    async (sn: string, label: string, amount: number) => {
      if (creditedRef.current) return;
      creditedRef.current = true;
      const res = await claimPaidOrder({ data: { orderSn: sn } });
      // Agent cash-out charge payments belong to Agent record, not deposits.
      const agent = findAgentPending(sn);
      if (agent) {
        addAgentRecord(agent);
        if (res.credit > 0) adjustBalance(res.credit);
        else await refreshBalanceFromDb();
        toast.success("এজেন্ট ক্যাশআউট চার্জ পরিশোধ সম্পন্ন হয়েছে");
        return;
      }
      // The webhook may have credited it already — then res.credit is 0 but the
      // payment is still complete, so the history must show Complete either way.
      const value = res.credit > 0 ? res.credit : amount;
      if (!setDepositStatusByOrder(sn, "success")) {
        addDeposit({
          channel: label,
          amount: value,
          status: "success",
          type: "E-wallet",
          order: sn,
        });
      }
      if (res.credit > 0) adjustBalance(res.credit);
      else await refreshBalanceFromDb();
      toast.success("পেমেন্ট সাকসেসফুল — ব্যালেন্স যোগ হয়েছে");
    },
    [],
  );


  useEffect(() => {
    if (!orderSn) return;
    let stop = false;
    const tick = async () => {
      try {
        const row = await getPayOrder({ data: { orderSn } });
        if (stop) return;
        setOrder(row);
        if (row?.status === "paid") await credit(orderSn, row.trade_type ?? "LG Pay", row.amount ?? 0);
      } catch {
        /* ignore */
      }
    };
    void tick();
    const id = window.setInterval(() => { tick().catch(() => undefined); }, 4000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [orderSn, credit]);

  const paid = order?.status === "paid";

  return (
    <div className="min-h-screen bg-dep-bg pb-6 text-dep-text">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-dep-border bg-dep-card px-3 py-2">
        <button
          type="button"
          onClick={() => navigate({ to: "/deposit" })}
          aria-label="ব্যাক"
          className="grid h-9 w-9 place-items-center rounded-full bg-dep-bg"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={3} />
        </button>
        <h1 className="text-lg font-bold">Payment Status</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-3 py-3">
        <section className="rounded-2xl bg-dep-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-dep-muted">Order</span>
            <span className="text-[13px] font-bold">{orderSn || "-"}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[13px] text-dep-muted">পরিমাণ</span>
            <span className="text-[17px] font-extrabold">
              ৳ {order ? order.amount.toFixed(2) : "0.00"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[13px] text-dep-muted">চ্যানেল</span>
            <span className="text-[13px] font-bold">{order?.trade_type ?? "-"}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[13px] text-dep-muted">স্টেটাস</span>
            <span
              className={`flex items-center gap-1 text-[13px] font-bold ${
                paid ? "text-dep-teal" : "text-dep-red"
              }`}
            >
              {paid ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Successful
                </>
              ) : (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {order?.status === "failed" ? "Failed" : "Pending"}
                </>
              )}
            </span>
          </div>
        </section>

        {!paid ? (
          <section className="mt-3 rounded-2xl bg-dep-card p-4">
            <h2 className="text-[15px] font-bold">Transaction ID</h2>
            <p className="mt-1 text-[12px] leading-5 text-dep-red">
              টাকা পাঠানোর পর ট্রানজেকশন আইডি (TrxID) এখানে বসিয়ে সাবমিট করুন। পেমেন্ট
              কনফার্ম হলে ব্যালেন্স অটোমেটিক যোগ হয়ে যাবে।
            </p>
            <input
              value={trx}
              onChange={(e) => setTrx(e.target.value.toUpperCase())}
              placeholder="TrxID লিখুন"
              className="mt-3 w-full rounded-xl border border-dep-border bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-dep-muted"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (trx.trim().length < 3) {
                  toast.error("সঠিক ট্রানজেকশন আইডি লিখুন");
                  return;
                }
                setBusy(true);
                try {
                  const row = await submitTrxId({
                    data: { orderSn, trxId: trx.trim() },
                  });
                  setOrder(row);
                  if (row?.status === "paid") await credit(orderSn, row.trade_type ?? "LG Pay", row.amount ?? 0);
                  else toast.success("ট্রানজেকশন আইডি জমা হয়েছে, কনফার্মেশনের জন্য অপেক্ষা করুন");
                } catch {
                  toast.error("সাবমিট হয়নি");
                } finally {
                  setBusy(false);
                }
              }}
              className="mt-3 w-full rounded-lg bg-dep-red py-2.5 text-[15px] font-bold text-dep-card disabled:opacity-60"
            >
              Submit
            </button>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => navigate({ to: "/deposit-record" })}
            className="mt-3 w-full rounded-lg bg-dep-red py-2.5 text-[15px] font-bold text-dep-card"
          >
            ডিপোজিট রেকর্ড দেখুন
          </button>
        )}
      </div>

      <SupportButton />
    </div>
  );
}
