/**
 * Admin "special" game codes that drive home-page sections instead of being games:
 *  - MATCH: league | team1 | team2 | score | info | live | game to open
 *  - EVENT: /link | info | game1, game2, game3   (the row's picture becomes an event banner)
 *  - PROVIDER:code           (the row's picture becomes that provider's logo)
 */
export type LiveMatch = {
  id: string;
  league: string;
  team1: string;
  team2: string;
  score: string;
  info: string;
  live: boolean;
  target: string;
};

export type EventBanner = { id: string; img: string; href: string; name: string; info: string; games: string[] };
export type ProviderLogo = { code: string; label: string; img: string; category: string };

type Row = { id?: string | undefined; name: string; img: string; cat: string; gameId?: string | undefined };

/** Vendor codes differ only by spaces/dashes/case between sources ("evolution-live asia" = "evolutionliveasia"). */
export function normalizeVendor(v: string | null | undefined) {
  return (v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isSpecialCode(gameId: string | null | undefined) {
  return /^\s*(MATCH|EVENT|PROVIDER)\s*:/i.test(gameId ?? "");
}

export function parseMatch(gameId: string, id = ""): LiveMatch | null {
  const m = /^\s*MATCH\s*:(.*)$/i.exec(gameId);
  if (!m) return null;
  const parts = (m[1] ?? "").split("|").map((p) => p.trim());
  const [league = "", team1 = "", team2 = "", score = "", info = "", status = "", target = ""] = parts;
  if (!team1 || !team2) return null;
  return { id, league, team1, team2, score, info, live: /^live$/i.test(status), target };
}

export function parseEvent(gameId: string): string | null {
  return parseEventDetails(gameId)?.href ?? null;
}

/** EVENT code parts: banner link, description text and the games shown above it (codes or names). */
export function parseEventDetails(gameId: string): { href: string; info: string; games: string[] } | null {
  const m = /^\s*EVENT\s*:\s*(.*)$/is.exec(gameId);
  if (!m) return null;
  const [href = "", info = "", games = ""] = (m[1] ?? "").split("|").map((p) => p.trim());
  return { href: href || "/promotion", info, games: games.split(",").map((g) => g.trim()).filter(Boolean) };
}

const clean = (v: string) => v.replace(/\|/g, "/").trim();

export function eventCode(href: string, info: string, games: string[]) {
  return `EVENT: ${clean(href) || "/promotion"} | ${clean(info)} | ${games.map((g) => clean(g).replace(/,/g, " ")).filter(Boolean).join(", ")}`;
}

export function parseProvider(gameId: string): string | null {
  const m = /^\s*PROVIDER\s*:\s*(.*)$/i.exec(gameId);
  if (!m) return null;
  return normalizeVendor(m[1]) || null;
}

/** Splits admin special rows from real games. */
export function splitSpecials<T extends Row>(rows: T[]) {
  const games: T[] = [];
  const matches: LiveMatch[] = [];
  const events: EventBanner[] = [];
  const providers = new Map<string, ProviderLogo>();
  for (const r of rows) {
    const code = r.gameId ?? "";
    if (!isSpecialCode(code)) {
      games.push(r);
      continue;
    }
    const match = parseMatch(code, r.id ?? r.name);
    if (match) {
      matches.push(match);
      continue;
    }
    const ev = parseEventDetails(code);
    if (ev) {
      events.push({ id: r.id ?? r.name, img: r.img, name: r.name, ...ev });
      continue;
    }
    const p = parseProvider(code);
    if (p) providers.set(p, { code: p, label: r.name, img: r.img, category: r.cat });
  }
  return { games, matches, events, providers };
}

const FLAG: Record<string, string> = {
  bangladesh: "bd", india: "in", pakistan: "pk", "sri lanka": "lk", srilanka: "lk", afghanistan: "af",
  australia: "au", england: "gb-eng", "new zealand": "nz", "south africa": "za", "west indies": "jm",
  zimbabwe: "zw", ireland: "ie", scotland: "gb-sct", netherlands: "nl", nepal: "np", oman: "om",
  uae: "ae", "united arab emirates": "ae", usa: "us", "united states": "us", canada: "ca", namibia: "na",
  kenya: "ke", uganda: "ug", "hong kong": "hk", brazil: "br", argentina: "ar", france: "fr", germany: "de",
  spain: "es", portugal: "pt", italy: "it", japan: "jp", china: "cn", "saudi arabia": "sa", qatar: "qa",
};

/** Country flag picture for a team name, or null when the team is not a known country. */
export function flagUrl(team: string): string | null {
  const code = FLAG[team.trim().toLowerCase()];
  return code ? `https://flagcdn.com/w80/${code}.png` : null;
}

/** Finds the game a match/event button should open: by game code first, then by name. */
export function findTarget<T extends Row>(games: T[], target: string): T | undefined {
  const t = target.trim().toLowerCase();
  if (!t) return undefined;
  return games.find((g) => (g.gameId ?? "").toLowerCase() === t) ?? games.find((g) => g.name.toLowerCase() === t);
}

/** Preserve the archive's classification of provider slot rows; manual rows keep their category. */
export function autoCategory(category: string, name: string, vendor?: string | null) {
  if (category !== "jili" || normalizeVendor(vendor) === "manual") return category;
  if (/fish|ocean king|shark|hunter|fish prawn crab/i.test(name)) return "pg";
  if (/rummy|teen ?patti|andar ?bahar|baccarat|blackjack|poker|roulette|dragon tiger|bingo|keno|sic ?bo|ludo|callbreak/i.test(name)) return "pvc";
  return category;
}
