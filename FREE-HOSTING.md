# Paperline — ফ্রিতে স্থায়ী (permanent) লিংক বানানোর গাইড

টাকা না দিয়ে permanent public link — সবচেয়ে সহজ ও নিরাপদ পথ:
**Vercel Hobby (free) + Neon Postgres (free)**. দুটোই $0, কোনো কার্ড লাগে না, আর লিংক
কখনো expire হয় না (Replit Starter-এর ৩০-দিনের link-এর সমস্যা নেই)।

আপনার অ্যাপটা serverless-এর জন্য উপযুক্ত কারণ **সব ডেটা Postgres-এ** (PDF-ও base64 হিসেবে DB-তে),
অর্থাৎ filesystem persist করার দরকার নেই।

---

## A. ১২ মিনিটের রেস্টু (Vercel + Neon)

### ১) Database — Neon (ফ্রি)
1. https://console.neon.tech → **Sign up (GitHub দিয়ে) → New project**
2. Project name: `paperline`, region: closest (Bangalore/Singapore)
3. **Connection Details** → `pooled connection string` কপি করুন
   দেখতে এমন: `postgresql://neondb_owner:xxxx@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`

### ২) Code — GitHub
1. repo বানান (private-ও চলবে): github.com/new → নাম `paperline`
2. `paperline-study.zip` extract করে ভেতরের **সব ফাইল** upload করুন
   (GitHub web UI → Add file → Upload files) — অথবা:
   ```bash
   git init && git add . && git commit -m "paperline" && git branch -M main
   git remote add origin https://github.com/<you>/paperline.git && git push -u origin main
   ```
   ✔ `node_modules`, `.next` upload করবেন না (repo-তে `.gitignore` থাকলে ঠিক, না থাকলে আলাদা করে বাদ দিন)

### ৩) Deploy — Vercel
1. https://vercel.com → **Add New → Project → Import** GitHub repo `paperline`
2. Framework: **Next.js** (auto), Node: 22 (default)
3. **Environment Variables** এ দুটো দিন (Production + Preview দুটোতেই):
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon-এর **pooled** connection string |
   | `AUTH_SECRET` | ৩২+ অক্ষরের র‍্যান্ডম স্ট্রিং (যেমন `openssl rand -hex 32`) |
4. **Deploy** চাপুন।
5. Build command (`vercel.json` থেকে অটো): `bash scripts/db-setup.sh && next build`
   → এই স্ক্রিপ্টই **schema বানায় + ৫টা demo PDF seed করে**, তাই আপনার ল্যাপটপ থেকে কিছু
   চালাতে হবে না। (আবার redeploy করলে স্কিপ করে, ডেটা মুছে যায় না।)
6. শেষে লিংক: **`https://paperline.vercel.app`** — এটাই আপনার স্থায়ী website। ✅

### ৪) Login
`demo@paperline.study` / `demo1234` — তারপর নিজের অ্যাকাউন্ট বানিয়ে নিন।

---

## B. কাস্টম ডোমেইন চাইলে (ঐচ্ছিক, $8-12/বছর)
Vercel → Project → **Settings → Domains** → `studyyourname.com` add → DNS-এ
`A 76.76.21.21` (বা CNAME `cname.vercel-dns.com`) → 10 মিনিটে https চালু।

---

## C. আরও ফ্রি বিকল্প (যেগুলোতে এই প্রজেক্ট চলে)

| Host | ফ্রিতে কী দেয় | Permanent link | এই app চলবে? |
|---|---|---|---|
| **Vercel Hobby** ✅ recommended | SSR Next.js, 100 GB/mo bandwidth | ✅ হ্যাঁ | ✅ হ্যাঁ (DB: Neon) |
| **Netlify** | Next.js runtime (App Router), 300 min build | ✅ হ্যাঁ | ✅ (`NEXT_PRIVATE` plugin auto) |
| **Render** | Free web service 512 MB | ✅ (idle হলে **spin down**, next request এ 30-60s wake) | ✅ Dockerfile দিয়ে |
| **Koyeb** | 1 free 512 MB service, Docker from GitHub | ✅ | ✅ (region: Asia/Singapore) |
| **Fly.io** | নতুন অ্যাকাউন্টে ফ্রি quota প্রায় নেই | ✅ | ⚠️ কার্ড লাগে |
| **Replit** | Starter ফ্রি | ❌ **link 30 দিনে expire** | ✅ |
| **Railway** | $5 trial credit, তারপর paid | ✅ | ✅ |
| **Cloudflare Workers/Pages** | সত্যিকারের ফ্রি+unlimited-ish | ✅ | ❌ `pg` (TCP) চলে না → D1/Hyperdrive- rewrite লাগবে |
| **Hugging Face Spaces / Glitch** | ফ্রি/বন্ধ | ❌ | ❌/⚠️ |

> Dockerfile + `docker-compose.yml` দেওয়া আছে, তাই Render/Koyeb/Fly/Railway-এ শুধু
> repo connect করে `DATABASE_URL` + `AUTH_SECRET` দিলেই deploy হয় (entrypoint schema+seed
> নিজেই করে)।

---

## D. এই repo-তে আমি কী কী যোগ করেছি (serverless-এর জন্য)
- `src/db/index.ts` → TLS auto-detect (Neon/Supabase লাগে, sandbox/Docker লাগে না),
  `max: 3`, `allowExitOnIdle`, 15s connect timeout → Vercel function leak করবে না
- `scripts/db-setup.sh` → build-time schema push + seed (fail করলেও build ভাঙে না)
- `vercel.json` → `buildCommand: bash scripts/db-setup.sh && next build`
- `docker/drizzle.config.ts` → env থেকে `DATABASE_URL` পড়ে (repo-র `drizzle.config.json`
  পুরোনো sandbox URL-এ hardcoded, তাই সেটা ব্যবহার করা হয় না)

## E. হলে হলে এই errors গুলোর সমাধান
| Error | সমাধান |
|---|---|
| `The server does not support SSL connections` | Neon string-এ `?sslmode=require` আছে কিনা দেখুন; self-hosted DB হলে `sslmode` মুছে দিন |
| `Can't reach database server` | Neon string **pooled** (`-pooler`) ব্যবহার করুন, direct না |
| Build এ `drizzle-kit` fail | `npx drizzle-kit push --force --config docker/drizzle.config.ts` ম্যানুয়ালি একবার চালান (README §2) |
| First load 8-15s lazy | Neon compute idle থেকে ওঠছে; function বাচে রাখতে দিনে ১-২ বার খুললেই warm থাকে |
| PDF worker 404 | `public/pdfjs/pdf.worker.min.mjs` repo-তে আছে কিনা দেখুন |
