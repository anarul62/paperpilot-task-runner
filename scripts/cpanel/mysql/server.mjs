import { createServer } from "node:http";
import { Readable } from "node:stream";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { assertSupportedNode } from "./config.mjs";
import { openDatabase } from "./database.mjs";
import { memberIdentity } from "./identity.mjs";
import { identityHttpHandler } from "./identity-http.mjs";
import { migrate } from "./migrate.mjs";

const PAGE = fileURLToPath(new URL("./public/member.html", import.meta.url));

function loadEnvironment() {
  if (process.loadEnvFile) {
    try { process.loadEnvFile(".env"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
}

function send(response, status, body, type) {
  response.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(body);
}

/** Node gives a relative request URL; the identity handler needs an absolute one. */
function toWebRequest(request) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
    else if (value !== undefined) headers.set(key, value);
  }
  const init = { method: request.method, headers };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = Readable.toWeb(request);
    init.duplex = "half";
  }
  return new Request(new URL(request.url, "http://localhost"), init);
}

export async function startMemberServer(env = process.env) {
  assertSupportedNode(env["NODE_VERSION_OVERRIDE"] || process.versions.node);
  const db = openDatabase(env);
  if (env["AUTO_MIGRATE"] !== "0") await migrate(env);
  const handler = identityHttpHandler(memberIdentity(db), env["SITE_URL"]);
  const page = await readFile(PAGE, "utf8");

  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    try {
      if (path === "/healthz") {
        await db.read("SELECT 1 AS ok");
        return send(response, 200, '{"ok":true}', "application/json; charset=utf-8");
      }
      if (path === "/" || path === "/member") {
        return send(response, 200, page, "text/html; charset=utf-8");
      }
      if (path.startsWith("/api/member/")) {
        const result = await handler(toWebRequest(request), request.socket.remoteAddress || "none");
        const type = result.headers.get("content-type") || "application/json; charset=utf-8";
        const cookie = result.headers.getSetCookie ? result.headers.getSetCookie() : [];
        const headers = { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" };
        if (cookie.length) headers["set-cookie"] = cookie;
        response.writeHead(result.status, headers);
        return response.end(await result.text());
      }
      return send(response, 404, '{"error":"Not found"}', "application/json; charset=utf-8");
    } catch (error) {
      console.error("Member request failed:", error instanceof Error ? error.message : error);
      return send(response, 503, '{"error":"Member service is unavailable"}', "application/json; charset=utf-8");
    }
  });

  const port = Number(env["PORT"] || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => resolve());
  });
  return { server, db, port };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  loadEnvironment();
  startMemberServer(process.env)
    .then(({ port }) => console.log(`Member service listening on ${port}`))
    .catch(() => {
      console.error("Member service could not start. Check MySQL settings, SITE_URL and the migration journal.");
      process.exitCode = 1;
    });
}
