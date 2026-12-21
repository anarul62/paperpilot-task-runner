/** Built-in main admin password, used until it is changed from Admin Manager → Admin Password. */
export const ADMIN_PANEL_PASSWORD = "";

function constEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checks the main admin password (the changed one if set, otherwise the built-in one). */
export async function checkAdminPassword(input: string) {
  const a = (input ?? "").trim();
  const { getMasterHash, verifyPassword } = await import("./admin-users.server");
  const stored = await getMasterHash().catch(() => "");
  if (stored) return verifyPassword(a, stored);
  return Boolean(process.env["ADMIN_PANEL_PASSWORD"]) && constEqual(a, process.env["ADMIN_PANEL_PASSWORD"] ?? "");
}
