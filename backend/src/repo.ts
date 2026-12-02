import { and, eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "./auth";
import { getDb } from "./db";
import * as schema from "./schema";
import {
  type AttendanceRow,
  type WorkerRow,
  findWorkerByUid as findWorkerByUidMem,
  store,
} from "./store";

// ── DTO snake_case untuk frontend (kompatibel dengan store lama) ──
export interface WorkerDTO {
  id: string;
  name: string;
  initials: string;
  phone: string;
  rfid_uid: string;
  join_date: string;
  role: string;
  status_today?: string;
}

export interface AttendanceDTO {
  id?: string;
  worker_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: string;
  late_minutes: number;
  early_minutes: number;
  device_id?: string | null;
}

export interface LeaveDTO {
  id: string;
  worker_id: string;
  worker_name: string;
  type: string;
  date: string;
  reason: string;
  status: string;
  submitted_at: string | null;
}

export interface DeviceDTO {
  device_id: string;
  location: string;
  mode: string;
  last_seen?: string | null;
}

function todayWIB(): string {
  // WIB = UTC+7. Ambil dari server time + offset agar konsisten di VPS UTC.
  const now = new Date(
    Date.now() + 7 * 3600_000 - new Date().getTimezoneOffset() * 60_000,
  );
  // Simpler: pakai Intl di Asia/Jakarta
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return fmt.format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getToday(): string {
  const db = getDb();
  if (db) return todayWIB();
  return store.today;
}

// ── Mapping DB camelCase → snake_case ──
function mapWorker(
  r: typeof schema.workers.$inferSelect,
  statusToday?: string,
): WorkerDTO {
  return {
    id: r.id,
    name: r.name,
    initials: r.initials,
    phone: r.phone,
    rfid_uid: r.rfidUid,
    join_date: r.joinDate,
    role: r.role,
    status_today: statusToday ?? "hadir",
  };
}

function mapAttendance(
  r: typeof schema.attendance.$inferSelect,
): AttendanceDTO {
  return {
    id: r.id,
    worker_id: r.workerId,
    date: r.date,
    check_in: r.checkIn,
    check_out: r.checkOut,
    status: r.status,
    late_minutes: r.lateMinutes ?? 0,
    early_minutes: r.earlyMinutes ?? 0,
    device_id: r.deviceId,
  };
}

function mapLeave(
  r: typeof schema.leaveRequests.$inferSelect,
  workerName: string,
): LeaveDTO {
  return {
    id: r.id,
    worker_id: r.workerId,
    worker_name: workerName,
    type: r.type,
    date: r.date,
    reason: r.reason,
    status: r.status,
    submitted_at: r.submittedAt
      ? new Date(r.submittedAt).toISOString().slice(0, 16).replace("T", " ")
      : null,
  };
}

// ══════════ WORKERS ══════════
export async function listWorkers(): Promise<WorkerDTO[]> {
  const db = getDb();
  if (!db) {
    return store.workers.map((w) => ({
      id: w.id,
      name: w.name,
      initials: w.initials,
      phone: w.phone,
      rfid_uid: w.rfid_uid,
      join_date: w.join_date,
      role: w.role,
      status_today: w.status_today,
    }));
  }
  const rows = await db.select().from(schema.workers);
  // status_today dihitung dari attendance hari ini
  const today = todayWIB();
  const att = await db.select().from(schema.attendance);
  const todayRows = att.filter((a) => a.date === today);
  return rows.map((r) => {
    const rec = todayRows.find((a) => a.workerId === r.id);
    return mapWorker(r, (rec?.status as string) ?? "absen");
  });
}

export async function getWorkerById(id: string): Promise<WorkerDTO | null> {
  const db = getDb();
  if (!db) {
    const w = store.workers.find((x) => x.id === id);
    if (!w) return null;
    return {
      id: w.id,
      name: w.name,
      initials: w.initials,
      phone: w.phone,
      rfid_uid: w.rfid_uid,
      join_date: w.join_date,
      role: w.role,
      status_today: w.status_today,
    };
  }
  const rows = await db
    .select()
    .from(schema.workers)
    .where(eq(schema.workers.id, id));
  if (rows.length === 0) return null;
  return mapWorker(rows[0]);
}

export async function getWorkerByUid(uid: string): Promise<WorkerDTO | null> {
  const norm = uid.replace(/:/g, "").toUpperCase();
  const db = getDb();
  if (!db) {
    const w = findWorkerByUidMem(uid);
    if (!w) return null;
    return {
      id: w.id,
      name: w.name,
      initials: w.initials,
      phone: w.phone,
      rfid_uid: w.rfid_uid,
      join_date: w.join_date,
      role: w.role,
      status_today: w.status_today,
    };
  }
  const rows = await db.select().from(schema.workers);
  // Guard: rfid_uid bisa NULL jika ada data kotor / skema drift — jangan crash.
  const hit = rows.find((r) => (r.rfidUid ?? "").toUpperCase() === norm);
  return hit ? mapWorker(hit) : null;
}

export async function createWorker(input: {
  name: string;
  phone?: string;
  rfid_uid: string;
  join_date?: string;
  role?: string;
}): Promise<WorkerDTO> {
  const initials = input.name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const db = getDb();
  if (!db) {
    const id = `w${Date.now()}`;
    const row: WorkerRow = {
      id,
      name: input.name,
      initials,
      phone: input.phone ?? "-",
      rfid_uid: input.rfid_uid.toUpperCase(),
      join_date: input.join_date ?? getToday(),
      role: input.role ?? "asisten",
      status_today: "absen",
    };
    store.workers.push(row);
    return {
      id,
      name: row.name,
      initials,
      phone: row.phone,
      rfid_uid: row.rfid_uid,
      join_date: row.join_date,
      role: row.role,
      status_today: "absen",
    };
  }
  const inserted = await db
    .insert(schema.workers)
    .values({
      name: input.name,
      initials,
      phone: input.phone ?? "-",
      rfidUid: input.rfid_uid.toUpperCase(),
      joinDate: input.join_date ?? todayWIB(),
      role: (input.role as "asisten" | "dokter" | "admin" | "hrd") ?? "asisten",
    })
    .returning();
  return mapWorker(inserted[0]);
}

export class RepoError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "RepoError";
    this.status = status;
  }
}

export interface EmployeeAccountInput {
  name: string;
  email: string;
  phone?: string;
  role: "asisten" | "dokter" | "admin" | "hrd";
  password?: string;
  rfid_uid?: string;
  join_date?: string;
}

export interface EmployeeAccountResult {
  worker: WorkerDTO;
  user: { id: string; email: string; role: string; worker_id: string };
  email: string;
  password: string;
  rfid_uid: string;
}

function randomString(length: number, alphabet: string): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out;
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

export async function createEmployeeAccount(
  input: EmployeeAccountInput,
): Promise<EmployeeAccountResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = (input.phone ?? "").trim() || "-";
  const password =
    (input.password ?? "").trim() ||
    randomString(
      10,
      "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789",
    );
  const rfidUid =
    (input.rfid_uid ?? "").trim().replace(/:/g, "").toUpperCase() ||
    randomString(8, "0123456789ABCDEF");
  const initials = initialsOf(name);
  const joinDate = input.join_date ?? todayWIB();
  const db = getDb();

  if (db) {
    const emailTaken = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email));
    if (emailTaken.length > 0) throw new RepoError("Email sudah terdaftar", 409);
    const uidTaken = await db
      .select({ id: schema.workers.id })
      .from(schema.workers)
      .where(eq(schema.workers.rfidUid, rfidUid));
    if (uidTaken.length > 0)
      throw new RepoError("UID RFID sudah dipakai karyawan lain", 409);

    const passwordHash = await hashPassword(password);
    let inserted: {
      worker: typeof schema.workers.$inferSelect;
      user: typeof schema.users.$inferSelect;
    };
    try {
      inserted = await db.transaction(async (tx) => {
        const workers = await tx
          .insert(schema.workers)
          .values({
            name,
            initials,
            phone,
            rfidUid,
            joinDate,
            role: input.role,
          })
          .returning();
        const users = await tx
          .insert(schema.users)
          .values({
            email,
            passwordHash,
            role: input.role,
            workerId: workers[0].id,
          })
          .returning();
        return { worker: workers[0], user: users[0] };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        throw new RepoError("Email atau UID RFID sudah terdaftar", 409);
      throw error;
    }
    return {
      worker: mapWorker(inserted.worker),
      user: {
        id: inserted.user.id,
        email: inserted.user.email,
        role: inserted.user.role,
        worker_id: inserted.user.workerId ?? inserted.worker.id,
      },
      email,
      password,
      rfid_uid: rfidUid,
    };
  }

  const { demoUsers, store: mem } = await import("./store");
  if (demoUsers.some((u) => u.email.toLowerCase() === email))
    throw new RepoError("Email sudah terdaftar", 409);
  if (mem.workers.some((w) => w.rfid_uid.toUpperCase() === rfidUid))
    throw new RepoError("UID RFID sudah dipakai karyawan lain", 409);

  const workerId = `w${Date.now()}`;
  const userId = `u-${workerId}`;
  const worker: WorkerRow = {
    id: workerId,
    name,
    initials,
    phone,
    rfid_uid: rfidUid,
    join_date: joinDate,
    role: input.role,
    status_today: "absen",
  };
  mem.workers.push(worker);
  demoUsers.push({
    id: userId,
    email,
    password,
    role: input.role === "asisten" ? "karyawan" : "dokter",
    worker_id: workerId,
  });
  return {
    worker: {
      id: worker.id,
      name: worker.name,
      initials: worker.initials,
      phone: worker.phone,
      rfid_uid: worker.rfid_uid,
      join_date: worker.join_date,
      role: worker.role,
      status_today: worker.status_today,
    },
    user: { id: userId, email, role: input.role, worker_id: workerId },
    email,
    password,
    rfid_uid: rfidUid,
  };
}

export async function updateWorker(
  id: string,
  input: Partial<{
    name: string;
    phone: string;
    rfid_uid: string;
    join_date: string;
    role: string;
  }>,
): Promise<WorkerDTO | null> {
  const db = getDb();
  if (!db) {
    const w = store.workers.find((x) => x.id === id);
    if (!w) return null;
    if (input.name) {
      w.name = input.name;
      w.initials = input.name
        .split(" ")
        .map((s) => s[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
    }
    if (input.phone) w.phone = input.phone;
    if (input.rfid_uid) w.rfid_uid = input.rfid_uid.toUpperCase();
    if (input.join_date) w.join_date = input.join_date;
    if (input.role) w.role = input.role;
    return {
      id: w.id,
      name: w.name,
      initials: w.initials,
      phone: w.phone,
      rfid_uid: w.rfid_uid,
      join_date: w.join_date,
      role: w.role,
      status_today: w.status_today,
    };
  }
  const patch: Partial<typeof schema.workers.$inferInsert> = {};
  if (input.name) {
    patch.name = input.name;
    patch.initials = input.name
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }
  if (input.phone) patch.phone = input.phone;
  if (input.rfid_uid) patch.rfidUid = input.rfid_uid.toUpperCase();
  if (input.join_date) patch.joinDate = input.join_date;
  if (input.role)
    patch.role = input.role as "asisten" | "dokter" | "admin" | "hrd";
  const updated = await db
    .update(schema.workers)
    .set(patch)
    .where(eq(schema.workers.id, id))
    .returning();
  if (updated.length === 0) return null;
  return mapWorker(updated[0]);
}

export async function deleteWorker(id: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    const i = store.workers.findIndex((x) => x.id === id);
    if (i === -1) return false;
    store.workers.splice(i, 1);
    store.attendance = store.attendance.filter((a) => a.worker_id !== id);
    return true;
  }
  // hapus attendance + leaves + users terkait dulu (FK)
  await db.delete(schema.attendance).where(eq(schema.attendance.workerId, id));
  await db
    .delete(schema.leaveRequests)
    .where(eq(schema.leaveRequests.workerId, id));
  await db.delete(schema.users).where(eq(schema.users.workerId, id));
  const del = await db
    .delete(schema.workers)
    .where(eq(schema.workers.id, id))
    .returning();
  return del.length > 0;
}

// ══════════ ATTENDANCE ══════════
export async function listAttendanceByDate(
  date: string,
): Promise<AttendanceDTO[]> {
  const db = getDb();
  if (!db)
    return store.attendance
      .filter((a) => a.date === date)
      .map((a) => ({ ...a, device_id: a.device_id ?? null }));
  const rows = await db
    .select()
    .from(schema.attendance)
    .where(eq(schema.attendance.date, date));
  return rows.map(mapAttendance);
}

export async function listAttendanceByWorker(
  workerId: string,
): Promise<AttendanceDTO[]> {
  const db = getDb();
  if (!db)
    return store.attendance
      .filter((a) => a.worker_id === workerId)
      .map((a) => ({ ...a, device_id: a.device_id ?? null }));
  const rows = await db
    .select()
    .from(schema.attendance)
    .where(eq(schema.attendance.workerId, workerId));
  return rows.map(mapAttendance);
}

export async function getAttendance(
  workerId: string,
  date: string,
): Promise<AttendanceDTO | null> {
  const db = getDb();
  if (!db) {
    const r = store.attendance.find(
      (a) => a.worker_id === workerId && a.date === date,
    );
    return r ? { ...r, device_id: r.device_id ?? null } : null;
  }
  const rows = await db
    .select()
    .from(schema.attendance)
    .where(
      and(
        eq(schema.attendance.workerId, workerId),
        eq(schema.attendance.date, date),
      ),
    );
  return rows.length ? mapAttendance(rows[0]) : null;
}

export async function upsertScan(opts: {
  workerId: string;
  date: string;
  hhmm: string;
  arah: "masuk" | "pulang";
  lateMinutes: number;
  earlyMinutes: number;
  deviceId: string;
}): Promise<AttendanceDTO> {
  const db = getDb();
  if (!db) {
    let row = store.attendance.find(
      (a) => a.worker_id === opts.workerId && a.date === opts.date,
    );
    if (!row) {
      row = {
        worker_id: opts.workerId,
        date: opts.date,
        check_in: null,
        check_out: null,
        status: "hadir",
        late_minutes: 0,
        early_minutes: 0,
        device_id: opts.deviceId,
      };
      store.attendance.push(row);
    }
    if (opts.arah === "masuk") {
      row.check_in = opts.hhmm;
      row.status = "hadir";
      row.late_minutes = opts.lateMinutes;
    } else {
      row.check_out = opts.hhmm;
      row.early_minutes = opts.earlyMinutes;
    }
    row.device_id = opts.deviceId;
    const w = store.workers.find((x) => x.id === opts.workerId);
    if (w) w.status_today = "hadir";
    return { ...row, device_id: row.device_id ?? null };
  }
  const existing = await db
    .select()
    .from(schema.attendance)
    .where(
      and(
        eq(schema.attendance.workerId, opts.workerId),
        eq(schema.attendance.date, opts.date),
      ),
    );
  if (existing.length === 0) {
    const ins = await db
      .insert(schema.attendance)
      .values({
        workerId: opts.workerId,
        date: opts.date,
        checkIn: opts.arah === "masuk" ? opts.hhmm : null,
        checkOut: opts.arah === "pulang" ? opts.hhmm : null,
        status: "hadir",
        lateMinutes: opts.arah === "masuk" ? opts.lateMinutes : 0,
        earlyMinutes: opts.arah === "pulang" ? opts.earlyMinutes : 0,
        deviceId: opts.deviceId,
      })
      .returning();
    return mapAttendance(ins[0]);
  }
  const cur = existing[0];
  const patch: Partial<typeof schema.attendance.$inferInsert> = {
    deviceId: opts.deviceId,
    status: "hadir",
  };
  if (opts.arah === "masuk") {
    patch.checkIn = opts.hhmm;
    patch.lateMinutes = opts.lateMinutes;
  } else {
    patch.checkOut = opts.hhmm;
    patch.earlyMinutes = opts.earlyMinutes;
  }
  const upd = await db
    .update(schema.attendance)
    .set(patch)
    .where(eq(schema.attendance.id, cur.id))
    .returning();
  return mapAttendance(upd[0]);
}

export async function upsertSchedule(
  workerId: string,
  date: string,
  input: {
    status: string;
    check_in: string | null;
    check_out: string | null;
    late_minutes: number;
    early_minutes: number;
  },
): Promise<AttendanceDTO> {
  const db = getDb();
  if (!db) {
    let row = store.attendance.find(
      (a) => a.worker_id === workerId && a.date === date,
    );
    if (!row) {
      row = {
        worker_id: workerId,
        date,
        check_in: input.check_in,
        check_out: input.check_out,
        status: input.status as AttendanceRow["status"],
        late_minutes: input.late_minutes,
        early_minutes: input.early_minutes,
      };
      store.attendance.push(row);
    } else {
      row.status = input.status as AttendanceRow["status"];
      row.check_in = input.check_in;
      row.check_out = input.check_out;
      row.late_minutes = input.late_minutes;
      row.early_minutes = input.early_minutes;
    }
    return { ...row, device_id: row.device_id ?? null };
  }
  const existing = await db
    .select()
    .from(schema.attendance)
    .where(
      and(
        eq(schema.attendance.workerId, workerId),
        eq(schema.attendance.date, date),
      ),
    );
  if (existing.length === 0) {
    const ins = await db
      .insert(schema.attendance)
      .values({
        workerId,
        date,
        checkIn: input.check_in,
        checkOut: input.check_out,
        status: input.status as "hadir" | "izin" | "libur" | "absen",
        lateMinutes: input.late_minutes,
        earlyMinutes: input.early_minutes,
      })
      .returning();
    return mapAttendance(ins[0]);
  }
  const upd = await db
    .update(schema.attendance)
    .set({
      checkIn: input.check_in,
      checkOut: input.check_out,
      status: input.status as "hadir" | "izin" | "libur" | "absen",
      lateMinutes: input.late_minutes,
      earlyMinutes: input.early_minutes,
    })
    .where(eq(schema.attendance.id, existing[0].id))
    .returning();
  return mapAttendance(upd[0]);
}

export async function deleteAttendance(
  workerId: string,
  date: string,
): Promise<boolean> {
  const db = getDb();
  if (!db) {
    const n = store.attendance.length;
    store.attendance = store.attendance.filter(
      (a) => !(a.worker_id === workerId && a.date === date),
    );
    return store.attendance.length < n;
  }
  const del = await db
    .delete(schema.attendance)
    .where(
      and(
        eq(schema.attendance.workerId, workerId),
        eq(schema.attendance.date, date),
      ),
    )
    .returning();
  return del.length > 0;
}

// ══════════ LEAVES ══════════
export async function listLeaves(): Promise<LeaveDTO[]> {
  const db = getDb();
  if (!db) {
    return store.leaves.map((l) => ({
      id: l.id,
      worker_id: l.worker_id,
      worker_name: l.worker_name,
      type: l.type,
      date: l.date,
      reason: l.reason,
      status: l.status,
      submitted_at: l.submitted_at,
    }));
  }
  const leaves = await db.select().from(schema.leaveRequests);
  const workers = await db.select().from(schema.workers);
  const nameOf = (wid: string) =>
    workers.find((w) => w.id === wid)?.name ?? wid;
  return leaves.map((l) => mapLeave(l, nameOf(l.workerId)));
}

export async function createLeave(input: {
  worker_id: string;
  type: string;
  date: string;
  reason: string;
}): Promise<LeaveDTO> {
  const db = getDb();
  if (!db) {
    const w = store.workers.find((x) => x.id === input.worker_id);
    const row = {
      id: `r${Date.now()}`,
      worker_id: input.worker_id,
      worker_name: w?.name ?? input.worker_id,
      type: input.type,
      date: input.date,
      reason: input.reason,
      status: "pending",
      submitted_at: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    store.leaves.push(row as never);
    return row as LeaveDTO;
  }
  const workers = await db
    .select()
    .from(schema.workers)
    .where(eq(schema.workers.id, input.worker_id));
  const ins = await db
    .insert(schema.leaveRequests)
    .values({
      workerId: input.worker_id,
      type: input.type,
      date: input.date,
      reason: input.reason,
      status: "pending",
    })
    .returning();
  return mapLeave(ins[0], workers[0]?.name ?? input.worker_id);
}

export async function setLeaveStatus(
  id: string,
  status: "disetujui" | "ditolak",
): Promise<LeaveDTO | null> {
  const db = getDb();
  if (!db) {
    const r = store.leaves.find((l) => l.id === id);
    if (!r) return null;
    r.status = status;
    return {
      id: r.id,
      worker_id: r.worker_id,
      worker_name: r.worker_name,
      type: r.type,
      date: r.date,
      reason: r.reason,
      status: r.status,
      submitted_at: r.submitted_at,
    };
  }
  const upd = await db
    .update(schema.leaveRequests)
    .set({ status })
    .where(eq(schema.leaveRequests.id, id))
    .returning();
  if (!upd.length) return null;
  const workers = await db
    .select()
    .from(schema.workers)
    .where(eq(schema.workers.id, upd[0].workerId));
  return mapLeave(upd[0], workers[0]?.name ?? upd[0].workerId);
}

export async function deleteLeave(id: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    const n = store.leaves.length;
    store.leaves = store.leaves.filter(
      (l) => l.id !== id,
    ) as typeof store.leaves;
    return store.leaves.length < n;
  }
  const del = await db
    .delete(schema.leaveRequests)
    .where(eq(schema.leaveRequests.id, id))
    .returning();
  return del.length > 0;
}

// ══════════ DEVICES ══════════
export async function listDevices(): Promise<DeviceDTO[]> {
  const db = getDb();
  if (!db)
    return store.devices.map((d) => ({
      device_id: d.device_id,
      location: d.location,
      mode: d.mode,
    }));
  const rows = await db.select().from(schema.devices);
  return rows.map((r) => ({
    device_id: r.deviceId,
    location: r.location,
    mode: r.mode ?? "absen",
    last_seen: r.lastSeen ? new Date(r.lastSeen).toISOString() : null,
  }));
}

export async function getDevice(
  deviceId: string,
): Promise<{ device_id: string; secretHash: string; mode: string } | null> {
  const db = getDb();
  if (!db) {
    const d = store.devices.find((x) => x.device_id === deviceId);
    return d
      ? { device_id: d.device_id, secretHash: d.secret, mode: d.mode }
      : null;
  }
  const rows = await db
    .select()
    .from(schema.devices)
    .where(eq(schema.devices.deviceId, deviceId));
  if (!rows.length) return null;
  return {
    device_id: rows[0].deviceId,
    secretHash: rows[0].deviceSecretHash,
    mode: rows[0].mode ?? "absen",
  };
}

export async function createDevice(input: {
  device_id: string;
  location: string;
  secret: string;
  mode?: string;
}): Promise<DeviceDTO> {
  const { hashPassword } = await import("./auth");
  const db = getDb();
  if (!db) {
    const row = {
      device_id: input.device_id,
      location: input.location,
      secret: input.secret,
      mode: input.mode ?? "absen",
    };
    store.devices.push(row);
    return { device_id: row.device_id, location: row.location, mode: row.mode };
  }
  const hash = await hashPassword(input.secret);
  const ins = await db
    .insert(schema.devices)
    .values({
      deviceId: input.device_id,
      location: input.location,
      deviceSecretHash: hash,
      mode: input.mode ?? "absen",
    })
    .returning();
  return {
    device_id: ins[0].deviceId,
    location: ins[0].location,
    mode: ins[0].mode ?? "absen",
  };
}

export async function deleteDevice(deviceId: string): Promise<boolean> {
  const db = getDb();
  if (!db) {
    const n = store.devices.length;
    store.devices = store.devices.filter((d) => d.device_id !== deviceId);
    return store.devices.length < n;
  }
  const del = await db
    .delete(schema.devices)
    .where(eq(schema.devices.deviceId, deviceId))
    .returning();
  return del.length > 0;
}

// DB memakai enum asisten|dokter|admin|hrd, UI hanya dokter|karyawan.
// Normalisasi di sini agar /auth/login + JWT selalu kembalikan peran UI.
function toUiRole(dbRole: string): string {
  if (dbRole === "asisten" || dbRole === "karyawan") return "karyawan";
  return "dokter";
}
export async function findUserByEmail(
  email: string,
): Promise<{
  id: string;
  email: string;
  role: string;
  worker_id: string | null;
  name: string | null;
  passwordHash: string | null;
  passwordPlain?: string;
} | null> {
  const db = getDb();
  if (db) {
    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    if (rows.length === 0) return null;
    const u = rows[0];
    let name: string | null = null;
    if (u.workerId) {
      const w = await db
        .select()
        .from(schema.workers)
        .where(eq(schema.workers.id, u.workerId));
      name = w[0]?.name ?? null;
    }
    return {
      id: u.id,
      email: u.email,
      role: toUiRole(u.role),
      worker_id: u.workerId,
      name,
      passwordHash: u.passwordHash,
    };
  }
  // fallback demo (plaintext) — UTS
  const { findDemoUser, store: mem } = await import("./store");
  const u = findDemoUser(email);
  if (!u) return null;
  const w = u.worker_id
    ? mem.workers.find((x) => x.id === u.worker_id)
    : undefined;
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    worker_id: u.worker_id ?? null,
    name: w?.name ?? null,
    passwordHash: null,
    passwordPlain: u.password,
  };
}

export async function verifyUserPassword(
  email: string,
  password: string,
): Promise<{
  id: string;
  email: string;
  role: string;
  worker_id: string | null;
  name: string | null;
} | null> {
  const u = await findUserByEmail(email);
  if (!u) return null;
  if (u.passwordHash) {
    const ok = await verifyPassword(password, u.passwordHash);
    if (!ok) return null;
  } else {
    if (password !== u.passwordPlain) return null;
  }
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    worker_id: u.worker_id,
    name: u.name,
  };
}

// ══════════ PAYROLL ══════════
export async function payrollSummary(): Promise<
  { worker_id: string; name: string; hari_hadir: number; gross: number }[]
> {
  const { grossPay } = await import("@sunnysmile/shared");
  const workers = await listWorkers();
  const results: {
    worker_id: string;
    name: string;
    hari_hadir: number;
    gross: number;
  }[] = [];
  const db = getDb();
  if (!db) {
    for (const w of workers) {
      const hadir = store.attendance.filter(
        (a) => a.worker_id === w.id && a.status === "hadir",
      ).length;
      results.push({
        worker_id: w.id,
        name: w.name,
        hari_hadir: hadir,
        gross: grossPay(hadir),
      });
    }
    return results;
  }
  const all = await db.select().from(schema.attendance);
  for (const w of workers) {
    const hadir = all.filter(
      (a) => a.workerId === w.id && a.status === "hadir",
    ).length;
    results.push({
      worker_id: w.id,
      name: w.name,
      hari_hadir: hadir,
      gross: grossPay(hadir),
    });
  }
  return results;
}
