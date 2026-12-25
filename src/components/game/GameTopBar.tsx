import { useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, ChevronUp, Heart, Home, Maximize, Search, BookHeart } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import gift from "@/assets/v81-restored-icon-game-gift.png.asset.json";

export function GameTopBar({ balance = 0 }: { balance?: number }) {
  const navigate = useNavigate();
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [faved, setFaved] = useState(false);

  

  const actions = [
    { label: "back", Icon: ArrowLeft, onClick: () => router.history.back() },
    {
      label: faved ? "ফেভারিট হয়েছে" : "ফেভারিটে যোগ করুন",
      Icon: Heart,
      onClick: () => {
        setFaved((v) => !v);
        toast.success(faved ? "ফেভারিট থেকে সরানো হয়েছে" : "ফেভারিটে যোগ হয়েছে");
      },
    },
    { label: "আমার প্রিয়", Icon: BookHeart, onClick: () => void navigate({ to: "/my-account" }) },
    { label: "অনুসন্ধান", Icon: Search, onClick: () => void navigate({ to: "/home" }) },
    { label: "বাড়ি", Icon: Home, onClick: () => void navigate({ to: "/home" }) },
    { label: "ফুল-স্ক্রীন", Icon: Maximize, onClick: goFullscreen },
  ];

  return (
    <header className="relative z-20 bg-[#101733]">
      {open ? (
        <>
          <div className="flex items-center gap-2 px-3 pt-2">
            <span className="flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[12px] font-bold text-white">
                ৳
              </span>
              <span className="text-[15px] font-bold text-white">{balance.toFixed(2)}</span>
            </span>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => void navigate({ to: "/deposit" })}
              className="rounded-full bg-gradient-to-r from-[oklch(0.68_0.23_355)] to-[oklch(0.65_0.24_25)] px-5 py-2 text-[15px] font-bold text-white shadow-[0_0_18px_-4px_oklch(0.68_0.23_355)] active:scale-95"
            >
              জমা দিন
            </button>
            <button
              type="button"
              aria-label="বোনাস"
              onClick={() => void navigate({ to: "/promotion" })}
              className="relative shrink-0 active:scale-90"
            >
              <img src={gift.url} alt="" aria-hidden="true" width={64} height={64} className="h-9 w-9 object-contain" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[oklch(0.6_0.23_25)] px-1 text-[10px] font-bold text-white">
                3
              </span>
            </button>
          </div>

          <ul className="mt-1 grid grid-cols-6 gap-1 px-2 pb-2">
            {actions.map(({ label, Icon, onClick }) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={onClick}
                  className="flex w-full flex-col items-center gap-1 rounded-lg py-1 text-white active:scale-95"
                >
                  <Icon
                    className={`h-5 w-5 ${label.startsWith("ফেভারিট") && faved ? "fill-current text-[oklch(0.65_0.24_25)]" : ""}`}
                  />
                  <span className="text-[10px] leading-tight text-center">{label}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <button
        type="button"
        aria-label={open ? "টপ বার লুকান" : "টপ বার দেখান"}
        onClick={() => setOpen((v) => !v)}
        className="absolute left-1/2 top-full grid h-6 w-16 -translate-x-1/2 place-items-center rounded-b-xl bg-[#101733] text-white/70 active:scale-95"
      >
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
    </header>
  );
}

const goFullscreen = () => {
    const el = document.documentElement;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };
