export const ADMIN_ACCOUNT_LOGIN_REQUIRED = "অ্যাডমিন সেশন শেষ হয়েছে। প্যানেলের পাসওয়ার্ড দিয়ে আবার প্রবেশ করুন।";

export function adminLoginError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/Administrator access required/i.test(message)) {
    return "এই অ্যাডমিনের অনুমতি নেই। অনুমোদিত অ্যাডমিন পরিচয় দিয়ে আবার প্রবেশ করুন।";
  }
  if (/Unauthorized|Invalid token|session.*expired/i.test(message)) return ADMIN_ACCOUNT_LOGIN_REQUIRED;
  return "এখন লগইন করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।";
}