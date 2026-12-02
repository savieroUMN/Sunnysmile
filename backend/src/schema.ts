import { pgTable, text, timestamp, integer, date, uuid, pgEnum } from "drizzle-orm/pg-core";

// Enum status resmi — pengganti boolean (kontrak-status-kehadiran.md §1)
export const presenceStatusEnum = pgEnum("presence_status", ["hadir", "izin", "libur", "absen"]);
export const arahEnum = pgEnum("arah", ["masuk", "pulang"]);
export const roleEnum = pgEnum("role", ["asisten", "dokter", "admin", "hrd"]);
export const leaveStatusEnum = pgEnum("leave_status", ["pending", "disetujui", "ditolak"]);

export const workers = pgTable("workers", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  initials: text("initials").notNull(),
  phone: text("phone").notNull(),
  rfidUid: text("rfid_uid").notNull().unique(),
  joinDate: date("join_date").notNull(),
  role: roleEnum("role").default("asisten").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const attendance = pgTable("attendance", {
  id: uuid("id").defaultRandom().primaryKey(),
  workerId: uuid("worker_id").references(() => workers.id).notNull(),
  date: date("date").notNull(),
  checkIn: text("check_in"),
  checkOut: text("check_out"),
  status: presenceStatusEnum("presence_status").default("hadir").notNull(),
  lateMinutes: integer("late_minutes").default(0).notNull(),
  earlyMinutes: integer("early_minutes").default(0).notNull(),
  deviceId: text("device_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const leaveRequests = pgTable("leave_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  workerId: uuid("worker_id").references(() => workers.id).notNull(),
  type: text("type").notNull(), // terencana | darurat
  date: date("date").notNull(),
  reason: text("reason").notNull(),
  status: leaveStatusEnum("status").default("pending").notNull(),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

export const devices = pgTable("devices", {
  deviceId: text("device_id").primaryKey(),
  location: text("location").notNull(),
  deviceSecretHash: text("device_secret_hash").notNull(),
  mode: text("mode").default("absen").notNull(), // absen | enroll
  lastSeen: timestamp("last_seen"),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").default("admin").notNull(),
  workerId: uuid("worker_id").references(() => workers.id),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  refreshHash: text("refresh_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});
