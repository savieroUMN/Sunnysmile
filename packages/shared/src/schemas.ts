import { z } from "zod";

// ── Kontrak Status Kehadiran v1 (dari kontrak-status-kehadiran.md di ZIP) ──
// hadir | izin | libur | absen. Terlambat & pulang-cepat = modifier menit, BUKAN status.
export const PresenceStatus = z.enum(["hadir", "izin", "libur", "absen"]);
export type PresenceStatus = z.infer<typeof PresenceStatus>;

export const ArahScan = z.enum(["masuk", "pulang"]);
export type ArahScan = z.infer<typeof ArahScan>;

// POST /scan — dikirim ESP32 (MQTT payload maupun HTTPS fallback sama persis)
export const ScanRequest = z.object({
  uid: z.string().min(4).max(32).describe("UID kartu RFID heksadesimal"),
  arah: ArahScan,
  waktu: z.string().datetime({ offset: true }).describe("ISO 2026-09-09T08:20:00+07:00, jam NTP ESP32"),
  device_id: z.string().min(1).max(64).describe("mis. pintu-utama"),
});
export type ScanRequest = z.infer<typeof ScanRequest>;

// Response POST /scan
export const ScanResponse = z.object({
  nama: z.string(),
  status: PresenceStatus,
  terlambat_menit: z.number().int().min(0),
  pulang_cepat_menit: z.number().int().min(0),
  waktu_tercatat: z.string(),
});
export type ScanResponse = z.infer<typeof ScanResponse>;

// PUT /schedule/{sched_id}
export const ScheduleUpdate = z.object({
  status: PresenceStatus,
  check_in: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  check_out: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  late_minutes: z.number().int().min(0),
  early_minutes: z.number().int().min(0),
});
export type ScheduleUpdate = z.infer<typeof ScheduleUpdate>;

// GET /schedule/daily?uid= — alat hanya pegang UID, bukan sched_id
export const DailyScheduleQuery = z.object({ uid: z.string().min(1) });
export type DailyScheduleQuery = z.infer<typeof DailyScheduleQuery>;

export const Worker = z.object({
  id: z.string(),
  name: z.string().min(2),
  initials: z.string().max(4),
  phone: z.string(),
  rfid_uid: z.string().min(4).max(32),
  status: PresenceStatus.default("hadir"),
  join_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  role: z.enum(["asisten", "dokter", "admin", "hrd"]).default("asisten"),
});
export type Worker = z.infer<typeof Worker>;

export const AttendanceRecord = z.object({
  worker_id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("ISO, bukan '23 Sept 2026'"),
  check_in: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  check_out: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  status: PresenceStatus,
  late_minutes: z.number().int().min(0).default(0),
  early_minutes: z.number().int().min(0).default(0),
  device_id: z.string().optional(),
});
export type AttendanceRecord = z.infer<typeof AttendanceRecord>;

export const LeaveRequest = z.object({
  id: z.string(),
  worker_id: z.string(),
  worker_name: z.string(),
  type: z.enum(["terencana", "darurat"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3),
  status: z.enum(["pending", "disetujui", "ditolak"]).default("pending"),
  submitted_at: z.string(),
});
export type LeaveRequest = z.infer<typeof LeaveRequest>;

export const Device = z.object({
  device_id: z.string(),
  location: z.string().describe("mis. pintu-utama, ruangan-a"),
  device_secret_hash: z.string(),
  mode: z.enum(["absen", "enroll"]).default("absen"),
  last_seen: z.string().nullable(),
});
export type Device = z.infer<typeof Device>;

// Auth web: Admin/HRD
export const LoginRequest = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

// Perintah down ke alat via WebSocket (tanpa broker tambahan)
export const DeviceCommand = z.object({
  cmd: z.enum(["enroll", "mode_absen", "mode_enroll", "beep", "reboot"]),
  payload: z.record(z.string(), z.string()).optional(),
});
export type DeviceCommand = z.infer<typeof DeviceCommand>;
