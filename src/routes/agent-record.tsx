import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, Copy } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { SupportButton } from "@/components/SupportButton";
import { getAgentRecords } from "@/lib/user-data";
import noData from "@/assets/v81-restored-no-data-Dd1z0Pfm.svg.asset.json";

export const Route = createFileRoute("/agent-record")({
  component: AgentRecordPage,
  head: () => ({
    meta: [
      { title: "Agent Record — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Agent Record — পরিশোধ করা এজেন্ট ক্যাশআউট চার্জ, অর্ডার নাম্বার ও পেমেন্টের সময়।",
      },
      { property: "og:title", content: "Agent Record — raxclub1.world" },
      {
        property: "og:description",
        content: "এজেন্ট ক্যাশআউট চার্জ পেমেন্টের সম্পূর্ণ হিস্ট্রি।",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const fmtTime = (iso: string) => {
  const d = new Date(iso);
  
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(
    d.getMinutes(),
  )}:${p(d.getSeconds())}`;
};

function AgentRecordPage() {
  const navigate = useNavigate();
  const [rows] = useState(() => getAgentRecords());

  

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
        <h1 className="flex-1 pr-8 text-center text-[19px] font-extrabold">Agent record</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-3">
        {rows.length === 0 ? (
          <div className="mt-16 grid place-items-center">
            <img src={noData.url} alt="" aria-hidden="true" className="h-32 w-auto opacity-70" />
            <p className="mt-3 text-[15px] text-dep-muted">No data</p>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="rounded-2xl bg-dep-card p-3">
                <div className="flex items-center justify-between border-b border-dep-border pb-3">
                  <span className="rounded-lg bg-[oklch(0.65_0.19_22)] px-3 py-1.5 text-[15px] font-bold text-dep-card">
                    Agent charge
                  </span>
                  <span className="text-[17px] font-bold text-rec-green">Complete</span>
                </div>
                <dl className="mt-2 space-y-2 text-[15px]">
                  <div className="flex items-center justify-between">
                    <dt className="text-dep-muted">উত্তোলনের পরিমাণ</dt>
                    <dd className="font-bold text-rw-orange">
                      ৳{r.withdrawAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-dep-muted">এজেন্ট চার্জ পরিশোধ</dt>
                    <dd className="font-bold text-dep-red">
                      ৳{r.charge.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-dep-muted">Time</dt>
                    <dd>{fmtTime(r.createdAt)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-dep-muted">Order number</dt>
                    <dd className="flex min-w-0 items-start gap-2">
                      <span className="break-all text-right">{r.order}</span>
                      <button
                        type="button"
                        aria-label="অর্ডার নাম্বার কপি"
                        onClick={() => copy(r.order)}
                        className="shrink-0 text-dep-muted active:scale-90"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>

      <SupportButton bottom="bottom-8" />
    </div>
  );
}

const p = (n: number) => String(n).padStart(2, "0");

const copy = (value: string) => {
    void navigator.clipboard?.writeText(value);
    toast.success("কপি হয়েছে");
  };
