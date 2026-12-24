import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadMyTurnover } from "@/lib/turnover.functions";
import { turnoverProgress } from "@/lib/turnover";
import { money } from "@/lib/rewards";

export function TurnoverSummary() {
  const load = useServerFn(loadMyTurnover);
  const query = useQuery({ queryKey: ["my-turnover"], queryFn: () => load(), retry: false, refetchOnWindowFocus: true });
  if (query.isPending) return <p className="mt-3 text-center text-xs">টার্নওভারের হিসাব আসছে…</p>;
  if (query.isError || !query.data) return <p role="status" className="mt-3 text-center text-xs">সাইন ইন করলে নিজের টার্নওভারের হিসাব দেখতে পারবেন।</p>;
  const { summary, settings, contributions } = query.data;
  const progress = turnoverProgress(summary.required, summary.completed);
  return <section aria-label="Turnover progress" className="mt-3 rounded-xl border border-home-gold/30 bg-home-surface p-4 text-sm text-foreground">
    <h2 className="font-bold text-home-gold">টার্নওভার</h2>
    <p className="mt-2">সম্পন্ন: {money(summary.completed)} / {money(summary.required)}</p>
    <div role="progressbar" aria-label="Turnover completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="mt-2 h-2 overflow-hidden rounded-full bg-home-muted/20"><div className="h-full rounded-full bg-home-gold" style={{ width: `${progress}%` }} /></div>
    <p className="mt-2 font-bold">বাকি: {money(summary.remaining)}</p>
    <p className="mt-1 text-xs text-home-muted">{settings.enabled && settings.withdrawal_lock && summary.remaining > 0 ? "বাকি টার্নওভার পূরণ হলে উত্তোলনের এই বাধা উঠবে।" : "টার্নওভার থেকে উত্তোলনে বাধা নেই; অন্যান্য নিরাপত্তা শর্ত প্রযোজ্য।"}</p>
    {!settings.enabled ? <p className="mt-1 text-xs text-home-muted">নতুন টার্নওভার নিয়ম এখন বন্ধ।</p> : null}
    <details className="mt-3"><summary className="cursor-pointer text-home-gold">কোন গেম কত শতাংশ গণনা হবে</summary><ul className="mt-2 space-y-1 text-xs">{contributions.map((row) => <li key={row.category}>{row.category}: {row.percentage}%</li>)}</ul><p className="mt-2 text-xs text-home-muted">শুধু প্রোভাইডারের যাচাইকৃত নিষ্পত্তি গণনা হয়। পুরোনো বাজি নতুন শর্ত পূরণ করে না।</p></details>
    <button type="button" className="mt-3 rounded-lg bg-home-gold px-3 py-2 text-xs font-bold text-home-bg disabled:opacity-60" disabled={query.isFetching} onClick={() => { query.refetch().catch(() => { /* Query displays the failure state. */ }); }}>হিসাব রিফ্রেশ</button>
  </section>;
}