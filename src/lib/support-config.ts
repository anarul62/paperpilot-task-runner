import { z } from "zod";

export const SUPPORT_TOPICS = ["deposit", "withdraw", "other"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export const supportOptionSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(80),
  reply: z.string().trim().max(2000),
  topic: z.enum(SUPPORT_TOPICS),
  /** Choosing this option unlocks the typing box. */
  unlock: z.boolean(),
});

export const supportConfigSchema = z.object({
  welcome: z.string().trim().min(1).max(2000),
  options: z.array(supportOptionSchema).min(1).max(12),
});

export type SupportOption = z.infer<typeof supportOptionSchema>;
export type SupportConfig = z.infer<typeof supportConfigSchema>;

export const DEFAULT_SUPPORT_CONFIG: SupportConfig = {
  welcome:
    "raxclub1.world Official Support-এ স্বাগতম। নিচের অপশন থেকে আপনার সমস্যাটি নির্বাচন করুন অথবা মেসেজ লিখুন।",
  options: [
    {
      id: "deposit",
      label: "রিচার্জ সমস্যা",
      topic: "deposit",
      unlock: true,
      reply:
        "সম্মানিত সদস্য, রিচার্জ সমস্যাটি যাচাই করতে আপনার ট্রানজেকশন আইডি, পরিমাণ এবং পেমেন্টের সময় লিখে পাঠান। raxclub1.world Official Support দ্রুত যাচাই করবে।",
    },
    {
      id: "withdraw",
      label: "উত্তোলন সমস্যা",
      topic: "withdraw",
      unlock: true,
      reply:
        "সম্মানিত সদস্য, উত্তোলন সমস্যাটি যাচাই করতে আপনার ORDER ID, উত্তোলনের পরিমাণ এবং ব্যবহৃত bKash/Nagad নম্বর লিখে পাঠান।",
    },
    {
      id: "password",
      label: "পাসওয়ার্ড ভুলে গেছি",
      topic: "other",
      unlock: true,
      reply:
        "সম্মানিত সদস্য, পাসওয়ার্ড সমস্যার জন্য আপনার USER UID ও রেজিস্টার করা মোবাইল নম্বর লিখে পাঠান। নিরাপত্তার জন্য কখনোই OTP বা পাসওয়ার্ড পাঠাবেন না।",
    },
    {
      id: "agent",
      label: "সরাসরি সাপোর্ট",
      topic: "other",
      unlock: true,
      reply:
        "আপনার মেসেজটি raxclub1.world Official Support টিমে নেওয়া হয়েছে। সমস্যার বিস্তারিত, USER UID এবং সংশ্লিষ্ট ORDER ID লিখে পাঠান।",
    },
  ],
};

/** Parses the stored JSON; anything invalid falls back to the defaults. */
export function resolveSupportConfig(raw: string | null | undefined): SupportConfig {
  if (!raw) return DEFAULT_SUPPORT_CONFIG;
  try {
    const parsed = supportConfigSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_SUPPORT_CONFIG;
  } catch {
    return DEFAULT_SUPPORT_CONFIG;
  }
}

export type SupportCounts = { deposit: number; withdraw: number; members: number };

/** Dashboard counts: members with unread deposit/withdraw messages, and all members who messaged. */
export function countSupport(rows: { uid: string; sender: string; topic: string; read_by_admin: boolean }[]): SupportCounts {
  const dep = new Set<string>();
  const wd = new Set<string>();
  const all = new Set<string>();
  for (const r of rows) {
    if (r.sender !== "user") continue;
    all.add(r.uid);
    if (r.read_by_admin) continue;
    if (r.topic === "deposit") dep.add(r.uid);
    if (r.topic === "withdraw") wd.add(r.uid);
  }
  return { deposit: dep.size, withdraw: wd.size, members: all.size };
}
