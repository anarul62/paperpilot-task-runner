import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type NotificationRow = {
  id: string;
  uid: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
};

export async function insertNotification(input: { uid: string; title: string; body: string }) {
  const { data, error } = await supabaseAdmin
    .from("member_notifications")
    .insert({ uid: input.uid, title: input.title, body: input.body })
    .select("id, uid, title, body, read, created_at")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchNotifications(uid: string, limit = 50) {
  const { data, error } = await supabaseAdmin
    .from("member_notifications")
    .select("id, uid, title, body, read, created_at")
    .eq("uid", uid)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as NotificationRow[];
}

export async function deleteNotification(id: string) {
  const { error } = await supabaseAdmin.from("member_notifications").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return { ok: true };
}
