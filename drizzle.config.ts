import "dotenv/config";
import type { Config } from "drizzle-kit";

/** Used only inside Docker / self-hosting — the sandbox uses ../drizzle.config.json */
export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://paperline:paperline@localhost:5433/paperline",
  },
  out: "./drizzle",
} satisfies Config;
