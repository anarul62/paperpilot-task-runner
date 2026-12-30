import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Data = SupabaseClient<Database>;
export const supabaseAdmin: Data;
export function requestMember(request: Request): Promise<{ userId: string; claims: { sub: string; email: string }; supabase: Data } | null>;
export function handleAuth(request: Request): Promise<Response>;
export function handleFile(request: Request): Promise<Response>;
