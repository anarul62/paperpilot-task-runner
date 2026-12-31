import { z } from "zod";

const ROUNDHOUSE_ORIGIN = "aviator-roundhouse.lovable.app";
const ROUNDHOUSE_CURRENT = "90481334e1eb1cb31f7ff43021ee00ebdb107b72b8b45db7b4d7c78bed558033";
const ROUNDHOUSE_HISTORY = "107c805b0a69d9dc1bfbedb23d7dfac9c85b2633e90f60c8fc04680ea1a8d742";

const currentRound = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  crash_point: z.number().finite().min(1).max(100_000),
  started_at: z.string(),
  duration_ms: z.number().finite().min(1000).max(120_000),
});
const currentResponse = z.object({ round: currentRound, serverNow: z.number().finite().optional() });
const historyResponse = z.array(z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  crash: z.number().finite().min(1).max(100_000),
}));

type RoundFunctions = { current: string; history: string };
type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function record(value: unknown): RecordValue | null {
  return isRecord(value) ? value : null;
}

/** TanStack's public server-function response uses a compact tagged JSON format. */
function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode);
  const item = record(value);
  if (!item) return value;
  const tag = item["t"];
  if (tag === 10) {
    const payload = record(item["p"]);
    const keys = payload?.["k"];
    const values = payload?.["v"];
    if (Array.isArray(keys) && Array.isArray(values)) {
      return Object.fromEntries(keys.map((key, index) => [String(key), decode(values[index])]));
    }
  }
  if (tag === 9 && Array.isArray(item["a"])) return item["a"].map(decode);
  if (typeof tag === "number" && "s" in item) return decode(item["s"]);
  return Object.fromEntries(Object.entries(item).map(([key, child]) => [key, decode(child)]));
}

function publicOrigin(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const privateHost = host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")
      || host === "::1" || host.startsWith("127.") || host.startsWith("10.") || host.startsWith("0.")
      || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (url.protocol !== "https:" || privateHost || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

async function readJson(response: Response) {
  if (!response.ok) return null;
  const text = await response.text();
  if (text.length > 1_000_000) return null;
  try {
    return decode(JSON.parse(text));
  } catch {
    return null;
  }
}

async function readServerFunction(origin: string, id: string, fetcher: typeof fetch) {
  if (!id) return null;
  try {
    const response = await fetcher(`${origin}/_serverFn/${id}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    return readJson(response);
  } catch {
    return null;
  }
}

function idsFromSource(source: string): RoundFunctions | null {
  const byVariable = new Map<string, string>();
  const pattern = /([A-Za-z_$][\w$]*)\s*=\s*[A-Za-z_$][\w$]*\([^)]*\)\.handler\([A-Za-z_$][\w$]*\("([0-9a-f]{64})"\)\)/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1] && match[2]) byVariable.set(match[1], match[2]);
  }
  const exported = /export\{([^}]+)\}/.exec(source)?.[1] ?? "";
  const currentVariable = /([A-Za-z_$][\w$]*)\s+as\s+g/.exec(exported)?.[1];
  const historyVariable = /([A-Za-z_$][\w$]*)\s+as\s+a/.exec(exported)?.[1];
  const current = currentVariable ? byVariable.get(currentVariable) : undefined;
  const history = historyVariable ? byVariable.get(historyVariable) : undefined;
  if (current && history) return { current, history };
  const [first, second] = [...byVariable.values()];
  return first && second ? { current: first, history: second } : null;
}

async function discoverFunctions(origin: string, fetcher: typeof fetch): Promise<RoundFunctions | "unsupported" | null> {
  if (new URL(origin).hostname === ROUNDHOUSE_ORIGIN) return { current: ROUNDHOUSE_CURRENT, history: ROUNDHOUSE_HISTORY };
  try {
    const page = await fetcher(origin, { headers: { Accept: "text/html" }, signal: AbortSignal.timeout(5000) });
    if (!page.ok) return null;
    const html = await page.text();
    if (html.length > 1_000_000) return null;
    const asset = /\/assets\/game\.functions-[A-Za-z0-9_-]+\.js/.exec(html)?.[0];
    if (!asset) return "unsupported";
    const script = await fetcher(`${origin}${asset}`, { signal: AbortSignal.timeout(5000) });
    if (!script.ok) return null;
    return idsFromSource(await script.text());
  } catch {
    return null;
  }
}

function resultOf(value: unknown) {
  return record(value)?.["result"] ?? value;
}

/**
 * "unsupported" means the game has no public round data; null means a lookup
 * that should have worked failed or the round is unknown.
 * Verifies the round exists on the selected game's public server and returns the
 * largest multiplier that could have been reached. A later win still needs an
 * unpaid bet in this exact round; no absolute balance is accepted.
 */
export async function checkAviatorRound(gameOrigin: string, gameRound: string, fetcher: typeof fetch = fetch) {
  const origin = publicOrigin(gameOrigin);
  const wanted = gameRound.trim();
  if (!origin || !wanted) return null;
  const functions = await discoverFunctions(origin, fetcher);
  if (functions === "unsupported") return functions;
  if (!functions) return null;
  const [currentValue, historyValue] = await Promise.all([
    readServerFunction(origin, functions.current, fetcher),
    readServerFunction(origin, functions.history, fetcher),
  ]);
  const current = currentResponse.safeParse(resultOf(currentValue));
  if (current.success && current.data.round.id === wanted) {
    const startedAt = Date.parse(current.data.round.started_at);
    if (!Number.isFinite(startedAt)) return null;
    const serverNow = current.data.serverNow ?? Date.now();
    const elapsed = (serverNow - startedAt) / 1000;
    if (elapsed < -30 || elapsed > 6 * 3600) return null;
    // The browser uses pow(1.055, elapsedSeconds * 1.6). Allow a small clock
    // difference, but never more than the server's actual crash point.
    const reachable = Math.pow(1.055, Math.max(0, elapsed + 1.5) * 1.6);
    const maxMultiplier = Math.min(current.data.round.crash_point, Math.max(1, reachable));
    return { rounds: [wanted], maxMultiplier: Math.round(maxMultiplier * 100) / 100 };
  }
  const history = historyResponse.safeParse(resultOf(historyValue));
  if (!history.success) return null;
  const finished = history.data.find((item) => item.id === wanted);
  return finished ? { rounds: [wanted], maxMultiplier: Math.round(finished.crash * 100) / 100 } : null;
}
