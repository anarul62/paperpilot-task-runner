import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Clock3, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { RewardSettings, RewardTask } from "@/lib/rewards";

export function RewardTaskDialog({
  open,
  settings,
  task,
  busy,
  onOpenChange,
  onStart,
  onSubmit,
}: {
  open: boolean;
  settings: RewardSettings;
  task: RewardTask | undefined;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: () => void;
  onSubmit: () => void;
}) {
  const verified = task?.status === "verified";
  const pending = task?.status === "pending";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[105] bg-background/45 backdrop-blur-sm" />
        <Dialog.Content data-testid="reward-task-dialog" className="reward-light-glass fixed left-1/2 top-1/2 z-[110] max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl p-5 text-foreground outline-none">
          <Dialog.Close aria-label="Close task" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-foreground/25 bg-foreground/10 text-foreground"><X className="h-4 w-4" /></Dialog.Close>
          <ShieldCheck className="h-9 w-9 text-home-gold" />
          <Dialog.Title className="mt-2 pr-6 text-lg font-extrabold text-home-gold">
            {settings.task_title || "Reward verification task"}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-6 text-home-muted">
            {settings.task_description || "Complete the verified requirement before claiming this reward."}
          </Dialog.Description>
          <div className="mt-4 rounded-2xl border border-foreground/20 bg-foreground/10 p-3 text-sm backdrop-blur-md">
            <p className="font-bold">Task instructions</p>
            <p className="mt-1 whitespace-pre-line leading-6 text-home-muted">{settings.task_instructions || "Follow the verification method shown below."}</p>
            {settings.task_url ? (
              <a href={settings.task_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 font-bold text-home-gold underline underline-offset-4">
                Open task link <ExternalLink className="h-4 w-4" />
              </a>
            ) : null}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-home-bg/60 p-3 text-sm" aria-live="polite">
            {verified ? <CheckCircle2 className="h-5 w-5 shrink-0 text-home-gold" /> : <Clock3 className="h-5 w-5 shrink-0 text-home-gold" />}
            <span>
              {verified ? "Task Complete — reward selection unlocked" : pending ? "Waiting for administrator verification" : task ? "Task is not verified yet" : "A secure task session is required"}
            </span>
          </div>
          <p className="mt-3 text-xs leading-5 text-home-muted">Opening a link never completes a task. {settings.verification_method === "verified_deposit" ? "Only a completed deposit recorded after this session started can verify it." : "An administrator must verify the submitted task."}</p>
          {verified ? (
            <button type="button" onClick={() => onOpenChange(false)} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg">Continue to Reward</button>
          ) : task ? (
            <button type="button" disabled={busy} onClick={onSubmit} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg disabled:opacity-60">
              {busy ? "Checking…" : pending ? "Check approval" : settings.verification_method === "verified_deposit" ? "Verify completed deposit" : "Submit for admin review"}
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={onStart} className="mt-4 w-full rounded-full bg-home-gold py-2.5 text-sm font-extrabold text-home-bg disabled:opacity-60">{busy ? "Creating session…" : "Start secure task"}</button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
