import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { quoteDepositBonus, type DepositBonus } from "@/lib/deposit-config";
import promotionArt from "@/assets/deposit-festive-banner.jpg.asset.json";

const money = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function DepositPromotion({ bonus, amount, participate, onParticipate }: {
  bonus: DepositBonus;
  amount: number;
  participate: boolean;
  onParticipate: (participate: boolean) => void;
}) {
  const [details, setDetails] = useState(false);
  const extra = quoteDepositBonus(bonus, amount, participate);
  return <>
    <section className="deposit-reference-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold"><span aria-hidden="true">🔥 </span>প্রচার</h2>
        <div className="flex gap-2" role="group" aria-label="প্রচার নির্বাচন">
          <button type="button" aria-pressed={participate} disabled={!bonus.enabled} onClick={() => onParticipate(true)} className={`deposit-choice ${participate ? "selected" : ""}`}>প্রচারে যোগ দেব<span aria-hidden="true"> 🔥</span></button>
          <button type="button" aria-pressed={!participate} onClick={() => onParticipate(false)} className={`deposit-choice ${!participate ? "selected" : ""}`}>যোগ দেব না</button>
        </div>
      </div>
      <div className="deposit-promotion-banner">
        <img src={promotionArt.url} alt="" width="720" height="96" loading="lazy" />
        <div><strong>{bonus.enabled ? bonus.title : "প্রচারে যোগ দিন"}</strong>{bonus.enabled && <span>বোনাস {bonus.kind === "percent" ? `${bonus.value}%` : `৳${money(bonus.value)}`} · বাজির শর্ত {bonus.turnover}×</span>}</div>
      </div>
      {!bonus.enabled && <p className="mt-3 text-sm text-dep-muted">এই পদ্ধতিতে কোনো ডিপোজিট প্রচার চালু নেই।</p>}
      {participate && <p className="mt-2 text-xs text-dep-muted">সম্ভাব্য বোনাসের হিসাব মাত্র। যোগ্যতার নিয়ম নিশ্চিত না হওয়া পর্যন্ত বোনাস জমা চালু নয়।</p>}
    </section>
    <div className="deposit-reference-summary">
      <div><span>জমা দিন</span><strong>৳ {money(amount)}</strong></div>
      <div><span>সম্ভাব্য মোট</span><strong>৳ {money(amount + extra)}</strong></div>
      <div><span>বোনাস</span><strong className="deposit-bonus-value">+{money(extra)}</strong></div>
      <button type="button" onClick={() => setDetails(true)}>বিস্তারিত ›</button>
    </div>
    <Dialog open={details} onOpenChange={setDetails}>
      <DialogContent className="deposit-reference-dialog" aria-describedby="deposit-bonus-notice">
        <DialogTitle>জমার বিস্তারিত</DialogTitle>
        <div className="deposit-detail-totals"><div>জমা দিন<strong>৳ {money(amount)}</strong></div><div>সম্ভাব্য মোট<strong>৳ {money(amount + extra)}</strong></div></div>
        <div className="flex justify-between border-b border-dashed border-dep-border py-4"><span>জমা পরিমাণ</span><strong>৳ {money(amount)}</strong></div>
        <div className="flex justify-between py-4"><span>সম্ভাব্য ডিপোজিট বোনাস</span><strong className="deposit-bonus-value">+৳ {money(extra)}</strong></div>
        <p id="deposit-bonus-notice" className="text-xs">বোনাসের চূড়ান্ত যোগ্যতা ও জমা এখনো চালু হয়নি। এই হিসাব আপনার বর্তমান ব্যালেন্স পরিবর্তন করে না।</p>
        <button type="button" className="deposit-reference-action" onClick={() => setDetails(false)}>বন্ধ করুন</button>
      </DialogContent>
    </Dialog>
  </>;
}