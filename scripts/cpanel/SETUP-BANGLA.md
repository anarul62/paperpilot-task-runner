# Rdxclub 3.3 — cPanel / aaPanel সেটআপ (নিজের MySQL)

এই ZIP-এর `website` অংশ তৈরি অবস্থায় আছে। **npm install বা build লাগবে না।** দরকার: Node.js 22.12+, MySQL 5.7+/8 বা MariaDB 10.3+, এবং SSL (https)।

## ১. ডেটাবেস
cPanel > **MySQL Databases**: একটি নতুন **খালি** ডেটাবেস ও ইউজার বানান, তারপর ইউজারকে **ALL PRIVILEGES** দিন।
টেবিল নিজে থেকেই তৈরি হবে। চাইলে phpMyAdmin-এ `database/1_schema.sql`, তারপর `database/2_data.sql` Import করতে পারেন।

## ২. ফাইল আপলোড
`public_html`-এর **বাইরে** একটি ফোল্ডার করুন (যেমন `rdxclub`), সেখানে ZIP Upload > Extract করুন। `app.cjs` যেন সরাসরি ওই ফোল্ডারে থাকে।
File Manager > Settings > **Show Hidden Files** চালু করুন, নইলে `.env` ও `.output` দেখা যাবে না।

## ৩. `.env`
`SITE_URL` (আপনার https ডোমেইন), `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `ADMIN_PANEL_PASSWORD` পূরণ করুন। কোনো ঘর ভুল হলে ওয়েবসাইট খুললেই কী ঠিক করতে হবে দেখাবে।

## ৪. Node.js অ্যাপ
**cPanel:** Setup Node.js App > Create: Version `22`, Mode `Production`, Application root `rdxclub`, URL আপনার ডোমেইন, Startup file `app.cjs`। আগের ভুল Environment variables মুছে দিন। **Run NPM Install চাপবেন না।** তারপর Restart।
**aaPanel:** Node.js Project > Add: Path ওই ফোল্ডার, Start command `node app.cjs`, Port `3001` (`.env`-এ `PORT=3001` যোগ করুন), তারপর Domain যোগ করুন।

## ৫. SSL
SSL চালু থাকা **বাধ্যতামূলক**; https ছাড়া লগইন কাজ করবে না।

## ৬. লাইসেন্স
১. হাবে আপনার ডোমেইনটি ওই লাইসেন্স কী-তে Authorize করুন।
২. আপনার দেওয়া agentpanel.us.cc হাবের পাবলিক কী এই সংস্করণে বসানো আছে। হাব বদলালে হাবের **Ed25519 পাবলিক কী** (৪৩ অক্ষর, `x`) `LICENSE_PUBLIC_KEY`-তে এবং **key_id** `LICENSE_PUBLIC_KEY_ID`-তে দিন। **Private key কখনো এখানে দেবেন না।**
৩. `LICENSE_KEY` দিন অথবা লাইসেন্স পেজে লিখে Activate করুন, তারপর Restart।
পাবলিক কী না মিললে হাব valid বললেও "Unlicensed Domain" দেখাবে।

## ৭. অ্যাডমিন
প্যানেলের ঠিকানা: `https://আপনার-ডোমেইন/jdckkenffiejdnekcneei`, পাসওয়ার্ড: `ADMIN_PANEL_PASSWORD`।

## ব্যাকআপ
`storage` ফোল্ডার (ছবি ও গোপন কী) এবং MySQL ডেটাবেস দুটোই ব্যাকআপ রাখুন। আপডেটের সময় `.env` ও `storage` মুছবেন না।

## যা জানা দরকার
- পুরনো সদস্য, ব্যালেন্স ও লেনদেন এই ZIP-এ নেই; নতুন সাইট খালি সদস্য তালিকা দিয়ে শুরু হবে।
- Google লগইন, SMS দিয়ে পাসওয়ার্ড উদ্ধার, ইমেইল ও Search Console রিপোর্ট এই সংস্করণে নেই।
- পেমেন্ট গেটওয়ের কী নিরাপত্তার জন্য বাদ; অ্যাডমিন প্যানেল থেকে নতুন করে দিন এবং গেটওয়েতে নতুন কলব্যাক ঠিকানা বসান।
- API গেমের win/loss সেটেলমেন্ট আগের মতোই বন্ধ, প্রদানকারীর যাচাইকৃত তথ্য লাগবে।
- Manual গেমের বাজি/জয় key ছাড়াই ওয়ালেটে বসে। বেশি নিরাপত্তা চাইলে `.env`-এ `GAME_CALLBACK_SECRET` দিন এবং গেমের সার্ভারে একই কী দিয়ে কলব্যাক স্বাক্ষর করুন; নমুনা: `/downloads/game-api/signed-callback.txt`। অথবা Admin → Game API Developer Documentation → Manual game callback key-এ গোপন key সংরক্ষণ করে গেমের সার্ভারে `MANUAL_GAME_CALLBACK_KEY` হিসেবে দিন; নমুনা: `/downloads/game-api/manual-callback.txt`। Key ছাড়া জয় আগের বাজির সঙ্গে মিলতে হবে এবং সীমার মধ্যে থাকতে হবে।
- এই settlement পরিবর্তন 3.3 ZIP থেকে আছে (3.2-তে নেই)। এতে `database/4_manual_game.sql` থাকবে; আপডেটের আগে MySQL backup নিন এবং পুরনো `.env` ও `storage` রাখুন।

## সোর্স কোড (VS Code) — ঐচ্ছিক
আলাদা `source` ZIP-এ সম্পূর্ণ কোড আছে। Node.js 22 দিয়ে: `npm install`, তারপর `npm run build`। তৈরি `website` ফোল্ডারটি উপরের নিয়মে আপলোড করুন (নিজের `.env` ও `storage` রেখে)।
কলব্যাক কোড: `src/routes/Callback.php.ts`, `lgwebhook.php.ts`, `gopay_notify.php.ts`, `kimiwebhook.php.ts` এবং `src/routes/api/public/`।

## ৩.১ আপডেট ও ৫০৩ সমস্যা
- আগে MySQL ও `storage` ব্যাকআপ নিন। পুরনো `.env` এবং `storage` রেখে নতুন ফাইল বসান; নতুন `.env` দিয়ে পুরনো তথ্য মুছবেন না।
- পুরনো `.env`-এ `LICENSE_HUB_URL=https://agentpanel.us.cc`, `LICENSE_PUBLIC_KEY=J7Ne6mSmC7kJwaG4AHpq3HuhvhL0zMlnmzv29jjxtTA` এবং `LICENSE_PUBLIC_KEY_ID=jf7Mln_2DOOmyUFs_8m3h4hi` দিন। পুরনো `LICENSE_VERIFY_URL` থাকলে সেটিও নতুন হাবের `/api/public/v1/licenses/verify` ঠিকানায় বদলান।
- হাবে Active থাকা ও সাইটের সার্ভার চালু থাকা আলাদা বিষয়। Node 22.12-এর নিচে হলে হোস্টিং থেকে 22.12+ বেছে নিন; না থাকলে হোস্টিং প্রদানকারীকে আপডেট করতে বলুন। সংস্করণ পরীক্ষা বা লাইসেন্স যাচাই মুছে দেবেন না।
- সেটআপের সঠিক তথ্য থাকলে Activate-এর পর রিফ্রেশে সাইট খুলবে। হাব বন্ধ, স্বাক্ষর ভুল, মেয়াদ শেষ বা ডোমেইন অনুমোদিত না হলে সাইট বন্ধ থাকবে; অনন্তকাল সমস্যা হবে না এমন নিশ্চয়তা নেই।
- Recent Winners-এর নতুন স্বয়ংক্রিয় স্ক্রল ও অ্যাডমিন JSON আপলোড/ডিলিট এই প্যাকেজে আছে।

## ৩.২ — লাইসেন্স ও দ্রুত পেজ খোলা
- হাবের স্বাক্ষরিত অনুমতি ব্যক্তিগত `storage/license-evidence`-এ থাকে। প্রতি ক্লিকে হাবের অপেক্ষা লাগে না; প্রায় ১ মিনিট পর পেছনে নতুন যাচাই হয়।
- অনুমতির স্বাক্ষর, ডোমেইন, কী ও হাবের পরিচয় আবার যাচাই হয়; হাবের দেওয়া মেয়াদ কখনো বাড়ানো হয় না। রিস্টার্টেও মেয়াদ থাকা অনুমতি ব্যবহার হয়।
- সাময়িক 429/নেটওয়ার্ক সমস্যায় মেয়াদ থাকা অনুমতি চলতে পারে; মেয়াদ শেষ হলে নতুন অনুমতি না পাওয়া পর্যন্ত সাইট বন্ধ থাকবে। হাবে প্রত্যাখ্যান হলে নতুন যাচাইয়ের পরে বন্ধ হবে।
- সাময়িক সমস্যা সংরক্ষিত লাইসেন্স কী মুছে দেয় না; বারবার নতুন করে Activate করবেন না। হাব সচল হলে নিজে আবার যাচাই হবে।
- পুরনো `.env`, MySQL এবং সম্পূর্ণ `storage` রাখুন। নতুন ZIP-এর খালি `.env` দিয়ে পুরনোটি প্রতিস্থাপন করবেন না। `storage` Node অ্যাপের ইউজারের লিখতে পারা চাই।
- নিজের লাইসেন্স কী শুধু সার্ভারের `.env` বা Activate ফর্মে দিন; এই ZIP-এ কোনো আসল কী নেই।
- এটি হাবের অপেক্ষা কমায়; হোস্টিং, ইন্টারনেট বা বাইরের গেমের সব ধীরগতির সমাধানের নিশ্চয়তা নয়।
