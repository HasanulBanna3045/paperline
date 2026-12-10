
#!/usr/bin/env bash
# Called from Vercel's build command (see vercel.json). Creates the schema and seeds the
# demo library on every deploy. Never fails the build — if the DB is unreachable the app
# still deploys and shows its own error states.
set +e

if [ -z "$DATABASE_URL" ]; then
  echo "[setup] DATABASE_URL নেই — schema/seed স্কিপ করা হলো। Vercel → Settings → Environment Variables এ দিন।"
  exit 0
fi

echo "[setup] pushing schema..."
npx drizzle-kit push --force --config docker/drizzle.config.ts || echo "[setup] schema push ব্যর্থ (চলবে না না)"

echo "[setup] seeding demo account..."
node scripts/seed.mjs || echo "[setup] seed স্কিপ (ডেটা আগে থেকেই থাকতে পারে)"

echo "[setup] done"
exit 0
