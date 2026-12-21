/** Client-safe SEO helpers: page registry + head() meta builder. */

import ogAsset from "@/assets/v81-restored-raxclub1-logo.png.asset.json";
import roundLogoAsset from "@/assets/v81-restored-em-profile.png.asset.json";

export const SITE_ORIGIN = "https://id-preview--de73163f-6860-4fa3-aad7-98efa80ea101.lovable.app";

/** Social preview card image (absolute https URL). */
export const SEO_OG_IMAGE = ogAsset.url;

/** Brand crest used for search-result branding. */
export const SEO_LOGO_IMAGE = roundLogoAsset.url;

export type SeoPage = {
  path: string;
  label: string;
  title: string;
  description: string;
  /** Optional page-specific share/search image (absolute https URL). */
  image?: string;
  /** Google search tags (comma separated) used when the admin adds none. */
  keywords?: string;
};

/** Site-wide default search tags — admin can override from the panel. */
export const SEO_SITE_KEYWORDS =
  "raxclub1.world, raxclub1, raxclub1 login, raxclub1 register, অনলাইন গেমিং বাংলাদেশ, bkash deposit game, nagad deposit game";

/** Fallbacks used when the admin has not customised a page yet. */
export const SEO_PAGES: SeoPage[] = [
  {
    path: "/",
    label: "Home Entry",
    title: "raxclub1.world | বাংলাদেশের অনলাইন গেমিং সাইট | দ্রুত উত্তোলন",
    description:
      "raxclub1.world – বাংলাদেশের অনলাইন গেমিং প্ল্যাটফর্ম। ১,০০০+ গেম, ২৪/৭ সাপোর্ট ও নিরাপদ লেনদেন।",
    keywords: "raxclub1.world, raxclub1, online gaming bangladesh",
  },
  {
    path: "/register",
    label: "Register",
    title: "রেজিস্ট্রেশন — raxclub1.world",
    description:
      "raxclub1.world এ নতুন একাউন্ট খুলুন এক মিনিটে — সাইনআপ বোনাস, ইনস্ট্যান্ট ডিপোজিট ও নিরাপদ উত্তোলন।",
    keywords:
      "raxclub1 register, raxclub1.world registration, raxclub1 sign up, raxclub1 রেজিস্ট্রেশন",
  },
  {
    path: "/login",
    label: "Login",
    title: "লগইন — raxclub1.world",
    description:
      "raxclub1.world একাউন্টে লগইন করুন ফোন নাম্বার ও পাসওয়ার্ড দিয়ে — ২৪/৭ নিরাপদ অ্যাক্সেস।",
    keywords: "raxclub1 login, raxclub1.world login, raxclub1 সাইন ইন, raxclub1 লগইন",
  },
  {
    path: "/account",
    label: "Profile",
    title: "raxclub1.world - রেজিস্টার করুন ও এখনই ৳৫০০ সাইন আপ বোনাস পান!",
    description:
      "মজাদার ক্যাসিনো গেম, বাজি ধরা এবং বড় জয়ের জন্য raxclub1.world আপনার পছন্দের জায়গা।",
    image: SEO_LOGO_IMAGE,
    keywords:
      "raxclub1.world, raxclub1, raxclub1 profile, raxclub1 account, raxclub1 প্রোফাইল, raxclub1 ব্যালেন্স, raxclub1 সাইন আপ বোনাস",
  },
  {
    path: "/home",
    label: "Home",
    title: "raxclub1.world — বাংলাদেশের অনলাইন গেমিং ও লাইভ ক্যাসিনো",
    description:
      "raxclub1.world এ খেলুন ১,০০০+ স্লট, ক্র্যাশ, অ্যাভিয়েটর ও লাইভ ক্যাসিনো গেম — bKash/Nagad ইনস্ট্যান্ট ডিপোজিট, দ্রুত উত্তোলন ও ২৪/৭ কাস্টমার সাপোর্ট।",
    keywords:
      "raxclub1.world, raxclub1 game lobby, raxclub1 slot, raxclub1 live casino, aviator game bd, raxclub1 গেম",
  },
  {
    path: "/promotion",
    label: "Promotion",
    title: "প্রোমোশন ও রেফার বোনাস — raxclub1.world",
    description: "রেফার কোড শেয়ার করে বন্ধু আনুন এবং raxclub1.world এ প্রতিদিন বোনাস জিতুন।",
    keywords: "raxclub1 bonus, raxclub1 promotion, raxclub1 refer code, raxclub1 বোনাস",
  },
  {
    path: "/deposit",
    label: "Deposit",
    title: "ডিপোজিট — bKash ও Nagad | raxclub1.world",
    description: "raxclub1.world এ bKash বা Nagad দিয়ে সেকেন্ডেই ডিপোজিট করুন, ২৪/৭ অটো গেটওয়ে।",
    keywords: "raxclub1 deposit, raxclub1 bkash deposit, raxclub1 nagad deposit, raxclub1 ডিপোজিট",
  },
  {
    path: "/support",
    label: "Support",
    title: "কাস্টমার সাপোর্ট — raxclub1.world",
    description: "raxclub1.world এর ২৪/৭ কাস্টমার সাপোর্ট টিমের সাথে সরাসরি কথা বলুন।",
    keywords: "raxclub1 support, raxclub1 live chat, raxclub1 helpline, raxclub1 সাপোর্ট",
  },
  {
    path: "/forgot-password",
    label: "Forgot Password",
    title: "পাসওয়ার্ড রিসেট — raxclub1.world",
    description: "raxclub1.world একাউন্টের পাসওয়ার্ড ভুলে গেলে ফোন নাম্বার দিয়ে রিসেট করুন।",
    keywords: "raxclub1 password reset, raxclub1 forgot password, raxclub1 পাসওয়ার্ড",
  },
];

/** Sitelinks Google may show under the main result — same site, different sections. */
export const SEO_SITELINKS = [
  { path: "/register", name: "রেজিস্ট্রেশন" },
  { path: "/login", name: "লগইন" },
  { path: "/account", name: "প্রোফাইল" },
  { path: "/promotion", name: "প্রোমোশন ও বোনাস" },
  { path: "/support", name: "কাস্টমার সাপোর্ট" },
];

export function seoFallback(path: string): SeoPage {
  return (
    SEO_PAGES.find((p) => p.path === path) ?? {
      path,
      label: path,
      title: "raxclub1.world",
      description: "raxclub1.world — বাংলাদেশের অনলাইন গেমিং প্লাটফর্ম।",
    }
  );
}

const absolute = (path: string) => `${SITE_ORIGIN}${path === "/" ? "" : path}`;

function mergeKeywords(...lists: (string | undefined)[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of (list ?? "").split(",")) {
      const tag = raw.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(tag);
    }
  }
  return out.join(", ");
}

export type SeoLoaded = {
  title?: string;
  description?: string;
  image_url?: string;
  keywords?: string;
  site_keywords?: string;
  site_name?: string;
} | null;

/** Builds a route head() payload from admin-managed values with static fallbacks. */
export function seoHead(path: string, loaded?: SeoLoaded) {
  const base = seoFallback(path);
  const siteName = loaded?.site_name?.trim() || "raxclub1.world";
  const rebrand = (value: string) => value
    .replace(/(?:www\.)?trclub1\.com|trclub\.com|tr\s?club1|tr\s?club/gi, "raxclub1.world")
    .replace(/raxclub1\.world/gi, siteName);
  const title = rebrand(loaded?.title?.trim() || base.title);
  const description = rebrand(loaded?.description?.trim() || base.description);
  const oldImage = loaded?.image_url?.trim();
  const image = oldImage && !/trclub/i.test(oldImage) ? oldImage : base.image || SEO_OG_IMAGE;
  const square = image === SEO_LOGO_IMAGE;
  const url = absolute(path);
  const keywords = mergeKeywords(
    loaded?.keywords ? rebrand(loaded.keywords) : undefined,
    base.keywords,
    loaded?.site_keywords ? rebrand(loaded.site_keywords) : SEO_SITE_KEYWORDS,
  );

  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: title,
      description,
      keywords,
      inLanguage: "bn-BD",
      isPartOf: { "@type": "WebSite", "@id": `${SITE_ORIGIN}/#website`, name: siteName, url: SITE_ORIGIN },
      primaryImageOfPage: { "@type": "ImageObject", url: image },
    },
  ];

  if (path !== "/" && path !== "/home") {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: siteName, item: SITE_ORIGIN },
        { "@type": "ListItem", position: 2, name: base.label, item: url },
      ],
    });
  }

  if (path === "/" || path === "/home") {
    graph.push({
      "@type": "ItemList",
      name: `${siteName} সেকশন`,
      itemListElement: SEO_SITELINKS.map((s, i) => ({
        "@type": "SiteNavigationElement",
        position: i + 1,
        name: s.name,
        url: absolute(s.path),
      })),
    });
  }

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "keywords", content: keywords },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: siteName },
      { property: "og:locale", content: "bn_BD" },
      { property: "og:image", content: image },
      { property: "og:image:width", content: square ? "387" : "1498" },
      { property: "og:image:height", content: square ? "310" : "350" },
      { name: "twitter:card", content: square ? "summary" : "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
      },
    ],
  };
}
