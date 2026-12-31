"""Builds the self-hosted MySQL website in an isolated folder. Never changes the hosted app.

build.py DEST --media-zip OLD.zip   ->  DEST/source (editable) and DEST/website (upload-ready)"""
import argparse
import json
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CPANEL = ROOT / 'scripts/cpanel'
SKIP = {'.git', '.output', 'node_modules', '.lovable', '.workspace', 'supabase', 'drizzle', 'scripts'}
HOSTED = re.compile(r'supabase\.(?:co|in)\b|SUPABASE_(?:URL|SERVICE|PUBLISHABLE)|sb_publishable_|connector-gateway\.lovable|pooxdzdb')


def replace(path: Path, old: str, new: str):
    text = path.read_text()
    if old not in text:
        raise SystemExit(f'Expected text is missing from {path.name}: {old[:60]}')
    path.write_text(text.replace(old, new, 1))


def stage(site: Path, media_zip: Path):
    for name in subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0'):
        path = Path(name)
        if not name or path.parts[0] in SKIP or path.name == 'previewAuthStorage.ts' or path.name.startswith('.env') or 'lovable' in path.parts[:-1] or path.name in {'roadmap.md', 'AGENTS.md', 'bun.lock'}:
            continue
        if re.search(r'\.test\.tsx?$', path.name) or 'email-templates' in path.parts or not (ROOT / path).is_file():
            continue
        (site / path).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / path, site / path)
    shutil.copytree(CPANEL / 'overlay/src', site / 'src', dirs_exist_ok=True)
    selfhost = site / 'src/selfhost'
    shutil.copytree(CPANEL / 'mysql/app', selfhost / 'app', dirs_exist_ok=True)
    shutil.move(selfhost / 'runtime.d.mts', selfhost / 'app/runtime.d.mts')
    for name in ['config.mjs', 'database.mjs', 'install.mjs', 'passwords.mjs', 'start.mjs', 'license-cache.mjs', 'license-cache.d.mts']:
        shutil.copyfile(CPANEL / 'mysql' / name, selfhost / name)
    shutil.copytree(CPANEL / 'mysql/database', site / 'database')
    lib = site / 'src/lib'
    theme = (lib / 'website-theme.server.ts').read_text()
    theme = re.sub(r'import \{ createClient \}.*?\n', '', theme)
    theme = re.sub(r'import type \{ Database \}.*?\n', '', theme)
    theme = re.sub(r'  const key = process\.env.*?\n  \}\);\n', '  const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");\n', theme, count=1, flags=re.S)
    (lib / 'website-theme.server.ts').write_text(theme)
    replace(lib / 'seo.ts', re.search(r'export const SITE_ORIGIN = .*', (lib / 'seo.ts').read_text())[0],
            'export const SITE_ORIGIN = typeof window === "undefined" ? process.env["SITE_URL"] ?? "" : window.location.origin;')
    licence = lib / 'license.server.ts'
    replace(licence, 'import { randomBytes } from "node:crypto";', 'import path from "node:path";\nimport { createLicenseCache } from "../selfhost/license-cache.mjs";')
    replace(licence, 'await verifyDomainLicenseKey(host, licenseKey, fetcher, now)', 'await cachedDomainLicense(host, licenseKey, fetcher)')
    replace(licence, 'await verifyDomainLicenseKey(host, licenseKey, fetcher, now)', 'await cachedDomainLicense(host, licenseKey, fetcher)')
    replace(licence, '  now: number = Date.now(),\n): Promise<boolean>', '): Promise<boolean>')
    text = licence.read_text()
    start = text.index('/** Activation never uses')
    end = text.index('/** Compatibility export', start)
    text = text[:start] + '''/** The Node edition stores signed evidence privately; the hosted edition stays unchanged. */
let evidence: ReturnType<typeof createLicenseCache> | undefined;
function licenseEvidence() {
  evidence ??= createLicenseCache({
    directory: path.resolve(process.env["STORAGE_DIR"] || "storage", "license-evidence"),
    verify: verifyLicenseResponse,
  });
  return evidence;
}
function cachedDomainLicense(host: string, licenseKey: string, fetcher: typeof fetch = fetch, force = false) {
  return licenseEvidence().check({ host, licenseKey, fetcher, url: getLicenseVerifyUrl(), publicKey: hubPublicKey() }, force);
}
/** Activation always obtains a new nonce-bound signed approval. */
export async function verifyDomainLicenseKey(host: string, licenseKey: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  return cachedDomainLicense(host, licenseKey, fetcher, true);
}

''' + text[end:]
    licence.write_text(text)
    replace(licence, '/** Activation always obtains', '''/** A replacement License Hub signs with its own key; every answer must still carry a valid signature. */
function hubPublicKey() {
  const x = env("LICENSE_PUBLIC_KEY");
  const kid = env("LICENSE_PUBLIC_KEY_ID");
  return x && kid ? { ...LICENSE_PUBLIC_KEY, x, kid } : LICENSE_PUBLIC_KEY;
}

/** Activation always obtains''')
    replace(licence, '''  if (host.endsWith(".lovableproject.com")) return true;
  if (host.endsWith(".lovable.app") && host.startsWith("id-preview--")) return true;
''', '')
    # The report needs an outside connection; without one it says it is not connected.
    replace(lib / 'search-console.server.ts', 'https://connector-gateway.lovable.dev/google_search_console', '')
    server = site / 'src/server.ts'
    replace(server, 'export default {', '''/** Hosting proxies speak plain HTTP to Node; restore the address the visitor really used. */
function visitorRequest(request: Request): Request {
  const url = new URL(request.url);
  const site = new URL(process.env["SITE_URL"] ?? "http://localhost");
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return request;
  const before = url.href;
  if (forwarded === "https" || site.protocol === "https:") url.protocol = "https:";
  if (url.port === "80" || url.port === "443" || url.hostname === site.hostname) url.port = site.hostname === url.hostname ? site.port : "";
  if (url.href === before) return request;
  const init: RequestInit & { duplex?: "half" } = { method: request.method, headers: request.headers, signal: request.signal };
  if (request.body) { init.body = request.body; init.duplex = "half"; }
  return new Request(url, init);
}

export default {''')
    replace(server, 'handler.fetch(request, env, ctx)', 'handler.fetch(visitorRequest(request), env, ctx)')
    replace(site / 'vite.config.ts', 'export default defineConfig({', 'export default defineConfig({\n  nitro: { preset: "node-server" },')
    package = json.loads((site / 'package.json').read_text())
    package |= {'name': 'rdxclub-mysql', 'version': '3.3.0', 'engines': {'node': '>=22.12.0'}}
    package['scripts'] = {'dev': 'vite dev', 'build': 'vite build && node build-package.mjs', 'start': 'node website/app.cjs'}
    package.pop('pnpm', None)
    for name in ['@lovable.dev/cloud-auth-js', '@lovable.dev/email-js', '@lovable.dev/webhooks-js', '@react-email/components', '@react-email/render']:
        package['dependencies'].pop(name, None)
    # Types only: no hosted-service code reaches the finished website.
    package['devDependencies']['@supabase/supabase-js'] = package['dependencies'].pop('@supabase/supabase-js')
    package['dependencies']['mysql2'] = json.loads((CPANEL / 'mysql/package.json').read_text())['dependencies']['mysql2']
    package['devDependencies']['esbuild'] = '^0.25.0'
    for name in ['@electric-sql/pglite', 'drizzle-kit', 'drizzle-orm', 'postgres']:
        package['devDependencies'].pop(name, None)
    (site / 'package.json').write_text(json.dumps(package, indent=2) + '\n')
    (site / '.npmrc').write_text('legacy-peer-deps=true\n')
    for name in ['app.cjs', 'env.example', 'build-package.mjs', 'SETUP-BANGLA.md']:
        shutil.copyfile(CPANEL / name, site / name)
    (site / 'drizzle.config.ts').unlink(missing_ok=True)
    media(site, media_zip)


def media(site: Path, media_zip: Path):
    """Every picture is served by the website itself; nothing points at the old host."""
    with zipfile.ZipFile(media_zip) as archive:
        packed = {name.split('/public/', 1)[1]: name for name in archive.namelist() if '/site/public/__l5e/' in name and not name.endswith('/')}
        count = 0
        for pointer in site.glob('src/**/*.asset.json'):
            data = json.loads(pointer.read_text())
            local = '__l5e/' + data['url'].split('/__l5e/', 1)[1]
            target = site / 'public' / local
            target.parent.mkdir(parents=True, exist_ok=True)
            if local in packed:
                target.write_bytes(archive.read(packed[local]))
            else:
                subprocess.run(['lovable-assets', 'get', '--file', str(pointer), '--output', str(target)], check=True, capture_output=True)
            data['url'] = '/' + local
            pointer.write_text(json.dumps(data, indent=2) + '\n')
            count += 1
    print(f'{count} media files are local')


def check(website: Path):
    found = []
    for path in website.rglob('*'):
        if path.is_file() and path.suffix in {'.mjs', '.js', '.cjs', '.html', '.json', '.sql', '.css'}:
            hit = HOSTED.search(path.read_text(errors='ignore'))
            if hit:
                found.append(f'{path.relative_to(website)}: {hit[0]}')
    if found:
        raise SystemExit('Hosted-service references remain:\n' + '\n'.join(found[:20]))
    print('No hosted-service reference in the finished website')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('destination', type=Path)
    parser.add_argument('--media-zip', required=True, type=Path)
    args = parser.parse_args()
    source = args.destination / 'source'
    source.mkdir(parents=True)
    stage(source, args.media_zip)
    import os
    clean = {k: v for k, v in os.environ.items() if not k.startswith(('SUPABASE', 'VITE_', 'LOVABLE', 'DEV_SERVER', 'PG'))}
    subprocess.run(['bun', 'install'], cwd=source, env=clean, check=True)
    subprocess.run(['bun', 'run', 'build'], cwd=source, env=clean, check=True)
    shutil.move(source / 'website', args.destination / 'website')
    # Pictures uploaded in the panel and used by the exported settings.
    for name in set(re.findall(r'/api/public/branding/([\w.-]+)', (source / 'database/2_data.sql').read_text())):
        subprocess.run(['curl', '-fsS', '-o', args.destination / 'website/storage/site-branding' / name,
                        f'https://paperpilot-task-runner.lovable.app/api/public/branding/{name}'], check=True)
    check(args.destination / 'website')
