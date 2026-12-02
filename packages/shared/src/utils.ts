// Logika bisnis murni — dipakai Bun API DAN Next.js (import dari @sunnysmile/shared).
// Disalin dari kontrak-status-kehadiran.md + utils/index.ts di ZIP referensi.

export const KLINIK_CONFIG = {
  jam_masuk: "07:30",
  batas_toleransi: "08:00",
  jam_pulang: "17:00",
  tarif_harian: 120_000,
} as const;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** late_minutes = max(0, scan_masuk − batas_toleransi). Contoh: 08:20 → 20. */
export function hitungTerlambat(scanMasukHHMM: string, batas = KLINIK_CONFIG.batas_toleransi): number {
  return Math.max(0, toMinutes(scanMasukHHMM) - toMinutes(batas));
}

/** early_minutes = max(0, jam_pulang − scan_pulang). Contoh: 16:30 → 30. */
export function hitungPulangCepat(scanPulangHHMM: string, jamPulang = KLINIK_CONFIG.jam_pulang): number {
  return Math.max(0, toMinutes(jamPulang) - toMinutes(scanPulangHHMM));
}

function toMinutesSafe(iso: string): string {
  // Ambil jam lokal pengirim dari string ISO ("2026-09-09T08:20:00+07:00" → "08:20").
  // Jangan pakai new Date().getHours() karena ikut timezone mesin server/CI.
  const m = iso.match(/T(\d{2}):(\d{2})/);
  if (m) return `${m[1]}:${m[2]}`;
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** Nilai satu tap masuk. Server yang menilai, alat hanya kirim UID+waktu (kontrak §4). */
export function nilaiScanMasuk(waktuISO: string): { status: "hadir"; late_minutes: number } {
  return { status: "hadir", late_minutes: hitungTerlambat(toMinutesSafe(waktuISO)) };
}

export function nilaiScanPulang(waktuISO: string): { early_minutes: number } {
  return { early_minutes: hitungPulangCepat(toMinutesSafe(waktuISO)) };
}

/** Status absen/libur/izin ditentukan saat BACA (query), bukan saat scan (kontrak §2). */
export function tentukanStatusBaca(opts: {
  terjadwal: boolean;
  adaScan: boolean;
  izinDisetujui: boolean;
}): "hadir" | "izin" | "libur" | "absen" {
  if (opts.adaScan) return "hadir";
  if (opts.izinDisetujui) return "izin";
  if (!opts.terjadwal) return "libur";
  return "absen";
}

// ── Helper warisan ZIP (mockData/utils) — dipertahankan agar UI tidak berubah ──
export function fmtIDR(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function fmtDateID(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Date(iso).toLocaleDateString("id-ID", opts ?? { day: "numeric", month: "long", year: "numeric" });
}

export function grossPay(hariHadir: number, tarif = KLINIK_CONFIG.tarif_harian): number {
  return hariHadir * tarif;
}

/** % hari kerja (s.d. hari ini) dengan minimal 1 asisten hadir. */
export function coverageRate(hari: { date: string; workerIds: string[] }[], todayISO: string): number {
  const days = hari.filter((d) => d.date <= todayISO);
  if (days.length === 0) return 100;
  const covered = days.filter((d) => d.workerIds.length >= 1).length;
  return Math.round((covered / days.length) * 100);
}
