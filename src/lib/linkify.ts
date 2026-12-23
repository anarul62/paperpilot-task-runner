/** Splits chat text into plain text, safe clickable links and copyable IDs. */
export type ChatPart =
  | { type: "text"; text: string }
  | { type: "link"; text: string; href: string }
  | { type: "id"; text: string };

const KNOWN_HOSTS =
  "t\\.me|telegram\\.me|telegram\\.org|wa\\.me|whatsapp\\.com|chat\\.whatsapp\\.com|linkedin\\.com|facebook\\.com|fb\\.com|m\\.me|instagram\\.com|x\\.com|twitter\\.com|youtube\\.com|youtu\\.be";

const TOKEN_SOURCE = [
  "(https?:\\/\\/[^\\s<>\"'`]+)",
  "(www\\.[^\\s<>\"'`]+)",
  `((?:[a-z0-9-]+\\.)?(?:${KNOWN_HOSTS})\\/[^\\s<>"'\`]*)`,
  "(@[A-Za-z][A-Za-z0-9_]{4,31})",
  "([A-Za-z0-9][A-Za-z0-9_-]{6,38}[A-Za-z0-9])",
].join("|");

const TRAILING = /[.,!?;:)\]}'"।]+$/;
const WORD_CHAR = /[A-Za-z0-9_@./-]/;

/** Returns a normalised http(s) address, or null when the link is invalid or unsafe. */
export function safeHref(raw: string): string | null {
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname)) return null;
  if (/^\d+(\.\d+)*$/.test(url.hostname)) return null;
  return url.href;
}

function isId(token: string) {
  return (token.match(/\d/g) ?? []).length >= 3;
}

export function linkify(text: string): ChatPart[] {
  const parts: ChatPart[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = parts.at(-1);
    if (last && last.type === "text") last.text += value;
    else parts.push({ type: "text", text: value });
  };
  const re = new RegExp(TOKEN_SOURCE, "gi");
  let cursor = 0;
  for (let match = re.exec(text); match; match = re.exec(text)) {
    const start = match.index;
    let token = match[0];
    const before = start > 0 ? (text[start - 1] ?? "") : "";
    const boundaryOk = !before || !WORD_CHAR.test(before);
    const isUrl = Boolean(match[1] ?? match[2] ?? match[3]);
    const isHandle = Boolean(match[4]);
    if (isUrl) token = token.replace(TRAILING, "");
    const end = start + token.length;
    const after = text[end] ?? "";
    let part: ChatPart | null = null;
    if (boundaryOk && isUrl) {
      const href = safeHref(token);
      if (href) part = { type: "link", text: token, href };
    } else if (boundaryOk && isHandle && !/[A-Za-z0-9_@.]/.test(after)) {
      part = { type: "link", text: token, href: `https://t.me/${token.slice(1)}` };
    } else if (boundaryOk && !isHandle && !/[A-Za-z0-9_@]/.test(after) && isId(token)) {
      part = { type: "id", text: token };
    }
    pushText(text.slice(cursor, start));
    if (part) parts.push(part);
    else pushText(token);
    cursor = end;
    re.lastIndex = end;
  }
  pushText(text.slice(cursor));
  return parts;
}
