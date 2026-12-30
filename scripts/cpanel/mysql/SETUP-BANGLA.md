# Rdxclub — নিজের MySQL-এ সদস্য সিস্টেম (সেটআপ)

এই ZIP-টি আপনার নিজের হোস্টিংয়ের MySQL ডেটাবেসে চলে। এতে **কোনো Lovable Cloud
বা Supabase ক্রেডেনশিয়াল লাগে না**।

## এই ZIP-এ যা কাজ করে

- মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে **রেজিস্ট্রেশন** (OTP/SMS ছাড়া)
- **লগইন ও লগআউট**, ৭ দিনের নিরাপদ সেশন (HttpOnly, Secure কুকি)
- **প্রোফাইল** — নিকনেম ও ওয়ালেট ঠিকানা পরিবর্তন
- **পাসওয়ার্ড পরিবর্তন** — পুরোনো সব সেশন সঙ্গে সঙ্গে বাতিল
- প্রতিটি সদস্যকে ক্রমানুসারে **UID** (১০০০০০০ থেকে শুরু)
- বারবার ভুল পাসওয়ার্ড দিলে স্বয়ংক্রিয় **লগইন সীমাবদ্ধতা**
- প্রথম চালুতেই টেবিল তৈরি হওয়া (checksum-যুক্ত migration journal)

## প্রয়োজন

- Node.js **22.12 বা তার নতুন** (আপনার cPanel-এ Node 22 আছে,minor version মিলিয়ে নিন)
- MySQL বা MariaDB ডেটাবেস
- একটি HTTPS ডোমেইন

## ধাপ ১ — ডেটাবেস তৈরি

cPanel → **MySQL® Databases**-এ নতুন ডেটাবেস ও ইউজার বানিয়ে ইউজারকে ডেটাবেসের
সব অনুমতি দিন। aaPanel হলে **Databases → Add Database**।

## ধাপ ২ — ফাইল আপলোড

ZIP-টি হোস্টিংয়ে আপলোড করে Uncompress করুন, যেমন
`/www/wwwroot/member-service` (cPanel হলে `public_html/member-service`)।

## ধাপ ৩ — `.env` ফাইল

`environment.example` ফাইলটি কপি করে `.env` নাম দিন, তারপর বসান:

```
SITE_URL=https://আপনার-ডোমেইন.com
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ডেটাবেসের_নাম
DB_USER=ডেটাবেস_ইউজার
DB_PASSWORD=গোপন_পাসওয়ার্ড
PORT=3000
AUTO_MIGRATE=1
```

`SITE_URL` অবশ্যই `https://` দিয়ে এবং শেষে `/` ছাড়া লিখবেন।

## ধাপ ৪ — নির্ভরতা ইনস্টল

টার্মিনালে ফোল্ডারটিতে গিয়ে:

```sh
npm install --omit=dev
```

## ধাপ ৫ — চালানো

**aaPanel:** Node.js Project → Add Project → Path এই ফোল্ডার, Start command
`node server.mjs`, Port `3000`, Node v22 → Confirm।

**cPanel:** Setup Node.js App → Application mode Production, Application root
এই ফোল্ডার, Application startup file `server.mjs`, Node.js version 22 → Create
→ **Restart**।

**টার্মিনাল দিয়ে:**

```sh
npx pm2 start server.mjs --name member-service
npx pm2 save
```

## ধাপ ৬ — ডোমেইন ও SSL

ডোমেইনের DNS-এ A Record দিয়ে সার্ভারের IP বসান। তারপর aaPanel/cPanel-এ
ডোমেইন যোগ করে Let's Encrypt SSL চালু করুন। প্রক্সি `http://127.0.0.1:3000`-এ
পয়েন্ট করুন।

## ধাপ ৭ — যাচাই

- `https://আপনার-ডোমেইন.com/healthz` → `{"ok":true}`
- `https://আপনার-ডোমেইন.com/` → লগইন/রেজিস্ট্রেশন পেজ খুলবে
- রেজিস্ট্রেশন করে UID নম্বর আসছে কি না দেখুন

## নিরাপত্তা যাচাই (এই সংস্করণে করা হয়েছে)

- ভুল পাসওয়ার্ড → 401, একই নম্বরে ডুপ্লিকেট → 409
- ভাইরে থেকে `origin` ছাড়া বা ভুয়া `origin`-এ লেখা রিকোয়েস্ট → 403
- ব্রাউজার থেকে `balance` পাঠানো → 400 (ব্যালেন্স শুধু সার্ভার থেকে বদলায়)
- সেশন কুকি `HttpOnly; Secure; SameSite=Lax`
- `.env` ফাইল ব্রাউজারে খোলে না (404)

## এই ZIP-এ যা এখনো নেই

এটি **সদস্য পরিচয় ও সেশনের অংশ** — পুরো ওয়েবসাইট নয়। ওয়ালেট ডিপোজিট/উইথড্রয়াল,
গেম, রিওয়ার্ড, টার্নওভার, অ্যাডমিন প্যানেল ও সাপোর্ট এখনো মূল অ্যাপের ক্লাউড
ব্যাকএন্ডে আছে। সেগুলো এই MySQL-এ আনলেই পুরো সাইট নিজের হোস্টিংয়ে চলবে।
