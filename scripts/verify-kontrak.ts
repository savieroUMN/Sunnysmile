// Verifikasi offline (tanpa npm registry): hanya import utils murni (tanpa zod).
import {
  hitungTerlambat,
  hitungPulangCepat,
  tentukanStatusBaca,
  nilaiScanMasuk,
  grossPay,
  coverageRate,
  KLINIK_CONFIG,
} from "../packages/shared/src/utils";

let pass = 0;
function ok(nama: string, cond: boolean, detail = "") {
  if (cond) {
    pass++;
    console.log(`PASS ${nama}${detail ? ` — ${detail}` : ""}`);
  } else {
    console.error(`FAIL ${nama}${detail ? ` — ${detail}` : ""}`);
    process.exitCode = 1;
  }
}

ok("config toleransi 08:00", KLINIK_CONFIG.batas_toleransi === "08:00");
ok("07:52 tepat waktu", hitungTerlambat("07:52") === 0);
const r = nilaiScanMasuk("2026-09-09T08:20:00+07:00");
ok("08:20 telat 20", r.status === "hadir" && r.late_minutes === 20, JSON.stringify(r));
ok("pulang 16:30 cepat 30", hitungPulangCepat("16:30") === 30);
ok("terjadwal tanpa scan → absen", tentukanStatusBaca({ terjadwal: true, adaScan: false, izinDisetujui: false }) === "absen");
ok("tidak terjadwal → libur", tentukanStatusBaca({ terjadwal: false, adaScan: false, izinDisetujui: false }) === "libur");
ok("izin disetujui → izin", tentukanStatusBaca({ terjadwal: true, adaScan: false, izinDisetujui: true }) === "izin");
ok("gaji 6 hari = 720rb", grossPay(6) === 720_000);
ok("coverage penuh = 100", coverageRate([{ date: "2026-09-09", workerIds: ["w1"] }], "2026-09-09") === 100);
console.log(`\n${pass}/9 cek lolos`);
