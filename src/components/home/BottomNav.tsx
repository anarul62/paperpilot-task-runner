import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getCurrentAccount } from "@/lib/user-data";
import homeIcon from "@/assets/em-nav-home.png.asset.json";
import promoIcon from "@/assets/em-nav-promo.png.asset.json";
import centerIcon from "@/assets/em-nav-deposit.png.asset.json";
import rewardIcon from "@/assets/em-nav-reward.png.asset.json";
import memberIcon from "@/assets/em-nav-account.png.asset.json";
import { useBranding } from "@/lib/branding";

const items = [
  { label: "হোম", icon: homeIcon.url, to: "/home" as const, match: "/home" },
  { label: "প্রোমোশন", icon: promoIcon.url, to: "/promotion" as const, match: "/promotion" },
  { label: "ডিপোজিট", icon: centerIcon.url, to: "/deposit" as const, match: "/deposit", center: true },
  { label: "রিওয়ার্ড", icon: rewardIcon.url, to: "/reward-center" as const, match: "/reward-center" },
  { label: "অ্যাকাউন্ট", icon: memberIcon.url, to: "/account" as const, match: "/account" },
];

export function BottomNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const brand = useBranding();
  const [loggedIn, setLoggedIn] = useState(true);

  useEffect(() => {
    setLoggedIn(Boolean(getCurrentAccount()));
  }, [pathname]);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30">
      {brand.navBar && <img
        src={brand.navBar}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-fill"
      />}
      <ul className="relative mx-auto grid max-w-md grid-cols-5 items-end px-2 pb-3.5 pt-1.5">
        {items.map((item) => {
          const isActive =
            pathname === item.match || (item.match === "/home" && pathname === "/");
          return (
            <li key={item.label} className="min-w-0">
              <Link
                to={item.to}
                className="group flex w-full flex-col items-center gap-1 transition-transform duration-150 active:scale-90"
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => {
                  if (item.match === "/account" && !loggedIn) {
                    e.preventDefault();
                    navigate({ to: "/login" }).catch(() => undefined);
                  }
                }}
              >
                <span
                  className={`relative flex items-center justify-center rounded-full ${
                    item.center ? "-mt-9 h-16 w-16" : "h-11 w-11"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 animate-pulse rounded-full bg-[radial-gradient(circle,oklch(0.85_0.17_85/0.55),transparent_70%)]"
                    />
                  )}
                  <img
                    src={item.icon}
                    alt=""
                    aria-hidden="true"
                    width={64}
                    height={64}
                    className={`relative object-contain transition duration-200 ${
                      item.center ? "h-16 w-16" : "h-10 w-10"
                    } ${
                      isActive
                        ? "-translate-y-1 scale-115 drop-shadow-[0_0_12px_oklch(0.85_0.17_85/0.9)]"
                        : item.center
                          ? "drop-shadow-[0_4px_14px_oklch(0.64_0.17_150/0.65)]"
                          : "opacity-75 grayscale-[30%]"
                    }`}
                  />
                </span>
                <span
                  className={`truncate text-[11px] transition-colors ${
                    isActive
                      ? "font-bold text-home-gold [text-shadow:0_0_8px_oklch(0.85_0.17_85/0.8)]"
                      : "text-home-muted"
                  }`}
                >
                  {item.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-0.5 rounded-full bg-home-gold shadow-[0_0_8px_oklch(0.85_0.17_85)] transition-all duration-300 ${
                    isActive ? "w-6 opacity-100" : "w-0 opacity-0"
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
