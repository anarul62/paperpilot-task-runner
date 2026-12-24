import { z } from "zod";

const pendingWithdrawalSchema = z.object({
  id: z.string().uuid(),
  order_sn: z.string().min(4),
  status: z.literal("pending"),
});

export async function confirmPendingWithdrawal(submit: () => Promise<unknown>) {
  const response = await submit();
  const result = pendingWithdrawalSchema.safeParse(response);
  if (!result.success) throw new Error("উত্তোলনের অনুরোধ নিশ্চিত হয়নি। ব্যালেন্স অপরিবর্তিত আছে।");
  return result.data;
}

export function withdrawalSubmissionError(error: unknown): string {
  if (error instanceof Error && /provider|not enabled|setup/i.test(error.message)) return "পেমেন্ট সেবা যাচাই না হওয়া পর্যন্ত উত্তোলন চালু নয়। ব্যালেন্স বদলানো হয়নি।";
  if (error instanceof Error && /turnover/i.test(error.message)) return "বাকি টার্নওভার পূরণ হলে উত্তোলন করতে পারবেন।";
  return "উত্তোলনের অনুরোধ জমা হয়নি। ব্যালেন্স বদলানো হয়নি; আবার চেষ্টা করুন।";
}