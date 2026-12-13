import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const APK_BUCKET = "app-downloads";
export const APK_PATH = "trclub.apk";

export type GameRow = {
  id: string;
  name: string;
  image_url: string;
  category: string;
  hot: boolean;
  sort_order: number;
  locked: boolean;
  game_id: string;
  vendor_code: string;
  launch_url: string;
};

export type GameInput = {
  name: string;
  image_url: string;
  category: string;
  hot: boolean;
  sort_order: number;
  locked: boolean;
  game_id?: string;
  vendor_code?: string;
  launch_url?: string;
};

export async function fetchGames(): Promise<GameRow[]> {
  const { data, error } = await supabaseAdmin
    .from("site_games")
    .select("id, name, image_url, category, hot, sort_order, locked, game_id, vendor_code, launch_url")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []);
}

/** Lowest and highest sort numbers in use, so new games can go first or last. */
export async function fetchSortBounds(): Promise<{ min: number; max: number } | null> {
  const [lo, hi] = await Promise.all([
    supabaseAdmin.from("site_games").select("sort_order").order("sort_order", { ascending: true }).limit(1).maybeSingle(),
    supabaseAdmin.from("site_games").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (lo.error) throw new Error(lo.error.message);
  if (hi.error) throw new Error(hi.error.message);
  if (!lo.data || !hi.data) return null;
  return { min: lo.data.sort_order, max: hi.data.sort_order };
}

export async function insertGame(input: GameInput) {
  const { error } = await supabaseAdmin.from("site_games").insert(input);
  if (error) throw new Error(error.message);
  return fetchGames();
}

/** Bulk-adds games pasted as provider JSON code from the admin panel. */
export async function insertGames(rows: GameInput[]) {
  if (rows.length === 0) throw new Error("কোনো গেম পাওয়া যায়নি");
  const { error } = await supabaseAdmin.from("site_games").insert(rows);
  if (error) throw new Error(error.message);
  return fetchGames();
}

export async function setGameLock(id: string, locked: boolean) {
  const { error } = await supabaseAdmin.from("site_games").update({ locked }).eq("id", id);
  if (error) throw new Error(error.message);
  return fetchGames();
}

export async function setGameLaunchUrl(id: string, url: string) {
  const { error } = await supabaseAdmin
    .from("site_games")
    .update({ launch_url: url })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return fetchGames();
}

export async function removeGame(id: string) {
  const { error } = await supabaseAdmin.from("site_games").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return fetchGames();
}

/** Deletes every game, or only one category's games when `category` is given. */
export async function removeAllGames(category?: string) {
  let q = supabaseAdmin.from("site_games").delete();
  q = category ? q.eq("category", category) : q.not("id", "is", null);
  const { error } = await q;
  if (error) throw new Error(error.message);
  return fetchGames();
}

const DEFAULT_BLOCK_MESSAGE = "আপনার ban খুলতে হলে 1500 টাকা ডিপোজিট করুন";

export async function fetchConfig() {
  const { data, error } = await supabaseAdmin
    .from("site_config")
    .select("apk_url, apk_version, updated_at, block_enabled, block_amount, block_message")
    .eq("id", "default")
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as Record<string, unknown> | null;
  return {
    apkUrl: (parseMigrationValue0(row?.["apk_url"])) ?? "",
    apkVersion: (parseMigrationValue1(row?.["apk_version"])) ?? "",
    updatedAt: (parseMigrationValue2(row?.["updated_at"])) ?? "",
    blockEnabled: Boolean(row?.["block_enabled"]),
    blockAmount: Number(row?.["block_amount"] ?? 1000),
    blockMessage: (parseMigrationValue3(row?.["block_message"])) || DEFAULT_BLOCK_MESSAGE,
  };
}

export async function saveConfig(patch: {
  apk_url?: string;
  apk_version?: string;
  block_enabled?: boolean;
  block_amount?: number;
  block_message?: string;
}) {
  const { error } = await supabaseAdmin
    .from("site_config")
    .update({ ...(Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Record<string, string | number | boolean>), updated_at: new Date().toISOString() })
    .eq("id", "default");
  if (error) throw new Error(error.message);
  return fetchConfig();
}

function base64ToBytes(base64: string) {
  const clean = base64.includes(",") ? base64.slice(base64.indexOf(",") + 1) : base64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Stores the APK in private storage; the public download route streams it back. */
export async function storeApk(base64: string, version: string) {
  const bytes = base64ToBytes(base64);
  const { error } = await supabaseAdmin.storage
    .from(APK_BUCKET)
    .upload(APK_PATH, bytes, { contentType: "application/vnd.android.package-archive", upsert: true });
  if (error) throw new Error(error.message);
  return saveConfig({ apk_url: "/api/public/app/download", apk_version: version });
}

export async function readApk() {
  const { data, error } = await supabaseAdmin.storage.from(APK_BUCKET).download(APK_PATH);
  if (error || !data) throw new Error(error?.message ?? "APK পাওয়া যায়নি");
  return await data.arrayBuffer();
}

export async function updateGame(
  id: string,
  patch: {
    name?: string;
    image_url?: string;
    category?: string;
    hot?: boolean;
    sort_order?: number;
    game_id?: string | undefined;
    vendor_code?: string | undefined;
  },
) {
  const { game_id, vendor_code, ...rest } = patch;
  const { error } = await supabaseAdmin
    .from("site_games")
    .update({
      ...rest,
      ...(game_id !== undefined ? { game_id } : {}),
      ...(vendor_code !== undefined ? { vendor_code } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  return fetchGames();
}

function parseMigrationValue0(input: unknown): string {
  
  if (!migrationScoped24(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): string {
  
  if (!migrationScoped25(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue2(input: unknown): string {
  
  if (!migrationScoped26(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue3(input: unknown): string {
  
  if (!migrationScoped27(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationScoped24(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped25(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped26(value: unknown): value is string { return typeof value === "string"; }

function migrationScoped27(value: unknown): value is string { return typeof value === "string"; }
