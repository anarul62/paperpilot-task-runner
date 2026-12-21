import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Check, Zap } from "lucide-react";
import { SupportButton } from "@/components/SupportButton";
import { getSecurityScore, getWallet, isNicknameChanged, logout } from "@/lib/user-data";
import profileIcon from "@/assets/v81-restored-download_5.svg.asset.json";
import walletIcon from "@/assets/v81-restored-download_10.svg.asset.json";
import lockIcon from "@/assets/v81-restored-download_7.svg.asset.json";
import logoutIcon from "@/assets/v81-restored-download_9.svg.asset.json";

type Search = { focus?: string | undefined };

export const Route = createFileRoute("/security-center")({
  component: SecurityCenterPage,
  validateSearch: (search: Record<string, unknown>): Search => ({
    focus: typeof search["focus"] === "string" ? (search["focus"]) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Security Center — raxclub1.world" },
      {
        name: "description",
        content:
          "raxclub1.world Security Center — withdrawal wallet ও nickname সেট করে অ্যাকাউন্টের সিকিউরিটি লেভেল বাড়ান।",
      },
      { property: "og:title", content: "Security Center — raxclub1.world" },
      { property: "og:description", content: "অ্যাকাউন্টের সিকিউরিটি লেভেল বাড়ান।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function levelName(score: number) {
  if (score >= 100) return "High";
  if (score >= 75) return "Medium";
  return "Low";
}

function SecurityCenterPage() {
  const navigate = useNavigate();
  const { focus } = Route.useSearch();
  const [score, setScore] = useState(0);
  const [wallet, setWalletState] = useState("");
  const [nickDone, setNickDone] = useState(false);

  useEffect(() => {
    setScore(getSecurityScore());
    setWalletState(getWallet());
    setNickDone(isNicknameChanged());
  }, []);

  const level = levelName(score);
  const bars = score >= 100 ? 5 : score >= 75 ? 4 : 1;


  const rows = [
    {
      img: profileIcon.url,
      title: "Personal information",
      sub: "Complete personal information.",
      done: nickDone,
      highlight: focus === "personal",
      onClick: () => navigate({ to: "/my-account" }),
    },
    {
      img: walletIcon.url,
      title: "Link E-wallet",
      sub: wallet ? `Linked: ${wallet}` : "Link E-wallet for withdrawal.",
      done: Boolean(wallet),
      onClick: () => navigate({ to: "/link-withdrawal" }),
    },
    {
      img: lockIcon.url,
      title: "Change login password",
      sub: "Recommended letter and number combination",
      done: true,
      onClick: () => navigate({ to: "/change-password" }),
    },
    {
      img: logoutIcon.url,
      title: "Logout",
      sub: "Logout safely",
      onClick: () => {
        logout();
        navigate({ to: "/" }).catch(() => undefined);
      },
    },
  ];

  return (
    <div className="min-h-screen bg-dep-bg pb-16 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">Security Center</h1>
        <span className="w-6" />
      </header>

      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <div className="flex items-center gap-5 rounded-2xl bg-dep-card px-5 py-5">
          <div className="relative grid h-20 w-20 place-items-center">
            <svg viewBox="0 0 36 36" className="absolute h-20 w-20 -rotate-90">
              <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="3" className="text-dep-border" />
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                className="text-rec-purple transition-all duration-500"
                strokeDasharray={`${(score / 100) * 100.5} 100.5`}
              />
            </svg>
            <span className="text-[20px] font-bold text-rec-blue">{score}</span>
            <span className="absolute bottom-2 text-[10px] text-rec-blue">%</span>
          </div>
          <div>
            <p className="text-[17px] font-bold">Security Level: {level}</p>
            <div className="mt-1 flex gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Zap
                  key={i}
                  className={`h-5 w-5 ${i < bars ? "text-rec-gold" : "text-dep-border"}`}
                  fill="currentColor"
                />
              ))}
            </div>
          </div>
        </div>

        {score < 100 ? (
          <p className="px-3 py-4 text-center text-[15px] font-semibold text-dep-red">
            Your account security level is {level}, Please improve your safety information
          </p>
        ) : (
          <p className="px-3 py-4 text-center text-[15px] font-semibold text-dep-teal">
            Your account security level is High
          </p>
        )}

        <div className="divide-y divide-dep-border overflow-hidden rounded-2xl bg-dep-card">
          {rows.map((r) => (
            <button
              key={r.title}
              type="button"
              onClick={r.onClick}
              ref={(el) => {
                if (r.highlight && el) el.scrollIntoView({ block: "center" });
              }}
              className={`flex w-full items-center gap-3 px-4 py-4 text-left active:bg-dep-bg ${
                r.highlight ? "ring-2 ring-inset ring-dep-red" : ""
              }`}
            >
              <img src={r.img} alt="" aria-hidden="true" className="h-9 w-9 shrink-0" />
              <span className="flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[16px] font-bold">{r.title}</span>
                  {r.done === true ? (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-dep-teal text-dep-card">
                      <Check className="h-3.5 w-3.5" strokeWidth={4} />
                    </span>
                  ) : r.done === false ? (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-dep-red text-[13px] font-bold text-dep-card">
                      !
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-[14px] text-dep-muted">{r.sub}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-dep-muted" />
            </button>
          ))}
        </div>
      </div>

      <SupportButton />
    </div>
  );
}
