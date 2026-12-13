import { supabaseAdmin } from "@/integrations/supabase/client.server";

const NAV_PREFIX = "navbar:";
const CUR_PREFIX = "currency:";
/** Footer images are stored alongside banners as "<prefix><url>" entries. */
const FOOTER_PREFIX = { footerPaymentUrl: "footpay:", footerProviderUrl: "footprov:", footerCertUrl: "footcert:", promoBannerUrl: "promo:" } as const;
const NOTICE_PREFIX = "notice:";
/** Home category overrides (image / disabled) stored as "cats:<json>". */
const CATS_PREFIX = "cats:";
const LANGS_PREFIX = "langs:";
/** Google login: public client ID and server-only secret. */
export const GID_PREFIX = "gid:";
export const GSEC_PREFIX = "gsec:";
/** Customer-service auto replies stored as "sup:<json>". */
export const SUP_PREFIX = "sup:";
const ALL_PREFIXES = ["gcat:", SUP_PREFIX, GID_PREFIX, GSEC_PREFIX, NAV_PREFIX, CUR_PREFIX, NOTICE_PREFIX, CATS_PREFIX, LANGS_PREFIX, ...Object.values(FOOTER_PREFIX)];
export const BRANDING_BUCKET = "site-branding";

export type CategoryOverrides = Record<string, { img?: string | undefined; off?: boolean | undefined } | undefined>;

export type BrandingRow = {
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
  categories?: CategoryOverrides | undefined;
  languages?: string | undefined;
  googleClientId?: string;
  banners: string[];
};

function parseCategories(raw: string): CategoryOverrides {
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: CategoryOverrides = {};
    for (const [k, e] of Object.entries(parseMigrationValue0(v))) {
      if (!e || typeof e !== "object") continue;
      const { img, off } = e as { img?: unknown; off?: unknown };
      out[k] = {
        ...(typeof img === "string" && img ? { img } : {}),
        ...(off === true ? { off: true } : {}),
      };
    }
    return out;
  } catch {
    return {};
  }
}

function serializeCategories(c: CategoryOverrides | undefined) {
  if (!c) return "";
  const clean = Object.fromEntries(
    Object.entries(c)
      .map(([k, e]) => [k, { ...(e?.img ? { img: e.img } : {}), ...(e?.off ? { off: true } : {}) }] as const)
      .filter(([, e]) => Object.keys(e).length > 0),
  );
  return Object.keys(clean).length > 0 ? JSON.stringify(clean) : "";
}

const TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const BRANDING_FILE_RE = /^[a-z0-9-]{8,80}\.(png|jpg|webp|gif)$/;

export async function fetchBranding(): Promise<BrandingRow> {
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("site_name, logo_url, icon_url, splash_url, banners")
    .eq("id", "default")
    .maybeSingle();
  if (error) throw new Error(error.message);
  const all = Array.isArray(data?.banners)
    ? (data.banners as unknown[]).filter((b): b is string => typeof b === "string" && b.length > 0)
    : [];
  // The nav bar image is stored alongside banners as a "navbar:<url>" entry.
  const navEntry = all.find((b) => b.startsWith(NAV_PREFIX));
  const curEntry = all.find((b) => b.startsWith(CUR_PREFIX));
  const banners = all.filter((b) => !ALL_PREFIXES.some((p) => b.startsWith(p)));
  const pick = (p: string) => all.find((b) => b.startsWith(p))?.slice(p.length) ?? "";
  return {
    siteName: (data?.site_name ?? "").trim(),
    logoUrl: data?.logo_url ?? "",
    iconUrl: data?.icon_url ?? "",
    splashUrl: data?.splash_url ?? "",
    navBarUrl: navEntry ? navEntry.slice(NAV_PREFIX.length) : "",
    currency: curEntry ? curEntry.slice(CUR_PREFIX.length) : "",
    footerPaymentUrl: pick(FOOTER_PREFIX.footerPaymentUrl),
    footerProviderUrl: pick(FOOTER_PREFIX.footerProviderUrl),
    footerCertUrl: pick(FOOTER_PREFIX.footerCertUrl),
    promoBannerUrl: pick(FOOTER_PREFIX.promoBannerUrl),
    noticeText: pick(NOTICE_PREFIX),
    categories: parseCategories(pick(CATS_PREFIX) || "{}"),
    googleClientId: pick(GID_PREFIX),
    languages: pick(LANGS_PREFIX),
    banners,
  };
}

export async function saveBranding(patch: BrandingRow) {
  // Currency is only changed through saveCurrency (master password), so keep the stored one.
  const current = await fetchBranding().catch(() => null);
  const currency = patch.currency ?? current?.currency ?? "";
  const keepGoogle = (await readRawBanners()).filter((b) => b.startsWith(GID_PREFIX) || b.startsWith(GSEC_PREFIX) || b.startsWith(SUP_PREFIX) || b.startsWith("gcat:"));
  const { error } = await supabaseAdmin
    .from("site_config")
    .upsert(
      {
        id: "default",
        site_name: patch.siteName.trim(),
        logo_url: patch.logoUrl,
        icon_url: patch.iconUrl,
        splash_url: patch.splashUrl,
        banners: [
          ...patch.banners,
          ...(patch.navBarUrl ? [NAV_PREFIX + patch.navBarUrl] : []),
          ...(currency ? [CUR_PREFIX + currency] : []),
          ...keepGoogle,
          ...((patch.noticeText ?? current?.noticeText ?? "").trim()
            ? [NOTICE_PREFIX + (patch.noticeText ?? current?.noticeText ?? "").trim()]
            : []),
          ...((patch.languages ?? current?.languages ?? "") ? [LANGS_PREFIX + (patch.languages ?? current?.languages ?? "")] : []),
          ...(() => {
            const json = serializeCategories(patch.categories ?? current?.categories);
            return json ? [CATS_PREFIX + json] : [];
          })(),
          ...(parseMigrationValue1(Object.keys(FOOTER_PREFIX))).flatMap((k) => {
            const v = patch[k] ?? current?.[k] ?? "";
            return v ? [FOOTER_PREFIX[k] + v] : [];
          }),
        ],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  if (error) throw new Error(error.message);
  return fetchBranding();
}

/** Saves an uploaded image in private storage; the public branding route serves it. */
export async function storeBrandingImage(dataUrl: string) {
  const match = /^data:([a-z/+-]+);base64,(.+)$/i.exec(dataUrl);
  if (!match) throw new Error("ছবির ফাইল সঠিক নয়");
  const type = match[1]!.toLowerCase();
  const ext = TYPES[type];
  if (!ext) throw new Error("শুধু PNG, JPG, WEBP বা GIF ছবি দিন");
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const name = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from(BRANDING_BUCKET)
    .upload(name, bytes, { contentType: type === "image/jpg" ? "image/jpeg" : type, upsert: false });
  if (error) throw new Error(error.message);
  return `/api/public/branding/${name}`;
}

export async function readBrandingImage(name: string) {
  const { data, error } = await supabaseAdmin.storage.from(BRANDING_BUCKET).download(name);
  if (error || !data) return null;
  return { buffer: await data.arrayBuffer(), type: data.type || "image/png" };
}

async function readRawBanners(): Promise<string[]> {
  const { data } = await supabaseAdmin.from("site_config").select("banners").eq("id", "default").maybeSingle();
  return Array.isArray(data?.banners)
    ? (data.banners as unknown[]).filter((b): b is string => typeof b === "string" && b.length > 0)
    : [];
}

/** Server-only: the Google login settings including the secret. */
export async function readGoogleConfig() {
  const all = await readRawBanners();
  const pick = (p: string) => all.find((b) => b.startsWith(p))?.slice(p.length) ?? "";
  return { clientId: pick(GID_PREFIX), secret: pick(GSEC_PREFIX) };
}

/** Saves Google login settings; an undefined secret keeps the stored one. */
export async function saveGoogleConfig(clientId: string, secret: string | undefined) {
  const all = await readRawBanners();
  const old = await readGoogleConfig();
  const sec = secret === undefined ? old.secret : secret;
  const next = [
    ...all.filter((b) => !b.startsWith(GID_PREFIX) && !b.startsWith(GSEC_PREFIX)),
    ...(clientId ? [GID_PREFIX + clientId] : []),
    ...(sec ? [GSEC_PREFIX + sec] : []),
  ];
  const { error } = await supabaseAdmin
    .from("site_config")
    .update({ banners: next, updated_at: new Date().toISOString() })
    .eq("id", "default");
  if (error) throw new Error(error.message);
}

/** Customer-service welcome text + menu options (raw JSON, validated by caller). */
export async function readSupportConfigRaw() {
  const all = await readRawBanners();
  return all.find((b) => b.startsWith(SUP_PREFIX))?.slice(SUP_PREFIX.length) ?? "";
}

export async function saveSupportConfigRaw(json: string) {
  const all = await readRawBanners();
  const next = [...all.filter((b) => !b.startsWith(SUP_PREFIX)), ...(json ? [SUP_PREFIX + json] : [])];
  const { error } = await supabaseAdmin
    .from("site_config")
    .update({ banners: next, updated_at: new Date().toISOString() })
    .eq("id", "default");
  if (error) throw new Error(error.message);
}

export const GCAT_PREFIX = "gcat:";

export async function readGameCategoriesRaw() {
  const all = await readRawBanners();
  return all.find((b) => b.startsWith(GCAT_PREFIX))?.slice(GCAT_PREFIX.length) ?? "";
}

export async function saveGameCategoriesRaw(json: string) {
  const all = await readRawBanners();
  const next = [...all.filter((b) => !b.startsWith(GCAT_PREFIX)), ...(json ? [GCAT_PREFIX + json] : [])];
  const { error } = await supabaseAdmin
    .from("site_config")
    .update({ banners: next, updated_at: new Date().toISOString() })
    .eq("id", "default");
  if (error) throw new Error(error.message);
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped21(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): (keyof typeof FOOTER_PREFIX)[] {
  
  if (!migrationScoped22(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped21(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationScoped22(value: unknown): value is (keyof typeof FOOTER_PREFIX)[] { return (Array.isArray(value) && value.every((item0: unknown) => (item0 === "footerPaymentUrl" || item0 === "footerProviderUrl" || item0 === "footerCertUrl" || item0 === "promoBannerUrl"))); }
