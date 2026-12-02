# Arsitektur Absensi RFID SunnySmile (Klinik Gigi)

Referensi visual & kontrak: `Portal-Kehadiran-Dua-Kolom-Klinik.zip`
→ `demo-klinik.html` (gabungan karyawan+dokter), `portal-karyawan.html`, `portal-dokter.html`,
`kontrak-status-kehadiran.md` (enum resmi), `unzipped-klinik/src/*` (React + mockData + utils).

## 1. Peta layar ZIP → route Next.js (screen-file-first, JANGAN digabung)

| File ZIP | Route prod | Isi |
|---|---|---|
| `demo-klinik.html` | `/login` (pilih peran) | Dua tombol: Dokter/Admin vs Karyawan |
| `portal-karyawan.html` | `/` | Beranda, kehadiran tim, riwayat, izin (TANPA jadwal & TANPA ruangan) |
| `portal-dokter.html` + `AdminOverview.tsx` | `/admin` | Status klinik, KPI 6 kartu, TeamAttendance, JADWAL mingguan, payroll + approve izin + export Excel/PDF |
| `portal-karyawan-kehadiran.html` | arsip | Prototipe awal 2 kolom (disimpan, tidak di-port) |
| `WorkerDashboard.tsx` | `/` | Greeting, Sudah Hadir 07:52, 3 stat cepat, fill system |
| kontrak §5 | semua | `WorkerStatus/AttendanceStatus` sudah enum — frontend tanpa perubahan |

Token beku: `--bg oklch(98% 0.012 295)` (putih bernuansa ungu) `--surface --fg --muted --border --accent oklch(56% 0.12 170)` (hijau), radius 10/16, Plus Jakarta Sans/Inter. Ada di `frontend/app/globals.css`.

## 2. Topologi (1 VPS Jakarta, latency alat→server ±200ms)

```
[ESP32+RC522] —MQTT QoS0 klinik/absen/tap—→ [EMQX/Mosquitto :1883] ─→ [Bun+Hono :3000] ─→ [Supabase Postgres pooler 6543]
      │  HTTPS POST /scan fallback (firewall RS)          │ Redis (cache recent 10s + ratelimit + pub new-tap)
      │  NTP pool.ntp.org                                 └──WS /ws/attendance ─→ [Next.js :3001 → app.sunnysmile.id]
      └──LittleFS /queue.txt (offline queue)              Caddy: api.sunnysmile.id→:3000, app→:3001, TLS auto
```

Kenapa: MQTT 4-12x lebih cepat dari HTTP utk payload kecil (tap cepat); HTTPS fallback saat RS blokir port 1883; WebSocket down untuk enroll/mode tanpa broker tambahan; Bun cold start <10ms; otorisasi di Bun (tanpa RLS/supabase-js frontend); frontend hanya panggil Bun API.

## 3. Kontrak data (satu Zod di packages/shared)

Enum `hadir|izin|libur|absen`; telat & pulang-cepat = menit modifier. `POST /scan {uid, arah, waktu ISO+07:00, device_id} → {nama, status, terlambat_menit, pulang_cepat_menit, waktu_tercatat}`. `GET /schedule/daily?uid=` (alat cuma pegang UID). Config: masuk 07:30, toleransi 08:00, pulang 17:00, tarif 120rb/hari. Contoh: 07:52 tepat; 08:20 telat 20; 16:30 cepat 30.

## 4. Auth ganda

Web Dokter & Karyawan: `POST /auth/login` (email + password, sama untuk kedua peran) → access 15m + refresh 7d (jose) + bcrypt + tabel users/sessions. Demo UTS: dokter `admin@sunnysmile.id / admin123`, karyawan `aisyah@sunnysmile.id / karyawan123` (bintang/cantika/dimas/ella juga ada). Sesi disimpan di localStorage, token JWT dikirim via header Authorization. Device: `X-Device-Id + X-Device-Secret` per request ke tabel devices (bcrypt compare). UTS: `ALLOW_ANON=1, STRICT_DEVICE=0`; prod: balikkan.

## 5. Menjalankan (UTS, tanpa Docker pun bisa)

```powershell
bun install
bun test                                   # kontrak §2, harus 7/7 hijau
bun --hot run backend/src/index.ts         # :3000
bun --cwd frontend dev                     # :3001 → buka http://localhost:3001/login, / dan /admin
```

ESP32: buka `firmware/esp32-absensi` di VSCode+PlatformIO → isi `config.h` (WiFi/MQTT/API) → Upload ke ESP32-DevKit + RC522 (SS=5 RST=22). Test tap: kartu `A1B2C3D4` = Aisyah (masuk 07:52 tepat waktu).

## 6. Prod checklist

Supabase: buat tabel via `backend/src/schema.ts` + `drizzle-kit migrate` pakai DIRECT_URL; runtime pakai DATABASE_URL pooler. Redis & EMQX di VPS yang sama dengan Bun. Caddy isi domain + `docker compose up -d`. Ganti secret di `.env` (jangan pakai dev-*) dan `STRICT_DEVICE=1 ALLOW_ANON=0`.
