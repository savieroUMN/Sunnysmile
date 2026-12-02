# SunnySmile Absensi RFID — Klinik Gigi

Monorepo sesuai **List Tech Stack Final**: ESP32 (PlatformIO + MFRC522 + ArduinoJson + PubSubClient + NTP + LittleFS) →
MQTT QoS0 + HTTPS fallback + WS down → Bun 1.2 + Hono 4 + Zod shared → Drizzle + Supabase Postgres (pooler) →
Redis/Valkey → EMQX/Mosquitto → Next.js 16 + Tailwind 4 + TanStack Query + Recharts + RHF → xlsx + jspdf-autotable →
VPS + Docker Compose + Caddy → CI Biome + bun test.

Referensi desain: `../Portal-Kehadiran-Dua-Kolom-Klinik.zip` (jangan dihapus). Baca `docs/ARSITEKTUR.md` dulu.

```
sunnysmile-absensi/
  frontend/          Next.js: /login (pilih peran) / (karyawan) /admin (dokter)
  backend/           Bun+Hono: /scan /schedule /workers /leaves /payroll /ws/attendance + MQTT bridge
  firmware/esp32-absensi/  PlatformIO ESP32 RFID
  packages/shared/   Zod + utils kontrak-status-kehadiran v1
  docker-compose.yml Caddyfile infra/mosquitto.conf .github/workflows/ci.yml
```

Quickstart: `bun install; bun test; bun --hot run backend/src/index.ts` + `bun --cwd frontend dev`.
Demo login (sama-sama email + password): dokter `admin@sunnysmile.id / admin123`, karyawan `aisyah@sunnysmile.id / karyawan123` (bintang, cantika, dimas, ella juga bisa). Kartu demo: `A1B2C3D4` (Aisyah).
