import { Copy } from "lucide-react";
import { useMemo } from "react";
import { copyText } from "@/lib/copy-text";
import { linkify } from "@/lib/linkify";

/** Chat text with safe clickable links and tap-to-copy IDs; the text stays selectable. */
export function MessageBody({ text, className = "" }: { text: string; className?: string }) {
  const parts = useMemo(() => linkify(text), [text]);
  return (
    <p translate="no" dir="auto" className={`select-text whitespace-pre-wrap break-words ${className}`}>
      {parts.map((part, index) => {
        const key = `${index}-${part.type}`;
        if (part.type === "link") {
          return (
            <a
              key={key}
              translate="no"
              href={part.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="break-all font-bold underline underline-offset-2"
            >
              {part.text}
            </a>
          );
        }
        if (part.type === "id") {
          return (
            <button
              key={key}
              translate="no"
              type="button"
              title="Copy"
              aria-label={`Copy ${part.text}`}
              onClick={() => void copyText(part.text)}
              className="inline select-text break-all font-bold underline decoration-dotted underline-offset-2"
            >
              {part.text}
            </button>
          );
        }
        return <span key={key} translate="no">{part.text}</span>;
      })}
    </p>
  );
}

/** Always-visible copy control, so it works on phones where there is no hover. */
export function CopyMessageButton({ text, className = "" }: { text: string; className?: string }) {
  if (!text) return null;
  return (
    <button
      type="button"
      aria-label="Copy message"
      title="Copy message"
      onClick={() => void copyText(text)}
      className={`inline-grid h-7 w-7 shrink-0 place-items-center rounded-full active:scale-90 ${className}`}
    >
      <Copy className="h-3.5 w-3.5" />
    </button>
  );
}
