import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { DAILY_REWARD_TABS, type DailyGame } from "./daily-reward-art";
import { RewardGameVisual, type RewardPhase } from "./RewardGameVisual";
import { RewardTaskDialog } from "./RewardTaskDialog";
import { RewardResultDialog } from "./RewardResultDialog";
import { RewardCountdown } from "./RewardCountdown";
import { RewardWinnersTicker } from "./RewardWinnersTicker";
import { claimMyReward, loadMyRewards, startMyRewardTask, submitMyRewardTask } from "@/lib/rewards.functions";
import { parseRewardClaimResponse, rewardError, money, type RewardClaim, type RewardTask } from "@/lib/rewards";
import { extraTaskProgressPercent } from "@/lib/reward-extra-tasks";
import { refreshBalanceFromDb } from "@/lib/user-data";
import crown from "@/assets/v81-rw-crown.png.asset.json";
import ribbon from "@/assets/v81-rw-ribbon2.png.asset.json";

export function DailyRewards({ start, onClose }: { start: DailyGame; onClose: () => void }) {
  const queryClient = useQueryClient();
  const loadRewards = useServerFn(loadMyRewards);
  const startTaskFn = useServerFn(startMyRewardTask);
  const submitTaskFn = useServerFn(submitMyRewardTask);
  const claimFn = useServerFn(claimMyReward);
  const [game, setGame] = useState(start);
  const [selectedEgg, setSelectedEgg] = useState<number | null>(4);
  const [tasks, setTasks] = useState<Partial<Record<DailyGame, RewardTask>>>({});
  const [taskOpen, setTaskOpen] = useState(false);
  const [result, setResult] = useState<RewardClaim | null>(null);
  const [phase, setPhase] = useState<RewardPhase>("idle");
  const [rotation, setRotation] = useState(0);
  const [claimError, setClaimError] = useState("");
  const [reducedMotion, setReducedMotion] = useState(false);
  const rewards = useQuery({ queryKey: ["daily-rewards"], queryFn: () => loadRewards(), retry: false });
  const settings = rewards.data?.settings.find((item) => item.reward_type === game);
  const customTask = rewards.data?.customTasks.find((item) => item.reward_type === game);
  const task = tasks[game];
  const taskVerified = task?.status === "verified" && (!customTask || task.custom_task_id === customTask.id);
  const needsTask = Boolean(settings?.task_required || customTask);
  const taskTarget = task?.target_value || customTask?.target_value || 0;
  const taskPercent = taskVerified ? 100 : needsTask ? extraTaskProgressPercent(task?.progress ?? 0, taskTarget || 1) : 0;
  const animated = settings?.animation_enabled !== false && !reducedMotion;
  const index = DAILY_REWARD_TABS.findIndex((item) => item.id === game);
  const tab = DAILY_REWARD_TABS[index];

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (phase !== "playing" || !result) return;
    const duration = !animated ? 0 : game === "wheel" ? 3200 : 700;
    const timer = window.setTimeout(() => setPhase("revealed"), duration);
    return () => window.clearTimeout(timer);
  }, [phase, result, animated, game]);

  const startTask = useMutation({
    mutationFn: startTaskFn,
    onSuccess: (created) => {
      setTasks((current) => ({ ...current, [created.reward_type]: created }));
      setTaskOpen(true);
    },
    onError: (error) => toast.error(rewardError(error)),
  });
  const submitTask = useMutation({
    mutationFn: submitTaskFn,
    onSuccess: (outcome) => {
      if (!task) return;
      setTasks((current) => ({ ...current, [game]: { ...task, status: outcome.status, progress: outcome.progress ?? task.progress, target_value: outcome.target ?? task.target_value, ...(outcome.verified ? { verified_at: new Date().toISOString() } : {}) } }));
      if (outcome.verified) {
        toast.success("Task Complete — reward unlocked");
        setTaskOpen(false);
      } else {
        toast.info(outcome.message ?? "Task is not verified yet");
      }
    },
    onError: (error) => toast.error(rewardError(error)),
  });
  const claim = useMutation({
    mutationFn: async (input: Parameters<typeof claimFn>[0]) => {
      try {
        return { ok: true, claim: parseRewardClaimResponse(await claimFn(input)) } as const;
      } catch (error) {
        return { ok: false, message: rewardError(error) } as const;
      }
    },
    onSuccess: (outcome) => {
      if (!outcome.ok) {
        setPhase("idle");
        setSelectedEgg(4);
        setClaimError(outcome.message);
        toast.error(outcome.message);
        return;
      }
      const next = outcome.claim;
      setClaimError("");
      setResult(next);
      setPhase("playing");
      if (game === "wheel") setRotation(1800 + (next.reward_amount % 8) * 45);
      if (next.task_session_id && task) setTasks((current) => ({ ...current, [game]: { ...task, status: "used" } }));
      void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
      void refreshBalanceFromDb().catch(() => { /* The server summary remains authoritative. */ });
    },
  });

  const resetGame = () => {
    setSelectedEgg(4);
    setResult(null);
    setPhase("idle");
    setRotation(0);
    setClaimError("");
    setTaskOpen(false);
  };
  const selectGame = (next: DailyGame) => {
    setGame(next);
    resetGame();
  };
  const move = (direction: number) => {
    const next = DAILY_REWARD_TABS[(index + direction + DAILY_REWARD_TABS.length) % DAILY_REWARD_TABS.length];
    if (next) selectGame(next.id);
  };
  const openTask = () => {
    if (!settings) return;
    setTaskOpen(true);
    if (!task || !["started", "pending", "verified"].includes(task.status) || (customTask && task.custom_task_id !== customTask.id)) {
      startTask.mutate({ data: { rewardType: game } });
    } else if (task.status !== "verified" && ["automatic", "verified_deposit"].includes(task.verification_method)) {
      submitTask.mutate({ data: { sessionId: task.id } });
    }
  };
  const requestClaim = (eggIndex?: number) => {
    if (!settings || claim.isPending || phase !== "idle") return;
    setClaimError("");
    if (!settings.enabled) {
      toast.info("This reward is currently disabled");
      return;
    }
    if (needsTask && !taskVerified) {
      openTask();
      return;
    }
    if (game === "egg" && eggIndex === undefined) {
      toast.info("Select any Golden Egg");
      return;
    }
    if (eggIndex !== undefined) {
      setSelectedEgg(eggIndex);
      setPhase("playing");
    }
    claim.mutate({ data: { rewardType: game, requestId: crypto.randomUUID(), taskSessionId: taskVerified ? task.id : null } });
  };
  const closeResult = () => {
    setResult(null);
    setPhase("idle");
    setSelectedEgg(4);
    setRotation(0);
  };
  const busy = startTask.isPending || submitTask.isPending;
  const claiming = claim.isPending || phase === "playing";
  const canSelectEgg = Boolean(settings?.enabled && !claiming && phase === "idle");
  const primaryLabel = result ? "Come back tomorrow" : "Claim";
  const selectEgg = (eggIndex: number) => {
    setSelectedEgg(eggIndex);
    if (needsTask && !taskVerified) openTask();
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={`fixed inset-0 z-[85] ${taskOpen ? "bg-background/35" : "bg-background/80"}`} />
        <Dialog.Content data-testid="daily-reward-dialog" className="fixed inset-0 z-[90] overflow-y-auto px-3 pb-6 pt-3 text-foreground outline-none">
          <div className={`relative mx-auto w-full max-w-sm ${taskOpen ? "hidden" : ""}`}>
            <Dialog.Close aria-label="Close rewards" className="absolute right-0 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-home-gold text-home-gold"><X className="h-4 w-4" /></Dialog.Close>
            <div className="relative mx-auto w-64 max-w-[75%]">
              <img src={crown.url} alt="" width={256} height={128} className="mx-auto h-16 w-32 object-contain" />
              <div className="relative -mt-3"><img src={ribbon.url} alt="" width={512} height={128} className="h-16 w-full object-contain" /><Dialog.Title className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">Rewards</Dialog.Title></div>
            </div>
            <div className="mt-2 flex items-center justify-center gap-3" role="group" aria-label="Daily reward games">
              <button type="button" aria-label="Previous reward" onClick={() => move(-1)} className="h-8 w-6 text-home-gold"><ChevronLeft /></button>
              {DAILY_REWARD_TABS.map((item) => <button key={item.id} type="button" aria-label={item.label} aria-pressed={game === item.id} onClick={() => selectGame(item.id)} className={`h-12 w-16 border-b-2 p-0 ${game === item.id ? "border-home-gold" : "border-transparent opacity-60"}`}><img src={item.icon} alt="" width={64} height={48} className="h-full w-full object-contain" /></button>)}
              <button type="button" aria-label="Next reward" onClick={() => move(1)} className="h-8 w-6 text-home-gold"><ChevronRight /></button>
            </div>
            <h2 className="mt-2 text-center text-sm font-extrabold text-home-gold">{tab?.title}</h2>
            <Dialog.Description className="mx-auto mt-2 max-w-xs text-center text-xs text-home-muted">
              {rewards.isPending ? "Loading secure reward settings…" : rewards.isError ? "Sign in to claim server-verified rewards and update your real wallet." : !settings?.enabled ? "This reward is currently disabled by the administrator." : needsTask ? "Complete your ticket task to unlock the reward." : "Your server-verified reward is ready."}
            </Dialog.Description>
            <RewardCountdown />
            {rewards.isError ? <Link to="/login" onClick={onClose} className="mx-auto mt-3 block w-48 rounded-full bg-home-gold py-2 text-center text-sm font-extrabold text-home-bg">Sign In</Link> : null}
            <RewardGameVisual game={game} eggCount={settings?.egg_count ?? 8} selectedEgg={selectedEgg} phase={phase} canSelectEgg={canSelectEgg} rotation={rotation} animated={animated} onEggSelect={selectEgg} />
            {result && phase === "revealed" ? <p translate="no" className="text-center text-sm font-bold text-home-gold">Today's prize: {money(result.reward_amount)} (added)</p> : null}
            <button type="button" disabled={!settings?.enabled || claiming || rewards.isPending || rewards.isError || Boolean(result)} onClick={() => requestClaim(game === "egg" ? selectedEgg ?? 4 : undefined)} className="mx-auto mt-2 block w-56 rounded-full bg-linear-to-b from-home-gold to-home-gold/70 py-2 text-sm font-extrabold text-home-bg disabled:cursor-not-allowed disabled:opacity-60">{claiming ? "Claiming…" : primaryLabel}</button>
            {claimError ? <p role="alert" className="mx-auto mt-2 max-w-xs rounded-lg border border-home-gold/30 bg-home-surface p-2 text-center text-xs text-home-gold">{claimError}</p> : null}
            <div className="mx-auto mt-3 w-full max-w-xs" aria-label={`Task progress ${taskPercent.toFixed(2)} percent`}>
              <div className="reward-task-progress relative h-5" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(taskPercent)}>
                <span style={{ width: `${taskPercent}%` }} />
                <strong className="absolute inset-y-0 right-2 flex items-center text-[10px] tabular-nums text-foreground">{taskPercent.toFixed(2)}%</strong>
              </div>
            </div>
            <RewardWinnersTicker rows={rewards.data?.summary.recent ?? []} accountName={rewards.data?.summary.account?.nickname || rewards.data?.summary.account?.uid || "Member"} reducedMotion={reducedMotion} />
          </div>
          {settings ? <RewardTaskDialog open={taskOpen} settings={settings} customTask={customTask} task={task} busy={busy} onOpenChange={setTaskOpen} onStart={() => startTask.mutate({ data: { rewardType: game } })} onSubmit={() => { if (task) submitTask.mutate({ data: { sessionId: task.id } }); }} /> : null}
          <RewardResultDialog claim={result} open={phase === "revealed" && game !== "egg"} onClose={closeResult} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
