import * as Dialog from "@radix-ui/react-dialog";
import { Copy, Trophy, X } from "lucide-react";
import { copyText } from "@/lib/copy-text";
import { money, REWARD_LABELS, type RewardClaim } from "@/lib/rewards";

export function RewardResultDialog({ claim, open, onClose }: { claim: RewardClaim | null; open: boolean; onClose: () => void }) {
  return (
    <Dialog.Root open={open && Boolean(claim)} onOpenChange={(value) => { if (!value) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[115] bg-background/50 backdrop-blur-md" />
        <Dialog.Content data-testid="reward-result-dialog" className="reward-result-pop reward-light-glass fixed left-1/2 top-1/2 z-[120] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-3xl p-6 text-center text-foreground outline-none">
          <Dialog.Close aria-label="Close reward result" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-foreground/25 bg-foreground/10 text-foreground"><X className="h-4 w-4" /></Dialog.Close>
          <Trophy className="mx-auto h-12 w-12 text-home-gold" />
          <Dialog.Title className="mt-2 text-xl font-extrabold text-home-gold">{claim && claim.reward_amount > 0 ? "Reward Claimed" : "No prize this time"}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-home-muted">{claim ? REWARD_LABELS[claim.reward_type] : "Reward result"}</Dialog.Description>
          {claim ? (
            <div className="mt-4" translate="no">
              <p className="text-4xl font-extrabold text-home-gold">{money(claim.reward_amount)}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-left text-xs">
                <span className="rounded-xl border border-foreground/10 bg-background/30 p-3">Before balance<strong className="mt-1 block text-sm">{money(claim.before_balance)}</strong></span>
                <span className="rounded-xl border border-foreground/10 bg-background/30 p-3">After balance<strong className="mt-1 block text-sm">{money(claim.after_balance)}</strong></span>
              </div>
              <button type="button" onClick={() => copyText(claim.transaction_id)} className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg bg-home-bg/60 px-3 py-2 text-xs">
                <span className="truncate">{claim.transaction_id}</span><Copy className="h-4 w-4 shrink-0" />
              </button>
              <p className="mt-3 text-xs text-home-muted">Wallet and reward history were updated together.</p>
            </div>
          ) : null}
          <button type="button" onClick={onClose} className="mt-5 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg">Done</button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
