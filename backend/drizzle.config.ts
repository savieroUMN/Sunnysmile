import { defineConfig } from "drizzle-kit";

// Load .env from repo root when run via `bun --cwd backend ...`
for (const p of ["../.env", ".env"]) {
  try {
    process.loadEnvFile(p);
    break;
  } catch {}
}

// Prod: Supabase — migrate pakai DIRECT_URL (5432), runtime pakai DATABASE_URL (pooler 6543).
// Dev/UTS tanpa Supabase tetap jalan (in-memory fallback di src/repo.ts).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/sunnysmile",
  },
});
