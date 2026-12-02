// Store in-memory untuk dev/UTS (tanpa Supabase). Di prod diganti Drizzle + Supabase Postgres pooler.
// Bentuk baris disamakan dengan drizzle schema + Zod shared agar migrasi tinggal ganti adapter.
import type { PresenceStatus } from "@sunnysmile/shared";

export interface WorkerRow {
  id: string;
  name: string;
  initials: string;
  phone: string;
  rfid_uid: string;
  join_date: string;
  role: string;
  status_today: PresenceStatus;
}
export interface AttendanceRow {
  worker_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: PresenceStatus;
  late_minutes: number;
  early_minutes: number;
  device_id?: string;
}

// Seed dari ZIP: WORKERS + ATTENDANCE_RECORDS + CURRENT_DATE=2026-09-09
export const store = {
  today: "2026-09-09",
  workers: [
    { id: "w1", name: "Aisyah Putri", initials: "AP", phone: "0812-3456-7890", rfid_uid: "A1B2C3D4", join_date: "2023-03-01", role: "asisten", status_today: "hadir" },
    { id: "w2", name: "Bintang Raharjo", initials: "BR", phone: "0813-2109-8765", rfid_uid: "E5F60718", join_date: "2022-11-15", role: "asisten", status_today: "izin" },
    { id: "w3", name: "Cantika Dewi", initials: "CD", phone: "0857-6543-2100", rfid_uid: "C3D4E5F6", join_date: "2023-01-10", role: "asisten", status_today: "hadir" },
    { id: "w4", name: "Dimas Kurniawan", initials: "DK", phone: "0878-1122-3344", rfid_uid: "D4E5F607", join_date: "2024-02-20", role: "asisten", status_today: "libur" },
    { id: "w5", name: "Ella Safitri", initials: "ES", phone: "0819-9988-7766", rfid_uid: "F60718A9", join_date: "2023-07-05", role: "asisten", status_today: "hadir" },
  ] as WorkerRow[],
  attendance: [
    { worker_id: "w1", date: "2026-09-09", check_in: "07:52", check_out: null, status: "hadir", late_minutes: 0, early_minutes: 0, device_id: "pintu-utama" },
    { worker_id: "w1", date: "2026-09-08", check_in: "07:48", check_out: "17:05", status: "hadir", late_minutes: 0, early_minutes: 0 },
    { worker_id: "w1", date: "2026-09-07", check_in: null, check_out: null, status: "libur", late_minutes: 0, early_minutes: 0 },
    { worker_id: "w1", date: "2026-09-03", check_in: null, check_out: null, status: "izin", late_minutes: 0, early_minutes: 0 },
  ] as AttendanceRow[],
  leaves: [
    { id: "r1", worker_id: "w2", worker_name: "Bintang Raharjo", type: "darurat", date: "2026-09-09", reason: "Demam tinggi", status: "disetujui", submitted_at: "2026-09-09 06:15" },
    { id: "r2", worker_id: "w4", worker_name: "Dimas Kurniawan", type: "terencana", date: "2026-09-11", reason: "Acara keluarga", status: "pending", submitted_at: "2026-09-07 14:30" },
    { id: "r3", worker_id: "w5", worker_name: "Ella Safitri", type: "terencana", date: "2026-09-15", reason: "Kontrol kesehatan", status: "pending", submitted_at: "2026-09-08 09:00" },
  ],
  devices: [{ device_id: "pintu-utama", location: "Pintu Utama Klinik", secret: "sunnysmile-dev-001", mode: "absen" }],
};

export interface DemoUser {
  id: string;
  email: string;
  password: string;
  role: "dokter" | "karyawan";
  worker_id?: string;
}

// Akun demo login web (UTS, plaintext). Prod: tabel users + bcrypt.
export const demoUsers: DemoUser[] = [
  { id: "u-admin", email: "admin@sunnysmile.id", password: "admin123", role: "dokter" },
  { id: "u-w1", email: "aisyah@sunnysmile.id", password: "karyawan123", role: "karyawan", worker_id: "w1" },
  { id: "u-w2", email: "bintang@sunnysmile.id", password: "karyawan123", role: "karyawan", worker_id: "w2" },
  { id: "u-w3", email: "cantika@sunnysmile.id", password: "karyawan123", role: "karyawan", worker_id: "w3" },
  { id: "u-w4", email: "dimas@sunnysmile.id", password: "karyawan123", role: "karyawan", worker_id: "w4" },
  { id: "u-w5", email: "ella@sunnysmile.id", password: "karyawan123", role: "karyawan", worker_id: "w5" },
];

export function findDemoUser(email: string) {
  return demoUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function findWorkerByUid(uid: string) {
  const norm = uid.replace(/:/g, "").toUpperCase();
  return store.workers.find((w) => w.rfid_uid.toUpperCase() === norm);
}
