import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";

/** Dark popup that asks the user to deposit before claiming a bonus. */
export function DepositRequiredModal({
  onClose,
  message = "আপনার বোনাসটি Claim করার জন্য ডিপোজিট করুন",
}: {
  onClose: () => void;
  message?: string;
}) {
  const navigate = useNavigate();

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-6">
      <div className="relative w-full max-w-sm rounded-2xl bg-[oklch(0.24_0.05_262)] px-6 py-8 text-center shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
        <button
          type="button"
          aria-label="বন্ধ করুন"
          onClick={onClose}
          className="absolute right-4 top-4 text-dep-card/80 active:scale-90"
        >
          <X className="h-6 w-6" />
        </button>

        <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[oklch(0.45_0.13_15/0.28)]">
          <span className="grid h-16 w-16 place-items-center rounded-full border-[3px] border-dep-red text-[30px] font-extrabold text-dep-red">
            !
          </span>
        </span>

        <h2 className="mt-5 text-[22px] font-extrabold text-dep-card">
          পর্যাপ্ত ব্যালেন্স নেই!
        </h2>
        <p className="mx-auto mt-3 max-w-[19rem] text-[15px] leading-7 text-dep-card/90">
          {message}
        </p>

        <button
          type="button"
          onClick={() => navigate({ to: "/deposit" })}
          className="mt-6 w-full rounded-xl bg-[oklch(0.85_0.18_92)] py-4 text-[18px] font-extrabold text-[oklch(0.2_0.03_262)] shadow-[0_0_26px_-4px_oklch(0.85_0.18_92/0.7)] active:scale-[0.98]"
        >
          Deposit Now
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full text-[15px] text-dep-card/85 active:scale-95"
        >
          বন্ধ করুন
        </button>
      </div>
    </div>
  );
}
