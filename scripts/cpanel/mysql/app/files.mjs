import { createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", apk: "application/vnd.android.package-archive" };
const BUCKETS = ["support-images", "site-branding", "app-downloads"];
const UPLOAD_BYTES = 5 * 1024 * 1024;

/** Private files kept beside the application, outside every public folder. */
export function fileStore(root, secret) {
  const sign = (action, bucket, name, expires) => createHmac("sha256", secret).update(`${action}\n${bucket}\n${name}\n${expires}`).digest("base64url");
  const valid = (action, bucket, name, expires, signature) => {
    const expected = Buffer.from(sign(action, bucket, name, expires));
    const given = Buffer.from(String(signature ?? ""));
    return Number(expires) > Date.now() / 1000 && given.length === expected.length && timingSafeEqual(given, expected);
  };
  function locate(bucket, name) {
    if (!BUCKETS.includes(bucket) || !/^[A-Za-z0-9_-]+(?:[/.][A-Za-z0-9_-]+)*$/.test(name)) throw new Error("Invalid file name");
    return path.join(root, bucket, name);
  }
  const typeOf = (name) => TYPES[path.extname(name).slice(1).toLowerCase()] ?? "application/octet-stream";
  async function save(bucket, name, bytes, overwrite) {
    const target = locate(bucket, name);
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    await writeFile(target, bytes, { flag: overwrite ? "w" : "wx", mode: 0o600 });
  }
  const from = (bucket) => ({
    async upload(name, bytes, { upsert = false } = {}) {
      try { await save(bucket, name, Buffer.from(bytes), upsert); return { data: { path: name }, error: null }; }
      catch (error) { console.error("[files]", error.message); return { data: null, error: new Error("File could not be saved") }; }
    },
    async download(name) {
      try { return { data: new Blob([await readFile(locate(bucket, name))], { type: typeOf(name) }), error: null }; }
      catch { return { data: null, error: new Error("File not found") }; }
    },
    createSignedUrls(names, seconds) {
      const expires = Math.floor(Date.now() / 1000) + seconds;
      return Promise.resolve({ data: names.map((name) => ({ path: name, error: null,
        signedUrl: `/api/local/files/${bucket}/${name}?expires=${expires}&signature=${sign("read", bucket, name, expires)}` })), error: null });
    },
    createSignedUploadUrl(name) {
      const expires = Math.floor(Date.now() / 1000) + 600;
      return Promise.resolve({ data: { path: name, token: `${expires}.${sign("write", bucket, name, expires)}` }, error: null });
    },
  });

  /** Signed links are the only way in; an upload link works once because it never overwrites. */
  async function handle(request) {
    const url = new URL(request.url);
    const [bucket = "", ...rest] = decodeURIComponent(url.pathname.replace(/^\/api\/local\/files\//, "")).split("/");
    const name = rest.join("/");
    const refuse = (status) => new Response("Not available", { status, headers: { "cache-control": "no-store" } });
    if (request.method === "GET") {
      if (!valid("read", bucket, name, url.searchParams.get("expires"), url.searchParams.get("signature"))) return refuse(403);
      const { data } = await from(bucket).download(name);
      return data ? new Response(data, { headers: { "content-type": data.type, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } }) : refuse(404);
    }
    if (request.method !== "PUT") return refuse(405);
    const [expires, signature] = (request.headers.get("x-upload-token") ?? "").split(".");
    if (bucket !== "support-images" || !valid("write", bucket, name, expires, signature)) return refuse(403);
    if (Number(request.headers.get("content-length") ?? 0) > UPLOAD_BYTES) return refuse(413);
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.length === 0 || bytes.length > UPLOAD_BYTES) return refuse(413);
    const { error } = await from(bucket).upload(name, bytes);
    return error ? refuse(409) : Response.json({ path: name });
  }
  return { from, handle };
}
