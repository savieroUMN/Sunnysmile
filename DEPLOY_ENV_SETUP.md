# SunnySmile - Setup .env dan Komponen (Vercel + Fly.io/Railway)

## Arsitektur yang direkomendasikan
- **Frontend (Next.js)**: Vercel
- **Backend (Bun + Hono, Docker)**: Fly.io atau Railway Docker (long-running)
- **Database**: Supabase Postgres
- **Redis**: Upstash / Railway Redis / provider Redis managed
- **MQTT Broker**: Mosquitto/EMQX di VPS/Fly VM/managed MQTT (harus persistent)

> Backend **jangan** di Vercel/Netlify karena proyek ini butuh MQTT bridge persisten, WebSocket `/ws/attendance`, dan proses Bun long-running.

## 1) Ambil komponen/env dari mana

| Komponen | Dibutuhkan untuk | Ambil dari mana | Env/Config yang dipakai |
|---|---|---|---|
| Supabase Project | Database Postgres | Supabase Dashboard > Project Settings > Database / Connect | `DATABASE_URL`, `DIRECT_URL` |
| Supabase Pooler (6543) | Runtime backend | Supabase Connect: Transaction pooler | `DATABASE_URL=...pooler.supabase.com:6543/postgres?pgbouncer=true` |
| Supabase Direct (5432) | Drizzle migrate/seed | Supabase Connect: Direct/Session connection | `DIRECT_URL=...:5432/postgres` |
| Vercel Project | Hosting frontend Next.js | Vercel Dashboard > Project > Settings > Environment Variables | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` |
| Fly.io / Railway | Hosting backend Docker | Fly.io Dashboard/CLI atau Railway Project > Variables | Semua env backend |
| Redis managed | Cache/pubsub/rate-limit (opsional tapi disarankan) | Upstash / Railway Redis / Redis Cloud | `REDIS_URL` |
| MQTT broker persistent | Terima tap RFID `klinik/absen/tap` | VPS + Mosquitto/EMQX, atau managed MQTT | `MQTT_URL` |
| Domain/DNS | URL publik API/Web | Cloudflare/Registrar DNS | `api.<domain>`, `app.<domain>` |
| JWT secret | Signing access/refresh token | Generate sendiri (random 32+ chars) | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` |
| Device secret seed | Seed device awal | Tentukan sendiri / dari perangkat | `SEED_DEVICE_SECRET` |

## 2) File contoh env yang sudah disiapkan
- Root/backend template: `.env.production.example`
- Frontend template: `frontend/.env.production.example`

Salin nilainya ke:
- **Fly.io/Railway backend service variables**: isi semua env backend.
- **Vercel frontend environment variables**: isi `NEXT_PUBLIC_*`.
- **Lokal (opsional)**: salin ke `.env` / `frontend/.env.local` untuk testing.

## 3) Env backend (Fly.io/Railway)

```env
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[DB_PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:[DB_PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres"
REDIS_URL="rediss://default:<password>@<host>:6379"
MQTT_URL="mqtt://<user>:<password>@<host>:1883"
PORT=3000
ALLOW_ANON=0
STRICT_DEVICE=1
JWT_ACCESS_SECRET="<random-32+chars>"
JWT_REFRESH_SECRET="<random-32+chars>"
SEED_DEVICE_SECRET="<device-secret>"
CORS_ORIGINS="https://<your-vercel-app>.vercel.app,https://app.sunnysmile.id"
PUBLIC_API_URL="https://api.sunnysmile.id"
```

### Catatan penting backend
- `DATABASE_URL` harus **pooler 6543** + `?pgbouncer=true` (runtime).
- `DIRECT_URL` harus **direct 5432** (migrasi/seed Drizzle).
- `CORS_ORIGINS` harus berisi domain frontend Vercel (produksi + preview jika dipakai).
- `ALLOW_ANON=0` dan `STRICT_DEVICE=1` untuk produksi.
- Mulai dengan **1 instance backend** dulu karena ada state in-memory (WS clients/rate-limit/cache).

## 4) Env frontend (Vercel)

```env
NEXT_PUBLIC_API_URL="https://api.sunnysmile.id"
NEXT_PUBLIC_WS_URL="wss://api.sunnysmile.id/ws/attendance"
```

Ambil dari:
- `NEXT_PUBLIC_API_URL`: domain publik backend Fly.io/Railway/custom domain.
- `NEXT_PUBLIC_WS_URL`: domain backend yang sama, protokol `wss://`, path `/ws/attendance`.

## 5) Langkah setup cepat

1. **Supabase**: buat project > ambil `DATABASE_URL` (6543) & `DIRECT_URL` (5432).
2. **Redis**: buat instance Upstash/Railway Redis > ambil `REDIS_URL`.
3. **MQTT**: siapkan Mosquitto/EMQX persistent > ambil `MQTT_URL`.
4. **Backend**: deploy `backend/` Docker ke Fly.io/Railway > isi env backend.
5. **Migrasi DB**: jalankan `bun run db:migrate` dan `bun run db:seed` dengan env produksi/Supabase.
6. **Frontend**: deploy `frontend/` ke Vercel > isi `NEXT_PUBLIC_API_URL` dan `NEXT_PUBLIC_WS_URL`.
7. **CORS**: pastikan domain Vercel masuk `CORS_ORIGINS` di backend.
8. **Verifikasi**: `/health` = `db=supabase`, login berhasil, scan MQTT masuk, WS `new-tap` tampil di dashboard.

## 6) Generate secret (PowerShell)

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Jalankan dua kali untuk `JWT_ACCESS_SECRET` dan `JWT_REFRESH_SECRET`.
