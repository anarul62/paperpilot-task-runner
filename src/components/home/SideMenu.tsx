import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ChevronDown,
  Download,
  Gift,
  Headset,
  Info,
  LayoutGrid,
  LogOut,
  RefreshCw,
  Share2,
  Trophy,
  Upload,
  User,
  X,
} from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { useBranding } from "@/lib/branding";
import earnIcon from "@/assets/v81-restored-menu-megaphone.png.asset.json";
import depositIcon from "@/assets/v81-restored-menu-deposit.png.asset.json";
import { getBalance, getCurrentAccount, logout, refreshBalanceFromDb } from "@/lib/user-data";
import { getSiteConfig } from "@/lib/site.functions";
import { Button } from "@/components/ui/button";
import profileIcon from "@/assets/v81-gif_profile_style1.webp.asset.json";
import giftImage from "@/assets/v81-menu-gift.png.asset.json";
import rewardImage from "@/assets/v81-day7Bg-ada1d750.png.asset.json";
import shareImage from "@/assets/v81-icon_05-CWtBSiiz.svg.asset.json";
import downloadImage from "@/assets/v81-restored-icon_download-VlzZNvdm.svg.asset.json";

import gameImage from "@/assets/v81-restored-menu-gamecenter.png.asset.json";
import serviceImage from "@/assets/v81-restored-menu-service.png.asset.json";
import tipImage from "@/assets/v81-restored-menu-tip.png.asset.json";
import walletImage from "@/assets/v81-lottyWallet-qYG3PQeg.svg.asset.json";


type Target =
  | "/home"
  | "/"
  | "/deposit"
  | "/promotion"
  | "/invite-friends"
  | "/reward-center"
  | "/account"
  | "/my-cards"
  | "/game-center";

type Row = { label: string; Icon: typeof Upload; img?: string; lightBackdrop?: boolean; to?: Target; chevron?: boolean };

const rows: Row[] = [
  { label: "Withdraw", Icon: Upload, img: walletImage.url, to: "/my-cards" },
  { label: "Promotions", Icon: Gift, img: giftImage.url, to: "/promotion" },
  { label: "Share & Earn", Icon: Share2, img: shareImage.url, lightBackdrop: true, to: "/invite-friends" },
  { label: "Reward Center", Icon: Trophy, img: rewardImage.url, to: "/reward-center" },
  { label: "Game Center", Icon: LayoutGrid, img: gameImage.url, to: "/game-center" },
  { label: "Account", Icon: User, img: profileIcon.url, to: "/account", chevron: true },
  { label: "Download APP", Icon: Download, img: downloadImage.url, lightBackdrop: true },
  { label: "Customer Service", Icon: Headset, img: serviceImage.url },
  { label: "Help Center", Icon: Info, img: tipImage.url },
  { label: "Logout", Icon: LogOut, to: "/" },
];

export function SideMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const brand = useBranding();
  const navigate = useNavigate();
  const [spin, setSpin] = useState(false);
  const [apkUrl, setApkUrl] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    getSiteConfig()
      .then((c) => setApkUrl(c.apkUrl))
      .catch(() => undefined);
    setLoggedIn(Boolean(getCurrentAccount()));
    setBalance(getBalance());
    if (open) {
      void refreshBalanceFromDb().then((b) => {
        if (typeof b === "number") setBalance(b);
      });
    }
  }, [open]);

  const go = (row: Row) => {
    if (row.label === "Download APP") {
      if (!apkUrl) {
        toast.info("অ্যাপ শীঘ্রই আসছে");
        return;
      }
      onClose();
      window.location.href = apkUrl;
      return;
    }
    if (row.label === "Customer Service" || row.label === "Help Center") {
      onClose();
      navigate({ to: "/support" }).catch(() => undefined);
      return;
    }
    if (!row.to) {
      toast.success(`${row.label} শীঘ্রই যুক্ত হচ্ছে`);
      return;
    }

    if (row.label === "Account" && !loggedIn) {
      onClose();
      navigate({ to: "/login" }).catch(() => undefined);
      return;
    }

    if (row.label === "Logout") {
      logout();
      toast.success("লগআউট হয়েছে");
    }
    onClose();
    navigate({ to: row.to }).catch(() => undefined);
  };


  return (
    <div
      className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="মেনু বন্ধ করুন"
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        className={`absolute inset-y-0 left-0 w-[74%] max-w-[320px] overflow-y-auto border-r border-home-gold/20 bg-gradient-to-b from-home-surface-2 via-home-surface to-home-bg px-3 pb-6 pt-3 transition-transform duration-300 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="relative flex items-center justify-center">
          <img src={brand.logo} alt={brand.siteName} data-downloadable width={1498} height={350} className="h-9 max-w-[200px] w-auto object-contain" />
          <button
            type="button"
            aria-label="বন্ধ"
            onClick={onClose}
            className="absolute right-0 text-foreground active:scale-90"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-home-bg py-3">
          <span className="text-[17px] font-bold text-foreground">
            ৳ {balance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <button
            type="button"
            aria-label="ব্যালেন্স রিফ্রেশ"
            disabled={spin}
            onClick={() => {
              setSpin(true);
              void refreshBalanceFromDb()
                .then((b) => {
                  setBalance(typeof b === "number" ? b : getBalance());
                  toast.success("ব্যালেন্স আপডেট হয়েছে");
                })
                .catch(() => toast.error("রিফ্রেশ ব্যর্থ, আবার চেষ্টা করুন"))
                .finally(() => setSpin(false));
            }}
            className="active:scale-90 disabled:opacity-70"
          >
            <RefreshCw className={`h-5 w-5 text-home-blue ${spin ? "animate-spin" : ""}`} />
          </button>

        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            navigate({ to: "/invite-friends" }).catch(() => undefined);
          }}
          className="mt-3 flex w-full items-center justify-between overflow-hidden rounded-xl bg-gradient-to-r from-home-blue/70 to-home-blue px-3 py-3 active:scale-95"
        >
          <span className="text-[16px] font-extrabold tracking-wide text-foreground">
            SHARE &amp; EARN
          </span>
          <img src={earnIcon.url} alt="" aria-hidden="true" className="h-9 w-9 object-contain" />
        </button>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate({ to: "/deposit" }).catch(() => undefined);
            }}
            className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[oklch(0.85_0.16_88)] to-[oklch(0.72_0.15_78)] px-2.5 py-2.5 text-[oklch(0.24_0.06_150)] active:scale-95"
          >
            <span className="text-[12px] font-extrabold text-foreground">DEPOSIT</span>
            <img src={depositIcon.url} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate({ to: "/promotion" }).catch(() => undefined);
            }}
            className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[oklch(0.58_0.16_152)] to-[oklch(0.68_0.17_146)] px-2.5 py-2.5 active:scale-95"
          >
            <span className="text-[12px] font-extrabold text-foreground">PROMOTION</span>
            <img src={giftImage.url} alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
          </button>
        </div>

        <ul className="mt-2 space-y-2">
          {rows.map((row) => (
            <li key={row.label}>
              <Button
                variant="ghost"
                type="button"
                onClick={() => go(row)}
                className="flex h-auto w-full justify-start gap-3 rounded-xl border border-home-blue/20 bg-home-bg/80 px-3 py-3 text-left hover:bg-home-bg active:scale-95 [&_svg]:size-6"
              >
                {row.img ? (
                  <span className={`grid h-8 w-8 shrink-0 place-items-center ${row.lightBackdrop ? "rounded-full bg-dep-card p-1" : ""}`}>
                    <img src={row.img} alt="" aria-hidden="true" className="h-full w-full object-contain" />
                  </span>
                ) : <row.Icon className="h-6 w-6 shrink-0 text-home-gold" />}
                <span className="flex-1 text-[16px] font-bold text-foreground">{row.label}</span>
                {row.chevron ? <ChevronDown className="h-5 w-5 text-home-muted" /> : null}
              </Button>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-center text-[12px] text-home-muted">18+ · v1.0.0</p>
      </aside>
    </div>
  );
}
