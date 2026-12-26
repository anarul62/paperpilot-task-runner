import { RewardThemeScope } from "@/components/WebsiteThemeContext";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, X } from "lucide-react";
import type { ReactNode } from "react";
import crown from "@/assets/v81-rw-crown.png.asset.json";
import ribbon from "@/assets/v81-rw-ribbon2.png.asset.json";

export const ticketActionClass = "inline-flex min-w-[82px] shrink-0 items-center justify-center rounded-full bg-linear-to-b from-home-gold to-home-hot px-4 py-1.5 text-xs font-bold text-white shadow-md disabled:opacity-60";

export function ticketNumber(value: number): string {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

/** The crown-and-ribbon ticket popup shared by task and claim-requirement screens. */
export function RewardTicketShell({ open, onOpenChange, testId, percent, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  testId: string;
  percent: number;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal><RewardThemeScope>
        <Dialog.Overlay data-reward-overlay="true" className="fixed inset-0 z-[105] bg-background/55" />
        <Dialog.Content data-testid={testId} className="fixed inset-0 z-[110] overflow-y-auto text-foreground outline-none">
          <div className="mx-auto min-h-full w-full max-w-sm px-3 pb-6 pt-3">
            <div className="relative mx-auto w-full">
              <button type="button" aria-label="Back to reward" onClick={() => onOpenChange(false)} className="absolute left-0 top-5 z-10 grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-foreground/85 bg-background/20 text-foreground"><ChevronLeft className="h-4 w-4" /></button>
              <Dialog.Close aria-label="Close task" className="absolute right-0 top-5 z-10 grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-foreground/85 bg-background/20 text-foreground"><X className="h-4 w-4" /></Dialog.Close>
              <img src={crown.url} alt="" width={256} height={128} className="mx-auto w-32 object-contain" />
              <div className="relative mx-auto -mt-3 w-64 max-w-full">
                <img src={ribbon.url} alt="" width={512} height={128} className="w-full object-contain" />
                <Dialog.Title className="absolute inset-0 flex items-center justify-center pb-1 text-base font-bold text-white [text-shadow:0_1px_2px_var(--home-bg)]">পুরস্কার</Dialog.Title>
              </div>
            </div>

            <Dialog.Description className="mx-auto mt-3 text-center text-sm font-bold text-foreground">
              আপনার টিকিট দাবি করার কাজটি সম্পূর্ণ করুন
            </Dialog.Description>

            <div style={{ height: 24 }} className="reward-task-progress relative mx-2 mt-2 border-2" role="progressbar" aria-label="Task completion percentage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
              <span style={{ width: `${percent}%` }} />
              <div className="absolute inset-y-0 right-2.5 flex items-center text-xs font-medium text-foreground">{percent.toFixed(2)}%</div>
            </div>
            {children}
          </div>
        </Dialog.Content>
      </RewardThemeScope></Dialog.Portal>
    </Dialog.Root>
  );
}

/** One requirement panel: what to do, its action button and a 0-to-target progress bar. */
export function RewardRequirementCard({ description, action, extra, progress, target, percent, label }: {
  description: ReactNode;
  action: ReactNode;
  extra?: ReactNode;
  progress: number;
  target: number;
  percent: number;
  label: string;
}) {
  return (
    <div className="mt-4 w-full rounded-lg bg-foreground/25 px-4 py-4 text-foreground shadow-lg backdrop-blur-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5">
        <div className="min-w-0">
          <p className="text-[13px] font-medium leading-5">{description}</p>
          {extra}
        </div>
        {action}
      </div>
      <div className="reward-task-progress reward-task-progress-reference-inner relative mt-3.5" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
        <span style={{ width: `${percent}%` }} />
        <div className="absolute inset-y-0 right-2.5 flex items-center text-xs text-foreground">{ticketNumber(progress)}</div>
      </div>
      <div className="mt-0.5 flex items-center justify-between px-1 text-xs text-foreground"><span>0</span><span>{ticketNumber(target)}</span></div>
    </div>
  );
}
