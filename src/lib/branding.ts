import { getRouteApi } from "@tanstack/react-router";
import type { CategorySettings } from "@/lib/home-categories";
import { activeLanguages, type Language } from "@/lib/i18n/translate";
import logoAsset from "@/assets/v81-restored-raxclub1-logo.png.asset.json";
import iconAsset from "@/assets/v81-restored-em-profile.png.asset.json";

import footPay from "@/assets/v81-payment-methods.png.asset.json";
import footProv from "@/assets/v81-game-providers.png.asset.json";
import footCert from "@/assets/v81-restored-certificates.png.asset.json";
import promoDefault from "@/assets/v81-promo-banner.webp.asset.json";
import splashDefault from "@/assets/v81-restored-raxclub1-splash.png.asset.json";
import banner1 from "@/assets/v81-restored-em-banner-welcome.jpg.asset.json";
import banner2 from "@/assets/v81-restored-em-banner-livecasino.jpg.asset.json";
import banner3 from "@/assets/v81-restored-em-banner-slots.jpg.asset.json";
import banner4 from "@/assets/v81-restored-em-banner-crash.jpg.asset.json";

export const DEFAULT_CURRENCY = "৳";
export const DEFAULT_SITE_NAME = "raxclub1.world";
export const DEFAULT_LOGO = logoAsset.url;
export const DEFAULT_ICON = iconAsset.url;
export const DEFAULT_SPLASH = splashDefault.url;
export const DEFAULT_NAV_BAR = "";
export const DEFAULT_FOOTER_PAYMENT = footPay.url;
export const DEFAULT_FOOTER_PROVIDER = footProv.url;
export const DEFAULT_FOOTER_CERT = footCert.url;
export const DEFAULT_PROMO_BANNER = promoDefault.url;
export const DEFAULT_NOTICE = "নতুন সদস্যরা ৫০০ টাকা পর্যন্ত ১০০% স্বাগতম বোনাস পাবেন। 🌙 🔥 দৈনিক লগইন";

/** Built-in banners, referenced from saved settings as "default:0".."default:3". */
export const DEFAULT_BANNERS = [banner1.url, banner2.url, banner3.url, banner4.url];
export const DEFAULT_BANNER_KEYS = DEFAULT_BANNERS.map((_, i) => `default:${i}`);

export type BrandingData = {
  siteName: string;
  logoUrl: string;
  iconUrl: string;
  splashUrl: string;
  navBarUrl?: string;
  currency?: string;
  footerPaymentUrl?: string;
  footerProviderUrl?: string;
  footerCertUrl?: string;
  promoBannerUrl?: string;
  noticeText?: string;
  categories?: CategorySettings | undefined;
  languages?: string | undefined;
  googleClientId?: string;
  banners: string[];
} | null;

export type Branding = {
  siteName: string;
  logo: string;
  icon: string;
  splash: string;
  navBar: string;
  currency: string;
  footerPayment: string;
  footerProvider: string;
  footerCert: string;
  promoBanner: string;
  notice: string;
  categories: CategorySettings;
  languages: Language[];
  googleClientId: string;
  banners: string[];
};

export function resolveBannerUrl(value: string) {
  const m = /^default:(\d)$/.exec(value);
  if (m) return DEFAULT_BANNERS[Number(m[1])] ?? "";
  return value;
}

export function resolveBranding(data: BrandingData | undefined): Branding {
  const banners = (data?.banners ?? []).map(resolveBannerUrl).filter(Boolean);
  return {
    siteName: data?.siteName?.trim() || DEFAULT_SITE_NAME,
    logo: data?.logoUrl || DEFAULT_LOGO,
    icon: data?.iconUrl || DEFAULT_ICON,
    splash: data?.splashUrl || DEFAULT_SPLASH,
    navBar: data?.navBarUrl || DEFAULT_NAV_BAR,
    currency: data?.currency?.trim() || DEFAULT_CURRENCY,
    footerPayment: data?.footerPaymentUrl || DEFAULT_FOOTER_PAYMENT,
    footerProvider: data?.footerProviderUrl || DEFAULT_FOOTER_PROVIDER,
    footerCert: data?.footerCertUrl || DEFAULT_FOOTER_CERT,
    promoBanner: data?.promoBannerUrl || DEFAULT_PROMO_BANNER,
    notice: data?.noticeText?.trim() || DEFAULT_NOTICE,
    categories: data?.categories ?? {},
    languages: activeLanguages(data?.languages),
    googleClientId: data?.googleClientId?.trim() ?? "",
    banners: banners.length > 0 ? banners : DEFAULT_BANNERS,
  };
}

/** Swaps the built-in site name inside any text for the admin-chosen one. */
export function brandText(text: string, siteName: string) {
  if (!siteName || siteName === DEFAULT_SITE_NAME) return text;
  return text.replace(/raxclub1\.world/gi, siteName);
}

const rootApi = getRouteApi("__root__");

export function useBranding(): Branding {
  const data = rootApi.useLoaderData();
  return resolveBranding(data?.branding);
}
