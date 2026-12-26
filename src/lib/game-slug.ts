/** Turns a game name into a clean URL segment, e.g. "AVIATOR 1" -> "aviator-1". */
export function gameSlug(name: string, id?: string) {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "game";
  const tag = (id ?? "").replace(/-/g, "").slice(0, 8);
  // The id tag keeps the personal link working even after the game is renamed.
  return tag ? `${base}-${tag}` : base;
}

/** Splits a personal game slug into its name part and optional id tag. */
export function parseGameSlug(slug: string) {
  const clean = slug.toLowerCase().trim();
  const m = clean.match(/^(.*?)-?([0-9a-f]{8})$/);
  if (m) return { name: m[1] ?? "", tag: m[2] ?? "" };
  return { name: clean, tag: "" };
}

/** Router search decoding can represent an all-numeric game code as a number. */
export function gameLaunchCode(value: unknown): string {
  if (typeof value === "string") return value;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}
