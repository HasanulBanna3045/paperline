# Paperline — PDF Study Workspace

Edge-stylesht PDF reader for students: real text layer (PDF.js), highlight / underline / bold /
strike / sticky-note, **copy → Clip stack → Study AI** (summary, simplification, flashcards, MCQ),
decks with spaced repetition, and full CRUD for every resource. Next.js 16 (App Router) +
Drizzle ORM + PostgreSQL.

Demo login after seeding: `demo@paperline.study` / `demo1234`

---

## 1. Fastest way — Docker (app + database, persistent volume)

```bash
docker compose up --build        # → http://localhost:3000
```

That's it. The entrypoint waits for Postgres, applies the schema
(`drizzle-kit push --config docker/drizzle.config.ts`) and seeds 5 real study PDFs with marks,
clips and cards. Data survives restarts in the `paperline-db` volume.

* Skip seeding with `SKIP_SEED=1 docker compose up`.
* Bring everything down (keeping data): `docker compose down`. Wipe data: add `-v`.

## 2. Local dev (your own Postgres / Neon)

```bash
npm install
echo "DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/paperline" > .env
echo "AUTH_SECRET=$(openssl rand -hex 32)" >> .env
npx drizzle-kit push --force
node scripts/seed.mjs
npm run dev        # → http://localhost:3000
```

Free hosted Postgres options that work as-is: **Neon**, **Supabase**, **Xata**, **Tembo**.
Just paste the connection string into `DATABASE_URL`.

## 3. Deploy for a permanent public URL

| Target | Steps | Notes |
|---|---|---|
| **Vercel** | Import repo → add `DATABASE_URL` (Neon pooler string) + `AUTH_SECRET` → deploy. Then run `npx drizzle-kit push` and `node scripts/seed.mjs` once locally against the prod URL | Needs `AUTH_SECRET`. Routes are dynamic (ƒ) — no static export |
| **Railway / Render / Fly.io** | Deploy the **Dockerfile** as-is, attach a Postgres add-on, set `DATABASE_URL` + `AUTH_SECRET` | Entrypoint self-heals schema + seed on boot |
| **VPS (Coolify / plain Docker)** | `docker compose up -d`, put Caddy/nginx/Traefik in front for TLS | Simplest for a 24/7 study app |
| **Deno Deploy / Node server** | `npm run build && npm start` with `HOSTNAME=0.0.0.0 PORT=3000` | Anywhere Node 20+ runs |

## 4. Replit (app + managed Postgres in one place)

Replit gives every app a **development PostgreSQL 16 database** for free and injects
`DATABASE_URL` into the editor shell — this project needs nothing else (PDFs are stored as
base64 inside the DB, so Replit's ephemeral disk never matters).

**Steps**
1. replit.com → **Create Repl** → *Upload* `paperline-study.zip` (or import the GitHub repo).
2. Wait for `npm install` (or run `npm ci`) in the Shell.
3. Tools → **Database** → copy the dev connection string if `DATABASE_URL` is not already in Secrets.
4. Shell: `bash scripts/replit-setup.sh` → pushes schema + seeds 5 demo PDFs.
5. **Run** → Next dev server on port 3000 (`.replit` already declares `ports = [3000]`).
6. **Deploy → Autoscale**: `.replit` build = `npm ci && drizzle-kit push && npm run build`,
   run = `setup.sh && npm run start`. Publishing auto-creates a separate production DB
   (Neon-backed) and re-points `DATABASE_URL` — nothing to change in code.

**Real-world notes (2026)**
| Thing | Detail |
|---|---|
| Free (Starter) | Lite build only, **1 published app, link expires after 30 days**, 1200 dev minutes, 2 GiB storage, no SSH |
| Core $20/mo | unlimited published apps, custom domains, always-on, 100 GiB transfer, 50 GiB storage |
| Autoscale deploy | $2/mo base + $0.60/m compute units + $0.40/m requests — sleeps when idle (5-10s cold start) |
| Reserved VM | from $15/mo (0.5 vCPU/2GB) — no cold start, good for a 24/7 study app |
| Prod database | $0.16 per compute hour + $0.35 per GiB-month, idles after 5 min |
| Static deploy | **won't work here** — the app is SSR + API routes |
| SSL | Helium dev DB = no TLS (don't add `sslmode`); Neon prod strings need `?sslmode=require` — `pg` handles both from the URL |

## 5. ফ্রিতে স্থায়ী public link

**`FREE-HOSTING.md`** দেখুন — Vercel Hobby (free) + Neon (free Postgres) দিয়ে ১২ মিনিটে
permanent `https://<you>.vercel.app` লিংক, কোনো কার্ড ছাড়াই। `vercel.json` +
`scripts/db-setup.sh` যোগ করা আছে, তাই deploy-এর সময় schema + demo seed অটো হয়ে যায়।

## 6. Why the sandbox preview link keeps dying

The Arena sandbox URL is `https://3000-<SANDBOX_ID>.e2b.app`. The sandbox id changes every time
the container is recycled, so the previous URL is dead forever and the production server (plus
`.next`) is cleared. Your **database survives** — the app just needs a restart. In-sandbox public
tunnels (cloudflared / localtunnel) are not usable here because background processes get killed,
and anonymous Cloudflare quick tunnels are rate-limited.

→ Permanent fix = run it outside the sandbox (options 1–3 above).

## 7. Project map

```
src/app/                 routes: /, /login, /signup, /app/{,library,clips,notes,flashcards,settings}, /app/reader/[id]
src/app/api/             auth, documents (+/file, +/text), annotations, clips, ai, decks, cards, stats, user, health
src/components/reader/   reader.tsx (workspace) · page-view.tsx (PDF.js canvas + text layer + marks) · study-pane.tsx
src/lib/                 auth.ts (bcrypt+jose) · token.ts (edge-safe JWT) · study.ts (offline study engine) · client.ts
src/db/schema.ts         users, documents, annotations, clips, ai_messages, decks, cards
scripts/seed.mjs         generates the demo PDFs with pdf-lib and fills the account
public/pdfjs/            pdf.worker.min.mjs served to the browser
docker/                  entrypoint.sh + drizzle.config.ts for self-hosting
.replit + scripts/replit-setup.sh   Replit editor + deployment config
```

## 8. Study AI behaviour

* No key required: `src/lib/study.ts` runs extractive summarisation, key-term mining, cloze
  flashcard generation, MCQ generation and retrieval-based Q&A over the PDF's own text layer,
  wrapped in Bangla scaffolding (technical terms stay English).
* With `OPENAI_API_KEY` (+ optional `OPENAI_BASE_URL`, `OPENAI_MODEL`) `/api/ai` prefers the
  remote model and falls back to the local engine on any error.

## 9. Keyboard

`Esc` deselect · `Ctrl/Cmd +` / `Ctrl/Cmd -` zoom · `Ctrl/Cmd C` copies straight into the Clip
stack · `Ctrl/Cmd + Enter` sends the Study AI question.

<!-- Trigger Vercel deployment -->
