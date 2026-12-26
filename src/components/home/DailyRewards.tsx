import { RewardThemeScope } from "@/components/WebsiteThemeContext";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "@/lib/i18n/toast";
import { DAILY_REWARD_TABS, type DailyGame } from "./daily-reward-art";
import { RewardGameVisual, type RewardPhase } from "./RewardGameVisual";
import { RewardTaskDialog } from "./RewardTaskDialog";
import { RewardResultDialog } from "./RewardResultDialog";
import { EnvelopeRain } from "./EnvelopeRain";
import { eggRevealDuration } from "./use-egg-reveal";
import sourceCard from "@/assets/source-card-red.png.asset.json";
import { RewardCountdown } from "./RewardCountdown";
import { RewardWinnersTicker } from "./RewardWinnersTicker";
import { claimMyReward, loadMyRewards, startMyRewardTask, submitMyRewardTask, requestMyRewardRuleReview } from "@/lib/rewards.functions";
import { parseRewardClaimResponse, rewardError, money, type RewardClaim, type RewardTask } from "@/lib/rewards";
import { extraTaskProgressPercent } from "@/lib/reward-extra-tasks";
import { refreshBalanceFromDb } from "@/lib/user-data";
import crown from "@/assets/source-reward-crown.png.asset.json";
import { RewardCriteriaDialog } from "./RewardCriteriaDialog";
import { useAppDownload } from "@/hooks/use-app-download";
import { requirementsPercent } from "@/lib/turnover";

export function DailyRewards({ start, onClose, extraOnly = false, giftId }: { start: DailyGame; onClose: () => void; extraOnly?: boolean; giftId?: string }) {
  const queryClient = useQueryClient();
  const loadRewards = useServerFn(loadMyRewards);
  const startTaskFn = useServerFn(startMyRewardTask);
  const submitTaskFn = useServerFn(submitMyRewardTask);
  const claimFn = useServerFn(claimMyReward);
  const reviewFn = useServerFn(requestMyRewardRuleReview);
  const [game, setGame] = useState(start);
  const [selectedEgg, setSelectedEgg] = useState<number | null>(null);
  const [armed, setArmed] = useState(false);
  const [envelopeView, setEnvelopeView] = useState<"main" | "zoom" | "rain">("main");
  const [tasks, setTasks] = useState<Partial<Record<DailyGame, RewardTask>>>({});
  const [taskOpen, setTaskOpen] = useState(false);
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const [result, setResult] = useState<RewardClaim | null>(null);
  const [phase, setPhase] = useState<RewardPhase>("idle");
  const [rotation, setRotation] = useState(0);
  const [claimError, setClaimError] = useState("");
  const [reducedMotion, setReducedMotion] = useState(false);
  const rewards = useQuery({ queryKey: ["daily-rewards"], queryFn: () => loadRewards(), retry: false });
  const settings = rewards.data?.settings.find((item) => item.reward_type === game);
  const criteria = rewards.data?.criteria?.find((item) => item.reward_type === game);
  const assignment = rewards.data?.customTasks.find((item) => item.reward_type === game && (extraOnly ? item.task_type === "free" && (!giftId || item.id === giftId) : item.task_type !== "free"));
  const customTask = assignment?.task_type === "free" && !extraOnly ? undefined : assignment;
  const freeGift = extraOnly && customTask?.task_type === "free";
  const task = tasks[game];
  const taskVerified = task?.status === "verified" && (!customTask || task.custom_task_id === customTask.id);
  const needsTask = Boolean(settings?.task_required || customTask);
  const taskTarget = task?.target_value || customTask?.target_value || 0;
  const criteriaBlocked = Boolean(!freeGift && criteria && !criteria.eligible && !(customTask && settings?.personal_task_override));
  const taskPercent = taskVerified ? 100 : needsTask ? extraTaskProgressPercent(task?.progress ?? 0, taskTarget || 1) : criteria && criteriaBlocked ? requirementsPercent(criteria.requirements.filter((row) => row.key !== "wallet"), criteria.mode) : 0;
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
    const duration = !animated ? 0 : game === "wheel" ? 3200 : game === "egg" ? eggRevealDuration(settings?.egg_count ?? 8) : 650;
    const timer = window.setTimeout(() => setPhase("revealed"), duration);
    return () => window.clearTimeout(timer);
  }, [phase, result, animated, game, settings?.egg_count]);

  useEffect(() => {
    if (envelopeView !== "zoom") return;
    const timer = window.setTimeout(() => setEnvelopeView("rain"), animated ? 1000 : 0);
    return () => window.clearTimeout(timer);
  }, [envelopeView, animated]);

  const submitTask = useMutation({
    mutationFn: async (sessionId: string) => ({ sessionId, outcome: await submitTaskFn({ data: { sessionId } }) }),
    onSuccess: ({ sessionId, outcome }) => {
      setTasks((current) => Object.fromEntries(Object.entries(current).map(([key, item]) => [key, item.id === sessionId
        ? { ...item, status: outcome.status, progress: outcome.progress ?? item.progress, target_value: outcome.target ?? item.target_value, ...(outcome.verified ? { verified_at: new Date().toISOString() } : {}) }
        : item])));
      if (outcome.verified) {
        toast.success("কাজ সম্পন্ন — পুরস্কার খুলে গেছে");
        setTaskOpen(false);
      } else if (outcome.status === "pending") {
        toast.info("কাজটি অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে");
      }
    },
    onError: (error) => toast.error(rewardError(error)),
  });
  const startTask = useMutation({
    mutationFn: startTaskFn,
    onSuccess: (created) => {
      setTasks((current) => ({ ...current, [created.reward_type]: created }));
      if (extraOnly && created.task_type === "free" && created.status === "verified") {
        setTaskOpen(false);
        if (created.reward_type === "egg") setArmed(true);
      } else if (!extraOnly) setTaskOpen(true);
      // Real progress is read as soon as the ticket opens, so the bar never starts at a stale zero.
      if (created.status === "started" && created.verification_method === "automatic") submitTask.mutate(created.id);
    },
    onError: (error) => toast.error(rewardError(error)),
  });
  const appDownload = useAppDownload(() => {
    void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] });
    if (task?.task_type === "app_download" && task.status === "started") submitTask.mutate(task.id);
  });
  const claim = useMutation({
    mutationFn: async (input: Parameters<typeof claimFn>[0]) => {
      try {
        const completed = parseRewardClaimResponse(await claimFn(input));
        if (completed.status !== "completed") throw new Error("Reward claim is not completed");
        return { ok: true, claim: completed } as const;
      } catch (error) {
        return { ok: false, message: rewardError(error) } as const;
      }
    },
    onSuccess: (outcome) => {
      if (!outcome.ok) {
        setPhase("idle");
        setSelectedEgg(null);
        setArmed(false);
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
      void queryClient.invalidateQueries({ queryKey: ["my-turnover"] });
      void refreshBalanceFromDb().catch(() => { /* The server summary remains authoritative. */ });
    },
  });

  const reviewRule = useMutation({
    mutationFn: async (ruleKey: string) => reviewFn({ data: { rewardType: game, ruleKey } }),
    onSuccess: () => { toast.info("কাজটি অ্যাডমিনের অনুমোদনের জন্য জমা হয়েছে।"); void queryClient.invalidateQueries({ queryKey: ["daily-rewards"] }); },
    onError: () => toast.error("কাজটি জমা দেওয়া যায়নি। আবার চেষ্টা করুন।"),
  });

  const resetGame = () => {
    setSelectedEgg(null);
    setArmed(false);
    setResult(null);
    setPhase("idle");
    setRotation(0);
    setClaimError("");
    setTaskOpen(false);
    setCriteriaOpen(false);
    setEnvelopeView("main");
  };
  const selectGame = (next: DailyGame) => {
    if (claim.isPending || phase === "playing") return;
    setGame(next);
    resetGame();
  };
  const move = (direction: number) => {
    const next = DAILY_REWARD_TABS[(index + direction + DAILY_REWARD_TABS.length) % DAILY_REWARD_TABS.length];
    if (next) selectGame(next.id);
  };
  const openTask = () => {
    if (!settings) return;
    if (!freeGift) setTaskOpen(true);
    if (!task || !["started", "pending", "verified"].includes(task.status) || (customTask && task.custom_task_id !== customTask.id)) {
      startTask.mutate({ data: { rewardType: game, ...(extraOnly && customTask ? { giftId: customTask.id } : !customTask && rewards.data?.customTasks.some((item) => item.reward_type === game && item.task_type === "free") ? { regular: true } : {}) } });
    } else if (task.status !== "verified" && ["automatic", "verified_deposit"].includes(task.verification_method)) {
      submitTask.mutate(task.id);
    }
  };
  const requestClaim = (eggIndex?: number) => {
    if (!settings || claim.isPending || phase !== "idle") return;
    setClaimError("");
    if (!settings.enabled) {
      toast.info("This reward is currently disabled");
      return;
    }
    if (extraOnly && !freeGift) {
      toast.info("এই অতিরিক্ত উপহার এখন উপলব্ধ নেই");
      return;
    }
    if (criteriaBlocked) {
      setCriteriaOpen(true);
      return;
    }
    if (needsTask && !taskVerified) {
      openTask();
      return;
    }
    if (game === "egg" && eggIndex === undefined) {
      setArmed(true);
      return;
    }
    if (game === "envelope" && envelopeView === "main") {
      setEnvelopeView("zoom");
      return;
    }
    if (eggIndex !== undefined) {
      setSelectedEgg(eggIndex);
    }
    claim.mutate({ data: { rewardType: game, requestId: crypto.randomUUID(), taskSessionId: taskVerified ? task.id : null } });
  };
  const closeResult = () => {
    setResult(null);
    setPhase("idle");
    setSelectedEgg(null);
    setArmed(false);
    setRotation(0);
    if (game === "envelope") setEnvelopeView("rain");
  };
  const busy = startTask.isPending || submitTask.isPending || appDownload.pending;
  const ticketOpen = taskOpen || criteriaOpen;
  const claiming = claim.isPending || phase === "playing" || (extraOnly && busy);
  const canSelectEgg = Boolean(settings?.enabled && !claiming && phase === "idle" && armed);
  const primaryLabel = result ? "Come back tomorrow" : "Claim";
  const selectEgg = (eggIndex: number) => {
    if (canSelectEgg) requestClaim(eggIndex);
  };

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal><RewardThemeScope>
        <Dialog.Overlay data-reward-overlay="true" className={`fixed inset-0 z-[85] ${ticketOpen ? "bg-background/35" : "bg-background/80"}`} />
        <Dialog.Content data-testid="daily-reward-dialog" className="fixed inset-0 z-[90] overflow-y-auto px-3 pb-6 pt-3 text-foreground outline-none">
          <div className={`relative mx-auto w-full max-w-sm ${ticketOpen ? "hidden" : ""}`}>
            <Dialog.Close aria-label="Close rewards" className="absolute right-0 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-home-gold text-home-gold"><X className="h-4 w-4" /></Dialog.Close>
            <div className="relative mx-auto w-64 max-w-[75%]">
              <img src={crown.url} alt="" width={256} height={128} className="mx-auto h-[11dvh] max-h-36 w-auto object-contain" />
              <Dialog.Title className="relative mx-auto -mt-3 w-[90%] bg-linear-to-b from-home-hot to-home-hot/80 py-1 text-center text-[17px] font-extrabold text-white shadow-lg [clip-path:polygon(6%_0,94%_0,100%_100%,0_100%)]">পুরস্কার</Dialog.Title>
            </div>
            <div className={`mt-2 flex items-center justify-center gap-3 ${game === "envelope" && envelopeView !== "main" ? "hidden" : ""}`} role="group" aria-label="Daily reward games">
              <button type="button" aria-label="Previous reward" onClick={() => move(-1)} className="h-8 w-6 text-home-gold"><ChevronLeft /></button>
              {DAILY_REWARD_TABS.map((item) => <button key={item.id} type="button" aria-label={item.label} aria-pressed={game === item.id} onClick={() => selectGame(item.id)} className={`h-12 w-16 border-b-2 p-0 ${game === item.id ? "border-home-gold" : "border-transparent opacity-60"}`}><img src={item.icon} alt="" width={64} height={48} className="h-full w-full object-contain" /></button>)}
              <button type="button" aria-label="Next reward" onClick={() => move(1)} className="h-8 w-6 text-home-gold"><ChevronRight /></button>
            </div>
            <h2 className={`mt-2 text-center text-sm font-extrabold text-home-gold ${game === "envelope" && envelopeView !== "main" ? "hidden" : ""}`}>{tab?.title}</h2>
            <Dialog.Description className={rewards.isError ? "mx-auto mt-2 max-w-xs text-center text-xs text-home-muted" : "sr-only"}>
              {rewards.isPending ? "Loading secure reward settings…" : rewards.isError ? "Sign in to claim server-verified rewards and update your real wallet." : !settings?.enabled ? "This reward is currently disabled by the administrator." : needsTask ? "Complete your ticket task to unlock the reward." : criteriaBlocked ? "Tap Claim to see what unlocks this reward." : "Your server-verified reward is ready."}
            </Dialog.Description>
            {game !== "envelope" || envelopeView === "main" ? <RewardCountdown /> : null}
            {rewards.isError ? <Link to="/login" onClick={onClose} className="mx-auto mt-3 block w-48 rounded-full bg-home-gold py-2 text-center text-sm font-extrabold text-home-bg">Sign In</Link> : null}
            {game === "envelope" && envelopeView === "zoom" ? <div className="grid h-[min(60dvh,650px)] place-items-center"><img src={sourceCard.url} alt="কার্ড খোলা হচ্ছে" width={115} height={160} className={animated ? "source-envelope-zoom h-40 w-auto" : "h-40 w-auto"} /></div> : game === "envelope" && envelopeView === "rain" ? <EnvelopeRain onPick={() => requestClaim()} busy={claiming || Boolean(result)} animated={animated} /> : <RewardGameVisual game={game} eggCount={settings?.egg_count ?? 8} selectedEgg={selectedEgg} phase={phase} canSelectEgg={canSelectEgg} rotation={rotation} animated={animated} onEggSelect={selectEgg} {...(result ? { rewardAmount: result.reward_amount } : {})} />}
            {result && phase === "revealed" ? <p className="text-center text-sm font-bold text-home-gold">Today's prize: {money(result.reward_amount)} (added)</p> : null}
            <button type="button" disabled={!settings?.enabled || claiming || rewards.isPending || rewards.isError || Boolean(result)} onClick={() => requestClaim()} className={`mx-auto mt-2 block w-56 rounded-full bg-linear-to-b from-home-gold to-home-gold/70 py-2 text-sm font-extrabold text-home-bg disabled:cursor-not-allowed disabled:opacity-60 ${game === "egg" && (armed || result) || game === "envelope" && envelopeView !== "main" ? "invisible" : ""}`}>{claiming ? "Claiming…" : primaryLabel}</button>
            {claimError ? <p role="alert" className="mx-auto mt-2 max-w-xs rounded-lg border border-home-gold/30 bg-home-surface p-2 text-center text-xs text-home-gold">{claimError}</p> : null}
            <div className={`mx-auto mt-3 w-full max-w-xs ${game === "envelope" && envelopeView !== "main" ? "hidden" : ""}`} aria-label={`Task progress ${taskPercent.toFixed(2)} percent`}>
              <div className="reward-task-progress relative h-5" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(taskPercent)}>
                <span style={{ width: `${taskPercent}%` }} />
                <strong className="absolute inset-y-0 right-2 flex items-center text-[10px] tabular-nums text-foreground">{taskPercent.toFixed(2)}%</strong>
              </div>
            </div>
            {game !== "envelope" || envelopeView === "main" ? <RewardWinnersTicker rows={rewards.data?.summary.recent ?? []} accountName={rewards.data?.summary.account?.nickname || rewards.data?.summary.account?.uid || "Member"} reducedMotion={reducedMotion} /> : null}
          </div>
          {settings ? <RewardTaskDialog open={taskOpen} settings={settings} customTask={customTask} task={task} busy={busy} onOpenChange={setTaskOpen} onStart={() => startTask.mutate({ data: { rewardType: game, ...(extraOnly && customTask ? { giftId: customTask.id } : !customTask && rewards.data?.customTasks.some((item) => item.reward_type === game && item.task_type === "free") ? { regular: true } : {}) } })} onSubmit={() => { if (task) submitTask.mutate(task.id); }} onDownload={() => void appDownload.download()} /> : null}
          {criteria ? <RewardCriteriaDialog open={criteriaOpen} criteria={criteria} downloading={appDownload.pending} reviewing={reviewRule.isPending} onReview={(key) => reviewRule.mutate(key)} onOpenChange={setCriteriaOpen} onDownload={() => void appDownload.download()} /> : null}
          <RewardResultDialog claim={result} open={phase === "revealed"} onClose={closeResult} />
        </Dialog.Content>
      </RewardThemeScope></Dialog.Portal>
    </Dialog.Root>
  );
}
