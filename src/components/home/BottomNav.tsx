import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getCurrentAccount } from "@/lib/user-data";
import homeIcon from "@/assets/v81-restored-em-nav-home.png.asset.json";
import promoIcon from "@/assets/v81-restored-em-nav-promo.png.asset.json";
import centerIcon from "@/assets/v81-restored-em-nav-deposit.png.asset.json";
import rewardIcon from "@/assets/v81-restored-em-nav-reward.png.asset.json";
import memberIcon from "@/assets/v81-restored-em-nav-account.png.asset.json";

import { useBranding } from "@/lib/branding";
import { useLanguage } from "@/lib/i18n/context";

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
  const { t } = useLanguage();
  const [loggedIn, setLoggedIn] = useState(true);

  useEffect(() => {
    setLoggedIn(Boolean(getCurrentAccount()));
  }, [pathname]);

  return (
    <nav className="arcade-nav fixed inset-x-0 bottom-0 z-30" aria-label={t("প্রধান মেনু")}>
      <div className="arcade-nav-shell">
      <div aria-hidden="true" className="arcade-nav-frame" />
      {brand.navBar && <img src={brand.navBar} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-fill" />}
      <ul className="arcade-nav-items">
        {items.map((item) => {
          const isActive =
            pathname === item.match || (item.match === "/home" && pathname === "/");
          return (
            <li key={item.label} className="min-w-0">
              <Link
                to={item.to}
                className={`arcade-nav-link ${item.center ? "arcade-nav-deposit" : ""} ${isActive ? "arcade-nav-active" : ""}`}
                aria-label={t(item.label)}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => {
                  if (item.match === "/account" && !loggedIn) {
                    e.preventDefault();
                    navigate({ to: "/login" }).catch(() => undefined);
                  }
                }}
              >
                <span className="arcade-nav-icon">
                  <img
                    src={item.icon}
                    alt=""
                    aria-hidden="true"
                    width={64}
                    height={64}
                    className={`arcade-nav-image ${item.match === "/home" ? "arcade-nav-home-image" : ""}`}
                  />
                </span>
                <span className="arcade-nav-label">
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      </div>
    </nav>
  );
}
