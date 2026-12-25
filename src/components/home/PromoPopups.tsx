import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from '@tanstack/react-router';
import { Bell, ChevronRight, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { loadMyRewards } from '@/lib/rewards.functions';
import type { RewardType } from '@/lib/rewards';
import { ExtraRewardClaims } from './ExtraRewardClaims';
import { DailyRewards } from './DailyRewards';
import inviteGift from '@/assets/v81-offer-promo-active_marketing_medium_dxtyjl1.gif.asset.json';
import envelopeTop from '@/assets/v81-offer-promo-tyjl_hongbao_top.avif.asset.json';
import couponTitle from '@/assets/v81-offer-promo-img_zkq_title3.avif.asset.json';
import couponBg from '@/assets/v81-offer-promo-img_zkq_bg3.avif.asset.json';

const OFFERS = [
  { key: 'invite', label: 'Invitation rewards' },
  { key: 'envelope', label: 'Surprise envelopes' },
  { key: 'coupons', label: 'Discount coupons' },
] as const;

/** Original archive offer artwork; only verified server records can authorize a claim. */
export function PromoPopups() {
  const load = useServerFn(loadMyRewards);
  const rewards = useQuery({ queryKey: ['daily-rewards'], queryFn: () => load(), retry: false, refetchInterval: 30000 });
  const gifts = rewards.data?.customTasks.filter((task) => task.enabled && task.task_type === 'free') ?? [];
  const [selected, setSelected] = useState<{ reward: RewardType; id: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('invite');
  const openGift = (reward: RewardType, id: string) => { setOpen(false); setSelected({ reward, id }); };
  return <>
    <div className="mt-3 flex items-center gap-2 rounded-xl border border-home-gold/60 bg-home-surface px-3 py-2 text-xs font-bold text-foreground">
    <button type="button" onClick={() => { setStep(gifts.length ? 'gifts' : 'invite'); setOpen(true); }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
      <img src={inviteGift.url} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 object-contain" />
      <span className="flex-1">Rewards & coupons</span><ChevronRight className="h-4 w-4 text-home-gold" />
    </button>
    {gifts.length ? <button type="button" aria-label="ফ্রি পুরস্কারের নোটিফিকেশন" onClick={() => { const gift = gifts[0]; if (gifts.length === 1 && gift) openGift(gift.reward_type, gift.id); else { setStep('gifts'); setOpen(true); } }} className="flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-home-gold/40 px-2 text-home-gold"><Bell className="h-4 w-4" /><span aria-live="polite">{gifts.length}</span></button> : null}
    </div>
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-background/80 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[85] max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border-2 border-home-gold bg-home-surface p-4 text-center text-foreground outline-none">
          <Dialog.Close aria-label="Close offers" className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-home-gold text-home-gold"><X className="h-5 w-5" /></Dialog.Close>
          <Dialog.Title className="mt-2 text-lg font-extrabold text-home-gold">Rewards & coupons</Dialog.Title>
          <Dialog.Description className="mt-2 text-xs text-home-muted">Offer terms and rewards await verification.</Dialog.Description>
          <button type="button" aria-pressed={step === 'gifts'} onClick={() => setStep('gifts')} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-home-gold/40 py-2 text-xs font-bold text-home-gold"><Bell className="h-4 w-4" />পুরস্কারের নোটিফিকেশন {gifts.length ? `(${gifts.length})` : ''}</button>
          {step === 'gifts' ? gifts.length ? <ExtraRewardClaims onSelect={openGift} /> : <p className="mt-4 text-xs text-home-muted">এখন কোনো অতিরিক্ত ফ্রি পুরস্কার নেই</p> : null}
          <div className="my-4 grid grid-cols-3 gap-1">
            {OFFERS.map((offer) => <button key={offer.key} type="button" aria-pressed={step === offer.key} onClick={() => setStep(offer.key)} className={`rounded-lg border px-1 py-2 text-xs font-bold ${step === offer.key ? 'border-home-gold bg-home-gold text-home-bg' : 'border-home-gold/30 text-home-muted'}`}>{offer.label}</button>)}
          </div>
          {step === 'invite' ? <section>
            <img src={inviteGift.url} alt="Invite bonus gift" width={96} height={96} className="mx-auto h-24 w-24 object-contain" />
            <h2 className="mt-3 font-bold">Exclusive reward for invited players</h2>
            <Link to="/invite-friends" className="mt-4 block rounded-xl bg-home-gold px-3 py-3 text-sm font-bold text-home-bg">Invite friends</Link>
          </section> : null}
          {step === 'envelope' ? <section>
            <img src={envelopeTop.url} alt="Red envelope surprise" width={600} height={200} className="h-auto w-full" />
            <div className="mt-3 grid grid-cols-3 gap-3">{[1, 2, 3, 4, 5, 6].map((number) => <button key={number} type="button" disabled aria-label={`Envelope ${number}`} className="grid aspect-[3/4] place-items-center rounded-xl border-2 border-home-gold/70 bg-dep-red text-home-gold"><span className="rounded-full border border-home-gold px-3 py-2">—</span></button>)}</div>
            <p className="mt-3 text-xs text-home-muted">Verified prize records pending</p>
          </section> : null}
          {step === 'coupons' ? <section>
            <img src={couponTitle.url} alt="Discount coupons" width={600} height={180} className="h-auto w-full" />
            <div className="relative mt-3 overflow-hidden rounded-lg border border-home-gold/40 p-4">
              <img src={couponBg.url} alt="" width={600} height={200} className="absolute inset-0 h-full w-full object-cover opacity-25" />
              <p className="relative text-xs font-bold">Verified coupon records pending</p>
            </div>
            <Link to="/claim-offer" className="mt-4 block rounded-xl bg-home-blue px-3 py-3 text-sm font-bold">View vouchers</Link>
          </section> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {selected ? <DailyRewards start={selected.reward} giftId={selected.id} extraOnly onClose={() => setSelected(null)} /> : null}
  </>;
}