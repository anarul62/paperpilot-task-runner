import { AdminRecentWinners } from "./AdminRecentWinners";
import { AdminWebsiteColors } from "./AdminWebsiteColors";
import { GoogleLoginCard } from "./GoogleLoginCard";
import { AdminPromotionMessage } from "./AdminPromotionMessage";
import { useWebsiteSection, WebsiteSettingsNavigation, WebsiteSettingsSection } from "./WebsiteSettingsNavigation";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { toast } from "@/lib/i18n/toast";
import { ArrowDown, ArrowUp, ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { AdminCard, admBtn, admInput } from "@/components/admin/AdminShell";
import { adminPass } from "@/lib/admin-data";
import { getBranding, saveSiteCurrency, saveWebsiteSettings, uploadWebsiteImage } from "@/lib/branding.functions";
import { DEFAULT_BANNER_KEYS, DEFAULT_FOOTER_CERT, DEFAULT_FOOTER_PAYMENT, DEFAULT_FOOTER_PROVIDER, DEFAULT_ICON, DEFAULT_LOGO, DEFAULT_NAV_BAR, DEFAULT_NOTICE, DEFAULT_PROMO_BANNER, DEFAULT_SITE_NAME, DEFAULT_SPLASH, resolveBannerUrl } from "@/lib/branding";
import { HOME_CATEGORIES, type CategorySettings, type HomeCategoryKey } from "@/lib/home-categories";
import { activeLanguages, type Language } from "@/lib/i18n/translate";

type Settings = {
  siteName: string;
  logoUrl: string;
  iconUrl: string;
  splashUrl: string;
  navBarUrl: string;
  currency?: string;
  footerPaymentUrl?: string;
  footerProviderUrl?: string;
  footerCertUrl?: string;
  promoBannerUrl?: string;
  noticeText?: string;
  categories?: CategorySettings | undefined;
  languages?: string | undefined;
  banners: string[];
};

type ImgKey = "logoUrl" | "iconUrl" | "splashUrl" | "navBarUrl" | "footerPaymentUrl" | "footerProviderUrl" | "footerCertUrl" | "promoBannerUrl";

const MAX_MB = 8;

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("error", () => reject(new Error("Failed to read image")));
    reader.addEventListener("load", () => resolve(migrationText(reader.result)));
    reader.readAsDataURL(file);
  });
}

function ImagePicker({
  label,
  disabled,
  onPick,
}: {
  label: string;
  disabled: boolean;
  onPick: (file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={`${admBtn} flex flex-1 items-center justify-center gap-2 disabled:opacity-60`}
      >
        <ImagePlus className="h-4 w-4" /> {label}
      </button>
    </>
  );
}

export function AdminWebsite() {
  const router = useRouter();
  const selected = useWebsiteSection();
  const [s, setS] = useState<Settings | null>(null);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState("৳");
  const [master, setMaster] = useState("");

  useEffect(() => {
    void getBranding()
      .then((b) => {
        const v0 = b ?? { siteName: "", logoUrl: "", iconUrl: "", splashUrl: "", navBarUrl: "", banners: [] };
        const v = { ...v0, navBarUrl: v0.navBarUrl ?? "" };
        setS(v);
        setName(v.siteName || DEFAULT_SITE_NAME);
        setNotice(v.noticeText || DEFAULT_NOTICE);
        setCur(v.currency || "৳");
      })
      .catch(() => toast.error("Settings failed to load"));
  }, []);

  const persist = async (next: Settings, okMsg = "has been saved") => {
    setBusy(true);
    try {
      const saved = await saveWebsiteSettings({ data: { password: adminPass(), ...next } });
      setS(saved);
      await router.invalidate();
      toast.success(okMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
    setBusy(false);
  };

  

  const replaceImage = async (key: ImgKey, file: File) => {
    if (!s) return;
    setBusy(true);
    try {
      const url = await upload(file);
      setBusy(false);
      await persist({ ...s, [key]: url }, "Image updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setBusy(false);
    }
  };

  if (!s) {
    return <p className="py-6 text-center text-[14px] opacity-70">Loading...</p>;
  }

  const banners = s.banners.length > 0 ? s.banners : DEFAULT_BANNER_KEYS;
  const usingDefaultBanners = s.banners.length === 0;

  const addBanner = async (file: File) => {
    setBusy(true);
    try {
      const url = await upload(file);
      setBusy(false);
      await persist({ ...s, banners: [...banners, url] }, "Banner added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setBusy(false);
    }
  };

  const replaceBanner = async (index: number, file: File) => {
    setBusy(true);
    try {
      const url = await upload(file);
      setBusy(false);
      const next = [...banners];
      next[index] = url;
      await persist({ ...s, banners: next }, "Banner updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setBusy(false);
    }
  };

  const moveBanner = (index: number, dir: -1 | 1) => {
    const to = index + dir;
    if (to < 0 || to >= banners.length) return;
    const next = [...banners];
    [next[index], next[to]] = [next[to]!, next[index]!];
    void persist({ ...s, banners: next }, "Order updated");
  };

  const removeBanner = (index: number) => {
    if (banners.length <= 1) {
      toast.error("At least one banner is required");
      return;
    }
    if (!window.confirm("Delete this banner?")) return;
    void persist({ ...s, banners: banners.filter((_, i) => i !== index) }, "Banner deleted");
  };

  const cats: CategorySettings = s.categories ?? {};
  const saveCat = (key: HomeCategoryKey, patch: { img?: string; off?: boolean }, msg: string) =>
    persist({ ...s, categories: { ...cats, [key]: { ...cats[key], ...patch } } }, msg);

  const toggleCat = (key: HomeCategoryKey) => {
    const turningOff = !cats[key]?.off;
    const activeCount = HOME_CATEGORIES.filter((c) => !cats[c.key]?.off).length;
    if (turningOff && activeCount <= 1) {
      toast.error("At least one category must stay on");
      return;
    }
    void saveCat(key, { off: turningOff }, turningOff ? "Category disabled" : "Category enabled");
  };

  const replaceCatImage = async (key: HomeCategoryKey, file: File) => {
    setBusy(true);
    try {
      const url = await upload(file);
      setBusy(false);
      await saveCat(key, { img: url }, "Category image updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      setBusy(false);
    }
  };

  const imageBlock = (
    title: string,
    key: ImgKey,
    fallback: string,
    previewCls: string,
    hint: string,
  ) => (
    <AdminCard title={title}>
      <div className="flex items-center justify-center rounded-xl border border-adm-border bg-adm-red-dark p-3">
        {s[key] || fallback ? <img src={s[key] || fallback} alt={title} className={previewCls} /> : null}
      </div>
      <p className="mt-2 text-[12px] opacity-70">{hint}</p>
      <div className="mt-3 flex gap-2">
        <ImagePicker label="Upload new image" disabled={busy} onPick={(f) => void replaceImage(key, f)} />
        {s[key] ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void persist({ ...s, [key]: "" }, "Reverted to previous image")}
            className={`${admBtn} flex items-center gap-1.5 bg-muted text-foreground disabled:opacity-60`}
          >
            <RotateCcw className="h-4 w-4" /> Default
          </button>
        ) : null}
      </div>
    </AdminCard>
  );

  return (
    <div className="space-y-3">
      <WebsiteSettingsNavigation selected={selected} />
      {selected === "colors" ? <AdminWebsiteColors /> : null}
      <WebsiteSettingsSection id="promotion" selected={selected}><AdminPromotionMessage /></WebsiteSettingsSection>
      <WebsiteSettingsSection id="recent-winners" selected={selected}><AdminRecentWinners /></WebsiteSettingsSection>
      <WebsiteSettingsSection id="google" selected={selected}>
      <GoogleLoginCard />
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="languages" selected={selected}>
      <AdminCard title="Website Languages">
        <p className="text-[12px] opacity-70">Only enabled languages will appear in the site language menu. At least one must be enabled.</p>
        <div className="mt-3 space-y-2">
          {([["bn", "Bangla"], ["en", "English"], ["ur", "اردو"]] as [Language, string][]).map(([code, label]) => {
            const on = activeLanguages(s.languages).includes(code);
            return (
              <div key={code} className="flex items-center justify-between rounded-xl border border-adm-border bg-adm-red-dark px-3 py-2">
                <span className="font-semibold" translate="no">{label}</span>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={on}
                  onClick={() => {
                    const cur = activeLanguages(s.languages);
                    const next = on ? cur.filter((l) => l !== code) : [...cur, code];
                    if (next.length === 0) { toast.error("At least one language must stay on"); return; }
                    void persist({ ...s, languages: next.join(",") }, on ? "Language disabled" : "Language enabled");
                  }}
                  className={`${admBtn} px-4 py-1.5 text-[13px] disabled:opacity-60 ${on ? "" : "bg-muted text-foreground"}`}
                >
                  {on ? "Active" : "Inactive"}
                </button>
              </div>
            );
          })}
        </div>
      </AdminCard>
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="notice" selected={selected}>
      <AdminCard title="Notice / Announcement">
        <p className="text-[12px] opacity-70">
          Change the scrolling notice text displayed below the homepage slider from here।
        </p>
        <textarea
          value={notice}
          maxLength={300}
          rows={3}
          onChange={(e) => setNotice(e.target.value)}
          placeholder={DEFAULT_NOTICE}
          className={`${admInput} mt-3`}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const clean = notice.trim();
            void persist({ ...s, noticeText: clean === DEFAULT_NOTICE ? "" : clean }, "Notice saved");
          }}
          className={`${admBtn} mt-3 w-full disabled:opacity-60`}
        >
          {busy ? "Saving..." : "SAVE NOTICE"}
        </button>
      </AdminCard>
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="name" selected={selected}>
      <AdminCard title="Site Name">
        <p className="text-[12px] opacity-70">
          This name will appear everywhere the site name is displayed (header, support, page title, app download bar)।
        </p>
        <input
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder={DEFAULT_SITE_NAME}
          className={`${admInput} mt-3`}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const clean = name.trim();
            void persist({ ...s, siteName: clean === DEFAULT_SITE_NAME ? "" : clean }, "Site name saved");
          }}
          className={`${admBtn} mt-3 w-full disabled:opacity-60`}
        >
          {busy ? "Saving..." : "SAVE NAME"}
        </button>
      </AdminCard>
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="currency" selected={selected}>
      <AdminCard title="Site Currency">
        <p className="text-[12px] opacity-70">
          This symbol will appear in place of the currency symbol (৳) across the site. Master admin password required to change।
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {["৳", "₨", "$", "₹", "USDT"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCur(c)}
              className={`rounded-lg border border-adm-border px-3 py-1.5 text-[14px] font-bold ${cur === c ? "bg-adm-blue text-adm-bg" : ""}`}
            >
              {c}
            </button>
          ))}
        </div>
        <input value={cur} maxLength={8} onChange={(e) => setCur(e.target.value)} placeholder="৳" className={`${admInput} mt-3`} />
        <input
          type="password"
          value={master}
          onChange={(e) => setMaster(e.target.value)}
          placeholder="Master admin password"
          autoComplete="off"
          className={`${admInput} mt-2`}
        />
        <button
          type="button"
          disabled={busy || !master || !cur.trim()}
          onClick={() => {
            setBusy(true);
            void saveSiteCurrency({ data: { password: adminPass(), masterPassword: master, currency: cur.trim() } })
              .then(async (saved) => {
                setS(saved);
                setMaster("");
                await router.invalidate();
                toast.success("Currency changed");
              })
              .catch((err) => toast.error(err instanceof Error ? err.message : "Save failed"))
              .finally(() => setBusy(false));
          }}
          className={`${admBtn} mt-3 w-full disabled:opacity-60`}
        >
          SAVE CURRENCY
        </button>
      </AdminCard>
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="logo" selected={selected}>
      {imageBlock(
        "Logo",
        "logoUrl",
        DEFAULT_LOGO,
        "h-12 w-auto max-w-full object-contain",
        "Shown in home header, side menu, login, and register pages. Wide PNG (transparent background) is best.",
      )}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="icon" selected={selected}>
      {imageBlock(
        "App Icon",
        "iconUrl",
        DEFAULT_ICON,
        "h-20 w-20 rounded-2xl object-cover",
        "Shown on app download bar, support page, invite page, and browser tab. Square image recommended.",
      )}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="splash" selected={selected}>
      {imageBlock(
        "Splash Image (Site launch screen)",
        "splashUrl",
        DEFAULT_SPLASH,
        "h-48 w-auto rounded-lg object-cover",
        "This image displays for 1 second upon site launch. Upload a portrait (mobile size) image.",
      )}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="navigation" selected={selected}>
      {imageBlock(
        "Bottom Nav Bar Image",
        "navBarUrl",
        DEFAULT_NAV_BAR,
        "h-16 w-full object-fill",
        "Background image for bottom menu bar. Wide PNG (around 1920×350) recommended.",
      )}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="promotion-banner" selected={selected}>
      {imageBlock("Promotion Page Banner", "promoBannerUrl", DEFAULT_PROMO_BANNER, "h-auto w-full rounded-lg object-cover", "Promotions page top hero banner image.")}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="footer-payment" selected={selected}>
      {imageBlock("Footer: Payment Method", "footerPaymentUrl", DEFAULT_FOOTER_PAYMENT, "h-auto w-full object-contain", "Payment Method image at the bottom of the homepage. Wide PNG is best.")}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="footer-provider" selected={selected}>
      {imageBlock("Footer: Game Provider", "footerProviderUrl", DEFAULT_FOOTER_PROVIDER, "h-auto w-full object-contain", "Game Provider image at the bottom of the homepage. Wide PNG is best.")}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="footer-certificates" selected={selected}>
      {imageBlock("Footer: Certificates", "footerCertUrl", DEFAULT_FOOTER_CERT, "h-auto w-full object-contain", "Footer certificate image (18+, Curacao, etc.).")}
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="categories" selected={selected}>
      <AdminCard title="Game Categories (Home Page)">
        <p className="mb-3 text-[12px] opacity-70">
          Change homepage category button images, and enable/disable any category. Disabling hides it from the site।
        </p>
        <ul className="space-y-2">
          {HOME_CATEGORIES.map((c) => {
            const o = cats[c.key];
            const on = !o?.off;
            return (
              <li
                key={c.key}
                className={`flex items-center gap-2 rounded-xl border border-adm-border bg-adm-red-dark p-2 ${on ? "" : "opacity-60"}`}
              >
                <img src={o?.img || c.img} alt={c.label} className="h-12 w-16 shrink-0 object-contain" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold">{c.label}</p>
                  <p className={`text-[11px] font-semibold ${on ? "text-adm-blue" : "text-destructive"}`}>
                    {on ? "Active" : "Disabled"}
                  </p>
                </div>
                <label
                  className={`cursor-pointer rounded-lg border border-adm-border px-2 py-1.5 text-[12px] font-semibold ${busy ? "pointer-events-none opacity-40" : ""}`}
                >
                  Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void replaceCatImage(c.key, file);
                    }}
                  />
                </label>
                {o?.img ? (
                  <button
                    type="button"
                    aria-label="Default Image"
                    disabled={busy}
                    onClick={() => void saveCat(c.key, { img: "" }, "Default image restored")}
                    className="rounded-lg border border-adm-border p-1.5 disabled:opacity-40"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${c.label} ${on ? "turn off" : "Enable"}`}
                  disabled={busy}
                  onClick={() => toggleCat(c.key)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? "bg-adm-blue" : "bg-muted"}`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-background transition-all ${on ? "left-[22px]" : "left-0.5"}`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[12px] opacity-70">Recommended size: transparent PNG, approx. 612×408.</p>
      </AdminCard>
      </WebsiteSettingsSection>
      <WebsiteSettingsSection id="banners" selected={selected}>
      <AdminCard title={`Home Banners (${banners.length})`}>
        {usingDefaultBanners ? (
          <p className="mb-2 text-[12px] opacity-70">Currently showing default banners.</p>
        ) : null}
        <ul className="space-y-3">
          {banners.map((b, i) => (
            <li key={`${b}-${i}`} className="rounded-xl border border-adm-border bg-adm-red-dark p-2">
              <img
                src={resolveBannerUrl(b)}
                alt={`Banner ${i + 1}`}
                className="aspect-[1200/608] w-full rounded-lg object-cover"
              />
              <div className="mt-2 flex items-center gap-1.5">
                <span className="mr-auto text-[13px] font-bold">#{i + 1}</span>
                <button
                  type="button"
                  aria-label="Top"
                  disabled={busy || i === 0}
                  onClick={() => moveBanner(i, -1)}
                  className="rounded-lg border border-adm-border p-2 disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Below"
                  disabled={busy || i === banners.length - 1}
                  onClick={() => moveBanner(i, 1)}
                  className="rounded-lg border border-adm-border p-2 disabled:opacity-40"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <label
                  className={`cursor-pointer rounded-lg border border-adm-border px-2.5 py-1.5 text-[13px] font-semibold ${busy ? "pointer-events-none opacity-40" : ""}`}
                >
                  Replace
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void replaceBanner(i, file);
                    }}
                  />
                </label>
                <button
                  type="button"
                  aria-label="Delete"
                  disabled={busy}
                  onClick={() => removeBanner(i)}
                  className="rounded-lg border border-adm-border p-2 text-destructive disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] opacity-70">Best size 1200×608. Maximum 12 banners.</p>
        <div className="mt-2 flex gap-2">
          <ImagePicker
            label="Add Banner"
            disabled={busy || banners.length >= 12}
            onPick={(f) => void addBanner(f)}
          />
          {!usingDefaultBanners ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Reset all banners to default?"))
                  void persist({ ...s, banners: [] }, "Default banner restored");
              }}
              className={`${admBtn} flex items-center gap-1.5 bg-muted text-foreground disabled:opacity-60`}
            >
              <RotateCcw className="h-4 w-4" /> Default
            </button>
          ) : null}
        </div>
        {busy ? <p className="mt-2 text-center text-[13px] opacity-70">wait...</p> : null}
      </AdminCard>
      </WebsiteSettingsSection>
    </div>
  );
}

const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) throw new Error("Images only");
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Image must be less than ${MAX_MB}MB`);
    const dataUrl = await readFile(file);
    const { url } = await uploadWebsiteImage({ data: { password: adminPass(), dataUrl } });
    return url;
  };



function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
