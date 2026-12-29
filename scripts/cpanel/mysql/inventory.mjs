import { readdir, readFile } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const output = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) output.push(...await sourceFiles(path));
    else if (/\.[cm]?[jt]sx?$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) output.push(path);
  }
  return output;
}

/** An import audit is a release gate, not proof of financial/security parity. */
export async function auditCloudDependencies(root) {
  const modules = [];
  for (const path of await sourceFiles(resolve(root, "src"))) {
    const text = await readFile(path, "utf8");
    const dependencies = [];
    if (/integrations\/supabase\//.test(text)) dependencies.push("cloud-client");
    if (/["']@supabase\//.test(text)) dependencies.push("cloud-sdk");
    if (/integrations\/lovable["']|@lovable\.dev\/cloud-auth-js/.test(text)) dependencies.push("cloud-sign-in");
    if (/SUPABASE_(URL|SERVICE_ROLE_KEY|PUBLISHABLE_KEY)/.test(text)) dependencies.push("cloud-environment");
    if (/requireSupabaseAuth|attachSupabaseAuth/.test(text)) dependencies.push("cloud-session");
    if (dependencies.length) modules.push({ path: relative(root, path), dependencies });
  }
  return { standaloneReady: modules.length === 0, remainingModules: modules.length, modules: modules.toSorted((a, b) => a.path.localeCompare(b.path)) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  auditCloudDependencies(resolve(process.argv[2] || "../../..")).then((report) => {
    console.log(JSON.stringify(report, null, 2));
    if (!report.standaloneReady) process.exitCode = 2;
  }).catch(() => { console.error("Cannot audit the source; release is blocked."); process.exitCode = 1; });
}