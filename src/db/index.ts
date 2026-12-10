import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

/**
 * Serverless friendly: Neon + Supabase need TLS, the sandbox / Docker Postgres does not.
 * Small pool + idle exit so Vercel functions don't leak connections.
 */
const needsSsl =
  process.env.DB_SSL === "1" ||
  /sslmode=(require|verify-ca|verify-full)/.test(databaseUrl) ||
  /[?&]ssl=true/.test(databaseUrl) ||
  /\.neon\.tech|\.supabase\.co|elephantsql/.test(databaseUrl);

const poolConfig = {
  connectionString: databaseUrl,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  max: Number(process.env.DB_POOL_MAX ?? 3),
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 15_000,
  allowExitOnIdle: true,
};

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool = globalForDb.__arenaNextJsPostgresqlPool ?? new Pool(poolConfig);

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
