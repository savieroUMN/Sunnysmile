import { hashPassword } from "./auth";
import { getDb } from "./db";
import * as schema from "./schema";
import { eq } from "drizzle-orm";

// Manual buat akun: karyawan (dengan worker) atau admin/dokter (tanpa worker).
//   Karyawan:
//     bun run src/create-user.ts --email=budi@sunnysmile.id --password=karyawan123 --role=asisten --name="Budi Santoso" --rfid=AA11BB22 --phone=0812000001
//   Admin/Dokter (tanpa kartu):
//     bun run src/create-user.ts --email=dokter2@sunnysmile.id --password=admin123 --role=dokter
//   Mode memori (DATABASE_URL kosong, UTS): hanya simulasi + print curl.
//   Mode Supabase (DATABASE_URL terisi): insert beneran ke workers + users.

function arg(name: string): string | undefined {
  const p = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(p));
  return hit ? hit.slice(p.length) : undefined;
}

async function main() {
  const email = arg("email");
  const password = arg("password") ?? "karyawan123";
  const role = (arg("role") ?? "asisten") as "asisten" | "dokter" | "admin" | "hrd";
  const name = arg("name");
  const rfid = arg("rfid");
  const phone = arg("phone") ?? "-";
  const joinDate = arg("join") ?? new Date().toISOString().slice(0, 10);

  if (!email) {
    console.error("Wajib: --email=... (contoh --email=budi@sunnysmile.id)");
    process.exit(1);
  }
  if (!["asisten", "dokter", "admin", "hrd"].includes(role)) {
    console.error("Role harus: asisten | dokter | admin | hrd");
    process.exit(1);
  }
  const isKaryawan = role === "asisten";
  if (isKaryawan && (!name || !rfid)) {
    console.error("Karyawan wajib: --name=\"Nama Lengkap\" --rfid=UIDKARTU (min 4 char)");
    process.exit(1);
  }

  const db = getDb();
  if (!db) {
    console.log("[memori] DATABASE_URL kosong — simulasi saja (tidak insert DB):");
    console.log(`  email=${email} role=${role} worker=${name ?? "-"} rfid=${rfid ?? "-"}`);
    console.log("Untuk insert beneran, set DATABASE_URL pooler 6543 dulu, lalu ulangi perintah.");
    console.log("Lalu test login:");
    console.log(`  curl -X POST http://localhost:3000/auth/login -H "content-type: application/json" -d '{"email":"${email}","password":"${password}"}'`);
    return;
  }

  // 1. Worker (hanya karyawan)
  let workerId: string | null = null;
  if (isKaryawan && name && rfid) {
    const normRfid = rfid.toUpperCase();
    const existing = await db.select().from(schema.workers);
    const hit = existing.find((w) => (w.rfidUid ?? "").toUpperCase() === normRfid);
    if (hit) {
      workerId = hit.id;
      console.log(`[db] worker RFID sudah ada: ${hit.name} (${hit.id}) — dipakai ulang`);
    } else {
      const initials = name.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();
      const ins = await db.insert(schema.workers).values({
        name, initials, phone,
        rfidUid: normRfid, joinDate, role: "asisten",
      }).returning();
      workerId = ins[0].id;
      console.log(`[db] worker baru: ${name} (${workerId})`);
    }
  }

  // 2. User
  const exists = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (exists.length > 0) {
    console.log(`[db] user sudah ada: ${email} — lewati (pakai password lama)`);
    return;
  }
  const rows = await db.insert(schema.users).values({
    email,
    passwordHash: await hashPassword(password),
    role,
    workerId,
  }).returning();
  console.log(`[db] user baru OK: ${rows[0].email} role=${rows[0].role} worker_id=${rows[0].workerId ?? "-"}`);
  console.log("Test login:");
  console.log(`  curl -X POST http://localhost:3000/auth/login -H "content-type: application/json" -d '{"email":"${email}","password":"${password}"}'`);
}

main().catch((e) => {
  console.error("[create-user] gagal:", e);
  process.exit(1);
});
