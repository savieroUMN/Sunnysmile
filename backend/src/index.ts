import { Hono } from "hono";
import { cors } from "hono/cors";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import {
  ScanRequest,
  LoginRequest,
  ScheduleUpdate,
  nilaiScanMasuk,
  nilaiScanPulang,
  coverageRate,
  KLINIK_CONFIG,
} from "@sunnysmile/shared";
import { signAccess, signRefresh, verifyAccess, verifyDeviceSecret } from "./auth";
import { getDb } from "./db";
import * as repo from "./repo";

// ── Pub/sub dalam proses (di prod: Redis publish new-tap → semua instance Bun) ──
type WSSocket = { send: (d: string) => void; close?: () => void };
const wsClients = new Set<WSSocket>();
export function broadcastTap(payload: unknown) {
  const msg = JSON.stringify({ type: "new-tap", data: payload });
  for (const c of wsClients) {
    try {
      c.send(msg);
    } catch {
      wsClients.delete(c);
    }
  }
  // best-effort Redis publish (abaikan bila Redis mati di laptop UTS)
  redisPublish("new-tap", msg).catch(() => {});
}

async function redisPublish(_ch: string, _msg: string) {
  const url = process.env.REDIS_URL;
  if (!url) return;
  try {
    const { default: IORedis } = await import("ioredis");
    const r = new IORedis(url, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await r.connect().catch(() => {});
    await r.publish(_ch, _msg).catch(() => {});
    r.disconnect();
  } catch {
    /* dev tanpa redis tetap jalan */
  }
}

// ── Rate limit sliding window per device_ip (murni memori utk UTS; prod pindah ke Redis) ──
const hits = new Map<string, number[]>();
function rateLimit(key: string, max = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length <= max;
}

// Cache attendance:recent 10 detik
let recentCache: { at: number; data: unknown } | null = null;

const app = new Hono();

// ── Zod CRUD ──
const WorkerCreate = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
  rfid_uid: z.string().min(4).max(32),
  join_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  role: z.enum(["asisten", "dokter", "admin", "hrd"]).optional(),
});
const WorkerUpdate = WorkerCreate.partial();

const EmployeeAccountCreate = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().max(32).optional(),
  role: z.enum(["asisten", "dokter", "admin", "hrd"]),
  password: z.string().trim().min(8).max(72).optional(),
  rfid_uid: z.string().trim().min(4).max(32).optional(),
});

const LeaveCreate = z.object({
  worker_id: z.string().min(1),
  type: z.enum(["terencana", "darurat"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3),
});

const DeviceCreate = z.object({
  device_id: z.string().min(1).max(64),
  location: z.string().min(2),
  secret: z.string().min(6),
  mode: z.enum(["absen", "enroll"]).optional(),
});

// Global: CORS + JWT admin (kecuali /health, /auth, /scan, /ws)
const corsOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:3001,https://app.sunnysmile.id")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use("*", cors({ origin: corsOrigins, credentials: true }));

app.get("/health", (c) => c.json({ ok: true, service: "sunnysmile-api", time: new Date().toISOString(), db: getDb() ? "supabase" : "memory" }));
app.get("/", (c) =>
  c.json({
    ok: true,
    service: "sunnysmile-api",
    message: "API berjalan. Buka /health untuk cek, atau pakai frontend di http://localhost:3001",
    db: getDb() ? "supabase" : "memory",
    endpoints: ["/health", "/config", "/workers", "/attendance/recent", "/leaves", "/devices", "/payroll/summary", "/schedule/daily?uid=", "POST /scan", "POST /auth/login", "WS /ws/attendance"],
  }),
);
app.notFound((c) => c.json({ error: "Not found", path: c.req.path, hint: "Coba GET /health atau GET /workers" }, 404));
app.get("/config", (c) =>
  c.json({ jam_masuk: KLINIK_CONFIG.jam_masuk, batas_toleransi: KLINIK_CONFIG.batas_toleransi, jam_pulang: KLINIK_CONFIG.jam_pulang, tarif_harian: KLINIK_CONFIG.tarif_harian }),
);

// ── Auth web Dokter & Karyawan (custom JWT jose + bcrypt, tabel users/sessions di prod) ──
app.post("/auth/login", zValidator("json", LoginRequest), async (c) => {
  const { email, password } = c.req.valid("json");
  // DB-first (Supabase tabel users, bcrypt). Fallback demo UTS bila DATABASE_URL kosong:
  //   dokter:   admin@sunnysmile.id / admin123
  //   karyawan: aisyah@sunnysmile.id / karyawan123 (dst: bintang, cantika, dimas, ella)
  let user: Awaited<ReturnType<typeof repo.verifyUserPassword>>;
  try {
    user = await repo.verifyUserPassword(email.trim().toLowerCase(), password);
  } catch (e) {
    console.error("[auth] gagal akses database saat login:", e);
    return c.json(
      { error: "Database belum tersedia. Perbaiki DATABASE_URL atau kosongkan untuk mode demo UTS." },
      503,
    );
  }
  if (!user) {
    return c.json({ error: "Email atau password salah" }, 401);
  }
  const access = await signAccess({ sub: user.id, role: user.role, email: user.email });
  const refresh = await signRefresh({ sub: user.id });
  return c.json({
    access_token: access,
    refresh_token: refresh,
    user: { email: user.email, role: user.role, worker_id: user.worker_id ?? null, name: user.name ?? null },
  });
});

// Middleware JWT untuk proteksi route (kecuali whitelist)
async function requireAdmin(c: any, next: any) {
  // Whitelist: publik / untuk IoT / health / websocket
  if (
    c.req.path === "/" ||
    c.req.path.startsWith("/auth") ||
    c.req.path.startsWith("/scan") ||
    c.req.path.startsWith("/health") ||
    c.req.path.startsWith("/config") ||
    c.req.path.startsWith("/schedule/daily") ||
    c.req.path.startsWith("/ws")
  ) {
    return next();
  }
  const h = c.req.header("authorization") ?? "";
  // Untuk assignment/demo: bisa set ALLOW_ANON=1 untuk bypass (TIDAK DISARANKAN)
  // Default: WAJIB pakai Authorization: Bearer <access_token>
  if (!h) {
    if (process.env.ALLOW_ANON === "1") {
      return next();
    }
    return c.json({ error: "Unauthorized" }, 401);
  }
  try {
    await verifyAccess(h.replace("Bearer ", ""));
    return next();
  } catch {
    return c.json({ error: "Unauthorized" }, 401);
  }
}
app.use("*", requireAdmin);

// ── POST /scan — dipakai ESP32 HTTPS fallback DAN MQTT bridge (payload SAMA) ──
app.post("/scan", zValidator("json", ScanRequest), async (c) => {
  const body = c.req.valid("json");
  const ip = c.req.header("x-forwarded-for") ?? "local";
  const deviceId = c.req.header("x-device-id") ?? body.device_id;
  const secret = c.req.header("x-device-secret") ?? "";

  if (!rateLimit(`ratelimit:${deviceId}:${ip}`)) return c.json({ error: "Rate limited" }, 429);

  // Verifikasi device (DB: bcrypt compare ke tabel devices; memori: cocok string)
  const dev = await repo.getDevice(deviceId);
  if (!dev) return c.json({ error: "Unknown device" }, 401);
  if (process.env.STRICT_DEVICE === "1") {
    const ok = dev.secretHash.length > 20
      ? await verifyDeviceSecret(secret, dev.secretHash).catch(() => false)
      : secret === dev.secretHash;
    if (!ok) return c.json({ error: "Bad device secret" }, 401);
  }

  const worker = await repo.getWorkerByUid(body.uid);
  if (!worker) return c.json({ error: "Kartu tidak terdaftar. Gunakan mode enroll.", uid: body.uid }, 404);

  const hhmm = (() => {
    const m = body.waktu.match(/T(\d{2}):(\d{2})/);
    return m ? `${m[1]}:${m[2]}` : new Date(body.waktu).toTimeString().slice(0, 5);
  })();
  const today = body.waktu.slice(0, 10);

  let terlambat = 0, cepat = 0;
  if (body.arah === "masuk") {
    const n = nilaiScanMasuk(body.waktu);
    terlambat = n.late_minutes;
    await repo.upsertScan({ workerId: worker.id, date: today, hhmm, arah: "masuk", lateMinutes: n.late_minutes, earlyMinutes: 0, deviceId });
  } else {
    const n = nilaiScanPulang(body.waktu);
    cepat = n.early_minutes;
    const cur = await repo.getAttendance(worker.id, today);
    await repo.upsertScan({ workerId: worker.id, date: today, hhmm, arah: "pulang", lateMinutes: cur?.late_minutes ?? 0, earlyMinutes: n.early_minutes, deviceId });
  }
  recentCache = null;

  const res = { nama: worker.name, status: "hadir" as const, terlambat_menit: terlambat, pulang_cepat_menit: cepat, waktu_tercatat: body.waktu };
  broadcastTap({ ...res, uid: body.uid, arah: body.arah, device_id: deviceId });
  return c.json(res);
});

// GET /schedule/daily?uid= — alat hanya pegang UID
app.get("/schedule/daily", async (c) => {
  const uid = c.req.query("uid") ?? "";
  const worker = await repo.getWorkerByUid(uid);
  if (!worker) return c.json({ error: "Unknown UID" }, 404);
  const rows = await repo.listAttendanceByWorker(worker.id);
  return c.json({ worker: { id: worker.id, name: worker.name }, today: repo.getToday(), records: rows });
});

// PUT /schedule/:key → key = worker_id|date (kompatibel lama) atau ?worker_id=&date=
app.put("/schedule/:key", zValidator("json", ScheduleUpdate), async (c) => {
  const body = c.req.valid("json");
  const raw = c.req.param("key");
  let workerId: string, date: string;
  if (raw.includes("|")) {
    [workerId, date] = raw.split("|");
  } else {
    workerId = c.req.query("worker_id") ?? raw;
    date = c.req.query("date") ?? repo.getToday();
  }
  const row = await repo.upsertSchedule(workerId, date, body);
  recentCache = null;
  return c.json(row);
});

// DELETE /schedule/:key?worker_id=&date=
app.delete("/schedule/:key", async (c) => {
  const raw = c.req.param("key");
  let workerId: string, date: string;
  if (raw.includes("|")) [workerId, date] = raw.split("|");
  else { workerId = c.req.query("worker_id") ?? raw; date = c.req.query("date") ?? repo.getToday(); }
  const ok = await repo.deleteAttendance(workerId, date);
  recentCache = null;
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

// ══════════ CRUD WORKERS ══════════
app.get("/workers", async (c) => c.json(await repo.listWorkers()));
app.get("/workers/:id", async (c) => {
  const w = await repo.getWorkerById(c.req.param("id"));
  if (!w) return c.json({ error: "Not found" }, 404);
  const records = await repo.listAttendanceByWorker(w.id);
  return c.json({ ...w, records });
});
app.post("/workers", zValidator("json", WorkerCreate), async (c) => {
  const body = c.req.valid("json");
  try {
    const w = await repo.createWorker(body);
    return c.json(w, 201);
  } catch (e: unknown) {
    return c.json({ error: e instanceof Error ? e.message : "Gagal tambah karyawan" }, 400);
  }
});
app.put("/workers/:id", zValidator("json", WorkerUpdate), async (c) => {
  const w = await repo.updateWorker(c.req.param("id"), c.req.valid("json"));
  if (!w) return c.json({ error: "Not found" }, 404);
  return c.json(w);
});
app.delete("/workers/:id", async (c) => {
  const ok = await repo.deleteWorker(c.req.param("id"));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

app.post("/accounts", zValidator("json", EmployeeAccountCreate), async (c) => {
  try {
    const payload = await verifyAccess(
      (c.req.header("authorization") ?? "").replace("Bearer ", ""),
    );
    if (payload.role !== "dokter")
      return c.json({ error: "Hanya dokter/admin yang bisa membuat akun" }, 403);
  } catch {
    return c.json({ error: "Unauthorized" }, 401);
  }
  try {
    const result = await repo.createEmployeeAccount(c.req.valid("json"));
    return c.json(result, 201);
  } catch (error) {
    const status = error instanceof repo.RepoError ? error.status : 400;
    return c.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal membuat akun karyawan",
      },
      status,
    );
  }
});

// ══════════ ATTENDANCE ══════════
app.get("/attendance/recent", async (c) => {
  if (recentCache && Date.now() - recentCache.at < 10_000) return c.json({ ...((recentCache.data as object) ?? {}), cached: true });
  const today = repo.getToday();
  const records = await repo.listAttendanceByDate(today);
  const workers = await repo.listWorkers();
  const hadirIds = records.filter((r) => r.status === "hadir").map((r) => r.worker_id);
  // fallback: workers dengan status_today hadir (mode memori lama)
  for (const w of workers) {
    if ((w.status_today === "hadir") && !hadirIds.includes(w.id)) hadirIds.push(w.id);
  }
  const data = { today, records, coverage: coverageRate([{ date: today, workerIds: hadirIds }], today) };
  recentCache = { at: Date.now(), data };
  return c.json({ ...data, cached: false });
});

app.get("/attendance", async (c) => {
  const workerId = c.req.query("worker_id");
  const date = c.req.query("date");
  if (workerId && date) {
    const r = await repo.getAttendance(workerId, date);
    if (!r) return c.json({ error: "Not found" }, 404);
    return c.json(r);
  }
  if (workerId) return c.json(await repo.listAttendanceByWorker(workerId));
  if (date) return c.json(await repo.listAttendanceByDate(date));
  const today = repo.getToday();
  return c.json(await repo.listAttendanceByDate(today));
});

// ══════════ CRUD LEAVES ══════════
app.get("/leaves", async (c) => c.json(await repo.listLeaves()));
app.post("/leaves", zValidator("json", LeaveCreate), async (c) => {
  const body = c.req.valid("json");
  try {
    const row = await repo.createLeave(body);
    return c.json(row, 201);
  } catch (e: unknown) {
    return c.json({ error: e instanceof Error ? e.message : "Gagal ajukan izin" }, 400);
  }
});
app.post("/leaves/:id/approve", async (c) => {
  const r = await repo.setLeaveStatus(c.req.param("id"), "disetujui");
  if (!r) return c.json({ error: "Not found" }, 404);
  return c.json(r);
});
app.post("/leaves/:id/reject", async (c) => {
  const r = await repo.setLeaveStatus(c.req.param("id"), "ditolak");
  if (!r) return c.json({ error: "Not found" }, 404);
  return c.json(r);
});
app.delete("/leaves/:id", async (c) => {
  const ok = await repo.deleteLeave(c.req.param("id"));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

// ══════════ CRUD DEVICES ══════════
app.get("/devices", async (c) => c.json(await repo.listDevices()));
app.post("/devices", zValidator("json", DeviceCreate), async (c) => {
  try {
    const d = await repo.createDevice(c.req.valid("json"));
    return c.json(d, 201);
  } catch (e: unknown) {
    return c.json({ error: e instanceof Error ? e.message : "Gagal tambah device" }, 400);
  }
});
app.delete("/devices/:id", async (c) => {
  const ok = await repo.deleteDevice(c.req.param("id"));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

app.get("/payroll/summary", async (c) => c.json(await repo.payrollSummary()));

// MQTT bridge: EMQX/Mosquitto → topic klinik/absen/tap → POST /scan internal (dijalankan opsional)
export async function startMqttBridge() {
  const url = process.env.MQTT_URL;
  if (!url) {
    console.log("[mqtt] MQTT_URL kosong — bridge nonaktif (pakai HTTPS /scan saja, cukup untuk UTS)");
    return;
  }
  const { default: mqtt } = await import("mqtt");
  const client = mqtt.connect(url);
  client.on("connect", () => {
    console.log("[mqtt] connected", url);
    client.subscribe("klinik/absen/tap", { qos: 0 });
  });
  client.on("message", async (_t, buf) => {
    try {
      const p = JSON.parse(buf.toString());
      const parsed = ScanRequest.safeParse(p);
      if (!parsed.success) return;
      // teruskan ke logika yang sama via fetch internal
      await fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/scan`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-device-id": p.device_id ?? "mqtt-bridge" },
        body: JSON.stringify(parsed.data),
      });
    } catch (e) {
      console.error("[mqtt] bad payload", e);
    }
  });
}

const port = Number(process.env.PORT ?? 3000);
startMqttBridge();

export default {
  port,
  fetch(req: Request, server: any) {
    const url = new URL(req.url);
    // Bun WebSocket GET /ws/attendance — pengganti Supabase Realtime
    if (url.pathname === "/ws/attendance") {
      const upgraded = server.upgrade(req, { data: { ch: "attendance" } });
      if (upgraded) return new Response(null, { status: 101 });
      return new Response("Upgrade failed", { status: 500 });
    }
    return app.fetch(req, server);
  },
  websocket: {
    open(ws: any) {
      wsClients.add(ws as WSSocket);
      ws.send(JSON.stringify({ type: "hello", message: "Terhubung ke attendance live", today: repo.getToday() }));
    },
    message(ws: any, message: string | Buffer) {
      // Perintah down ke alat diteruskan sebagai broadcast (ESP32 yg subscribe WS menerima enroll/mode)
      try {
        const m = JSON.parse(String(message));
        if (m?.cmd) {
          const out = JSON.stringify({ type: "device-cmd", ...m });
          for (const c of wsClients) (c as any).send?.(out);
        }
      } catch {
        (ws as any).send?.(JSON.stringify({ type: "pong" }));
      }
    },
    close(ws: any) {
      wsClients.delete(ws as WSSocket);
    },
  },
};
console.log(`[api] SunnySmile Bun+Hono listening :${port} — db=${process.env.DATABASE_URL ? "supabase" : "memory"}`);
