export const ADMIN_ACCOUNT_LOGIN_REQUIRED = "প্রথমে সাইটে আপনার অ্যাডমিন অ্যাকাউন্টে লগইন করুন। তারপর এই প্যানেলে অ্যাডমিন পাসওয়ার্ড দিন।";

export function adminLoginError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/Administrator access required/i.test(message)) {
    return "এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই। আপনার অনুমোদিত অ্যাডমিন অ্যাকাউন্টে লগইন করুন।";
  }
  if (/Unauthorized|Invalid token|session.*expired/i.test(message)) return ADMIN_ACCOUNT_LOGIN_REQUIRED;
  return "এখন লগইন করা যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।";
}