import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// Koneksi Drizzle → Supabase Postgres (pooler Supavisor 6543 saat runtime).
// Return null bila DATABASE_URL kosong agar backend tetap jalan dengan
// in-memory store (mode UTS/demo). Ini memungkinkan `bun test` tanpa DB.
export type Db = ReturnType<typeof drizzle>;

let _db: Db | null = null;
let _sql: ReturnType<typeof postgres> | null = null;

export function getDb(): Db | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (_db) return _db;
  try {
    _sql = postgres(url, {
      max: 5,
      // Supabase pooler (pgbouncer) wajib prepare: false
      prepare: !url.includes("pgbouncer=true"),
    });
    _db = drizzle(_sql);
    return _db;
  } catch (e) {
    console.warn("[db] gagal konek Supabase, fallback memori:", e);
    return null;
  }
}

export function isDbEnabled(): boolean {
  return !!process.env.DATABASE_URL;
}

export async function closeDb() {
  try {
    await _sql?.end({ timeout: 5 });
  } catch {
    /* abaikan */
  }
  _db = null;
  _sql = null;
}
