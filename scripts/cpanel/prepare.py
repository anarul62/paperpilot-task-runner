"""Create an isolated Node handover; never replace the live Cloud configuration."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import re
from pathlib import Path
import shutil
import subprocess
import zipfile
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]


def prepare(destination: Path, legacy_zip: Path, uploaded_data: Path):
    destination.mkdir(parents=True, exist_ok=False)
    site = destination / 'site'
    site.mkdir()
    files = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    for name in files:
        if not name:
            continue
        p = Path(name)
        if any(x in {'.git', '.output', 'node_modules', '.lovable'} for x in p.parts) or p.name.startswith('.env'):
            continue
        source = ROOT / p
        if source.is_file() and not source.is_symlink():
            target = site / p
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
    # Include this turn's export helpers before their first commit.
    shutil.copytree(ROOT / 'scripts/cpanel', site / 'scripts/cpanel', dirs_exist_ok=True)
    config = site / 'vite.config.ts'
    config.write_text(config.read_text().replace('export default defineConfig({', 'export default defineConfig({\n  nitro: { preset: "node-server" },', 1))
    package = json.loads((site / 'package.json').read_text())
    package['name'] = 'rdxclub-handover-2-1'
    package['version'] = '2.1.0'
    package['engines'] = {'node': '>=22.12.0'}
    package['scripts'].update({'build:cpanel': 'vite build', 'start': 'node app.cjs'})
    (site / 'package.json').write_text(json.dumps(package, indent=2) + '\n')
    (site / 'app.cjs').write_text('''// Keep this file and .env in the PRIVATE application root, not public_html.
Promise.all([import("node:fs"), import("node:process")]).then(async ([fs, processModule]) => {
  if (fs.existsSync(".env")) processModule.loadEnvFile(".env");
  await import("./.output/server/index.mjs");
}).catch(() => {
  console.error("Website startup failed. Check the private application log and required environment settings.");
  process.exitCode = 1;
});
''')
    environment = '''# PRIVATE TEMPLATE — blank values require your own settings. Not a working credential file.
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
DB_HOST=localhost
DB_PORT=3306
DB_NAME=
DB_USER=
DB_PASSWORD=
# Only domain-license persistence is migrated to MySQL in this revision.
CPANEL_LICENSE_MYSQL=1
# Optional server-only recovery key; always verified by the pinned Hub.
LICENSE_KEY=
LICENSE_VERIFY_URL=https://agentpanel.us.cc/api/public/v1/licenses/verify
ADMIN_PANEL_PASSWORD=
ADMIN_SESSION_SECRET=
GAME_TOKEN_SECRET=
# Remaining account/data/storage operations still require a configured Cloud service.
# Never put private credentials in VITE_* variables.
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
'''
    for name in ['.env', '.env.example']:
        (site / name).write_text(environment)
    (site / 'src/lib/license-storage.server.ts').write_text('''import { z } from "zod";
import { readMysqlDomainLicense, saveMysqlDomainLicense } from "./cpanel-license-storage.server";

function mysqlLicenseEnabled() { return process.env["CPANEL_LICENSE_MYSQL"] === "1"; }
export async function readDomainLicense(domain: string): Promise<string | null> {
  if (mysqlLicenseEnabled()) return readMysqlDomainLicense(domain);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("domain_license_activations")
    .select("license_key").eq("domain", domain).maybeSingle();
  if (error) throw new Error("License storage unavailable");
  return z.string().nullable().parse(data?.license_key ?? null);
}
export async function saveDomainLicense(domain: string, licenseKey: string): Promise<void> {
  if (mysqlLicenseEnabled()) return saveMysqlDomainLicense(domain, licenseKey);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("domain_license_activations")
    .upsert({ domain, license_key: licenseKey, activated_at: new Date().toISOString() });
  if (error) throw new Error("License storage unavailable");
}
''')
    (site / 'src/lib/cpanel-license-storage.server.ts').write_text('''import { createConnection } from "mysql2/promise";
import { z } from "zod";

async function connect() {
  const database = process.env["DB_NAME"]?.trim();
  const user = process.env["DB_USER"]?.trim();
  if (!database || !user) throw new Error("MySQL license storage is not configured");
  return createConnection({ host: process.env["DB_HOST"] || "localhost",
    port: Number(process.env["DB_PORT"] || "3306"), database, user,
    password: process.env["DB_PASSWORD"] || "", charset: "utf8mb4" });
}
export async function readMysqlDomainLicense(domain: string): Promise<string | null> {
  const connection = await connect();
  try {
    const [rows] = await connection.execute(
      "SELECT license_key FROM domain_license_activations WHERE domain = ? LIMIT 1", [domain]);
    const records = z.array(z.object({ license_key: z.string() })).parse(rows);
    return records[0]?.license_key ?? null;
  } finally { await connection.end(); }
}
export async function saveMysqlDomainLicense(domain: string, licenseKey: string): Promise<void> {
  const connection = await connect();
  try {
    await connection.execute(
      "INSERT INTO domain_license_activations (domain, license_key, activated_at) VALUES (?, ?, CURRENT_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE license_key = VALUES(license_key), activated_at = VALUES(activated_at)",
      [domain, licenseKey]);
  } finally { await connection.end(); }
}
''')
    (site / 'src/lib/cpanel-license-storage.test.ts').write_text('''import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createConnection } from "mysql2/promise";
import { readMysqlDomainLicense, saveMysqlDomainLicense } from "./cpanel-license-storage.server";
vi.mock("mysql2/promise", () => ({ createConnection: vi.fn() }));
const execute = vi.fn();
const end = vi.fn();
describe("private cPanel license storage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("DB_NAME", "test_database"); vi.stubEnv("DB_USER", "test_user");
    vi.mocked(createConnection).mockResolvedValue(Object.assign(Object.create(null), { execute, end }));
  });
  afterEach(() => vi.unstubAllEnvs());
  it("saves only the requested domain with parameterized values", async () => {
    await saveMysqlDomainLicense("licensed.example", "private-test-key");
    expect(execute).toHaveBeenCalledWith(expect.stringContaining("VALUES (?, ?,"), ["licensed.example", "private-test-key"]);
    expect(end).toHaveBeenCalledOnce();
  });
  it("reads the saved key for exactly the requested domain after restart", async () => {
    execute.mockResolvedValue([[{ license_key: "private-test-key" }]]);
    expect(await readMysqlDomainLicense("licensed.example")).toBe("private-test-key");
    expect(execute).toHaveBeenCalledWith(expect.stringContaining("WHERE domain = ?"), ["licensed.example"]);
    expect(end).toHaveBeenCalledOnce();
  });
  it("returns no license for an unknown domain", async () => {
    execute.mockResolvedValue([[]]);
    expect(await readMysqlDomainLicense("unknown.example")).toBeNull();
  });
  it("does not report success when MySQL fails and closes the connection", async () => {
    execute.mockRejectedValue(new Error("database unavailable"));
    await expect(saveMysqlDomainLicense("licensed.example", "test-key")).rejects.toThrow("database unavailable");
    expect(end).toHaveBeenCalledOnce();
  });
});
''')
    database = destination / 'database'
    database.mkdir()
    with zipfile.ZipFile(legacy_zip) as archive:
        (database / '1_legacy_schema.sql').write_bytes(archive.read('bd777-mysql/database/1_schema.sql'))
    uploaded = json.loads(uploaded_data.read_text())
    rows = uploaded.get('site_config', [])
    allowed = {'id', 'updated_at', 'site_name', 'logo_url', 'icon_url', 'splash_url', 'banners', 'apk_url', 'apk_version', 'seo_enabled', 'seo_keywords'}
    statements = ['-- Uploaded site_config presentation data only. Not current member/wallet data.',
                  '-- Import ONLY into a new empty test database AFTER 1_legacy_schema.sql.',
                  'SET NAMES utf8mb4;', "SET SESSION sql_mode = CONCAT_WS(',', @@sql_mode, 'NO_BACKSLASH_ESCAPES');"]
    def literal(value):
        if value is None: return 'NULL'
        if isinstance(value, bool): return str(int(value))
        if isinstance(value, (int, float)): return str(value)
        text = json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else str(value)
        return "'" + text.replace("'", "''") + "'"
    for row in rows:
        filtered = {k: v for k, v in row.items() if k in allowed}
        schema_text = (database / '1_legacy_schema.sql').read_text()
        config_definition = schema_text.split('CREATE TABLE IF NOT EXISTS `site_config` (')[1].split(') ENGINE')[0]
        for column, kind, nullable in re.findall(r'`(\w+)` (\w+(?:\([^)]*\))?) (NOT NULL|NULL)', config_definition):
            if column not in filtered:
                # Required legacy columns need explicit neutral values. Do not
                # copy credentials or enable old payment/block configurations.
                filtered[column] = None if nullable == 'NULL' else (
                    0 if kind.startswith(('TINYINT', 'DECIMAL', 'BIGINT')) else '')
        columns = ', '.join('`' + k + '`' for k in filtered)
        values = ', '.join(literal(v) for v in filtered.values())
        statements.append(f'INSERT INTO `site_config` ({columns}) VALUES ({values});')
    (database / '2_uploaded_presentation_data.sql').write_text('\n'.join(statements) + '\n')
    (database / '3_domain_license_mysql.sql').write_text('''-- Private application-owned license storage. Never serve SQL from public_html.
CREATE TABLE IF NOT EXISTS domain_license_activations (
  domain VARCHAR(253) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  license_key VARCHAR(256) NOT NULL,
  activated_at DATETIME(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
''')
    callbacks = destination / 'callbacks'
    for name in ['src/lib/manual-game-balance.server.ts', 'src/lib/game-callback.server.ts',
                 'src/routes/Callback.ts', 'src/routes/Callback[.]php.ts',
                 'src/routes/api/public/game/Callback[.]php.ts',
                 'src/routes/api/public/game/api/Callback.ts', 'src/routes/api/public/game/callback.ts']:
        target = callbacks / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    pointers = list((site / 'src/assets').glob('*.asset.json'))
    # Imported pointers can belong to a different project. Do not bypass the
    # scoped asset downloader: use the owner's uploaded source archive instead.
    with zipfile.ZipFile(legacy_zip) as archive:
        archive_media = {n: archive.read(n) for n in archive.namelist()
                         if '/public/media/' in n and not n.endswith('/')}
    def download(pointer):
        data = json.loads(pointer.read_text())
        original_url = data['url']
        url = urlsplit(original_url).path
        if not url.startswith('/__l5e/assets-v1/') or '..' in Path(url).parts:
            raise ValueError(f'Unsupported asset URL: {pointer.name}')
        target = site / 'public' / url.lstrip('/')
        target.parent.mkdir(parents=True, exist_ok=True)
        suffix = url.removeprefix('/__l5e/assets-v1/')
        archive_name = 'bd777-mysql/public/media/' + suffix
        source_name = 'bd777-mysql/src/assets/' + data['original_filename']
        origin = 'scoped-cdn'
        if archive_name in archive_media:
            target.write_bytes(archive_media[archive_name])
            origin = 'owner-uploaded-archive'
        elif original_url.startswith('https://'):
            with zipfile.ZipFile(legacy_zip) as archive:
                target.write_bytes(archive.read(source_name))
            data['url'] = url
            pointer.write_text(json.dumps(data, indent=2) + '\n')
            origin = 'owner-uploaded-archive'
        else:
            result = subprocess.run(['lovable-assets', 'get', '--file', str(pointer), '--output', str(target)],
                                    capture_output=True, text=True)
            if result.returncode:
                raise RuntimeError(f'{pointer.name}: {result.stderr[:400]}')
        if origin == 'scoped-cdn' and target.stat().st_size != data['size']:
            raise ValueError(f'Asset size mismatch: {pointer.name}')
        return {'pointer': str(pointer.relative_to(site)), 'url': url, 'bytes': target.stat().st_size,
                'source': origin, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest()}
    with ThreadPoolExecutor(max_workers=4) as pool:
        inventory = list(pool.map(download, pointers))
    (destination / 'MEDIA-INVENTORY.json').write_text(json.dumps(inventory, indent=2) + '\n')
    print(f'Prepared {len(files)-1} tracked files; {len(inventory)} local assets; {len(rows)} uploaded presentation rows.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('destination', type=Path)
    parser.add_argument('--legacy-zip', required=True, type=Path)
    parser.add_argument('--uploaded-data', required=True, type=Path)
    args = parser.parse_args()
    prepare(args.destination, args.legacy_zip, args.uploaded_data)
