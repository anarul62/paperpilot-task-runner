import { Download } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

function downloadHref(url: string, name: string) {
  return url.startsWith("http") ? `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(name)}` : url;
}

/** Image bubble: preview in the chat, tap to view large, with a download control. */
export function ChatImage({ url, name }: { url: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="View image"
        onClick={() => setOpen(true)}
        className="block overflow-hidden rounded-lg"
      >
        <img src={url} alt="Chat attachment" loading="lazy" className="max-h-56 w-auto max-w-full rounded-lg object-contain" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[min(96vw,56rem)] gap-3 p-3">
          <DialogTitle className="text-base">Image</DialogTitle>
          <DialogDescription className="sr-only">Full size chat image</DialogDescription>
          <img src={url} alt="Chat attachment, full size" className="max-h-[75dvh] w-full rounded-lg object-contain" />
          <a
            href={downloadHref(url, name)}
            download={name}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          >
            <Download className="h-4 w-4" /> Download
          </a>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function imageName(path: string) {
  return `support-${path.split("/").at(-1) ?? "image.jpg"}`;
}
