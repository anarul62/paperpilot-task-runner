import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { AuthGlowBackground } from "@/components/AuthGlowBackground";
import { LogoMark } from "@/components/LogoMark";

export function AuthShell({
  title,
  switchText,
  switchLabel,
  switchTo,
  activeTab,
  bengali = false,
  children,
}: {
  title: string;
  switchText: string;
  switchLabel: string;
  switchTo: string;
  activeTab?: "login" | "register";
  bengali?: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const isLogin = activeTab ? activeTab === "login" : title.toLowerCase().includes("login");

  

  return (
    <main className="relative min-h-screen bg-auth-bg">
      <AuthGlowBackground />

      <div className="relative z-10 mx-auto w-full max-w-sm px-5 pb-6 pt-3">
        <div className="relative flex items-center justify-center py-1">
          <button
            type="button"
            aria-label={bengali ? "ফিরে যান" : "Go back"}
            onClick={() => navigate({ to: "/home" })}
            className="absolute left-0 inline-flex h-8 w-8 items-center justify-center rounded-full border border-auth-line/60 bg-auth-panel/70 text-auth-gold backdrop-blur"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={3} />
          </button>
          <LogoMark sparks />
        </div>

        <h1 className="mt-2 text-center text-2xl font-extrabold tracking-wide text-auth-gold drop-shadow-[0_2px_10px_oklch(0.85_0.16_88/0.35)]">
          {title}
        </h1>

        <div className="mt-3 h-px w-full bg-gradient-to-r from-transparent via-auth-gold/40 to-transparent" />

        <div className="mt-3 flex gap-3">
          <Link to="/login" className={tabClass(isLogin)}>
            {bengali ? "লগইন" : "Login"}
          </Link>
          <Link to="/register" className={tabClass(!isLogin)}>
            {bengali ? "রেজিস্ট্রেশন" : "Register"}
          </Link>
        </div>

        <div className="mt-4 rounded-3xl border border-auth-line/45 bg-auth-panel/55 p-4 shadow-[0_18px_45px_-22px_oklch(0.1_0.03_163)] backdrop-blur-md">
          {children}
        </div>

        <p className="mt-3 text-center text-sm text-foreground">
          {switchText}{" "}
          <Link to={switchTo} className="font-semibold text-auth-gold underline">
            {switchLabel}
          </Link>
        </p>
      </div>
    </main>
  );
}

const tabClass = (active: boolean) =>
    active
      ? "flex-1 rounded-full border border-auth-gold bg-gradient-to-b from-auth-gold to-[oklch(0.76_0.15_80)] py-2 text-center text-base font-bold text-[oklch(0.24_0.06_150)] shadow-[0_6px_18px_-8px_var(--auth-gold)]"
      : "flex-1 rounded-full border border-auth-line/60 bg-auth-panel/60 py-2 text-center text-base font-bold text-foreground/60 backdrop-blur";
