import { RewardThemeScope } from "@/components/WebsiteThemeContext";
import { useLanguage } from "@/lib/i18n/context";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, X } from "lucide-react";
import { money, REWARD_LABELS, type RewardHistory } from "@/lib/rewards";

export function RewardHistoryDialog({ rows }: { rows: RewardHistory[] }) {
  const { locale } = useLanguage();
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-foreground/20 bg-foreground/10 px-3 py-1.5 text-xs font-bold text-foreground backdrop-blur-md transition active:scale-95"
        >
          More <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal><RewardThemeScope>
        <Dialog.Overlay data-reward-overlay="true" className="fixed inset-0 z-[105] bg-background/70 backdrop-blur-md" />
        <Dialog.Content data-testid="reward-history-dialog" className="reward-light-glass fixed left-1/2 top-1/2 z-[110] flex max-h-[82dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl p-4 text-foreground outline-none sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-lg font-extrabold text-home-gold">Recent Reward Transactions</Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-home-muted">
                Your latest server-recorded reward wallet updates.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close reward transactions" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-foreground/25 bg-foreground/10 text-foreground">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <div className="mt-4 min-h-0 overflow-y-auto pr-1">
            {rows.length ? (
              <ul className="space-y-2.5">
                {rows.map((row) => (
                  <li key={row.transaction_id} className="rounded-2xl border border-foreground/15 bg-background/35 p-3 text-[11px] backdrop-blur-md">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold">{REWARD_LABELS[row.reward_type]}</span>
                      <span className="shrink-0 font-extrabold text-home-gold">+{money(row.reward_amount)}</span>
                    </div>
                    <p translate="no" className="mt-1.5 break-all text-home-muted">{row.transaction_id}</p>
                    <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1.5 text-home-muted">
                      <span>Before: {money(row.before_balance)}</span>
                      <span>After: {money(row.after_balance)}</span>
                      <span>{new Date(row.created_at).toLocaleString(locale)}</span>
                      <span className="capitalize">{row.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-foreground/15 bg-background/30 px-4 py-10 text-center text-sm text-home-muted">
                No reward transactions yet.
              </p>
            )}
          </div>
        </Dialog.Content>
      </RewardThemeScope></Dialog.Portal>
    </Dialog.Root>
  );
}
