import JSON5 from "json5";

export type ParsedGame = {
  gameId: string;
  name: string;
  image: string;
  vendorCode: string;
};

function decodeCommonEntities(value: string) {
  return value
    .replace(/^\uFEFF/, "")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

/** Extract every balanced object/array while ignoring brackets inside strings. */
function balancedCandidates(source: string) {
  const output: string[] = [];
  const stack: Array<{ char: "[" | "{"; index: number }> = [];
  let quote = "";
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index] ?? "";
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (char === "[" || char === "{") {
      stack.push({ char, index });
      continue;
    }
    if (char !== "]" && char !== "}") continue;
    const expected = char === "]" ? "[" : "{";
    const opener = stack.at(-1);
    if (!opener || opener.char !== expected) {
      stack.length = 0;
      continue;
    }
    stack.pop();
    output.push(source.slice(opener.index, index + 1));
  }
  return output.toSorted((a, b) => b.length - a.length);
}

function parseCandidate(candidate: string): unknown {
  const parsed = JSON5.parse(candidate);
  if (typeof parsed !== "string") return parsed;
  const nested = decodeCommonEntities(parsed).trim();
  if (nested === candidate.trim()) return parsed;
  return JSON5.parse(nested);
}

function gameValue(object: Record<string, unknown>, keys: string[]) {
  const entry = Object.entries(object).find(([key]) =>
    keys.some((candidate) => candidate.toLowerCase() === key.toLowerCase()),
  );
  return migrationText(entry?.[1] ?? "").trim();
}

function collectObjects(value: unknown, output: Record<string, unknown>[], seen = new Set<object>()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item) => collectObjects(item, output, seen));
    return;
  }
  const object = parseMigrationValue0(value);
  output.push(object);
  Object.values(object).forEach((item) => collectObjects(item, output, seen));
}

/**
 * Parses provider game JSON pasted in the admin panel. Accepts a full array,
 * a single object, or loose comma-separated objects without wrapping brackets.
 */
export function parseGameCode(code: string): ParsedGame[] {
  const decoded = decodeCommonEntities(code);
  let uriDecoded = "";
  if (/%(?:5B|5D|7B|7D|22|27|3A|2C)/i.test(decoded)) {
    try {
      uriDecoded = decodeURIComponent(decoded.replace(/\+/g, " "));
    } catch {
      /* The input was not URI encoded. */
    }
  }
  const trimmed = decoded
    .trim()
    .replace(/^```(?:json|javascript|js)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/^\s*(?:export\s+default|(?:const|let|var)\s+[\w$]+\s*=)\s*/i, "")
    .replace(/;\s*$/, "")
    .replace(/^,+|,+$/g, "")
    .trim();
  const sources = [trimmed, uriDecoded].filter(Boolean);
  const fragments = sources.flatMap((source) => balancedCandidates(source));
  const candidates = [...sources, ...sources.map((source) => `[${source}]`), ...fragments];
  const parsedValues: unknown[] = [];
  for (const candidate of new Set(candidates)) {
    try {
      parsedValues.push(parseCandidate(candidate));
    } catch {
      /* try next shape */
    }
  }
  if (parsedValues.length === 0) {
    throw new Error("গেম কোডটি পড়া যায়নি—সম্পূর্ণ object বা array কপি করে আবার পেস্ট করুন");
  }

  const list: Record<string, unknown>[] = [];
  parsedValues.forEach((raw) => collectObjects(raw, list));

  const games: ParsedGame[] = [];
  const gameKeys = new Set<string>();
  for (const item of list) {
    const name = gameValue(item, [
      "gameNameEn",
      "gameName",
      "game_name_en",
      "game_name",
      "gameTitle",
      "title",
      "name",
    ]);
    const image = gameValue(item, [
      "img",
      "imgUrl",
      "image",
      "image_url",
      "imageUrl",
      "icon",
      "iconUrl",
      "gameImg",
      "gameImage",
      "thumbnail",
      "thumb",
      "logo",
    ]);
    if (!name || !image) continue;
    const gameId = gameValue(item, ["gameID", "gameId", "game_id", "gameCode", "game_code", "id"]);
    const vendorCode = gameValue(item, [
      "vendorCode",
      "vendor_code",
      "vendor",
      "providerCode",
      "provider_code",
      "provider",
    ]);
    const key = `${gameId}\u0000${vendorCode}\u0000${name}\u0000${image}`;
    if (gameKeys.has(key)) continue;
    gameKeys.add(key);
    games.push({
      gameId,
      name,
      image,
      vendorCode,
    });
  }
  if (games.length === 0) throw new Error("কোডে কোনো গেম পাওয়া যায়নি");
  return games;
}

function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped43(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped43(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
