import { adminVerifyCode } from "@/lib/admin-auth.functions";
import { adminPass } from "@/lib/admin-data";

/**
 * Admin 2FA check for a sensitive action. Verification happens on the server and
 * requires the live admin session + CSRF token, so the shared secret never exists
 * in the client bundle and a code alone cannot authorize anything.
 */
export async function verifyAdminTotp(input: string) {
  const code = input.replace(/\D/g, "");
  if (code.length !== 6) return false;
  const credential = adminPass();
  if (!credential) return false;
  try {
    const res = await adminVerifyCode({ data: { credential, code } });
    return res?.ok;
  } catch {
    return false;
  }
}
