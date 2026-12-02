# Deploy SunnySmile: Vercel + Railway + Supabase (HTTPS only)

## Status kesiapan kode
- [x] Backend Bun+Hono + WS `/ws/attendance` (`backend/src/index.ts`)
- [x] Docker backend (`backend/Dockerfile`)
- [x] Supabase terhubung, migrate & seed berhasil (`db=supabase`)
- [x] CORS baca env `CORS_ORIGINS` (`backend/src/index.ts`)
- [x] Template env: `.env.production.example`, `frontend/.env.production.example`
- [ ] Repo GitHub (belum git repo) - dibutuhkan untuk import Vercel/Railway
- [ ] Akun/login Vercel & Railway

> Saya **tidak bisa login langsung** ke akun Vercel/Railway kamu dari environment ini (CLI `vercel`/`railway` belum terpasang dan tidak ada token/auth). Yang bisa saya lakukan: menyiapkan config/file; kamu perlu connect akun dan import project.

## Komponen yang dibutuhkan

| Komponen | Wajib | Fungsi | Sumber/Env |
|---|---:|---|---|
| Supabase Postgres | Ya | Database | `DATABASE_URL` (pooler 6543), `DIRECT_URL` (direct 5432) |
| GitHub repo | Ya | Sumber deploy Vercel/Railway | Push repo ini (jangan commit `.env`) |
| Railway account | Ya | Host backend Docker long-running | Deploy `backend/Dockerfile` |
| Vercel account | Ya | Host frontend Next.js | Deploy folder `frontend/` |
| Domain publik backend | Ya | Dipakai frontend & ESP32 | Railway generate domain / custom domain |
| Domain publik frontend | Ya | Akses web & CORS | Vercel domain |
| Redis | Tidak (skip dulu) | Cache/pubsub/rate-limit multi-instance | `REDIS_URL=""` untuk 1 instance |
| MQTT broker | Tidak (HTTPS dulu) | Tap RFID via MQTT | `MQTT_URL=""`, pakai `POST /scan` |
| ESP32 device secret | Saat uji alat | Auth device ke `/scan` | `X-Device-Id`, `X-Device-Secret`, `SEED_DEVICE_SECRET` |

## 1) Publish repo ke GitHub
Dari root `sunnysmile-absensi`:

```powershell
git init
git add .
git commit -m "Initial deploy prep"
# buat repo baru di GitHub, lalu:
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
```

Pastikan `.env` **tidak ikut** (sudah ada di `.gitignore`).

## 2) Deploy Backend ke Railway
1. Login https://railway.app > **New Project** > **Deploy from GitHub Repo** > pilih repo.
2. Setelah service dibuat, buka **Settings**:
   - **Builder**: Dockerfile
   - **Dockerfile Path**: `backend/Dockerfile`
   - **Watch Paths** / Root: repo root (default)
3. Buka **Variables**, isi:

```env
DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres.<PROJECT_REF>:<DB_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
REDIS_URL=
MQTT_URL=
PORT=3000
ALLOW_ANON=0
STRICT_DEVICE=1
JWT_ACCESS_SECRET=<random-32+chars>
JWT_REFRESH_SECRET=<random-32+chars>
SEED_DEVICE_SECRET=<device-secret>
CORS_ORIGINS=https://<your-vercel-domain>.vercel.app
```

4. Buka **Settings > Networking > Generate Domain**. Catat URL, mis. `https://sunnysmile-api.up.railway.app`.
5. Cek:
   - `GET https://<railway-domain>/health` => `{"ok":true,"db":"supabase",...}`
   - `POST /auth/login` dengan akun seed.

## 3) Deploy Frontend ke Vercel
1. Login https://vercel.com > **Add New Project** > import repo GitHub yang sama.
2. Konfigurasi project:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Next.js
   - Aktifkan **Include files outside the root directory in the Build Step** (penting untuk monorepo `packages/shared`)
   - Install Command: `bun install` (jalankan dari repo root jika diminta; atau override di dashboard)
   - Build Command: `bun run build`
   - Output: default Next.js
3. Jika build monorepo gagal saat Root Directory=`frontend`, alternatif:
   - **Root Directory**: kosong/repo root
   - **Install Command**: `bun install`
   - **Build Command**: `bun --cwd frontend build`
   - **Output Directory**: `frontend/.next`
4. **Environment Variables**:

```env
NEXT_PUBLIC_API_URL=https://<railway-domain>
NEXT_PUBLIC_WS_URL=wss://<railway-domain>/ws/attendance
```

5. Deploy. Catat domain Vercel, mis. `https://sunnysmile.vercel.app`.

## 4) Hubungkan CORS (wajib)
Setelah dapat domain Vercel, update Railway variable:

```env
CORS_ORIGINS=https://<your-vercel-domain>.vercel.app
```

Jika pakai custom domain, tambahkan juga: `CORS_ORIGINS=https://app.domain.com,https://<vercel>.vercel.app`. Redeploy backend Railway.

## 5) Verifikasi end-to-end
- [ ] `GET https://<railway>/health` => `db:supabase`
- [ ] Login di `https://<vercel>/login` berhasil
- [ ] Data workers/attendance tampil
- [ ] Test scan HTTP:

```powershell
Invoke-RestMethod -Method Post https://<railway>/scan -ContentType "application/json" -Headers @{"x-device-id"="pintu-utama";"x-device-secret"="<secret>"} -Body '{"uid":"A1B2C3D4","arah":"masuk","waktu":"2026-12-02T07:00:00+07:00","device_id":"pintu-utama"}'
```

- [ ] Dashboard menerima update realtime (WebSocket).

## 6) ESP32 (HTTPS mode)
Di `firmware/esp32-absensi/src/config.h`:
- `API_URL="https://<railway-domain>/scan"`
- `DEVICE_ID` dan `DEVICE_SECRET` sesuai data device di Supabase.
- `MQTT_HOST` boleh dibiarkan/tidak dipakai; firmware akan fallback HTTPS jika MQTT tidak terkoneksi.

## Catatan penting
- **1 instance Railway** dulu (rate-limit/ws/cache sebagian in-memory).
- `MQTT_URL` kosong = aman untuk UAS/HTTPS-only.
- Jangan commit `.env`. Pakai Railway/Vercel Environment Variables.
- Setelah deploy, ganti JWT secret dev menjadi random kuat.
