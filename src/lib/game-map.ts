/**
 * Default gameCode → game URL mapping (mirrors GetGameUrl_secure.php).
 * A game row's own launch_url always wins over this map.
 */
export const GAME_URL_MAP: Record<string, string> = {
  "800": "https://aviator.ckclub999.com/",
  "802": "https://aviator.rdxclub1.com/",
  "804": "https://aviator.ckclub999.com/",
  "810": "https://color-cast-bet.lovable.app/",
  "811": "https://bet-high-low-joy.lovable.app/",
  "812": "https://thrill-crash-game.lovable.app/",
  "813": "https://color-craze-gamble.lovable.app/",
  "814": "https://rdxclub2.lovable.app/",
  "815": "https://koro-buddy-play.lovable.app/",
  "816": "https://fly-chicken-bet.lovable.app/",
  "817": "https://plinkopro.lovable.app/",
  "818": "https://lucky-mines-taka.lovable.app/",
  "819": "https://lucky-spin-bangla.lovable.app/",
  "820": "https://koro-bet-sparkle.lovable.app/",
  "821": "https://hug-my-hindi-joy.lovable.app/",
  "822": "https://fly-chicken-bet.lovable.app/",
  "823": "https://hug-my-hindi-joy.lovable.app/",
};

/** Accepts the plain game code or its md5 hash, like the PHP launcher did. */
export function resolveMappedGameCode(code: string, md5OfCode?: (c: string) => string) {
  const key = code.trim().toLowerCase();
  if (!key) return "";
  if (GAME_URL_MAP[key]) return key;
  if (md5OfCode) {
    for (const plain of Object.keys(GAME_URL_MAP)) {
      if (md5OfCode(plain) === key) return plain;
    }
  }
  return "";
}

export function resolveMappedGameUrl(code: string, md5OfCode?: (c: string) => string) {
  return GAME_URL_MAP[resolveMappedGameCode(code, md5OfCode)] ?? "";
}
