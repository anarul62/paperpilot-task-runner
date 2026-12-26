# Rdxclub 2.1 — Node.js cPanel source handover

## গুরুত্বপূর্ণ অবস্থা

এই revision-এ বর্তমান পূর্ণ সোর্স, লোকাল ছবি, `.env`/`.env.example`, Node-server build, manual/API callback এবং SQL আছে। **এটি এখনও সম্পূর্ণ স্বতন্ত্র MySQL-এ চালানোর প্রস্তুত সংস্করণ নয়।** শুধু লাইসেন্স সংরক্ষণ MySQL-এ স্থানান্তর করা হয়েছে। সদস্য লগইন, wallet, reward, VIP, support ও অন্যান্য Cloud operations-এর সম্পূর্ণ MySQL রূপান্তর হয়নি। `DB_*` বসালে সেই অংশগুলো MySQL ব্যবহার করে না। অসম্পূর্ণ অংশ ঢাকতে কখনো লাইসেন্স, পরিচয় বা টাকা যাচাই বন্ধ করবেন না।

লাইসেন্সের স্বাক্ষর যাচাই অপরিবর্তিত। ডোমেইনের জন্য Hub-এর বাস্তব অনুমোদন দরকার; এই ZIP কোনো কী দেয় না বা নিজে অনুমোদন করে না। Environment-এর পুরোনো কী আগে ব্যবহৃত হওয়ার বদলে সফলভাবে সংরক্ষিত ডোমেইনের কী আগে ব্যবহৃত হয়। MySQL ব্যর্থ হলে environment key-ও স্বাক্ষর যাচাই পাস করলেই ব্যবহারযোগ্য।

## ফোল্ডার ও ডেটা

- `site/`: বর্তমান পূর্ণ সোর্স, Node build target, tests, `app.cjs`, `.env`, `.env.example` এবং `public/__l5e/assets-v1/`-এ প্যাকেজকৃত ছবি। URL বদল না করেই ছবিগুলো Node static server থেকে দেওয়া হয়।
- `database/1_legacy_schema.sql`: আপনার পুরোনো ZIP-এর স্কিমা; বর্তমান reward/VIP/support-এর সম্পূর্ণ MySQL স্কিমা নয়।
- `database/2_uploaded_presentation_data.sql`: আপনার আগে আপলোড করা `database_data.json`-এর একটি `site_config` record থেকে allowlisted নাম/ছবি/ব্যানার/APK/SEO তথ্য। কোনো সদস্য, ব্যালেন্স, password, লেনদেন বা API credential নেই। এটি live backup নয়।
- `database/3_domain_license_mysql.sql`: এই revision-এর private domain-license টেবিল।
- `callbacks/`: manual/API callback reference copies; প্রকৃত routes `site/src/routes/`-এ আছে। PHP-সদৃশ নাম হলেও এগুলো Node routes, PHP executable files নয়।
- `MEDIA-INVENTORY.json`, `VERIFICATION.md`, `MANIFEST-SHA256.txt`: মিডিয়ার উৎস, পরীক্ষার ফল ও checksum।

## VS Code-এ build

Node.js 24 অথবা 22.12+ ও Bun দরকার। ZIP extract করে VS Code-এ `site` ফোল্ডার খুলুন।

```sh
node --version
bun install --frozen-lockfile
bun run build:cpanel
bun run start
```

`.env` ইচ্ছাকৃতভাবে blank credential template; নিজের private settings বসাতে হবে। এখানে কারও license key, Cloud service key, password বা admin session key নেই। `.output/server/index.mjs` এবং `.output/public/` তৈরি হবে। `start` private `.env` পড়ে Node server চালায়। নিজের Cloud environment ছাড়া বর্তমান Cloud-dependent feature চলবে না। এই প্যাকেজ থেকে Cloud-এর privileged credential উদ্ধার করা যাবে না।

## MySQL পরীক্ষার ধাপ

1. cPanel → MySQL Databases-এ **আলাদা খালি test database** ও user তৈরি করুন। production database-এ reference SQL import করবেন না।
2. phpMyAdmin → ওই test database → Import: `1_legacy_schema.sql`, পরে `2_uploaded_presentation_data.sql`, পরে `3_domain_license_mysql.sql`।
3. Private `site/.env`-এ `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` বসান। `CPANEL_LICENSE_MYSQL=1` রাখুন।
4. MySQL license table ও key browser/public file access থেকে private রাখুন। DB user শুধু application-এর প্রয়োজনীয় access পাবে।
5. Domain Hub-এ ওই domain-এর অনুমোদন থাকলে license form থেকে key দিন। POST `/api/license/activate`-এ সফল approval ও MySQL save দুটো হলেই success ফেরে।

## cPanel Node.js hosting

PHP-only hosting যথেষ্ট নয়। Setup Node.js App/Passenger বা উপযুক্ত Node hosting দরকার। HTTPS, Node.js 22.12+/24 এবং application restart দরকার।

1. Local build শেষে **পুরো `.output/`**, `app.cjs`, `package.json`, private `.env` এবং runtime-এর প্রয়োজনীয় dependencies একটি private application folder-এ রাখুন; `public_html`-এ source/SQL/.env রাখবেন না। `.output`-এর `_libs`/dependency files বাদ দেবেন না।
2. Application root ওই private folder, startup file `app.cjs`, mode production, application URL নিজের HTTPS domain দিন। Hosting-এর PORT/listen নিয়ম মানুন।
3. `.env` file hidden হওয়ায় file manager-এ Show Hidden Files চালু করুন। blank credential পূরণ না করে start করলে private feature কাজ করবে না।
4. Restart করুন; application log দেখুন। `/.env`, `/database/`, source ও SQL public download করা যাচ্ছে না যাচাই করুন।
5. আপনার Passenger-এ startup/listen ও পূর্ণ website এখনও পরীক্ষা করা হয়নি। Node startup-কে full feature verification মনে করবেন না।

## ছবির সমস্যা

প্যাকেজের `public/__l5e/assets-v1/` folder build-এর `.output/public/__l5e/assets-v1/`-এ থাকতে হবে। শুধু `.output/server/` upload করলে ছবি আসবে না। প্রতিটি bundled image-এর relative URL inventory-তে আছে। Administrator-configured অন্য remote images অথবা upload-storage content এই inventory-এর বাইরের বিষয়; সেগুলো আলাদা migration দরকার।

## লাইসেন্স আটকে গেলে

- DevTools → Network-এ `/api/license/activate` response দেখুন: 403 মানে domain/key/signed Hub approval বা origin যাচাই ব্যর্থ; 503 মানে verification/persistence সম্পন্ন হয়নি। এগুলো না দেখে নির্দিষ্ট কারণ দাবি করা যায় না।
- Hosting-এর `.env`/environment-এ সঠিক DB settings ও license table নিশ্চিত করুন; server restart দিন। Cloud-dependent license storage এই export-এ MySQL branch পেয়েছে।
- Hub signed response-এর pinned Ed25519 key, domain, nonce, key hash ও expiry মেলানো জরুরি। Unsigned/offline bypass নেই।
- পুরোনো environment key সফলভাবে সংরক্ষিত নতুন domain key-এর ওপর আর অগ্রাধিকার পায় না।
- Reverse proxy-তে HTTPS host/origin সঠিকভাবে পৌঁছাচ্ছে কিনা application log দিয়ে যাচাই করুন; অন্ধভাবে forwarded headers বিশ্বাস করবেন না।

## callbacks

Manual read-only balance: `/Callback.php` ও `/api/public/game/Callback.php`। API callback: `/api/public/game/api/Callback` ও `/api/public/game/callback`। Manual balance token দিয়ে API settlement অনুমোদন হয় না। Payment/game provider-এর verified contract ও credentials ছাড়া live credit চালু করবেন না।

## বর্তমান পূর্ণ ডেটা

এখানে current member/wallet data নেই। নিজের বর্তমান সব ডেটা পেতে Lovable-এ More → Database → Manage → Settings → Export data ব্যবহার করুন। PostgreSQL export MySQL-এ সরাসরি import করবেন না; নতুন পূর্ণ MySQL schema ও private identity/session/storage migration-এর সঙ্গে রূপান্তর ও restore পরীক্ষা প্রয়োজন।
