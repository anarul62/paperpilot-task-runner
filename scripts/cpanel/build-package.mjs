/** Collects the finished website into ./website, ready to upload. It needs no npm install. */
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";

await rm("website", { recursive: true, force: true });
await mkdir("website/storage/site-branding", { recursive: true });
await cp(".output", "website/.output", { recursive: true });
await cp("database", "website/database", { recursive: true });
for (const file of ["app.cjs", "SETUP-BANGLA.md"]) await cp(file, `website/${file}`);
await cp("env.example", "website/.env");
await build({ entryPoints: ["src/selfhost/start.mjs"], outfile: "website/setup.mjs", bundle: true, platform: "node", format: "esm", target: "node22",
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' } });
await writeFile("website/package.json", `${JSON.stringify({ name: "rdxclub", version: "3.3.0", private: true, engines: { node: ">=22.12.0" }, scripts: { start: "node app.cjs" } }, null, 2)}\n`);
