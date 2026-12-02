import { describe, expect, test } from "bun:test";
import { hitungTerlambat, hitungPulangCepat, tentukanStatusBaca, nilaiScanMasuk, grossPay } from "@sunnysmile/shared";

// Kontrak §2: contoh acuan — 07:52 tepat waktu; 08:20 telat 20; 16:30 pulang-cepat 30
describe("kontrak status kehadiran v1", () => {
  test("scan 07:52 → hadir tepat waktu", () => {
    expect(hitungTerlambat("07:52")).toBe(0);
  });
  test("scan 08:20 → hadir + terlambat 20", () => {
    const r = nilaiScanMasuk("2026-09-09T08:20:00+07:00");
    expect(r.status).toBe("hadir");
    expect(r.late_minutes).toBe(20);
  });
  test("pulang 16:30 → cepat 30", () => {
    expect(hitungPulangCepat("16:30")).toBe(30);
  });
  test("terjadwal tanpa scan tanpa izin → absen", () => {
    expect(tentukanStatusBaca({ terjadwal: true, adaScan: false, izinDisetujui: false })).toBe("absen");
  });
  test("tidak terjadwal → libur", () => {
    expect(tentukanStatusBaca({ terjadwal: false, adaScan: false, izinDisetujui: false })).toBe("libur");
  });
  test("izin disetujui → izin", () => {
    expect(tentukanStatusBaca({ terjadwal: true, adaScan: false, izinDisetujui: true })).toBe("izin");
  });
  test("gaji = hari × 120rb", () => {
    expect(grossPay(6)).toBe(720_000);
  });
});
