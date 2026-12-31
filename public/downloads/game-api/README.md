# Game API — website contract and cPanel replacement guide

## কী পাবেন
এই গাইড ও দুইটি code starter আপনার নতুন provider-এর official documentation-এর সঙ্গে মিলিয়ে ব্যবহার করুন। কোনো provider-এর signature অনুমান করা হয়নি। Starter নিজে গেম চালায় না। এটি launch-only; bet/win/wallet settlement এর অংশ নয়।

## বর্তমান অবস্থা — গুরুত্বপূর্ণ
Website-এর API game launch `providerVerificationReady()` দ্বারা বন্ধ; manual navigation-এর আগে `requireMigrationUser` সদস্যের ownership যাচাই করে। Admin Games-এর per-game manual link (বা configured global manual link) signed-in সদস্যের জন্য খোলে; URL-এ balance, member_account, token, callback_url ও return_url যোগ করে। Token আলাদা scoped capability; member login token নয়। /api/public/game/Callback.php-তে token-সহ zero bet/win check শুধু নিজের বর্তমান balance ফেরত দেয়। Manual গেমের bet/win launch token ও member_account দিয়েই ওয়ালেটে বসে, key লাগে না; জয় একই round-এর unpaid bet-এর সঙ্গে মিলতে হবে এবং সীমার মধ্যে থাকতে হবে। Locked game খোলে না। Game website-এর domain সচল ও iframe embedding অনুমোদিত হতে হবে। শুধু API Key সেভ, adapter বদল বা Node app restart করলে এই নিরাপত্তা বন্ধ উঠে যায় না। Verified provider setup, account ownership, signed/deduplicated atomic settlement ও sandbox tests সম্পূর্ণ করে authorized release করতে হবে। বর্তমান callback implementation-কে production-ready settlement ধরে নেবেন না; adapter কোনো balance বদলাবে না।

## ওয়েবসাইটের প্রকৃত source file map
- `src/lib/game-map.ts`: supplied Aviator code `800`/`804` ও তাদের MD5 hash resolve করে `https://aviator.ckclub999.com/`-এ। Canonical code দিয়ে saved game/lock পড়ে, তাই admin-এর per-game link ও lock অক্ষত থাকে। অন্য mapped games অপরিবর্তিত।
- `src/components/admin/AdminApiGame.tsx`: admin-এর পাঁচটি field ও এই developer guide।
- `src/lib/api-game.functions.ts`: signed panel session যাচাই করে settings read/save।
- `src/lib/game-launch.functions.ts`: authenticated launch entry points।
- `src/lib/game-launch.server.ts`: account balance/UID পড়া, manual per-game URL priority ও provider launch call।
- `src/lib/game-provider.server.ts`: payload mapping, signing, HTTP request এবং response URL parsing। Source-based integration করলে এই ফাইলের protocol branch পরিবর্তন করুন; existing providers retain করুন।
- `src/lib/migration-access.ts`: provider readiness/member identity gate। যাচাই না করে gate সরাবেন না।
- `src/lib/manual-game-balance.server.ts`: ৬ ঘণ্টার purpose-separated balance capability; GAME_TOKEN_SECRET অথবা existing ADMIN_SESSION_SECRET থেকে আলাদা signing key derive করে। Callback URL-এর query token PHP body-তে token না থাকলেও কাজ করে। Provider event signature এর বিকল্প নয়।
- `src/lib/game-token.server.ts`: legacy game session token; নতুন provider-এর secret-এর বিকল্প নয়।
- `src/routes/api/public/game/Callback[.]php.ts`: Manual callback, `/api/public/game/Callback.php`; root `/Callback.php` ও `/Callback` একই manual handler। Launch এই public PHP ঠিকানাই পাঠায়।
- `src/routes/api/public/game/api/Callback.ts` এবং `src/routes/api/public/game/callback.ts`: আলাদা API provider handler, `/api/public/game/api/Callback` এবং lowercase compatibility alias। Manual token এখানে ব্যবহারযোগ্য নয়; provider authentication contract না থাকলে `503`, malformed payload-এ `400`; account read বা wallet write হয় না এবং false zero balance ফেরত দেয় না।
- `src/lib/game-callback.server.ts`: manual balance check ও keyed/demo/signed settlement; key ছাড়া event-এ জয় আগের bet ও multiplier সীমার সঙ্গে মেলানো হয়।
- `src/lib/game-provider.test.ts`: existing launch regression tests।

## PHP-compatible balance requests
Manual Callback.php JSON `application/json`, `text/plain` বা content-type ছাড়াও পড়ে; URL-encoded এবং multipart form-ও গ্রহণ করে। Member UID string বা integer হতে পারে। Scoped balance token callback URL-এ, body-তে অথবা `Authorization: Bearer` header-এ থাকতে পারে; member login token পাঠাবেন না। Malformed JSON/array/null body `400`, missing token `401`, wrong member `403`। Authorized zero bet/win check `code:0`, `msg:Success`, `balance`, `credit_amount` ফেরত দেয়। আসল সদস্যের unverified bet/win `503` ও `code:1` ফেরত দেয়, তবে ভুল শূন্যের বদলে ওই সদস্যের বর্তমান balance থাকে; টাকা বদলায় না। Demo বা configured key-যুক্ত callback-এ একই `serial_number` একবারই settle হয়। গেমকে error code/status মানতে হবে। Browser-generated bet/win বা MD5 game code provider authentication নয়; settlement-এর জন্য verified server-side events লাগবে। API Callback এই balance handler ব্যবহার করে না।

## Keyed manual callback (PHP)

Admin → Game API Developer Documentation → **Manual game callback key**-এ কমপক্ষে ৩২ অক্ষরের গোপন key সংরক্ষণ করুন। গেমের server সেই key-কে body-তে `key` হিসেবে পাঠাবে; key কখনো browser JavaScript-এ রাখবেন না। `callback_url`-এর query-তে launch token থাকলে body-তে token আবার পাঠানো লাগে না। Body-তে `member_account`, `serial_number`, `bet_amount`, `win_amount`, `game_round` ও `currency_code` পাঠান। নমুনা: `manual-callback.txt`। একই serial দিয়ে retry করলে balance আবার বদলায় না। Key ঐচ্ছিক, তবে বেশি নিরাপদ: launch token খেলোয়াড় দেখতে পায়, তাই key ছাড়া ভুয়া জয় পাঠানোর ঝুঁকি থাকে। Key ছাড়া জয়ের সীমা Aviator-এ round-এর crash point, অন্য গেমে bet-এর ১০০ গুণ।

## Signed manual bet/win callback
গেমের **server** launch URL-এর `callback_url`-এ POST করবে (browser থেকে নয়)। Body JSON: `token` (launch URL-এর token), `serial_number` (প্রতি লেনদেনে আলাদা, ১০০ অক্ষরের মধ্যে), `bet_amount`, `win_amount` (BDT, সর্বোচ্চ দুই দশমিক), ঐচ্ছিক `game_round`, `member_account`।
স্বাক্ষরিত POST JSON অথবা URL-encoded form হতে পারে। `bet`/`win` ও `inf_request_id` বিকল্প field-ও গ্রহণ করা হয়; একই field-এর দুটি নাম পাঠালে মান মিলতে হবে। Token body-তে না থাকলে callback URL অথবা Authorization header থেকে নেওয়া হয়। `/Callback.php` ও `/api/public/game/Callback.php` একই manual handler; GET শুধু balance check, POST স্বাক্ষরিত settlement, OPTIONS preflight। API callback অপরিবর্তিত।
Header `X-Game-Timestamp`: Unix seconds (৫ মিনিটের মধ্যে)। Header `X-Game-Signature`: hex `HMAC-SHA256(GAME_CALLBACK_SECRET, timestamp + "." + raw_body)`।
সফল হলে `code:0`, `balance`, `credit_amount`। একই serial আবার এলে টাকা না বদলে `code:0`। বেশি বাজিতে `code:1`, `Insufficient balance`। 5xx বা timeout হলে একই serial দিয়ে আবার পাঠান। বাজি ও জয় আলাদা পাঠালে দুটির serial আলাদা দিন। সরাসরি `balance` বসানো গ্রহণ করা হয় না। নমুনা: `signed-callback.txt`।

## বর্তমান সাধারণ launch contract (bridge-এর জন্য)
Website server POST করে JSON পাঠায়:
```
{ "token": "<private bridge token>", "user_id": "1000000", "balance": 100,
  "game_uid": "<actual game code>", "language": "en", "return": "https://your-site.example/" }
```
`balance` website account থেকে পড়া reference amount, settlement authorization নয়। `user_id` numeric UID, `game_uid` real provider code। Bridge endpoint `/launch` হবে; `/functions/v1/game-api` নাম দেবেন না (ওই path অন্য payload বেছে নেয়)। Provider API secret এই request-এ পাঠানো হয় না। Bridge নিজের private environment থেকে provider keys পড়বে।

Bridge successful response:
```
{ "code": 0, "data": { "url": "https://actual-provider-game.example/play" } }
```
Failure: non-2xx এবং `{ "code": 1, "msg": "provider_launch_failed" }`। Browser-এ API key, raw provider response বা signature ফেরত দেবেন না। বর্তমান website অন্য branch-এ nested `data.payload.game_launch_url`, `data.game_launch_url`, `payload.game_launch_url`-ও পড়ে। Bridge-এর জন্য উপরের একটিই ব্যবহার করুন।

## cPanel-এ output হওয়ার পরে এক ফাইল বদলানোর পদ্ধতি
১. আপনার host-এ Node.js application support ও Node 22+ আছে কিনা দেখুন। PHP-only hosting যথেষ্ট নয়। Private application root যেমন `/home/<account>/game-api-bridge/` তৈরি করুন — `public_html`-এ code/keys রাখবেন না।
২. Admin থেকে `server.mjs` এবং `provider-adapter.mjs` ডাউনলোড করুন। ঐ private root-এ রাখুন। `server.mjs` startup file দিয়ে আলাদা Node app তৈরি করুন এবং HTTPS application URL দিন। Certificate ও reverse proxy host অনুযায়ী configure করতে হবে।
৩. দুই documentation মিলিয়ে **শুধু `provider-adapter.mjs`-এর `launchGame(input)`** লিখুন: request fields, JSON/form, signature, timestamp/nonce, money units, success/error ও actual game URL। Live wallet transfer এই launch bridge-এ যোগ করবেন না।
৪. Node app-এর private environment-এ `BRIDGE_TOKEN` (নিজে বানানো অন্তত ৩২ অক্ষরের secret), `PROVIDER_URL`, `PROVIDER_API_KEY`, `PROVIDER_SECRET` দিন। বাস্তব values গাইড/ZIP/source/Git-এ রাখবেন না।
৫. Admin → Api Game Settings: Get Game URL = bridge-এর HTTPS URL + `/launch`; API Key = নিজের BRIDGE_TOKEN; Exit URL = website HTTPS return URL। Provider URL বর্তমানে launch code পড়ে না; informational field। Secret Key bridge mode-এ ব্যবহার হয় না; provider secret bridge environment-এ থাকে। সরাসরি GamingAPI branch-এ website Secret Key ব্যবহৃত হয়।
৬. Provider sandbox-এ adapter পরীক্ষা করুন। Provider IP allowlist-এ bridge-এর outbound IP লাগতে পারে; hosting provider থেকে নিন। Website-এর game gate এখনও locked থাকলে integration যাচাই করে authorized release লাগবে।
৭. ভবিষ্যতে অন্য provider: আগের adapter/environment backup → `provider-adapter.mjs` replace → নতুন provider keys/URL environment-এ দিন → cPanel Node app Restart → sandbox পরীক্ষা। Bridge URL/token একই থাকলে website compiled output পরিবর্তন লাগে না। Provider game codes বদলালে Admin Games catalog সংশোধন করতে হবে।

## Source বদল বনাম compiled output
Website source `src/lib/game-provider.server.ts` বদলালে পূর্ণ rebuild এবং নতুন compatible output deploy করতে হবে। Compiled hashed chunk-এ source ফাইল copy করলে কাজ হবে না। বর্তমান Lovable build Cloud runtime লক্ষ্য করে; এই output সব cPanel-এ সরাসরি চলবে—এমন নিশ্চয়তা নেই। Full website Node-target export আলাদা কাজ; এই bridge সেটি তৈরি করে না। Adapter replacement শুধু আলাদা Node bridge app-এর জন্য।

## নতুন provider-এর documentation থেকে যা মিলাবেন
Launch endpoint/method/content-type; API key header/body; signature algorithm ও exact bytes/field ordering; hex/base64 casing; timestamp unit ও nonce; UID/game-code mapping; money units/currency; timezone; response success/error format; redirect handling; callback authentication; round/event IDs, replay/duplicate, rollback/cancel; IP whitelist। একই HMAC নাম হলেও signing string আলাদা হতে পারে।

## Production চালুর আগে
- Missing/wrong bridge token → 401; malformed JSON/input → 400; unsupported method/content → 405/415।
- Provider timeout/error/unsafe URL → failure, কোনো fake success নয়।
- Real UID/game code mapping, correct currency/units ও exit URL। Manual per-game URL থাকলে তা API bypass করে — test game-এর explicit URL clear করে API path পরীক্ষা করুন।
- Callback missing/wrong signature, mismatched member/currency/amount, duplicate event, concurrent rounds, insufficient funds, transaction rollback, void/reversal ও immutable history test করতে হবে।
- Browser input বা supplied balance দিয়ে টাকা credit/debit নয়। Existing identity, licensing ও financial gates retain করুন।
- Rollback: আগের adapter/environment restore ও Restart। Accounts, deposits/history reset করবেন না; API change-এর জন্য All Reset নয়।
