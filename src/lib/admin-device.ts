/** Stable per-browser id used to lock/unlock a specific phone or PC from the panel. */
const KEY = "rdx_dev_fp_v1";

function rand() {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function deviceId() {
  if (typeof window === "undefined") return "";
  try {
    const found = window.localStorage.getItem(KEY);
    if (found) return found;
    const next = rand();
    window.localStorage.setItem(KEY, next);
    return next;
  } catch {
    return "";
  }
}

/** Human readable "iPhone · Safari" style label for the Security device list. */
export function deviceLabel() {
  if (typeof window === "undefined") return "";
  const ua = window.navigator.userAgent;
  const os = /iPhone/i.test(ua)
    ? "iPhone"
    : /iPad/i.test(ua)
      ? "iPad"
      : /Android/i.test(ua)
        ? "Android"
        : /Windows/i.test(ua)
          ? "Windows PC"
          : /Mac OS X/i.test(ua)
            ? "Mac"
            : /Linux/i.test(ua)
              ? "Linux PC"
              : "Unknown";
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /OPR\//i.test(ua)
      ? "Opera"
      : /Chrome\//i.test(ua)
        ? "Chrome"
        : /Safari\//i.test(ua)
          ? "Safari"
          : /Firefox\//i.test(ua)
            ? "Firefox"
            : "Browser";
  return `${os} · ${browser}`;
}

const MODEL_KEY = "rdx_dev_model_v1";

/**
 * Chrome hides the real phone model from the UA string, so ask for it once through
 * the high-entropy client hints and remember it. This is what lets the owner's own
 * phone stay trusted no matter which browser or webview opens the link.
 */
export async function primeDeviceModel() {
  if (typeof window === "undefined") return;
  if (!("userAgentData" in window.navigator)) return;
  const uaData = window.navigator.userAgentData;
  if (!uaData || typeof uaData !== "object" || !("getHighEntropyValues" in uaData) || typeof uaData.getHighEntropyValues !== "function") return;
  try {
    const hv: unknown = await uaData.getHighEntropyValues(["model", "platform", "platformVersion"]);
    if (!hv || typeof hv !== "object") return;
    const text = `${"model" in hv && typeof hv.model === "string" ? hv.model : ""}|${"platform" in hv && typeof hv.platform === "string" ? hv.platform : ""}|${"platformVersion" in hv && typeof hv.platformVersion === "string" ? hv.platformVersion : ""}`;
    window.localStorage.setItem(MODEL_KEY, text);
  } catch {
    /* ignore */
  }
}

export function deviceModel() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(MODEL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function deviceInfo() {
  return {
    deviceId: deviceId(),
    label: deviceLabel(),
    model: deviceModel(),
    ua: typeof window === "undefined" ? "" : window.navigator.userAgent.slice(0, 300),
  };
}

