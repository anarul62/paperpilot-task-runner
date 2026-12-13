import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { parseDepositConfig } from "./deposit-config";

export async function loadDepositConfig() {
  const { data, error } = await supabaseAdmin.from("pay_settings").select("deposit_config").eq("id", "default").maybeSingle();
  if (error) throw new Error("ডিপোজিট সেটিংস লোড হয়নি");
  return parseDepositConfig(data?.deposit_config);
}