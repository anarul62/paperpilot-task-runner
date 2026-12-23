import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn, Lock, Send, UserRound } from "lucide-react";
import { adminLogin } from "@/lib/admin-data";

function MeshBackground() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full text-adm-blue opacity-25"
      viewBox="0 0 400 800"
      preserveAspectRatio="none"
    >
      <g stroke="currentColor" strokeWidth="0.6" fill="none">
        <path d="M20 120 L120 40 L210 130 L330 60 L380 170 L260 240 L140 190 Z" />
        <path d="M120 40 L210 130 L140 190 L20 120" />
        <path d="M330 60 L260 240 L380 170" />
        <path d="M40 620 L150 560 L250 660 L360 590 L390 720 L230 780 L90 740 Z" />
        <path d="M150 560 L250 660 L230 780 L90 740" />
        <path d="M360 590 L230 780 L390 720" />
      </g>
      <g fill="currentColor">
        {[
          [20, 120],
          [120, 40],
          [210, 130],
          [330, 60],
          [380, 170],
          [260, 240],
          [140, 190],
          [40, 620],
          [150, 560],
          [250, 660],
          [360, 590],
          [390, 720],
          [230, 780],
          [90, 740],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />
        ))}
      </g>
    </svg>
  );
}

/** The panel password unlocks access only for a signed-in administrator. */
export function AdminLoginForm({
  onSuccess,
}: {
  onSuccess: () => void;
  onDeviceLocked?: () => void;
}) {
   
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = () => {
    if (busy) return;
    setBusy(true);
    setError("");
    void (async () => {
      const res = await adminLogin(password, username);
      setBusy(false);
      setPassword("");
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess();
    })();
  };

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-adm-bg px-5">
      <MeshBackground />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          signIn();
        }}
        className="relative w-full max-w-sm rounded-3xl bg-adm-panel/80 px-6 py-9 shadow-[0_0_60px_-20px_var(--adm-blue)] backdrop-blur"
      >
        <h1 className="text-center text-[30px] font-extrabold text-adm-blue">Admin Panel</h1>
        <p translate="no" className="mt-1 text-center text-[15px] text-foreground/75">আগে সাইটে অ্যাডমিন অ্যাকাউন্টে লগইন করুন। মূল অ্যাডমিন হলে ব্যবহারকারীর নাম খালি রেখে প্যানেলের পাসওয়ার্ড দিন।</p>
        <Link to="/login" translate="no" className="mt-3 block text-center text-sm font-semibold text-adm-blue underline">সাইটে লগইন করুন</Link>

        <label className="mt-7 flex items-center gap-3 rounded-2xl bg-adm-field/70 px-4 py-3.5">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username (leave blank if main admin)"
            aria-label="Admin username"
            autoComplete="username"
            className="w-full bg-transparent text-[16px] text-foreground outline-none placeholder:text-foreground/45"
          />
          <UserRound className="h-5 w-5 shrink-0 text-adm-blue" />
        </label>

        <label className="mt-3 flex items-center gap-3 rounded-2xl bg-adm-field/70 px-4 py-3.5">
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            placeholder="Password"
            aria-label="Admin password"
            autoComplete="current-password"
            className="w-full bg-transparent text-[17px] text-foreground outline-none placeholder:text-foreground/45"
          />
          <Lock className="h-5 w-5 shrink-0 text-adm-blue" />
        </label>

        {error ? <p role="alert" translate="no" className="mt-3 text-center text-[14px] text-adm-blue">{error}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-adm-blue-dim to-adm-blue py-3.5 text-[18px] font-bold text-foreground shadow-[0_0_28px_-6px_var(--adm-blue)] active:scale-95"
        >
          <LogIn className="h-5 w-5" /> {busy ? "Checking..." : "Sign In"}
        </button>

        <div className="mt-5 flex items-center justify-end">
          <button
            type="button"
            onClick={() => navigate({ to: "/support" })}
            aria-label="support"
            className="grid h-9 w-9 place-items-center rounded-full bg-adm-blue active:scale-90"
          >
            <Send className="h-4 w-4 text-adm-bg" />
          </button>
        </div>
      </form>
    </main>
  );
}
