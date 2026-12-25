/** Keys are server-only: RLS and grants prohibit all visitor/member access. */
export async function readDomainLicense(domain: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("domain_license_activations")
    .select("license_key").eq("domain", domain).maybeSingle();
  if (error) throw new Error("License storage unavailable");
  return data?.license_key ?? null;
}

export async function saveDomainLicense(domain: string, licenseKey: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("domain_license_activations")
    .upsert({ domain, license_key: licenseKey, activated_at: new Date().toISOString() });
  if (error) throw new Error("License storage unavailable");
}