import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import crown from "@/assets/reward-crown.png.asset.json";
import cardRed from "@/assets/card-red.png.asset.json";
import cardClaim from "@/assets/card-claim.gif.asset.json";
import winnersFrame from "@/assets/winners-frame-v3.png.asset.json";
import winFrame from "@/assets/win-popup-frame.png.asset.json";
import {
  CLAIM_LIMIT,
  canClaim,
  claimCard,
  claimsLeft,
  formatCountdown,
  hasDeposit,
  hasWithdrawalNumber,
  msUntilReset,
} from "@/lib/reward-cards";
import { getCurrentAccount } from "@/lib/user-data";

type View = "main" | "tasks" | "zoom" | "drop";

function rnd(max: number) {
  return Math.floor(Math.random() * max);
}

function maskedUid() {
  return `${1 + rnd(9)}${rnd(10)}${"*".repeat(8)}${rnd(10)}`;
}

type WinRow = { key: string; name: string; amount: number };

function makeWins(count: number): WinRow[] {
  return Array.from({ length: count }).map((_, i) => ({
    key: `${i}-${Math.random().toString(36).slice(2, 8)}`,
    name: maskedUid(),
    amount: Math.floor(Math.random() * (10000 - 100 + 1)) + 100,
  }));
}

const AUTO_KEY = "rdx_reward_popup_shown";

export function RewardPopup({ openRequest = 0 }: { openRequest?: number }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("main");
  const [left, setLeft] = useState(CLAIM_LIMIT);
  const [ms, setMs] = useState(0);
  const [wins, setWins] = useState<WinRow[]>([]);
  const [burst, setBurst] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const shown = useRef(false);

  // Auto-shows once per browser session (site open / login / signup) — not when the
  // user simply navigates back to home from deposit/account.
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    if (!getCurrentAccount()) return;
    try {
      if (window.sessionStorage.getItem(AUTO_KEY) === "1") return;
      window.sessionStorage.setItem(AUTO_KEY, "1");
    } catch {
      /* ignore */
    }
    const splash = Boolean(document.querySelector("[data-splash]"));
    const id = window.setTimeout(() => setOpen(true), splash ? 4300 : 700);
    return () => window.clearTimeout(id);
  }, []);

  // Manual trigger (floating card icon on home).
  useEffect(() => {
    if (openRequest > 0) {
      setView("main");
      setOpen(true);
    }
  }, [openRequest]);

  useEffect(() => {
    if (!open) return;
    const tick = () => {
      setMs(msUntilReset());
      setLeft(claimsLeft());
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  // Endless fake winners feed (generated once so the scroll never jumps).
  useEffect(() => {
    if (!open) return;
    setWins(makeWins(12));
  }, [open]);

  const time = useMemo(() => formatCountdown(ms), [ms]);
  const progress = ((CLAIM_LIMIT - left) / CLAIM_LIMIT) * 100;

  if (!open) return null;

  const startClaim = () => {
    if (!canClaim()) {
      setView("tasks");
      return;
    }
    if (left <= 0) return;
    setView("zoom");
    window.setTimeout(() => {
      setBurst(false);
      setView("drop");
    }, 1000);
  };

  const openCard = () => {
    if (burst || claimsLeft() <= 0) return;
    const res = claimCard();
    if (!res.ok) return;
    setBurst(true);
    setLeft(claimsLeft());
    window.setTimeout(() => setWon(res.amount ?? 0), 650);
  };

  return (
    <div className="fixed inset-0 z-[60] overflow-hidden bg-black/85">
      <button
        type="button"
        aria-label="বন্ধ করুন"
        onClick={() => setOpen(false)}
        className="fixed right-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full border-2 border-white/90 text-white active:scale-90"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="relative mx-auto flex h-full w-full max-w-sm flex-col justify-start px-3 pb-2 pt-1">
        <div className="flex justify-center">
          <img src={crown.url} alt="পুরস্কার" className="h-[11vh] w-auto" />
        </div>
        <div className="relative -mt-3 flex justify-center">
          <div className="w-[64%] max-w-[230px] bg-gradient-to-b from-[#ff5a4a] to-[#e4232a] py-1 text-center text-[17px] font-extrabold text-white shadow-[0_4px_12px_rgba(0,0,0,0.45)] [clip-path:polygon(6%_0,94%_0,100%_100%,0_100%)]">
            পুরস্কার
          </div>
        </div>

        {view === "tasks" ? (
          <TasksView
            progress={progress}
            depositDone={hasDeposit()}
            walletDone={hasWithdrawalNumber()}
            onDeposit={() => navigate({ to: "/deposit" })}
            onWallet={() => navigate({ to: "/link-withdrawal" })}
            onBack={() => setView("main")}
          />
        ) : null}

        {view === "main" ? (
          <>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[16px] font-extrabold text-[#ffcf5a]">
              <span className="grid h-4 w-3.5 place-items-center rounded-[3px] bg-[#e4232a] text-[9px] text-[#ffcf5a]">
                福
              </span>
              লাল খামের বৃষ্টি
            </p>

            <div className="mt-2 flex items-center justify-center gap-1.5">
              <span className="text-[12px] font-semibold text-white/90">অবশিষ্ট সময়</span>
              {[
                { v: time.h, l: "ঘণ্টা" },
                { v: time.m, l: "মিনিট" },
                { v: time.s, l: "সেকেন্ড" },
              ].map((b, i) => (
                <div key={b.l} className="flex items-center gap-1">
                  {i > 0 ? <span className="text-white">:</span> : null}
                  <span className="flex flex-col items-center">
                    <span className="grid h-8 w-10 place-items-center rounded-lg bg-[#2b2b2b] text-[18px] font-extrabold text-white">
                      {b.v}
                    </span>
                    <span className="text-[9px] text-white/80">{b.l}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-1 flex min-h-0 flex-1 items-center justify-center">
              <img src={cardClaim.url} alt="লাল খাম" className="max-h-full w-auto" />
            </div>

            <button
              type="button"
              onClick={startClaim}
              className="mx-auto mt-2 block w-[66%] rounded-full bg-gradient-to-b from-[#ffd98a] to-[#f0a63c] py-2.5 text-[16px] font-extrabold text-[#7a3d05] shadow-[0_6px_16px_rgba(0,0,0,0.4)] active:scale-95"
            >
              দাবি করুন
            </button>

            <Progress value={progress} />
            <WinnersFeed rows={wins} />
          </>
        ) : null}

        {view === "zoom" ? (
          <div className="grid min-h-0 flex-1 place-items-center">
            <img
              src={cardRed.url}
              alt="কার্ড খোলা হচ্ছে"
              className="h-[160px] w-auto animate-[reward-zoom_1s_ease-in_forwards]"
            />
          </div>
        ) : null}

        {view === "drop" ? (
          <CardRain burst={burst} left={left} onPick={openCard} />
        ) : null}
      </div>

      {won !== null ? (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 px-6 backdrop-blur-sm">
          <div className="w-full max-w-[340px] animate-[reward-prize-in_320ms_cubic-bezier(0.22,1,0.36,1)_forwards] text-center">
            <div className="relative">
              <img
                src={winFrame.url}
                alt="অভিনন্দন! আপনি পেয়েছেন"
                className="w-full animate-[reward-prize-glow_2s_ease-in-out_infinite] object-contain [image-rendering:auto] [transform:translateZ(0)]"
              />
              <p className="absolute left-1/2 top-[68%] w-full -translate-x-1/2 -translate-y-1/2 text-[34px] font-extrabold tracking-tight text-[#d21f2c] drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">
                ৳{won.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setWon(null);
                setBurst(false);
                if (claimsLeft() <= 0) setView("main");
                else setView("drop");
              }}
              className="-mt-4 w-[70%] rounded-full bg-gradient-to-b from-[#ffe27a] to-[#f0a63c] py-2.5 text-[17px] font-extrabold text-[#7a3d05] shadow-[0_6px_16px_rgba(240,166,60,0.45)] active:scale-95"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type RainCard = { id: number; lane: number; duration: number; delay: number };

const LANES = 4;
const CARD_H = 78;

/** Endless rain of red cards; tapping any card opens it and reveals the win. */
function CardRain({
  burst,
  left,
  onPick,
}: {
  burst: boolean;
  left: number;
  onPick: () => void;
}) {
  const [cards, setCards] = useState<RainCard[]>([]);
  const nextId = useRef(0);

  // Spawn one straight-falling card per lane on a loop so rows keep coming.
  useEffect(() => {
    if (burst) return;
    const spawn = () => {
      const batch: RainCard[] = Array.from({ length: LANES }).map((_, lane) => ({
        id: nextId.current++,
        lane,
        duration: 3.6,
        delay: lane * 0.12,
      }));
      setCards((cur) => [...cur.slice(-32), ...batch]);
    };
    spawn();
    const id = window.setInterval(spawn, 1100);
    return () => window.clearInterval(id);
  }, [burst]);

  return (
    <div className="relative mt-2 min-h-0 flex-1 overflow-hidden">
      {cards.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-label="কার্ড খুলুন"
          onClick={onPick}
          className="absolute top-0 animate-[reward-rain_linear_forwards] will-change-transform"
          style={{
            left: `${(100 / LANES) * c.lane + 100 / LANES / 2}%`,
            marginLeft: `-${CARD_H * 0.36}px`,
            animationDuration: `${c.duration}s`,
            animationDelay: `${c.delay}s`,
          }}
        >
          <img
            src={cardRed.url}
            alt=""
            className="w-auto object-contain drop-shadow-[0_8px_18px_rgba(255,80,60,0.45)]"
            style={{ height: `${CARD_H}px` }}
          />
        </button>
      ))}
      <p className="pointer-events-none absolute inset-x-0 bottom-8 text-center text-[14px] font-bold text-[#ffcf5a]">
        কার্ডে ক্লিক করে খুলুন
      </p>
      <p className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[13px] font-bold text-white/85">
        আজ বাকি আছে {left} টি কার্ড
      </p>
    </div>
  );
}

function Progress({ value }: { value: number }) {
  return (
    <div className="mx-auto mt-2 flex w-[86%] items-center rounded-full bg-[#2b2b2b] p-0.5">
      <div className="relative h-4 flex-1 overflow-hidden rounded-full bg-[#1c1c1c]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#ffd98a] to-[#f0a63c]"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="ml-2 pr-2 text-[12px] font-bold text-white">{value.toFixed(2)}%</span>
    </div>
  );
}

const ROW_HOLD = 1400;
const ROW_SLIDE = 550;

function WinnersFeed({ rows }: { rows: WinRow[] }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [rowH, setRowH] = useState(0);
  const [idx, setIdx] = useState(0);
  const [sliding, setSliding] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || rows.length === 0) return;
    const measure = () => setRowH(el.clientHeight / 3);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rows.length]);

  // Step one row up, hold, repeat — like the reference video.
  useEffect(() => {
    if (rows.length === 0) return;
    let slideTimer = 0;
    const id = window.setInterval(() => {
      setSliding(true);
      slideTimer = window.setTimeout(() => {
        setIdx((v) => (v + 1) % rows.length);
        setSliding(false);
      }, ROW_SLIDE);
    }, ROW_HOLD + ROW_SLIDE);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(slideTimer);
    };
  }, [rows.length]);

  if (rows.length === 0) return null;

  // 3 rows fill the frame; the 4th only exists while sliding and stays clipped.
  const count = sliding ? 4 : 3;
  const visible = Array.from({ length: count }).map((_, i) => rows[(idx + i) % rows.length]!);

  return (
    <div className="relative mt-2 aspect-[1920/647] w-full shrink-0">
      <img
        src={winnersFrame.url}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-fill"
      />
      <div
        ref={boxRef}
        className="absolute bottom-[24%] left-[16%] right-[6%] top-[18%] overflow-hidden"
      >
        <ul
          style={{
            transform: `translateY(${sliding && rowH ? -rowH : 0}px)`,
            transition: sliding ? `transform ${ROW_SLIDE}ms ease-in-out` : "none",
          }}
        >
          {rowH
            ? visible.map((r, i) => (
                <li
                  key={`${r.key}-${idx}-${i}`}
                  className="flex items-center justify-between gap-2 px-3 text-[12px]"
                  style={{ height: `${rowH}px` }}
                >
                  <span className="font-extrabold text-white">{r.name}</span>
                  <span className="font-extrabold text-[#ffcf5a]">
                    ৳ {r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </span>
                </li>
              ))
            : null}
        </ul>
      </div>

    </div>
  );
}



function TasksView({
  progress,
  depositDone,
  walletDone,
  onDeposit,
  onWallet,
  onBack,
}: {
  progress: number;
  depositDone: boolean;
  walletDone: boolean;
  onDeposit: () => void;
  onWallet: () => void;
  onBack: () => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-center text-[14px] font-semibold text-white">
        আপনার টিকিট দাবি করার কাজটি সম্পূর্ণ করুন
      </p>
      <Progress value={progress} />

      <div className="mt-3 space-y-3">
        <TaskCard
          label="৫০০ টাকা ডিপোজিট করুন পুরস্কার জিতুন"
          action="ডিপোজিট করুন"
          done={depositDone}
          onAction={onDeposit}
          highlight
        />
        <TaskCard
          label="আপনার উত্তোলনের নাম্বারটি সেটআপ করুন"
          action="সম্পূর্ণ করুন"
          done={walletDone}
          onAction={onWallet}
        />
      </div>

      <button
        type="button"
        onClick={onBack}
        className="mx-auto mt-4 block text-[14px] text-white/85 underline active:scale-95"
      >
        ফিরে যান
      </button>
    </div>
  );
}

function TaskCard({
  label,
  action,
  done,
  onAction,
  highlight,
}: {
  label: string;
  action: string;
  done: boolean;
  onAction: () => void;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[#6f6f6f]/85 px-3 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-white">{label}</p>
        <button
          type="button"
          onClick={onAction}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold active:scale-95 ${
            highlight
              ? "bg-gradient-to-b from-[#ffd98a] to-[#f0a63c] text-[#7a3d05]"
              : "bg-[#4b4b4b] text-white"
          }`}
        >
          {action}
        </button>
      </div>
      <div className="mt-2 flex items-center rounded-full bg-[#1c1c1c] p-0.5">
        <div className="relative h-4 flex-1 overflow-hidden rounded-full">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#ffd98a] to-[#f0a63c]"
            style={{ width: done ? "100%" : "0%" }}
          />
          <span className="absolute right-2 top-0 text-[11px] font-bold leading-4 text-white">
            {done ? 1 : 0}
          </span>
        </div>
      </div>
    </div>
  );
}
