#!/usr/bin/env bash
# Creates the schema, seeds the demo library (idempotent) and starts the app.
set -e

echo "[paperline] waiting for Postgres at ${DATABASE_URL%%@*}..."
for i in $(seq 1 40); do
  if node -e "
    const {Client}=require('pg');
    new Client({connectionString:process.env.DATABASE_URL}).connect().then(c=>c.end()).then(()=>process.exit(0)).catch(()=>process.exit(1));
  " 2>/dev/null; then
    echo "[paperline] database is up"; break
  fi
  sleep 2
done

echo "[paperline] applying schema (drizzle-kit push)"
npx drizzle-kit push --force --config docker/drizzle.config.ts

if [ "${SKIP_SEED:-0}" != "1" ]; then
  echo "[paperline] seeding demo account + study PDFs (skipped if already present)"
  node scripts/seed.mjs
fi

echo "[paperline] starting on http://localhost:${PORT:-3000}"
exec npm run start
