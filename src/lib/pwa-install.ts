// Captures Chrome/Android's beforeinstallprompt so a "Download" button click
// can open the native install dialog directly — no "Add to Home Screen" needed.
type BeforeInstallPromptEvent = {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(ready: boolean) => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    if (!("prompt" in e) || typeof e.prompt !== "function" || !("userChoice" in e) || !(e.userChoice instanceof Promise)) return;
    const prompt = e.prompt.bind(e);
    deferred = {
      prompt: async () => { await prompt(); },
      userChoice: e.userChoice.then((choice: unknown) => {
        const outcome = choice && typeof choice === "object" && "outcome" in choice && choice.outcome === "accepted" ? "accepted" : "dismissed";
        return { outcome };
      }),
    };
    listeners.forEach((fn) => fn(true));
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((fn) => fn(false));
  });
}

export function subscribeInstallReady(fn: (ready: boolean) => void): () => void {
  listeners.add(fn);
  fn(deferred !== null);
  return () => listeners.delete(fn);
}

export type InstallPromptResult = "accepted" | "dismissed" | "unavailable";

/** Distinguishes acceptance from cancellation so a dismissed prompt never completes a download task. */
export async function promptInstallResult(): Promise<InstallPromptResult> {
  if (!deferred) return "unavailable";
  const event = deferred;
  deferred = null;
  await event.prompt();
  const choice = await event.userChoice.catch(() => ({ outcome: "dismissed" }));
  return choice.outcome === "accepted" ? "accepted" : "dismissed";
}

/** Compatibility helper for existing callers that only need to know if a prompt was shown. */
export async function promptInstall(): Promise<boolean> {
  return (await promptInstallResult()) !== "unavailable";
}

/** True when running as the installed standalone app. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator && window.navigator.standalone === true)
  );
}
