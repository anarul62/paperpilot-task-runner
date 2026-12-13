import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export function Dropdown<T extends string>({
  value,
  options,
  labels,
  onChange,
  emptyLabel,
  align = "left",
}: {
  value: T;
  options: readonly T[];
  labels?: Partial<Record<T, string>>;
  onChange: (v: T) => void;
  emptyLabel?: string;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const label = (v: T) => labels?.[v] ?? v;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex items-center gap-1.5 rounded-full border border-rec-blue/50 px-3 py-1.5 text-[13px] font-semibold text-rec-blue active:scale-95 ${
          open ? "bg-rec-blue/10" : ""
        }`}
      >
        {label(value)}
        <ChevronDown className="h-4 w-4" />
      </button>

      {open ? (
        <ul
          className={`absolute top-[calc(100%+6px)] z-30 min-w-[170px] overflow-hidden rounded-xl bg-rec-menu py-1 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {options.map((o) => {
            const on = o === value;
            return (
              <li key={o}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o);
                    setOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-[15px] ${
                    on ? "bg-rec-menu-active font-semibold text-rec-blue" : "text-dep-card"
                  }`}
                >
                  {label(o)}
                </button>
              </li>
            );
          })}
          {emptyLabel ? (
            <li className="px-4 py-2.5 text-center text-[15px] text-dep-card/60">{emptyLabel}</li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
