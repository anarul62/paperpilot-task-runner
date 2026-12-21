/** Converts local Bangladeshi or international numbers, with or without +, to E.164. */
export function normalizePhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (/^01\d{9}$/.test(compact)) return `+880${compact.slice(1)}`;
  const international = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
  const digits = international.startsWith("+") ? international.slice(1) : international;
  if (/^[1-9]\d{7,14}$/.test(digits)) return `+${digits}`;
  return null;
}

/** Mobile numbers are login names, not a claim of verified phone ownership. */
export function mobileLoginEmail(phone: string) {
  const normalized = normalizePhone(phone);
  if (!normalized) throw new Error("Invalid mobile number");
  return `mobile-${normalized.slice(1)}@app.local`;
}

export function mobileLoginNumber(email: string): string | null {
  const match = /^mobile-([1-9]\d{7,14})@app\.local$/.exec(email);
  return match?.[1] ? `+${match[1]}` : null;
}

/** Keeps provider details out of the UI while explaining the action the member can take. */
export function phoneAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/invalid login credentials/i.test(message)) return "মোবাইল নম্বর বা পাসওয়ার্ড ভুল।";
  if (/confirmation required/i.test(message)) return "তাৎক্ষণিক রেজিস্ট্রেশনের সেটিং চালু নেই। পরে আবার চেষ্টা করুন।";
  if (/phone.*not confirmed|confirm.*phone/i.test(message)) return "প্রথমে আপনার মোবাইল নম্বরটি SMS কোড দিয়ে যাচাই করুন।";
  if (/unsupported provider|provider.*disabled|phone.*disabled|signups.*disabled/i.test(message)) return "মোবাইল লগইন ও রেজিস্ট্রেশন এখনো চালু করা হয়নি।";
  if (/token.*expired|token.*invalid|otp.*expired|otp.*invalid/i.test(message)) return "SMS কোডটি ভুল বা এর মেয়াদ শেষ হয়েছে।";
  if (/user.*already registered|already.*registered/i.test(message)) return "এই মোবাইল নম্বরে ইতিমধ্যে একটি অ্যাকাউন্ট আছে।";
  if (/password.*(?:known to be weak|easy to guess|compromised|breach|pwned)/i.test(message)) return "এই পাসওয়ার্ডটি অনিরাপদ বা সহজে অনুমানযোগ্য। অন্তত ৮ অক্ষরের একটি নতুন, অনন্য পাসওয়ার্ড দিন।";
  if (/password.*(?:at least \d+ characters|minimum.{0,20}\d+|too short|length)/i.test(message)) return "পাসওয়ার্ডটি অন্তত ৮ অক্ষরের হতে হবে।";
  if (/password.*(?:contain|require)/i.test(message)) return "পাসওয়ার্ডে বড় ও ছোট হাতের ইংরেজি অক্ষর, সংখ্যা এবং বিশেষ চিহ্ন ব্যবহার করুন।";
  if (/password/i.test(message)) return "এই পাসওয়ার্ডটি গ্রহণ করা যায়নি। একটি নতুন, অনন্য পাসওয়ার্ড দিয়ে চেষ্টা করুন।";
  if (/sms|message.*send|phone/i.test(message)) return "এই নম্বরে SMS পাঠানো যায়নি। নম্বরটি দেখে আবার চেষ্টা করুন।";
  return "অ্যাকাউন্টের কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।";
}
