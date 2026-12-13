/**
 * Server-only admin device registry.
 *
 * Every browser that opens the admin link gets a random device id, and the server
 * additionally derives a hardware key from the request headers (phone/PC model,
 * platform, OS). One wrong gate/login attempt locks that hardware key for good —
 * so the panel link is dead on that phone/PC from every browser or in-app
 * webview (Chrome, Telegram, Google app, …).
 *
 * Devices marked `owner` (the ones that have completed a full successful login)
 * are permanently trusted: they are never locked, not even after a mistake.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getRequestHeader } from "@tanstack/react-start/server";

export type AdminDeviceRow = {
  device_id: string;
  label: string;
  user_agent: string;
  fails: number;
  locked: boolean;
  last_seen: string;
  created_at: string;
  hardware_key: string;
  owner: boolean;
  last_login: string | null;
  serial: string | null;
};

const COLS =
  "device_id, label, user_agent, fails, locked, last_seen, created_at, hardware_key, owner, last_login, serial";
const MAX_FAILS = 1;

/**
 * The only two phones allowed to open the admin panel. Browsers cannot read a
 * hardware serial number, so the serial is verified as a one-time device key: it
 * is typed once on the phone, checked against this list on the server and then
 * bound to that browser installation.
 */
const ALLOWED_SERIALS = ["1666638663002829", "166663862S000255"].map((s) => s.toUpperCase());

export function normalizeSerial(input: string) {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

export function isAllowedSerial(input: string) {
  return ALLOWED_SERIALS.includes(normalizeSerial(input));
}

/** Serial already verified and bound to this browser installation, if any. */
export async function deviceSerial(deviceId: string) {
  if (!deviceId) return "";
  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select("serial")
    .eq("device_id", deviceId)
    .maybeSingle();
  return ((data)?.serial ?? "").toUpperCase();
}

/** True when this installation has a verified serial from the allowlist. */
export async function hasVerifiedSerial(deviceId: string) {
  return isAllowedSerial(await deviceSerial(deviceId));
}

/**
 * Binds an allowlisted serial to this installation. A serial normally stays with one
 * browser installation, but the same physical phone (same hardware signature) may
 * re-claim it — e.g. after clearing browser data or switching browser.
 */
export async function bindDeviceSerial(deviceId: string, serial: string, userAgent = "") {
  const clean = normalizeSerial(serial);
  if (!deviceId || !isAllowedSerial(clean)) return false;

  const hw = await hardwareKey(userAgent);
  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select("device_id, hardware_key")
    .eq("serial", clean)
    .limit(5);
  const holders = ((data ?? []) as { device_id: string; hardware_key: string }[]).filter(
    (r) => r.device_id !== deviceId,
  );
  // Another phone already owns this serial → refuse.
  if (holders.some((r) => r.hardware_key && hw && r.hardware_key !== hw)) return false;

  // Same phone, new browser installation: move the serial over.
  if (holders.length)
    await supabaseAdmin
      .from("admin_devices")
      .update({ serial: null, owner: false })
      .in(
        "device_id",
        holders.map((r) => r.device_id),
      );

  await supabaseAdmin.from("admin_devices").update({ serial: clean }).eq("device_id", deviceId);
  return true;
}


async function sha(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

/**
 * Stable-per-phone signature: model + platform + OS major version, taken from the
 * request headers instead of the browser storage, so switching browser or opening
 * the link from Telegram/Google on the same phone lands on the same key.
 */
export async function hardwareKey(uaFallback = "") {
  const ua = getRequestHeader("user-agent") ?? uaFallback;
  const chModel = (getRequestHeader("sec-ch-ua-model") ?? "").replace(/"/g, "");
  const chPlatform = (getRequestHeader("sec-ch-ua-platform") ?? "").replace(/"/g, "");
  const chVersion = (getRequestHeader("sec-ch-ua-platform-version") ?? "").replace(/"/g, "");

  // Model token out of the UA string, e.g. "Infinix X6878" / "SM-A155F" / "iPhone".
  const model =
    chModel ||
    ua.match(/Android [\d.]+;\s*([^;)]+)/i)?.[1]?.trim() ||
    ua.match(/\((iPhone|iPad|Macintosh|Windows[^;)]*)/i)?.[1]?.trim() ||
    "";
  const platform =
    chPlatform ||
    (/Android/i.test(ua)
      ? "Android"
      : /iPhone|iPad|iOS/i.test(ua)
        ? "iOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Mac OS X/i.test(ua)
            ? "macOS"
            : /Linux/i.test(ua)
              ? "Linux"
              : "Unknown");
  const osVersion =
    chVersion ||
    ua.match(/Android ([\d]+)/i)?.[1] ||
    ua.match(/OS (\d+)[_.]/i)?.[1] ||
    ua.match(/Windows NT ([\d.]+)/i)?.[1] ||
    "";

  return await sha(`${platform}|${model}|${osVersion}`.toLowerCase());
}

/** Model/platform text shown in the Security device list. */
export function hardwareLabel(uaFallback = "") {
  const ua = getRequestHeader("user-agent") ?? uaFallback;
  const chModel = (getRequestHeader("sec-ch-ua-model") ?? "").replace(/"/g, "");
  const model =
    chModel ||
    ua.match(/Android [\d.]+;\s*([^;)]+)/i)?.[1]?.trim() ||
    ua.match(/\((iPhone|iPad|Macintosh|Windows[^;)]*)/i)?.[1]?.trim() ||
    "";
  return model;
}

export async function touchDevice(deviceId: string, label: string, userAgent: string) {
  if (!deviceId) return null;
  const hw = await hardwareKey(userAgent);
  const model = hardwareLabel(userAgent);
  const shown = model ? `${model}${label ? ` · ${label}` : ""}` : label;

  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select(COLS)
    .eq("device_id", deviceId)
    .maybeSingle();

  if (!data) {
    const { data: created } = await supabaseAdmin
      .from("admin_devices")
      .insert({ device_id: deviceId, label: shown, user_agent: userAgent, hardware_key: hw })
      .select(COLS)
      .maybeSingle();
    return (created) ?? null;
  }

  await supabaseAdmin
    .from("admin_devices")
    .update({
      last_seen: new Date().toISOString(),
      label: shown,
      user_agent: userAgent,
      hardware_key: hw,
    })
    .eq("device_id", deviceId);
  return { ...(data), hardware_key: hw, label: shown };
}

/** Only this many phones/PCs may ever hold admin access at the same time. */
export const MAX_OWNER_DEVICES = 2;

/**
 * Every installation currently registered on the server as an admin device.
 * Only installations that proved an allowlisted phone serial count, so stale rows
 * can never eat one of the two slots.
 */
export async function ownerDeviceIds() {
  const ids = new Set<string>();
  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select("device_id, serial")
    .eq("owner", true)
    .eq("locked", false)
    .not("serial", "is", null)
    .order("last_login", { ascending: true })
    .limit(50);
  for (const row of (data ?? []) as { device_id: string; serial: string | null }[])
    if (isAllowedSerial(row.serial ?? "")) ids.add(row.device_id);
  return ids;
}

/**
 * Trusted only when the request carries a browser-installation id that is registered
 * on the server. Generic Android model strings never grant access.
 */
export async function isOwnerDevice(deviceId: string) {
   
   
  if (!deviceId) return false;
  return (await ownerDeviceIds()).has(deviceId);
}

/**
 * A phone reaches the login form when it already proved an allowlisted serial, or
 * while a registration slot is still free (at most {@link MAX_OWNER_DEVICES}).
 */
export async function canEnrollDevice(deviceId: string) {
  if (!deviceId) return false;
  const ids = await ownerDeviceIds();
  if (ids.has(deviceId)) return true;

  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select("locked, fails, serial")
    .eq("device_id", deviceId)
    .maybeSingle();
  const row = data;
  // A device that already proved one of the two phone serials is always allowed back.
  if (isAllowedSerial(row?.serial ?? "")) return true;
  // A device that already burned an attempt on this server never gets a slot.
  if (row?.locked || (row?.fails ?? 0) > 0) return false;
  return ids.size < MAX_OWNER_DEVICES;
}

/** Registers this installation as an admin device once it proved the full credentials. */
export async function enrollOwnerDevice(deviceId: string) {
  if (!deviceId) return false;
  const ids = await ownerDeviceIds();
  if (!ids.has(deviceId) && !(await hasVerifiedSerial(deviceId)) && ids.size >= MAX_OWNER_DEVICES)
    return false;
  await supabaseAdmin
    .from("admin_devices")
    .update({ owner: true, locked: false, fails: 0, last_login: new Date().toISOString() })
    .eq("device_id", deviceId);
  return true;
}

/**
 * Allowlist-only: the panel exists ONLY for registered admin devices, plus a new phone
 * while a free slot remains. Every other phone/PC is treated as locked, so the link
 * never opens for anyone else — it just bounces to the normal site.
 */
export async function isDeviceLocked(deviceId: string) {
  if (await isOwnerDevice(deviceId)) return false;
  return !(await canEnrollDevice(deviceId));
}

/** Counts one wrong attempt; returns true when the device just got locked. */
export async function noteDeviceFailure(
  deviceId: string,
  label: string,
  userAgent: string,
) {
  if (await isOwnerDevice(deviceId)) return false;
  if (!deviceId) return false;

  const row = await touchDevice(deviceId, label, userAgent);
  const fails = (row?.fails ?? 0) + 1;
  const locked = fails >= MAX_FAILS;
  const hw = await hardwareKey(userAgent);
  await supabaseAdmin
    .from("admin_devices")
    .update({ fails, locked, last_seen: new Date().toISOString() })
    .eq("device_id", deviceId);
  // Lock every browser/webview already seen on this same phone or PC.
  if (locked && hw) {
    await supabaseAdmin
      .from("admin_devices")
      .update({ locked: true, fails: MAX_FAILS })
      .eq("hardware_key", hw)
      .eq("owner", false);
  }
  return locked;
}

/** A clean login clears the strike counter for the already allowlisted installation. */
export async function clearDeviceFailures(deviceId: string) {
  if (!(await ownerDeviceIds()).has(deviceId)) return;
  await supabaseAdmin
    .from("admin_devices")
    .update({ fails: 0, locked: false, owner: true, last_login: new Date().toISOString() })
    .eq("device_id", deviceId);
   
}

export async function listDevices() {
  const { data } = await supabaseAdmin
    .from("admin_devices")
    .select(COLS)
    .order("last_seen", { ascending: false })
    .limit(200);
  return (data ?? []) as AdminDeviceRow[];
}

export async function setDeviceLock(deviceId: string, locked: boolean) {
  await supabaseAdmin
    .from("admin_devices")
    .update({ locked, fails: locked ? MAX_FAILS : 0, owner: locked ? false : true })
    .eq("device_id", deviceId);
}
