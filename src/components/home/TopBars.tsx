import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Download, Menu, RefreshCw, Star, X } from "lucide-react";
import { toast } from "sonner";
import { useBranding } from "@/lib/branding";
import defaultAvatar from "@/assets/em-profile.png.asset.json";
import pmAccount from "@/assets/pm-account.png.asset.json";
import pmMail from "@/assets/pm-mail.png.asset.json";
import pmService from "@/assets/pm-service.png.asset.json";
import pmLogout from "@/assets/pm-logout.png.asset.json";
import profileMenuBg from "@/assets/profile-menu-bg.png.asset.json";
import { SideMenu } from "@/components/home/SideMenu";
import { getBalance, getCurrentAccount, logout, refreshBalanceFromDb } from "@/lib/user-data";
import { getSiteConfig } from "@/lib/site.functions";
import { LanguageSelector } from '@/components/LanguageSelector';
import { promptInstall } from "@/lib/pwa-install";



export function DownloadAppBar() {
  const brand = useBranding();
  const [open, setOpen] = useState(true);
  const [apkUrl, setApkUrl] = useState("");

  useEffect(() => {
    getSiteConfig()
      .then((c) => setApkUrl(c.apkUrl))
      .catch(() => undefined);
  }, []);

  if (!open) return null;

  return (
    <div className="flex items-center gap-2.5 border-b border-home-neon/30 bg-gradient-to-r from-home-surface-2 via-home-surface to-home-surface-2 px-2.5 py-1.5">
      <img
        src={brand.icon}
        alt={`${brand.siteName} app`}
        width={64}
        height={64}
        className="h-9 w-9 shrink-0 rounded-lg object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-foreground">
          {brand.siteName} App ডাউনলোড করুন
        </p>
        <div className="mt-0.5 flex gap-0.5 text-home-blue">
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className="h-3 w-3 fill-current" />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          void (async () => {
            if (await promptInstall()) return;
            if (apkUrl) {
              window.location.href = apkUrl;
              return;
            }
            toast.info("ব্রাউজার মেনু থেকে \"Add to Home Screen\" চাপুন");
          })();
        }}
        className="relative flex shrink-0 items-center gap-1 overflow-hidden rounded-full bg-home-blue px-3 py-1.5 text-[12px] font-bold text-foreground shadow-[0_0_14px_-2px_var(--home-blue)] animate-dl-pulse active:scale-95"
      >
        <Download className="h-3.5 w-3.5 animate-dl-bounce" />
        Download
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-full w-1/2 skew-x-[-20deg] bg-foreground/25 animate-dl-shine" />
      </button>
      <button
        type="button"
        aria-label="Close"
        onClick={() => setOpen(false)}
        className="shrink-0 text-home-muted"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}


export function HomeHeader() {
  const brand = useBranding();
  const [spinning, setSpinning] = useState(false);
  const [balance, setBalance] = useState(0);
  const [loggedIn, setLoggedIn] = useState(true);
  // Same profile photo as the Account page (falls back to the default picture).
  const [photo, setPhoto] = useState(defaultAvatar.url);

  useEffect(() => {
    const acc = getCurrentAccount();
    setLoggedIn(Boolean(acc));
    if (acc?.avatar) setPhoto(acc.avatar);
    setBalance(getBalance());
    void refreshBalanceFromDb().then((v) => {
      if (v !== null) setBalance(v);
    });
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();

  const refresh = () => {
    setSpinning(true);
    void refreshBalanceFromDb().then((v) => {
      setBalance(v !== null ? v : getBalance());
    });
    window.setTimeout(() => setSpinning(false), 700);
    toast.success("ব্যালেন্স আপডেট হয়েছে");
  };


  return (
    <header className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-home-blue/20 bg-gradient-to-b from-home-surface to-home-bg px-3 py-2">
      <SideMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
      <button
        type="button"
        aria-label="Menu"
        onClick={() => setMenuOpen(true)}
        className="text-home-blue active:scale-90"
      >
        <Menu className="h-6 w-6" />
      </button>

      <img
        src={brand.logo}
        alt={brand.siteName}
        data-downloadable
        width={1498}
        height={350}
        className="h-8 w-auto max-w-[150px] sm:max-w-[200px] justify-self-start object-contain"
      />
      <div className="flex shrink-0 items-center gap-2">
        <LanguageSelector />
        {loggedIn ? (
          <>
            <div className="flex items-center gap-1.5 rounded-full border border-home-gold/25 bg-[oklch(0.12_0.03_163)] px-3 py-1.5">
              <span className="text-[13px] font-bold tracking-tight text-foreground">
                ৳ {balance.toFixed(2)}
              </span>
              <button
                type="button"
                aria-label="ব্যালেন্স রিফ্রেশ"
                onClick={refresh}
                className="active:scale-90"
              >
                <RefreshCw className={`h-4 w-4 text-home-muted ${spinning ? "animate-spin" : ""}`} />
              </button>
            </div>
            <span aria-hidden="true" className="h-5 w-px bg-home-muted/40" />
            <button
              type="button"
              aria-label="প্রোফাইল মেনু"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-0.5 rounded-full border border-home-gold/40 bg-[oklch(0.12_0.03_163)] p-0.5 pr-1 shadow-[0_0_12px_-4px_var(--home-gold)] active:scale-95"
            >
              <img
                src={photo}
                alt=""
                aria-hidden="true"
                width={64}
                height={64}
                className="h-7 w-7 rounded-full object-cover"
              />
              <ChevronDown className="h-4 w-4 text-home-muted" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigate({ to: "/login" })}
              className="rounded-lg border border-home-neon/50 px-3.5 py-1.5 text-[13px] font-bold text-home-neon active:scale-95"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/register" })}
              className="rounded-lg bg-home-hot px-3.5 py-1.5 text-[13px] font-bold text-white shadow-[0_0_12px_-2px_var(--home-hot)] active:scale-95"
            >
              Register
            </button>
          </>
        )}
      </div>

      {profileOpen && loggedIn ? (
        <>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => setProfileOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            className="absolute right-2 top-full z-50 mt-1 w-64 overflow-hidden rounded-2xl border border-home-gold/35 bg-home-bg bg-cover bg-center shadow-[0_14px_30px_-10px_oklch(0_0_0/0.7)]"
            style={{ backgroundImage: `url(${profileMenuBg.url})` }}
          >
            <div className="flex items-center gap-3 border-b border-home-gold/20 bg-home-surface/40 px-3.5 py-3">
              <img
                src={photo}
                alt=""
                aria-hidden="true"
                width={96}
                height={96}
                className="h-12 w-12 shrink-0 rounded-full border-2 border-home-gold/70 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold text-home-gold">
                  {getCurrentAccount()?.nickname || "Member"}
                </p>
                <p className="mt-0.5 inline-block rounded bg-home-bg px-1.5 py-0.5 font-mono text-[11px] text-home-muted">
                  UID {getCurrentAccount()?.uid ?? "—"}
                </p>
              </div>
            </div>
            <ul className="p-1.5">
              {[
                { label: "My account", to: "/my-account" as const, img: pmAccount.url },
                { label: "Mail", to: "/internal-message" as const, img: pmMail.url },
                { label: "Customer Service", to: "/support" as const, img: pmService.url },
              ].map(({ label, to, img }) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void navigate({ to });
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-[13px] font-medium text-foreground active:bg-home-surface-2"
                  >
                    <img src={img} alt="" aria-hidden="true" className="h-8 w-8 shrink-0 object-contain" />
                    <span className="flex-1 text-left">{label}</span>
                    <ChevronRight className="h-4 w-4 text-home-muted" />
                  </button>
                </li>
              ))}
              <li className="mt-1 border-t border-home-gold/15 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                    void navigate({ to: "/login" });
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-[13px] font-medium text-destructive active:bg-home-surface-2"
                >
                  <img src={pmLogout.url} alt="" aria-hidden="true" className="h-8 w-8 shrink-0 object-contain" />
                  <span className="flex-1 text-left">Logout</span>
                  <ChevronRight className="h-4 w-4 text-home-muted" />
                </button>
              </li>
            </ul>
          </div>
        </>
      ) : null}
    </header>
  );
}
