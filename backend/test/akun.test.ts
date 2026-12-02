import { describe, expect, test } from "bun:test";
import { hashPassword, verifyPassword } from "../src/auth";
import {
  createEmployeeAccount,
  createWorker,
  deleteWorker,
  verifyUserPassword,
} from "../src/repo";

// Manual akun karyawan & admin — jalan TANPA Supabase (mode memori UTS).
//   bun test test/akun.test.ts
// Akun demo memori (backend/src/store.ts):
//   admin:    admin@sunnysmile.id / admin123 (dokter)
//   karyawan: aisyah@sunnysmile.id / karyawan123
describe("akun manual: karyawan & admin", () => {
  test("bcrypt roundtrip (skema sama dengan seed Supabase)", async () => {
    const h = await hashPassword("karyawan123");
    expect(await verifyPassword("karyawan123", h)).toBe(true);
    expect(await verifyPassword("salah", h)).toBe(false);
  });

  test("login admin demo (dokter)", async () => {
    const u = await verifyUserPassword("admin@sunnysmile.id", "admin123");
    expect(u).not.toBeNull();
    expect(u!.role).toBe("dokter");
  });

  test("login karyawan demo (aisyah)", async () => {
    const u = await verifyUserPassword("aisyah@sunnysmile.id", "karyawan123");
    expect(u).not.toBeNull();
    // Mode memori: worker_id "w1". Mode Supabase: UUID. Terima keduanya.
    expect(u!.worker_id).toBeTruthy();
    expect(u!.role).toBe("karyawan");
  });

  test("password salah ditolak", async () => {
    expect(await verifyUserPassword("admin@sunnysmile.id", "salah")).toBeNull();
    expect(await verifyUserPassword("tidak@ada.id", "x")).toBeNull();
  });

  test("buat worker karyawan baru (simulasi POST /workers)", async () => {
    const rfid = `TEST${Date.now().toString().slice(-8)}`;
    const w = await createWorker({
      name: "Tes Manual",
      phone: "0812000000",
      rfid_uid: rfid,
      join_date: "2026-10-14",
      role: "asisten",
    });
    expect(w.rfid_uid).toBe(rfid);
    expect(w.initials).toBe("TM");
    // Bersihkan agar tidak mengotori Supabase (mode memori: hapus juga aman)
    await deleteWorker(w.id);
  });

  test("buat akun karyawan: worker + user + kredensial", async () => {
    const rfid = `GEN${Date.now().toString().slice(-6)}`;
    const email = `karyawan${Date.now()}@sunnysmile.id`;
    const result = await createEmployeeAccount({
      name: "Sinta Ayu",
      email,
      phone: "0812000002",
      role: "asisten",
      rfid_uid: rfid,
    });
    expect(result.worker.initials).toBe("SA");
    expect(result.worker.rfid_uid).toBe(rfid);
    expect(result.worker.phone).toBe("0812000002");
    expect(result.user.worker_id).toBe(result.worker.id);
    expect(result.password.length).toBeGreaterThanOrEqual(8);
    const login = await verifyUserPassword(email, result.password);
    expect(login?.worker_id).toBe(result.worker.id);
    expect(login?.role).toBe("karyawan");
    await deleteWorker(result.worker.id);
  });

  test("generate password & UID RFID saat tidak diisi", async () => {
    const result = await createEmployeeAccount({
      name: "Budi",
      email: `auto${Date.now()}@sunnysmile.id`,
      role: "asisten",
    });
    expect(result.password).toHaveLength(10);
    expect(result.rfid_uid).toHaveLength(8);
    expect(result.worker.initials).toBe("B");
    expect(result.worker.join_date).toBeTruthy();
    expect(
      await verifyUserPassword(result.email, result.password),
    ).not.toBeNull();
  });
});
