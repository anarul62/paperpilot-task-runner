import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Copy } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { SupportButton } from "@/components/SupportButton";
import { FakeWithdrawalProof, type ProofEntry } from "@/components/records/FakeWithdrawalProof";
import { listLiveWithdrawals } from "@/lib/withdrawals.functions";
import avatar from "@/assets/v81-restored-profile-picture.webp.asset.json";
import avatarDefault from "@/assets/v81-restored-avatar.png.asset.json";
import liveBanner from "@/assets/v81-restored-live-withdrawal-banner-v2.png.asset.json";

export const Route = createFileRoute("/live-withdrawal")({
  component: LiveWithdrawalPage,
  head: () => ({
    meta: [
      { title: "Live Withdrawal Record — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Live Withdrawal Record — মেম্বারদের সফল উত্তোলনের প্রমাণ, অর্ডার নাম্বার ও সময় লাইভ দেখুন।",
      },
      { property: "og:title", content: "Live Withdrawal Record — raxclub1.world" },
      { property: "og:description", content: "লাইভ উত্তোলন রেকর্ড ও প্রমাণ।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

/** Default profile avatar shows most of the time; the plain one appears rarely. */
const pickAvatar = () => (Math.random() < 0.8 ? avatar.url : avatarDefault.url);

type Post = {
  key: string;
  uid: string;
  amount: number;
  order: string;
  time: string;
  photo: string;
  entries: ProofEntry[];
};

const rnd = (min: number, max: number) => min + Math.random() * (max - min);
const pad = (n: number) => String(n).padStart(2, "0");

const UID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** Cryptographically random characters for site-style member UIDs. */
const randChars = (n: number) => {
  const out: string[] = [];
  const buf = new Uint32Array(n);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < n; i += 1) buf[i] = Math.floor(Math.random() * 0xffffffff);
  for (let i = 0; i < n; i += 1) out.push(UID_CHARS[buf[i]! % UID_CHARS.length]!);
  return out.join("");
};

/** Site style UID: t + 10 crypto-random alphanumeric characters (e.g. t2a860rfd46). */
const fakeUidCode = () => `t${randChars(10)}`;

/** Every generated UID and visible masked UID stays unique for the whole browser session. */
const usedUids = new Set<string>();
const usedMasks = new Set<string>();
const maskOf = (s: string) => `${s.slice(0, 3)}*****${s.slice(-3)}`;
const UID_SESSION_KEY = "gc_live_withdrawal_used_uids";

const restoreUsedUids = () => {
  if (typeof window === "undefined" || usedMasks.size > 0) return;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(UID_SESSION_KEY) ?? "[]");
    if (!Array.isArray(saved)) return;
    for (const value of saved) {
      if (typeof value === "string") usedMasks.add(value);
    }
  } catch {
    // A fresh in-memory registry is still collision-safe for this page session.
  }
};

const rememberMask = (mask: string) => {
  usedMasks.add(mask);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(UID_SESSION_KEY, JSON.stringify([...usedMasks]));
  } catch {
    // Keep using the in-memory registry when browser storage is unavailable.
  }
};

const freshUidCode = () => {
  restoreUsedUids();
  let uid = fakeUidCode();
  while (usedUids.has(uid) || usedMasks.has(maskOf(uid))) {
    uid = fakeUidCode();
  }
  usedUids.add(uid);
  rememberMask(maskOf(uid));
  return uid;
};

/** Same rule for every post: first 3 chars + ***** + last 3 chars. */
const maskUid = (uid: string) => {
  const s = uid || "".toLowerCase().replace(/[^a-z0-9]/g, "");
  const padded = s.length >= 6 ? s : (s + fakeUidCode()).slice(0, 11);
  return maskOf(padded);
};

const fmtTime = (d: Date) => {
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(h)}:${pad(
    d.getMinutes(),
  )}:${pad(d.getSeconds())} ${ampm}`;
};

/** Never show a moment in the future — clamp everything to the current time. */
const safeDate = (input: Date | string | number) => {
  const d = new Date(input);
  const now = Date.now();
  return !Number.isFinite(d.getTime()) || d.getTime() > now ? new Date(now) : d;
};

/** Every post (and every row inside its proof) gets its own order number. */
const makeOrder = (d: Date) => {
  const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  let tail = "";
  while (tail.length < 15) tail += String(Math.floor(rnd(0, 10)));
  return `W${day}${tail}`;
};

/** Proof rows share the post moment but each keeps its own minute/second. */
const makeEntries = (base: Date, count: number): ProofEntry[] => {
  const rows: ProofEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const when = new Date(base.getTime() - Math.floor(rnd(0, 120)) * 1000);
    rows.push({
      order: makeOrder(when),
      amount: Math.round(rnd(2000, 34000) / 100) * 100,
      time: fmtTime(when),
    });
  }
  return rows;
};

/** A post is always stamped with the exact moment it is pushed — never a past time. */
const makeFakePost = (): Post => {
  const now = new Date();
  const entries = makeEntries(now, Math.floor(rnd(1, 4)));
  const randomKey = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${now.getTime()}-${randChars(16)}`;
  return {
    key: `f-${randomKey}`,
    uid: maskUid(freshUidCode()),
    amount: entries.reduce((sum, e) => sum + e.amount, 0),
    order: makeOrder(now),
    time: fmtTime(now),
    photo: pickAvatar(),
    entries,
  };
};

function LiveWithdrawalPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [leaving, setLeaving] = useState<Post | null>(null);
  const navigate = useNavigate();
  const realQueue = useRef<Post[]>([]);
  const seenOrders = useRef<Set<string>>(new Set());

  const push = useCallback((post: Post) => {
    // Top card slides up and fades away; the new one rises in from the bottom.
    setPosts((prev) => {
      const top = prev.length >= 2 ? prev[0] : null;
      if (top) {
        setLeaving(top);
        window.setTimeout(() => setLeaving((l) => (l === top ? null : l)), 700);
      }
      return [...prev, post].slice(-2);
    });
  }, []);

  useEffect(() => {
    setPosts([makeFakePost(), makeFakePost()]);
    let timer = 0;
    const loop = () => {
      push(realQueue.current.shift() ?? makeFakePost());
      timer = window.setTimeout(loop, 5000);
    };
    timer = window.setTimeout(loop, 5000);
    return () => window.clearTimeout(timer);
  }, [push]);

  // Real confirmed member withdrawals join the same live feed.
  useEffect(() => {
    const sync = () => {
      void listLiveWithdrawals()
        .then((rows) => {
          const fresh = rows.filter((r) => !seenOrders.current.has(r.order));
          for (const r of fresh) seenOrders.current.add(r.order);
          for (const r of fresh.toReversed()) {
            const when = safeDate(r.createdAt);
            realQueue.current.push({
              key: `r${r.order}`,
               // The live feed identity is generated independently for every post,
               // so repeated member records can never display the same UID.
               uid: maskUid(freshUidCode()),
              amount: r.amount,
              order: r.order,
              time: fmtTime(when),
              photo: pickAvatar(),
              entries: [{ order: r.order, amount: r.amount, time: fmtTime(when) }],
            });
          }
        })
        .catch(() => undefined);
    };
    sync();
    const timer = window.setInterval(sync, 20000);
    return () => window.clearInterval(timer);
  }, []);

  

  return (
    <div className="min-h-screen bg-[oklch(0.96_0.002_250)] pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-dep-card px-3 py-3.5">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-dep-text active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <h1 className="flex-1 pr-8 text-center text-[19px] font-extrabold">Live withdrawal record</h1>
      </header>

      <div className="mx-auto w-full max-w-md px-3">
        <img
          src={liveBanner.url}
          alt="Live withdrawal"
          width={1901}
          height={382}
          className="mt-2 block w-full"
        />

        <div className="relative mt-3 space-y-3 overflow-hidden">
          {leaving && (
            <article
              key={`leave-${leaving.key}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 animate-[slide-up-out_0.7s_ease-in_forwards] rounded-2xl bg-dep-card p-3 shadow-[0_4px_14px_-10px_rgba(0,0,0,0.4)]"
            >
              <PostCardBody post={leaving} copy={copy} />
            </article>
          )}
          {posts.map((p, i) => (
            <article
              key={p.key}
              className={`rounded-2xl bg-dep-card p-3 shadow-[0_4px_14px_-10px_rgba(0,0,0,0.4)] ${
                i === posts.length - 1 ? "animate-[slide-up-in_0.6s_ease-out]" : ""
              }`}
            >
              <PostCardBody post={p} copy={copy} />
            </article>
          ))}
        </div>
      </div>

      <SupportButton />
    </div>
  );
}

function PostCardBody({ post: p, copy }: { post: Post; copy: (v: string) => void }) {
  return (
    <>
      <div className="flex items-center gap-2">
                <img
                  src={p.photo}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  width={96}
                  height={96}
                  className="h-10 w-10 rounded-full object-cover"
                />
                <p className="flex-1 text-[15px] font-extrabold tracking-wide">{p.uid}</p>
                <span className="rounded-full bg-[oklch(0.68_0.15_155)]/12 px-2.5 py-1 text-[13px] font-bold text-rec-green">
                  Success
                </span>
              </div>

              <div className="mt-2.5">
                <FakeWithdrawalProof entries={p.entries} />
              </div>

              <dl className="mt-2.5 space-y-1.5 border-t border-[oklch(0.9_0.004_250)] pt-2.5 text-[14px]">
                <div className="flex items-center justify-between">
                  <dt className="text-dep-muted">Amount</dt>
                  <dd className="font-extrabold text-[oklch(0.72_0.17_60)]">
                    ৳
                    {p.amount.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-dep-muted">Time</dt>
                  <dd>{p.time}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-dep-muted">Order number</dt>
                  <dd className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{p.order}</span>
                    <button
                      type="button"
                      aria-label="অর্ডার নাম্বার কপি"
                      onClick={() => copy(p.order)}
                      className="active:scale-90"
                    >
                      <Copy className="h-4 w-4 text-dep-muted" />
                    </button>
                  </dd>
                </div>
              </dl>
    </>
  );
}

const copy = (value: string) => {
    void navigator.clipboard?.writeText(value);
    toast.success("কপি হয়েছে");
  };
