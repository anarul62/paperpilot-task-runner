import { AdminCard, admBtn } from "./AdminShell";
import { AdminManualCallbackKey } from "./AdminManualCallbackKey";

const files = [
  ["README.md", "Website API Documentation", "game-api-guide.md"],
  ["server.txt", "Download server.mjs", "server.mjs"],
  ["provider-adapter.txt", "Download provider-adapter.mjs", "provider-adapter.mjs"],
  ["signed-callback.txt", "Download signed callback (PHP)", "signed-callback.php"],
  ["manual-callback.txt", "Download keyed callback (PHP)", "manual-callback.php"],
];
export function AdminGameDeveloper() {
  return <>
    <AdminManualCallbackKey />
    <AdminCard title="Game API Developer Documentation">
    <div translate="no" className="min-w-0 space-y-4 text-sm leading-6">
      <p>আপনার নতুন provider-এর documentation-এর সঙ্গে এই website contract ও starter মিলিয়ে ব্যবহার করুন। cPanel-এর আলাদা Node app-এ <strong>provider-adapter.mjs</strong> বদলিয়ে Restart করবেন; website-এর compiled chunk edit করবেন না।</p>
      <p className="rounded-lg border border-adm-border p-3">API game launch ও wallet callbacks বর্তমানে verification gate-এ বন্ধ। Manual links signed-in members-এর balance, UID ও ৬ ঘণ্টার callback token পাঠায়। Balance check কাজ করে; আসল সদস্যের bet/win-এর জন্য গেমের server থেকে GAME_CALLBACK_SECRET দিয়ে স্বাক্ষর করা callback অথবা Admin-এ সংরক্ষিত callback key পাঠাতে হবে। Browser token বা public round দিয়ে আসল টাকা বদলায় না। এই guide বা settings save সেটি চালু করে না। Starter fail-closed; provider signature ও request/response আপনার developer লিখবেন। Wallet settlement এই bridge-এর অংশ নয়।</p>
      <div className="rounded-lg border border-adm-border p-3"><p className="font-bold">Manual game-এর bet/win callback</p><p className="mt-1">গেমের server প্রতিটি রাউন্ডে JSON পাঠাবে: token (launch URL-এর), serial_number, bet_amount, win_amount, game_round। নিরাপদ পদ্ধতি: X-Game-Timestamp ও X-Game-Signature, অথবা body-তে configured key। একই serial_number দুবার এলে টাকা একবারই বদলাবে। গোপন কী কখনো গেমের browser code-এ রাখবেন না।</p></div>
      <p className="rounded-lg border border-adm-border p-3">Manual Callback: <code>/api/public/game/Callback.php</code> — launch নিজে token-সহ এই ঠিকানা পাঠায়; পুরোনো /Callback.php ও /Callback-ও manual। API Game Callback: <code>/api/public/game/api/Callback</code> — আলাদা provider handler; lowercase /api/public/game/callback একই API পথ। Manual token API callback অনুমোদন করে না। API authentication contract না থাকলে 503 ফেরত দেয়; কোনো balance পড়ে বা বদলায় না।</p>
      <div className="flex flex-wrap gap-2">{files.map(([path, label, filename]) => <a key={path} className={`${admBtn} text-center`} href={`/downloads/game-api/${path}`} download={filename}>{label}</a>)}</div>
      <details className="rounded-lg border border-adm-border p-3" open><summary className="cursor-pointer font-bold">cPanel-এ কোন ফাইল বদলাবেন?</summary><ol className="mt-2 list-decimal space-y-2 pl-5">
        <li>Node 22+ সহ private application folder-এ server.mjs ও provider-adapter.mjs রাখুন। আলাদা Node app-এর startup file: server.mjs।</li>
        <li>Provider documentation মেনে provider-adapter.mjs-এর launchGame লিখুন। Provider keys private environment-এ থাকবে।</li>
        <li>Get Game URL-এ bridge-এর HTTPS /launch দিন। API Key = private BRIDGE_TOKEN (অন্তত ৩২ অক্ষর)। Exit URL = আপনার website।</li>
        <li>পরে provider পরিবর্তনে provider-adapter.mjs replace, environment update, Restart ও sandbox test। Bridge URL/token একই থাকলে website output rebuild লাগে না।</li>
      </ol></details>
      <details className="rounded-lg border border-adm-border p-3"><summary className="cursor-pointer font-bold">Website source file ও সীমা</summary><p className="mt-2 break-words">src/lib/game-provider.server.ts — launch payload/signature/response। src/lib/game-launch.server.ts — account ও launch selection। src/lib/game-callback.server.ts — callback/wallet; production integration-এর আগে signed atomic settlement যাচাই চাই। Source বদলালে compatible output rebuild লাগে। বর্তমান Cloud output সরাসরি সব cPanel-এ চলে না; full Node website export আলাদা কাজ।</p><p className="mt-2">Provider URL বর্তমানে informational; launch path পড়ে না। Manual game URL থাকলে API-এর বদলে সেটি খোলে। API বদলাতে All Reset ব্যবহার করবেন না।</p></details>
    </div>
    </AdminCard>
  </>;
}
