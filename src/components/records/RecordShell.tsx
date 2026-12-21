import type { ReactNode } from "react";
import { ChevronDown, ChevronLeft, ClipboardList, Calendar } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { BottomNav } from "@/components/home/BottomNav";
import { SupportButton } from "@/components/SupportButton";
import noData from "@/assets/v81-restored-no-data-Dd1z0Pfm.svg.asset.json";
import type { RangeTab } from "@/lib/user-data";
import { rangeLabel } from "@/lib/user-data";

const tabs: { id: RangeTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7days", label: "7-days" },
];

export function Chip({
  label,
  onClick,
  icon,
}: {
  label: string;
  onClick?: () => void;
  icon?: "calendar";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border border-rec-blue/50 px-3 py-1.5 text-[13px] font-semibold text-rec-blue active:scale-95"
    >
      {icon === "calendar" ? <Calendar className="h-4 w-4" /> : null}
      {label}
      {icon ? null : <ChevronDown className="h-4 w-4" />}
    </button>
  );
}

export function NoData() {
  return (
    <div className="flex flex-col items-center gap-2 py-16">
      <img src={noData.url} alt="" aria-hidden="true" className="h-28 w-28" />
      <p className="text-[15px] text-rec-blue">No data</p>
    </div>
  );
}

export function RecordShell({
  title,
  tab,
  onTab,
  filters,
  dateChip,
  children,
  footerLabel,
  footerValue,
  footerTone = "dark",
}: {
  title: string;
  tab: RangeTab;
  onTab: (t: RangeTab) => void;
  filters?: ReactNode;
  dateChip?: ReactNode;
  children: ReactNode;
  footerLabel: string;
  footerValue: string;
  footerTone?: "dark" | "green";
}) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-dep-card pb-24 text-dep-text">
      <header className="flex items-center gap-2 bg-rec-head px-3 py-3">
        <button
          type="button"
          aria-label="ব্যাক"
          onClick={() => navigate({ to: "/account" })}
          className="text-rec-gold active:scale-90"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={3} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold text-rec-gold">{title}</h1>
        <ClipboardList className="h-6 w-6 text-rec-gold" />
      </header>

      <div className="mx-auto w-full max-w-md px-3">
        <section className="mt-3 rounded-xl border border-dep-border bg-dep-card shadow-[0_2px_8px_-6px_rgba(0,0,0,0.3)]">
          <div className="grid grid-cols-3">
            {tabs.map((t) => {
              const on = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTab(t.id)}
                  className="relative py-3 text-[15px] font-bold"
                >
                  <span className={on ? "text-rec-blue" : "text-dep-text"}>{t.label}</span>
                  {on ? (
                    <span className="absolute inset-x-[30%] bottom-1.5 h-[3px] rounded-full bg-rec-blue" />
                  ) : null}
                </button>
              );
            })}
          </div>
          {filters ? (
            <div className="flex flex-wrap gap-2 border-t border-dep-border p-3">
              {filters}
              {dateChip ?? <Chip label={rangeLabel(tab)} icon="calendar" />}
            </div>
          ) : null}
        </section>

        {children}

        <div className="mt-6 border-t border-dep-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-bold">{footerLabel}</span>
            <span
              className={`text-[15px] font-extrabold ${
                footerTone === "green" ? "text-rec-green" : "text-dep-text"
              }`}
            >
              {footerValue}
            </span>
          </div>
        </div>
      </div>

      <SupportButton />
      <BottomNav />
    </div>
  );
}
