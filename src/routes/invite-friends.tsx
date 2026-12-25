import { createFileRoute, useNavigate } from "@tanstack/react-router";
import top1Img from "@/assets/v81-restored-top-1.png.asset.json";
import top2Img from "@/assets/v81-restored-top-2.png.asset.json";
import top3Img from "@/assets/v81-restored-top-3.jpg.asset.json";
import bonus1Img from "@/assets/v81-restored-bonus-1.png.asset.json";
import goalsImg from "@/assets/v81-restored-goals.png.asset.json";
import bonus3Img from "@/assets/v81-restored-bonus-3.png.asset.json";
import bonus4Img from "@/assets/v81-restored-bonus-4.png.asset.json";
import incomeImg from "@/assets/v81-restored-income.png.asset.json";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Copy, Download, HelpCircle, Medal, Send, Trophy } from "lucide-react";
import fbIcon from "@/assets/v81-restored-img_facebook.png.asset.json";
import xIcon from "@/assets/v81-restored-twitter-BKLPUcTb.svg.asset.json";
import tgIcon from "@/assets/v81-restored-img_tg.png.asset.json";
import waIcon from "@/assets/v81-restored-img_wa.png.asset.json";
import { toast } from "@/lib/i18n/toast";
import { SupportButton } from "@/components/SupportButton";
import noData from "@/assets/v81-restored-no-data-Dd1z0Pfm.svg.asset.json";
import { useBranding } from "@/lib/branding";
import { getCurrentAccount } from "@/lib/user-data";
import { getMyReferralSummary } from "@/lib/agents.functions";
import {
  claimTier,
  getClaims,
  getQrUrl,
  getRefLink,
  getShareLink,
  getReferral,
  tiers,
  totalIncome,
  type RecordKind,
  type ReferralState,
} from "@/lib/referral";

export const Route = createFileRoute("/invite-friends")({
  component: InviteFriendsPage,
  head: () => ({
    meta: [
      { title: "বন্ধুদের আমন্ত্রণ করুন — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world রেফারেল প্রোগ্রাম — QR ও পার্সোনাল লিংক শেয়ার করে ইনভাইটেশন রিওয়ার্ড, ডিপোজিট ও বেটিং রিবেট আয় করুন।",
      },
      { property: "og:title", content: "বন্ধুদের আমন্ত্রণ করুন — raxclub1.world" },
      { property: "og:description", content: "রেফার করে কমিশন ও অ্যাচিভমেন্ট রিওয়ার্ড নিন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const money = (n: number) =>
  `৳ ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const tabs = ["Overview", "Rewards", "Incomes", "Records"] as const;
type Tab = (typeof tabs)[number];

const releasedToDate = [
  { label: "Invitation Rewards", amount: 407111244, claimed: 354360, emoji: "🌟", img: bonus1Img.url },
  { label: "Achievement Rewards", amount: 244550196, claimed: 170916, emoji: "🏅", img: goalsImg.url },
  { label: "Deposit Rebate", amount: 482947438.61, claimed: 528228, emoji: "💵", img: bonus3Img.url },
  { label: "Betting Rebate", amount: 771447159.56, claimed: 821640, emoji: "⚽", img: bonus4Img.url },
];

const kinds: RecordKind[] = [
  "Invitation Rewards",
  "Achievement Rewards",
  "Deposit Rebate",
  "Betting Rebate",
];

function maskPhone(seed: number) {
  const prefixes = ["01488", "01933", "01712", "01819", "01855", "01611", "01977"];
  const p = prefixes[seed % prefixes.length]!;
  return `${p}***${String(100 + ((seed * 37) % 900))}`;
}

function InviteFriendsPage() {
  const brand = useBranding();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const [state, setState] = useState<ReferralState>({
    registers: 0,
    valid: 0,
    depositors: 0,
    todayIncome: 0,
    yesterdayIncome: 0,
    invitationRewards: 0,
    achievementRewards: 0,
    depositRebate: 0,
    bettingRebate: 0,
    records: [],
  });
  const [claims, setClaims] = useState<number[]>([]);
  const [link, setLink] = useState("");
  const [qr, setQr] = useState("");
  const [kind, setKind] = useState<RecordKind>("Invitation Rewards");
  const [invites, setInvites] = useState(1);
  const [board, setBoard] = useState(0);

  const [summary, setSummary] = useState({ totalIncome: 0, totalReferrals: 0, bonusPerPerson: 0, code: "" });
  useEffect(() => {
    const acc = getCurrentAccount();
    if (!acc) return;
    void getMyReferralSummary({ data: { phone: acc.phone, password: acc.password || "" } })
      .then(setSummary)
      .catch(() => setSummary((s) => ({ ...s, code: acc.uid })));
  }, []);

  useEffect(() => {
    setState(getReferral());
    setClaims(getClaims());
    setLink(getRefLink());
    setQr(getQrUrl(220));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setBoard((b) => b + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const leaderboard = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        phone: maskPhone(board * 5 + i + 3),
        amount: 300 + (((board * 5 + i) * 971) % 15000),
      })),
    [board],
  );

  

  const share = (id: string) => {
    const fresh = getShareLink();
    const text = encodeURIComponent(`${brand.siteName}-এ জয়েন করুন: ${fresh}`);
    const u = encodeURIComponent(fresh);
    const urls: Record<string, string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
      x: `https://twitter.com/intent/tweet?text=${text}`,
      telegram: `https://t.me/share/url?url=${u}&text=${text}`,
      whatsapp: `https://wa.me/?text=${text}`,
      messenger: `https://www.facebook.com/dialog/send?link=${u}&app_id=0&redirect_uri=${u}`,
      line: `https://social-plugins.line.me/lineit/share?url=${u}`,
    };
    window.open(urls[id], "_blank", "noopener,noreferrer");
  };


  const saveCode = () => {
    const a = document.createElement("a");
    a.href = qr;
    a.target = "_blank";
    a.rel = "noopener";
    a.download = "raxclub1-invite-qr.png";
    a.click();
    toast.success("ইনভাইট QR সেভ হচ্ছে");
  };

  const onClaim = (need: number) => {
    const res = claimTier(need);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setState(getReferral());
    setClaims(getClaims());
    toast.success(`${money(res.amount)} রিওয়ার্ড যুক্ত হয়েছে`);
  };

  const filtered = state.records.filter((r) => r.kind === kind);
  const total = filtered.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="min-h-screen bg-dep-card pb-16 text-dep-text">
      <header className="flex items-center gap-3 border-b border-dep-border px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/reward-center" })}
          className="active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
        <h1 className="text-[18px] font-bold">বন্ধুদের আমন্ত্রণ করুন</h1>
      </header>

      <nav className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-3">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`relative pb-2 text-[16px] font-bold ${
              tab === t ? "text-rec-blue" : "text-dep-text"
            }`}
          >
            {t}
            {tab === t ? (
              <span className="absolute -bottom-px left-1/2 h-[3px] w-8 -translate-x-1/2 rounded-full bg-rec-blue" />
            ) : null}
          </button>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-md px-3 pb-8 pt-3">
        {tab === "Overview" ? (
          <>
            <section className="rounded-2xl bg-[oklch(0.96_0.006_265)] p-3">
              <h2 className="text-[16px] font-bold text-rec-purple">Share with your friends</h2>
              <div className="mt-2 flex gap-3">
                <div className="shrink-0">
                  {qr ? (
                    <img
                      src={qr}
                      alt="রেফারেল QR কোড"
                      width={110}
                      height={110}
                      className="h-[110px] w-[110px] rounded-md bg-dep-card p-1"
                    />
                  ) : (
                    <span className="block h-[110px] w-[110px] rounded-md bg-dep-card" />
                  )}
                  <button
                    type="button"
                    onClick={saveCode}
                    className="mt-1.5 flex w-[110px] items-center justify-center gap-1 rounded-md bg-rec-purple py-1.5 text-[12px] font-bold text-dep-card active:scale-95"
                  >
                    <Download className="h-3.5 w-3.5" /> Save invite code
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 rounded-full bg-dep-card px-3 py-2.5">
                    <span className="min-w-0 flex-1 truncate text-[13px] text-dep-muted">
                      {link}
                    </span>
                    <button
                      type="button"
                      aria-label="লিংক কপি"
                      onClick={copyLink}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-rec-purple text-dep-card active:scale-90"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-6 gap-1.5">
                    {[
                      { id: "facebook", label: "f", cls: "", img: fbIcon.url },
                      { id: "x", label: "X", cls: "", img: xIcon.url },
                      { id: "telegram", label: "", cls: "", img: tgIcon.url },
                      { id: "whatsapp", label: "", cls: "", img: waIcon.url },
                      { id: "messenger", label: "", cls: "bg-[oklch(0.62_0.19_250)]", img: "" },
                      { id: "line", label: "LINE", cls: "bg-[oklch(0.7_0.2_150)]", img: "" },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`${s.id} শেয়ার`}
                        onClick={() => share(s.id)}
                        className={`grid aspect-square w-full place-items-center overflow-hidden rounded-lg text-[12px] font-bold text-dep-card ${s.cls} active:scale-90`}
                      >
                        {s.img ? (
                          <img src={s.img} alt={s.id} className="h-full w-full object-contain" />
                        ) : (
                          s.label || <Send className="h-4 w-4" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-3 rounded-2xl bg-gradient-to-br from-[oklch(0.75_0.13_250)] to-[oklch(0.7_0.16_305)] p-4 text-dep-card">
              <p className="text-[16px] font-bold">Income summary</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {[
                  ["Total referral income", money(summary.totalIncome)],
                  ["Total referrals", String(summary.totalReferrals)],
                  ["Referral bonus/person", money(summary.bonusPerPerson)],
                  ["your code", summary.code || "—"],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-dep-card/90 p-3 text-dep-text">
                    <p className="text-[13px] text-dep-muted">{l}</p>
                    <p className="mt-1 break-all text-[18px] font-extrabold text-rec-purple">{v}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {[
                {
                  label: "Today's Income",
                  value: money(state.todayIncome),
                  cls: "from-[oklch(0.78_0.13_240)] to-[oklch(0.72_0.14_235)]",
                },
                {
                  label: "Yesterday's Income",
                  value: money(state.yesterdayIncome),
                  cls: "from-[oklch(0.8_0.11_300)] to-[oklch(0.75_0.14_295)]",
                },
                {
                  label: "Registers",
                  value: String(state.registers),
                  cls: "from-[oklch(0.82_0.1_300)] to-[oklch(0.77_0.12_298)]",
                },
                {
                  label: "Valid Referral",
                  value: String(state.valid),
                  cls: "from-[oklch(0.78_0.13_240)] to-[oklch(0.73_0.14_238)]",
                },
              ].map((c) => (
                <div
                  key={c.label}
                  className={`rounded-2xl bg-gradient-to-br ${c.cls} px-3 py-5 text-center text-dep-card`}
                >
                  <p className="text-[14px]">{c.label}</p>
                  <p className="mt-1 text-[22px] font-extrabold">{c.value}</p>
                </div>
              ))}
            </div>

            <section className="relative mt-3 overflow-hidden rounded-2xl bg-gradient-to-br from-[oklch(0.22_0.09_300)] via-[oklch(0.34_0.14_305)] to-[oklch(0.45_0.17_310)] p-4 text-dep-card">
              <HelpCircle className="absolute right-3 top-3 h-5 w-5 opacity-70" />
              <div className="flex items-start gap-3">
                <img
                  src={brand.icon}
                  alt=""
                  aria-hidden="true"
                  className="h-16 w-16 rounded-2xl object-cover"
                />
                <p className="text-[20px] font-bold leading-tight">এজেন্ট ৪ সুপার কমিশন</p>
              </div>
              <p className="mt-3 text-[30px] font-extrabold text-rec-gold">৳ 6,000.00</p>
              <p className="mt-1 text-center text-[13px]">এজেন্ট ৪ সুপার কমিশন</p>
            </section>

            <h2 className="mt-4 text-center text-[20px] font-extrabold">Rewards Released to Date</h2>
            <div className="mt-3 space-y-2.5">
              {releasedToDate.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center gap-3 rounded-2xl bg-[oklch(0.96_0.006_265)] px-3 py-3"
                >
                  {"img" in r && r.img ? (<img src={r.img} alt="" aria-hidden="true" className="h-10 w-10 object-contain" />) : (<span className="text-[34px] leading-none">{r.emoji}</span>)}
                  <div className="min-w-0">
                    <p className="text-[14px] text-dep-muted">{r.label}</p>
                    <p className="text-[19px] font-extrabold text-rec-purple">{money(r.amount)}</p>
                    <p className="text-[12px] text-dep-muted">{r.claimed} claimed</p>
                  </div>
                </div>
              ))}
            </div>

            <h2 className="mt-5 text-center text-[20px] font-extrabold">Leaderboard</h2>
            <section className="mt-3 rounded-2xl bg-gradient-to-br from-[oklch(0.75_0.13_250)] to-[oklch(0.7_0.16_305)] p-3">
              <div className="flex items-end justify-around pb-3 pt-2 text-center text-dep-card">
                {[
                  { rank: "2nd", img: top2Img.url, name: "ta*****7", amt: 6084348.88, size: "h-20 w-20" },
                  { rank: "1st", img: top1Img.url, name: "01*****3", amt: 9861792, size: "h-24 w-24" },
                  { rank: "3rd", img: top3Img.url, name: "im*****0", amt: 3589602.26, size: "h-20 w-20" },
                ].map((p) => (
                  <div key={p.rank} className="flex flex-col items-center">
                    <span className="text-[16px] font-extrabold text-rec-gold">{p.rank}</span>
                    <img src={p.img} alt="" aria-hidden="true" className={`${p.size} rounded-full object-cover`} />
                    <span className="mt-1 text-[12px]">{p.name}</span>
                    <span className="text-[13px] font-bold">{money(p.amt)}</span>
                  </div>
                ))}
              </div>
              <h3 className="text-[17px] font-bold text-dep-card">Who received the rewards</h3>
              <div className="mt-2 space-y-2">
                {leaderboard.map((l) => (
                  <div
                    key={l.phone}
                    className="flex items-center justify-between rounded-full bg-dep-card/90 px-4 py-2.5 text-[14px] font-semibold"
                  >
                    <span>{l.phone}</span>
                    <span className="text-dep-muted">Received</span>
                    <span>{money(l.amount)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-3 rounded-2xl bg-gradient-to-br from-[oklch(0.78_0.13_15)] to-[oklch(0.66_0.19_300)] p-4 text-dep-card">
              <div className="flex items-center gap-3">
                <img src={incomeImg.url} alt="" aria-hidden="true" className="h-10 w-10 object-contain" />
                <p className="text-[22px] font-extrabold leading-tight">Income calculator</p>
              </div>
              <p className="mt-2 text-center text-[24px] font-extrabold text-rec-gold">
                {money(invites * 6000)}
              </p>
              <p className="mt-1 text-[14px]">
                Invite <span className="font-bold text-rec-gold">{invites}</span> active users,
                expected revenue
              </p>
              <input
                type="range"
                min={1}
                max={100}
                value={invites}
                aria-label="Invite count"
                onChange={(e) => setInvites(Number(e.target.value))}
                className="mt-3 w-full accent-[oklch(0.75_0.13_250)]"
              />
            </section>
          </>
        ) : null}

        {tab === "Rewards" ? (
          <>
            <p className="text-right text-[14px] text-dep-muted">no expiration</p>
            <div className="mt-2 space-y-3">
              {tiers.map((t, i) => {
                const claimed = claims.includes(t.need);
                const ready = state.valid >= t.need && !claimed;
                const Icon = i >= 6 ? Trophy : Medal;
                const ring =
                  i < 2
                    ? "bg-gradient-to-br from-[oklch(0.68_0.09_50)] to-[oklch(0.58_0.1_45)]"
                    : i < 4
                      ? "bg-gradient-to-br from-[oklch(0.86_0.02_260)] to-[oklch(0.74_0.03_260)]"
                      : i < 6
                        ? "bg-gradient-to-br from-[oklch(0.82_0.16_80)] to-[oklch(0.72_0.17_65)]"
                        : "bg-gradient-to-br from-[oklch(0.72_0.14_285)] to-[oklch(0.62_0.17_290)]";
                return (
                  <div
                    key={t.need}
                    className="flex items-center gap-3 rounded-2xl border border-dep-border bg-dep-card px-3 py-3 shadow-[0_4px_14px_-10px_rgba(0,0,0,0.4)]"
                  >
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${ring}`}>
                      <Icon className="h-6 w-6 text-dep-card" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] text-dep-muted">
                        Over {t.need} valid referral in total.
                      </p>
                      <p className="mt-0.5 text-[16px] font-extrabold">
                        <span className="text-rec-gold">◎</span>{" "}
                        {t.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[20px] font-extrabold">
                        {Math.min(state.valid, t.need)}
                        <span className="text-[13px] font-semibold text-dep-muted"> / {t.need}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => onClaim(t.need)}
                        disabled={claimed}
                        className={`mt-1 rounded-full px-4 py-1.5 text-[14px] font-semibold text-dep-card active:scale-95 ${
                          claimed
                            ? "bg-dep-muted"
                            : ready
                              ? "bg-gradient-to-r from-[oklch(0.68_0.16_150)] to-[oklch(0.6_0.18_155)]"
                              : "bg-gradient-to-r from-[oklch(0.85_0.08_240)] to-[oklch(0.83_0.1_300)]"
                        }`}
                      >
                        {claimed ? "Claimed" : ready ? "Claim" : "Available"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}

        {tab === "Incomes" ? (
          <>
            {(
              [
                { title: "Today's Income", value: state.todayIncome, s: state },
                { title: "Total Income", value: totalIncome(state), s: state },
              ] as const
            ).map((block) => (
              <section
                key={block.title}
                className="mt-3 rounded-2xl bg-[oklch(0.96_0.006_265)] px-4 py-4"
              >
                <p className="text-center text-[17px] font-semibold text-dep-muted">
                  {block.title}: <span className="text-rec-blue">{money(block.value)}</span>
                </p>
                <div className="mt-3 border-t border-dep-border pt-1">
                  {[
                    ["Invitation Rewards", money(state.invitationRewards)],
                    ["Achievement Rewards", money(state.achievementRewards)],
                    ["Deposit Rebate", money(state.depositRebate)],
                    ["Betting Rebate", money(state.bettingRebate)],
                    ["Registers", String(state.registers)],
                    ["Valid Referral", String(state.valid)],
                    ["Depositors", String(state.depositors)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-2.5 text-[15px]">
                      <span className="font-bold">{k}</span>
                      <span className="font-semibold">{v}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
            <p className="mt-3 text-[13px] text-dep-muted">
              Note : The system updates the data every 15 minutes.
            </p>
          </>
        ) : null}

        {tab === "Records" ? (
          <>
            <div className="flex items-center gap-2">
              <label className="flex-1">
                <span className="sr-only">Reward kind</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(parseMigrationValue1(e.target.value))}
                  className="w-full rounded-xl border border-rec-blue bg-dep-card px-3 py-2.5 text-[15px] font-semibold text-rec-blue outline-none"
                >
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg bg-[oklch(0.96_0.006_265)] px-3 py-2.5 text-[14px] text-dep-muted">
              <span>Registration date</span>
              <span>Username</span>
              <span>Amount</span>
            </div>

            {filtered.length ? (
              <div className="divide-y divide-dep-border">
                {filtered.map((r, i) => (
                  <div
                    key={`${r.date}-${i}`}
                    className="flex items-center justify-between px-3 py-3 text-[14px]"
                  >
                    <span>{r.date}</span>
                    <span className="truncate">{r.username}</span>
                    <span className="font-bold">{r.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-14">
                <img src={noData.url} alt="" aria-hidden="true" className="h-28 w-28" />
                <p className="text-[17px] font-bold">No records yet</p>
                <p className="max-w-[280px] text-center text-[14px] text-dep-muted">
                  Invite friends to start earning rewards — your records will appear here.
                </p>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-dep-border pt-3 text-[16px] font-bold">
              <span>Total</span>
              <span>{total.toFixed(2)}</span>
            </div>
          </>
        ) : null}
      </main>

      <SupportButton />
    </div>
  );
}

const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(getShareLink());
      toast.success("রেফারেল লিংক কপি হয়েছে!");
    } catch {
      toast.error("কপি করা যায়নি");
    }
  };

function parseMigrationValue1(input: unknown): RecordKind {
  
  if (!migrationScoped33(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped33(value: unknown): value is RecordKind { return (value === "Invitation Rewards" || value === "Achievement Rewards" || value === "Deposit Rebate" || value === "Betting Rebate"); }
