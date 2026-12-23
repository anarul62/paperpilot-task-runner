import { useState } from "react";
import { Code2, Copy, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/copy-text";
import { EXISTING_CALLBACK_EXAMPLES, GATEWAY_ADAPTER_TEMPLATE, gatewayDraftSchema, gatewayIntegrationBrief } from "@/lib/gateway-developer-guide";

const sections = [
  { title: "একাধিক গেটওয়ে ও Pay Type", body: "Channel & Amount খুলুন → Payment Method বাছুন → প্রতিটি channel-এর gateway বাছুন → Save। bKash/Nagad: LG Pay, AstroPay, Go Pay; JazzCash/Easypaisa: BoomPay, StarPago, KaroPay। Default মানে সংশ্লিষ্ট method-এর মূল সেটিং। প্রতিটি channel-এর জন্য আলাদা নাম দিন। নতুন provider নাম শুধু লিখে save করা যায় না—server adapter ও allowed-provider তালিকা যোগ করতে হয়।" },
  { title: "Config ও Callback", body: "Bangladesh Settings / Pakistan Settings-এ বিদ্যমান provider-এর config দিন। Pakistan callback: /api/public/pkpay/starpago, /api/public/pkpay/karopay, /api/public/pkpay/boompay। নিজের প্রকাশিত HTTPS domain-এর সঙ্গে path যোগ করে merchant dashboard-এ দিন। প্রতিটি provider-এর signing ও response format আলাদা; official documentation ছাড়া অন্য provider-এর code কপি করবেন না।" },
  { title: "Auto deposit ও Pending approval", body: "লক্ষ্য: যাচাইকৃত successful callback → wallet credit → Completed তালিকা। Callback না এলে Pending থাকবে; admin payment প্রমাণ দেখে approve করবে। Browser return/success নিজে payment proof নয়। একই callback ও admin approval-এ একবারই credit হতে হবে। বর্তমানে live payment বন্ধ; বর্তমান credited guard ও wallet write আলাদা—এটি সম্পূর্ণ atomic transaction নয়। বাস্তব টাকা চালুর আগে একই transaction-এ settlement, amount/currency ও provider/order যাচাই দরকার।" },
  { title: "সাইটে ব্যবহৃত তথ্য", body: "Source অনুযায়ী deposit_orders-এ order_sn, phone, amount, trade_type, method_label, status, credited, pay_url, client_uid, trx_id, callback_msg, paid_at, approved_by ব্যবহার হয়। pay_settings.pk_gateways-এ Pakistan config। claimOrder ও setOrderStatusAdmin বর্তমান credit/approval helper; নতুন integration-এর আগে actual schema, grants ও transaction behavior যাচাই করতে হবে। পুরোনো order বা user balance মুছবেন না।" },
  { title: "cPanel ও code যোগ করার সীমা", body: "এই অংশ থেকে integration brief ও starter code তৈরি/কপি করা যাবে; code upload করে runtime-এ চালানো যাবে না। Developer source-এ adapter, config ও callback যোগ করে পরীক্ষা করবেন, তারপর Node-target build/output deploy ও restart করবেন। বর্তমান Cloud deployment output সরাসরি সব cPanel-এ চলে—এমন নিশ্চয়তা নেই। MySQL ব্যবহার করতে আলাদা schema/data migration ও settlement দরকার।" },
  { title: "চালুর আগে পরীক্ষা", body: "সঠিক/ভুল signature, amount/currency mismatch, অজানা order, duplicate callback, callback-এর সঙ্গে admin approval, একই wallet-এ দুই order, wallet update ব্যর্থ হলে rollback, missing response-এ Pending ও admin approval পরীক্ষা করুন। Sandbox verification ও provider credentials ছাড়া live payment চালাবেন না। এই developer অংশ কোনো balance বদলায় না।" },
];

export function AdminGatewayDeveloper() {
  const [slug, setSlug] = useState("my-gateway");
  const [method, setMethod] = useState("jazzcash");
  const [brief, setBrief] = useState("");
  const [error, setError] = useState("");
  const generate = () => {
    const checked = gatewayDraftSchema.safeParse({ slug, method });
    if (!checked.success) { setError("গেটওয়ের নাম ২–৪০ অক্ষরের ছোট ইংরেজি অক্ষর, সংখ্যা বা hyphen দিয়ে লিখুন।"); setBrief(""); return; }
    setError(""); setBrief(gatewayIntegrationBrief(checked.data.slug, checked.data.method));
  };
  return <div translate="no" className="min-w-0 space-y-4">
    <h3 className="flex items-center gap-2 text-lg font-bold"><Code2 className="h-5 w-5" />Developer Options & Gateway Guide</h3>
    <p className="rounded-lg border border-adm-border bg-adm-bg p-3 text-sm">এটি নির্দেশনা ও code starter—নতুন gateway installer নয়। Live payment এখন বন্ধ রয়েছে।</p>
    <div className="grid gap-3 sm:grid-cols-2">{sections.map(section => <section key={section.title} className="min-w-0 rounded-lg border border-adm-border bg-adm-bg p-4"><h4 className="font-bold">{section.title}</h4><p className="mt-2 whitespace-pre-line break-words text-sm text-foreground/75">{section.body}</p></section>)}</div>
    <section className="space-y-3 rounded-lg border border-adm-border p-4">
      <h4 className="flex items-center gap-2 font-bold"><FileText className="h-4 w-4" />নতুন গেটওয়ের Integration Brief</h4>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Gateway ID<input aria-label="Gateway ID" value={slug} onChange={e => setSlug(e.target.value)} maxLength={40} className="mt-1 w-full rounded-md border border-adm-border bg-adm-bg p-2" /></label><label className="text-sm">Pay Type<select aria-label="Integration Pay Type" value={method} onChange={e => setMethod(e.target.value)} className="mt-1 w-full rounded-md border border-adm-border bg-adm-bg p-2"><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option></select></label></div>
      <Button onClick={generate}>Generate Integration Brief</Button>
      {error && <p role="alert">{error}</p>}
      {brief && <><textarea aria-label="Generated integration brief" readOnly value={brief} rows={14} className="w-full rounded-md border border-adm-border bg-adm-bg p-3 text-sm" /><Button variant="outline" onClick={() => copyText(brief)}><Copy className="h-4 w-4" />Copy Integration Brief</Button></>}
    </section>
    <CodeExample title="দুটি বিদ্যমান Callback Reference" code={EXISTING_CALLBACK_EXAMPLES} />
    <CodeExample title="নতুন Adapter Code Starter" code={GATEWAY_ADAPTER_TEMPLATE} />
  </div>;
}

function CodeExample({ title, code }: { title: string; code: string }) {
  return <section className="min-w-0 space-y-3 rounded-lg border border-adm-border p-4"><h4 className="font-bold">{title}</h4><pre className="max-h-96 overflow-auto rounded-md bg-adm-bg p-3 text-xs" translate="no"><code>{code}</code></pre><Button variant="outline" onClick={() => copyText(code)}><Copy className="h-4 w-4" />Copy {title}</Button></section>;
}