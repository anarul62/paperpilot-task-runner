import { toast } from "@/lib/i18n/toast";

/** Copies text on desktop and mobile, with a fallback for browsers without the clipboard API. */
export async function copyText(text: string) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
  }
  if (ok) toast.success("Copied Successfully");
  else toast.error("Copy failed");
  return ok;
}
