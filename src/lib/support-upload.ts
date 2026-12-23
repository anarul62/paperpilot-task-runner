import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_BUCKET, supportImageProblem, type SupportImageType, isSupportImageType } from "./support-tickets";

export type UploadTicket = { ok: true; path: string; token: string } | { ok: false; error: string };

const PROBLEM_TEXT = {
  type: "শুধু JPG, PNG বা WEBP ছবি পাঠানো যাবে",
  size: "ছবিটি ৫ MB-এর মধ্যে দিন",
  empty: "ছবিটি খালি",
} as const;

/** Validates an image, then uploads it to private storage with a one-time upload ticket. */
export async function uploadSupportImage(
  blob: Blob,
  request: (meta: { contentType: SupportImageType; size: number }) => Promise<UploadTicket>,
): Promise<string> {
  const problem = supportImageProblem(blob.type, blob.size);
  if (problem || !isSupportImageType(blob.type)) throw new Error(PROBLEM_TEXT[problem ?? "type"]);
  const ticket = await request({ contentType: blob.type, size: blob.size });
  if (!ticket.ok) throw new Error(ticket.error);
  const { error } = await supabase.storage
    .from(SUPPORT_BUCKET)
    .uploadToSignedUrl(ticket.path, ticket.token, blob, { contentType: blob.type });
  if (error) throw new Error("ছবি আপলোড হয়নি");
  return ticket.path;
}

export async function blobFromUrl(url: string) {
  const response = await fetch(url);
  return response.blob();
}
