import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { loadMyVip } from "@/lib/vip.functions";
import { vipLevel, vipProgress } from "@/lib/vip";
import medal from "@/assets/v81-restored-vip-medal.png.asset.json";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export function VipBenefits() {
  const load = useServerFn(loadMyVip);
  const query = useQuery({ queryKey: ["my-vip"], queryFn: () => load(), retry: false });
  const [index, setIndex] = useState(0);
  const [upgrade, setUpgrade] = useState(false);
  const data = query.data;
  const levels = data?.control.levels.toSorted((a, b) => a.level - b.level) ?? [];
  const selected = levels[index];
  const current = data ? vipLevel(data.control, data.totals) : 0;
  return <div className="mx-auto max-w-md space-y-6 px-3 py-5">
    <section className="vip-member-card flex items-center gap-3 rounded-xl p-4"><img src={medal.url} alt="" width={72} height={72} className="h-16 w-16 object-contain" /><strong>VIP{current}</strong><button type="button" className="neon-gold-btn ml-auto rounded-full px-4 py-2 text-sm" onClick={() => setUpgrade(true)}>Upgrade Now <ChevronRight className="inline h-4 w-4" /></button></section>
    <h2 className="font-bold">Level</h2><span className="inline-block rounded-lg bg-home-surface-2 px-4 py-2">VIP{current}</span>
    <h2 className="font-bold">Level Upgrade Requirements</h2>
    {query.isPending ? <p>Loading…</p> : query.isError ? <div role="alert"><p>VIP data could not be loaded</p><Link to="/login">Sign In</Link><button type="button" onClick={() => { query.refetch().catch(() => undefined); }}>Try Again</button></div> : !data?.control.enabled || !selected ? <p>VIP levels have not been enabled yet.</p> : <>
      <p className="text-sm text-muted-foreground">Complete the deposit and betting requirements to upgrade.</p>
      <div className="vip-member-card rounded-xl p-4"><div className="mb-4 flex items-center justify-between"><button type="button" aria-label="Previous VIP level" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft /></button><div className="flex items-center gap-2"><img src={medal.url} alt="" width={40} height={40} />VIP{selected.level}</div><button type="button" aria-label="Next VIP level" disabled={index >= levels.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight /></button></div>
      {[{ label: "Total Deposit", total: data.totals.deposit, target: selected.deposit }, { label: "Total Bet", total: data.totals.bet, target: selected.bet }].map((row) => <div key={row.label} className="mb-4"><div className="flex justify-between text-sm"><span>{row.label}</span><span>৳ {row.total.toFixed(2)} / {row.target.toFixed(2)}</span></div><progress aria-label={row.label} className="mt-2 h-2 w-full" max={100} value={vipProgress(row.target, row.total)} /><p className="text-right text-xs">{vipProgress(row.target, row.total).toFixed(0)}%</p></div>)}</div>
    </>}
    <Dialog open={upgrade} onOpenChange={setUpgrade}><DialogContent className="vip-member-card max-w-sm"><DialogTitle>Upgrade</DialogTitle><DialogDescription>Complete the deposit and betting requirements to upgrade.</DialogDescription><img src={medal.url} alt="" width={80} height={80} className="mx-auto" /><p>VIP{current}</p><Link to="/deposit" className="neon-gold-btn rounded-full p-3 text-center">Deposit</Link></DialogContent></Dialog>
  </div>;
}
