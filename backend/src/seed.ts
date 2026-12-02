import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { hashPassword } from "./auth";
import * as schema from "./schema";

// Seed data REAL awal ke Supabase (jalankan sekali setelah migrate).
//   DIRECT_URL="postgresql://postgres:[pw]@db.xxx.supabase.co:5432/postgres" bun run src/seed.ts
//
// Isi = 5 karyawan asli + 1 device + contoh attendance + 3 leaves + 6 users.
// Password di-hash bcrypt, device secret di-hash bcrypt (bukan plaintext).

for (const p of ["../.env", ".env"]) {
  try {
    process.loadEnvFile(p);
    break;
  } catch {}
}

const DIRECT_URL = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!DIRECT_URL) {
  console.error(
    "Set DIRECT_URL dulu (koneksi direct 5432 Supabase). Lihat .env.example",
  );
  process.exit(1);
}

const sql = postgres(DIRECT_URL, { max: 1 });
const db = drizzle(sql);

const WORKERS = [
  {
    name: "Aisyah Putri",
    phone: "0812-3456-7890",
    rfidUid: "A1B2C3D4",
    joinDate: "2023-03-01",
    role: "asisten" as const,
  },
  {
    name: "Bintang Raharjo",
    phone: "0813-2109-8765",
    rfidUid: "E5F60718",
    joinDate: "2022-11-15",
    role: "asisten" as const,
  },
  {
    name: "Cantika Dewi",
    phone: "0857-6543-2100",
    rfidUid: "C3D4E5F6",
    joinDate: "2023-01-10",
    role: "asisten" as const,
  },
  {
    name: "Dimas Kurniawan",
    phone: "0878-1122-3344",
    rfidUid: "D4E5F607",
    joinDate: "2024-02-20",
    role: "asisten" as const,
  },
  {
    name: "Ella Safitri",
    phone: "0819-9988-7766",
    rfidUid: "F60718A9",
    joinDate: "2023-07-05",
    role: "asisten" as const,
  },
  {
    name: "Juliet Cahyadewi",
    phone: "081313131313",
    rfidUid: "AAAAAAAA",
    joinDate: "2026-11-10",
    role: "asisten" as const
  }
];

const initialsOf = (name: string) =>
  name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

async function main() {
  console.log("[seed] mulai…");

  // 1. Workers (upsert by rfid_uid — aman dijalankan ulang)
  const workerIds: Record<string, string> = {};
  for (const w of WORKERS) {
    const existing = await db.select().from(schema.workers);
    const hit = existing.find((r) => (r.rfidUid ?? "") === w.rfidUid);
    if (hit) {
      workerIds[w.name] = hit.id;
      console.log(`[seed] worker ada: ${w.name} (${hit.id})`);
      continue;
    }
    const ins = await db
      .insert(schema.workers)
      .values({
        name: w.name,
        initials: initialsOf(w.name),
        phone: w.phone,
        rfidUid: w.rfidUid,
        joinDate: w.joinDate,
        role: w.role,
      })
      .returning();
    workerIds[w.name] = ins[0].id;
    console.log(`[seed] worker baru: ${w.name} (${ins[0].id})`);
  }

  // 2. Device pintu-utama
  const devices = await db.select().from(schema.devices);
  if (!devices.find((d) => d.deviceId === "pintu-utama")) {
    const secret = process.env.SEED_DEVICE_SECRET ?? "sunnysmile-dev-001";
    await db.insert(schema.devices).values({
      deviceId: "pintu-utama",
      location: "Pintu Utama Klinik",
      deviceSecretHash: await hashPassword(secret),
      mode: "absen",
    });
    console.log("[seed] device pintu-utama dibuat");
  } else {
    console.log("[seed] device pintu-utama sudah ada");
  }

  // 3. Attendance contoh (tanggal hari ini WIB + kemarin)
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  for(const w of WORKERS){
    const all = await db.select().from(schema.attendance);
    if (!all.find((a) => a.workerId === workerIds[w.name] && a.date === today)) {
      await db.insert(schema.attendance).values({
        workerId: workerIds[w.name],
        date: today,
        checkIn: "07:52",
        checkOut: null,
        status: "hadir",
        lateMinutes: 0,
        earlyMinutes: 0,
        deviceId: "pintu-utama",
      });
      console.log(`[seed] attendance hari ini (${today}) untuk (${w.name}) dengan ID (${workerIds[w.name]}) `);
    }
  }

  // 4. Leaves contoh
  const leaves = await db.select().from(schema.leaveRequests);
  const seedLeaves = [
    {
      worker: "Bintang Raharjo",
      type: "darurat",
      date: today,
      reason: "Demam tinggi",
      status: "disetujui" as const,
    },
    {
      worker: "Dimas Kurniawan",
      type: "terencana",
      date: today,
      reason: "Acara keluarga",
      status: "pending" as const,
    },
    {
      worker: "Ella Safitri",
      type: "terencana",
      date: today,
      reason: "Kontrol kesehatan",
      status: "pending" as const,
    },
  ];
  for (const l of seedLeaves) {
    const wid = workerIds[l.worker];
    if (!wid) continue;
    if (
      leaves.find(
        (x) => x.workerId === wid && x.date === l.date && x.reason === l.reason,
      )
    )
      continue;
    await db
      .insert(schema.leaveRequests)
      .values({
        workerId: wid,
        type: l.type,
        date: l.date,
        reason: l.reason,
        status: l.status,
      });
    console.log(`[seed] leave: ${l.worker} — ${l.reason}`);
  }

  // 5. Users (dokter + 5 karyawan, bcrypt)
  const users = await db.select().from(schema.users);
  const seedUsers = [
    {
      email: "admin@sunnysmile.id",
      password: "admin123",
      role: "dokter" as const,
      worker: null as string | null,
    },
    {
      email: "aisyah@sunnysmile.id",
      password: "karyawan123",
      role: "asisten" as const,
      worker: "Aisyah Putri",
    },
    {
      email: "bintang@sunnysmile.id",
      password: "karyawan123",
      role: "asisten" as const,
      worker: "Bintang Raharjo",
    },
    {
      email: "cantika@sunnysmile.id",
      password: "karyawan123",
      role: "asisten" as const,
      worker: "Cantika Dewi",
    },
    {
      email: "dimas@sunnysmile.id",
      password: "karyawan123",
      role: "asisten" as const,
      worker: "Dimas Kurniawan",
    },
    {
      email: "ella@sunnysmile.id",
      password: "karyawan123",
      role: "asisten" as const,
      worker: "Ella Safitri",
    },
  ];
  for (const u of seedUsers) {
    if (users.find((x) => x.email === u.email)) {
      console.log(`[seed] user ada: ${u.email}`);
      continue;
    }
    // role enum DB hanya asisten|dokter|admin|hrd → dokter disimpan sebagai dokter
    const dbRole = u.role === "dokter" ? "dokter" : "asisten";
    await db.insert(schema.users).values({
      email: u.email,
      passwordHash: await hashPassword(u.password),
      role: dbRole as "asisten" | "dokter" | "admin" | "hrd",
      workerId: u.worker ? (workerIds[u.worker] ?? null) : null,
    });
    console.log(`[seed] user baru: ${u.email}`);
  }

  console.log(
    "[seed] selesai ✓ — cek Table Editor Supabase: workers, attendance, leave_requests, devices, users",
  );
  await sql.end();
}

main().catch(async (e) => {
  console.error("[seed] gagal:", e);
  await sql.end();
  process.exit(1);
});
