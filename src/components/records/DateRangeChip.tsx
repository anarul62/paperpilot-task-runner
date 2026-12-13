import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const pad = (n: number) => String(n).padStart(2, "0");
const label = (d: Date) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type DayRange = { start: Date; end: Date };

function buildDays(view: Date) {
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const startOffset = first.getDay();
  const gridStart = new Date(first);
  gridStart.setDate(1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });
}

export function DateRangeChip({
  range,
  fallbackLabel,
  onChange,
}: {
  range: DayRange | null;
  fallbackLabel: string;
  onChange: (r: DayRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => new Date());
  const [pendingStart, setPendingStart] = useState<Date | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) {
        setOpen(false);
        setPendingStart(null);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const days = useMemo(() => buildDays(view), [view]);
  const text = range ? `${label(range.start)}- ${label(range.end)}` : fallbackLabel;

  const pick = (d: Date) => {
    if (!pendingStart) {
      setPendingStart(d);
      const s = new Date(d);
      s.setHours(0, 0, 0, 0);
      const e = new Date(d);
      e.setHours(23, 59, 59, 999);
      onChange({ start: s, end: e });
      return;
    }
    const a = pendingStart < d ? pendingStart : d;
    const b = pendingStart < d ? d : pendingStart;
    const s = new Date(a);
    s.setHours(0, 0, 0, 0);
    const e = new Date(b);
    e.setHours(23, 59, 59, 999);
    onChange({ start: s, end: e });
    setPendingStart(null);
    setOpen(false);
  };

  const inRange = (d: Date) =>
    range ? key(d) >= key(range.start) && key(d) <= key(range.end) : false;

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
        <Calendar className="h-4 w-4" />
        {text}
      </button>

      {open ? (
        <div className="absolute left-1/2 top-[calc(100%+6px)] z-40 w-[290px] -translate-x-1/2 rounded-2xl bg-rec-menu p-3 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)]">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="আগের মাস"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-lg text-dep-card active:scale-90"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-[15px] font-bold text-dep-card">
              {MONTHS[view.getMonth()]} {view.getFullYear()}
            </p>
            <button
              type="button"
              aria-label="পরের মাস"
              onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
              className="grid h-8 w-8 place-items-center rounded-lg text-dep-card active:scale-90"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 grid grid-cols-7 text-center text-[12px] text-dep-card/60">
            {WEEK.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center">
            {days.map((d) => {
              const other = d.getMonth() !== view.getMonth();
              const on = inRange(d);
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => pick(d)}
                  className={`mx-auto grid h-8 w-8 place-items-center rounded-lg text-[13px] ${
                    on
                      ? "bg-rec-blue font-bold text-dep-card"
                      : other
                        ? "text-dep-card/35"
                        : "text-dep-card"
                  }`}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
