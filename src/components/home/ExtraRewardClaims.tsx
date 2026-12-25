import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadMyRewards } from "@/lib/rewards.functions";
import { REWARD_LABELS, type RewardType } from "@/lib/rewards";
import { DailyRewards } from "./DailyRewards";
import { DAILY_REWARD_TABS } from "./daily-reward-art";

/** Uses owner-scoped Cloud assignments; opening this gift never credits the wallet. */
export function ExtraRewardClaims({ onSelect }: { onSelect?: (reward: RewardType, giftId: string) => void }) {
  const load = useServerFn(loadMyRewards);
  const rewards = useQuery({ queryKey: ["daily-rewards"], queryFn: () => load(), retry: false });
  const [selected, setSelected] = useState<{ reward: RewardType; id: string } | null>(null);
  const gifts = rewards.data?.customTasks.filter((task) => task.enabled && task.task_type === "free") ?? [];
  if (!gifts.length && !selected) return null;
  return <>
    {gifts.length ? <section aria-label="অতিরিক্ত ফ্রি পুরস্কার" className="reward-light-glass my-3 rounded-2xl p-3 text-foreground">
      <h2 className="text-center text-sm font-extrabold text-home-gold">আপনার অতিরিক্ত ফ্রি পুরস্কার</h2>
      <p className="mt-1 text-center text-xs text-home-muted">এটি দৈনিক পুরস্কারের বাইরে অ্যাডমিনের দেওয়া উপহার</p>
      <div className="mt-3 grid gap-2">
        {gifts.map((gift, index) => <button key={gift.id} type="button" aria-label={`অতিরিক্ত ${REWARD_LABELS[gift.reward_type]} দাবি করুন`} onClick={() => onSelect ? onSelect(gift.reward_type, gift.id) : setSelected({ reward: gift.reward_type, id: gift.id })} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-home-gold/40 bg-home-surface px-3 py-2 text-sm font-bold text-home-gold">
          <img src={DAILY_REWARD_TABS.find((item) => item.id === gift.reward_type)?.icon} alt="" width={48} height={40} className="h-10 w-12 object-contain" />
          <span className="min-w-0 flex-1 text-left" translate="no">{REWARD_LABELS[gift.reward_type]}</span>
          <span>উপহার {index + 1} · দাবি করুন</span>
        </button>)}
      </div>
    </section> : null}
    {selected ? <DailyRewards start={selected.reward} giftId={selected.id} extraOnly onClose={() => setSelected(null)} /> : null}
  </>;
}