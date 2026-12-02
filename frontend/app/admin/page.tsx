"use client";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, exportExcel } from "@/lib/api";
import {
  TopNav, PageFoot, StatusCard, TeamDuaKolom, Badge, Avatar, Kpi,
  fmtIDR, fmtTanggalPanjang, fmtTanggalPendek, resolveStatus,
} from "@/components/ui";
import { useLiveAttendance } from "@/components/live";
import { LogoutButton, RequireRole } from "@/components/auth";

// Jadwal mingguan klinik (dipindah dari portal karyawan → khusus Dokter/Admin)
const WEEK = [
  { date: "2026-09-09", workerIds: ["w1", "w3", "w5"] },
  { date: "2026-09-10", workerIds: ["w1", "w2", "w4"] },
  { date: "2026-09-11", workerIds: ["w3", "w5"] },
  { date: "2026-09-12", workerIds: ["w1", "w2", "w3"] },
  { date: "2026-09-13", workerIds: ["w4", "w5"] },
];

type AkunHasil = {
  worker: { id: string; name: string; initials: string; rfid_uid: string };
  user: { id: string; email: string; role: string; worker_id: string };
  email: string;
  password: string;
  rfid_uid: string;
};

export default function AdminPage() {
  return (
    <RequireRole allow="dokter">
      <DokterDashboard />
    </RequireRole>
  );
}

function DokterDashboard() {
  useLiveAttendance();
  const qc = useQueryClient();
  const { data: workers = [] } = useQuery({ queryKey: ["workers"], queryFn: () => api<any[]>("/workers") });
  const { data: recent } = useQuery({ queryKey: ["recent"], queryFn: () => api<any>("/attendance/recent") });
  const { data: leaves = [] } = useQuery({ queryKey: ["leaves"], queryFn: () => api<any[]>("/leaves") });
  const { data: payroll = [] } = useQuery({ queryKey: ["payroll"], queryFn: () => api<any[]>("/payroll/summary") });
  const { data: config } = useQuery({ queryKey: ["config"], queryFn: () => api<any>("/config") });
  const { data: devices = [] } = useQuery({ queryKey: ["devices"], queryFn: () => api<any[]>("/devices").catch(() => []) });

  // ── CRUD karyawan ──
  const [wName, setWName] = useState("");
  const [wPhone, setWPhone] = useState("");
  const [wUid, setWUid] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [wMsg, setWMsg] = useState<string | null>(null);
  const [devId, setDevId] = useState("");
  const [devLoc, setDevLoc] = useState("");
  const [devSecret, setDevSecret] = useState("");

  const [akunBuka, setAkunBuka] = useState(false);
  const [akNama, setAkNama] = useState("");
  const [akEmail, setAkEmail] = useState("");
  const [akPhone, setAkPhone] = useState("");
  const [akRole, setAkRole] = useState("asisten");
  const [akPassword, setAkPassword] = useState("");
  const [akRfid, setAkRfid] = useState("");
  const [akError, setAkError] = useState<string | null>(null);
  const [akHasil, setAkHasil] = useState<AkunHasil | null>(null);
  const [akLoading, setAkLoading] = useState(false);

  useEffect(() => {
    if (!akunBuka) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAkunBuka(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [akunBuka]);

  function tutupAkun() {
    setAkunBuka(false);
    setAkError(null);
    setAkHasil(null);
    setAkNama("");
    setAkEmail("");
    setAkPhone("");
    setAkRole("asisten");
    setAkPassword("");
    setAkRfid("");
  }

  async function buatAkun(e: React.FormEvent) {
    e.preventDefault();
    setAkError(null);
    setAkLoading(true);
    try {
      const hasil = await api<AkunHasil>("/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: akNama.trim(),
          email: akEmail.trim(),
          phone: akPhone.trim(),
          role: akRole,
          ...(akPassword.trim() ? { password: akPassword.trim() } : {}),
          ...(akRfid.trim() ? { rfid_uid: akRfid.trim().toUpperCase() } : {}),
        }),
      });
      setAkHasil(hasil);
      qc.invalidateQueries({ queryKey: ["workers"] });
      qc.invalidateQueries({ queryKey: ["payroll"] });
    } catch (err) {
      setAkError(err instanceof Error ? err.message : "Gagal membuat akun");
    } finally {
      setAkLoading(false);
    }
  }

  async function simpanWorker(e: React.FormEvent) {
    e.preventDefault();
    setWMsg(null);
    try {
      if (editId) {
        await api(`/workers/${editId}`, { method: "PUT", body: JSON.stringify({ name: wName, phone: wPhone, rfid_uid: wUid.toUpperCase() }) });
        setWMsg(`Karyawan diperbarui.`);
      } else {
        await api("/workers", { method: "POST", body: JSON.stringify({ name: wName, phone: wPhone, rfid_uid: wUid.toUpperCase() }) });
        setWMsg(`Karyawan ${wName} ditambah + tersimpan ke Supabase.`);
      }
      setWName(""); setWPhone(""); setWUid(""); setEditId(null);
      qc.invalidateQueries({ queryKey: ["workers"] });
      qc.invalidateQueries({ queryKey: ["payroll"] });
    } catch (err) {
      setWMsg(err instanceof Error ? `Gagal: ${err.message}` : "Gagal simpan");
    }
  }
  function mulaiEdit(w: any) {
    setEditId(w.id);
    setWName(w.name ?? "");
    setWPhone(w.phone ?? "");
    setWUid(w.rfid_uid ?? "");
    document.getElementById("kelola-karyawan")?.scrollIntoView({ behavior: "smooth" });
  }
  async function hapusWorker(id: string, name: string) {
    if (!confirm(`Hapus ${name}? Attendance + izin + akun terkait ikut terhapus.`)) return;
    await api(`/workers/${id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["workers"] });
    qc.invalidateQueries({ queryKey: ["payroll"] });
    qc.invalidateQueries({ queryKey: ["leaves"] });
  }
  async function hapusLeave(id: string) {
    if (!confirm("Hapus data izin ini?")) return;
    await api(`/leaves/${id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["leaves"] });
  }
  async function tambahDevice(e: React.FormEvent) {
    e.preventDefault();
    await api("/devices", { method: "POST", body: JSON.stringify({ device_id: devId, location: devLoc, secret: devSecret }) });
    setDevId(""); setDevLoc(""); setDevSecret("");
    qc.invalidateQueries({ queryKey: ["devices"] });
  }
  async function hapusDevice(id: string) {
    if (!confirm(`Hapus device ${id}?`)) return;
    await api(`/devices/${id}`, { method: "DELETE" });
    qc.invalidateQueries({ queryKey: ["devices"] });
  }

  const records: any[] = recent?.records ?? [];
  const today: string = recent?.today ?? "2026-09-09";
  const tarif = config?.tarif_harian ?? 120000;

  const present = workers.filter((w: any) => resolveStatus(w, records, today) === "hadir");
  const coverageOk = present.length >= 1;
  const pending = leaves.filter((l: any) => l.status === "pending");
  const decidedToday = leaves.filter((l: any) => l.date === today && l.status !== "pending");
  const emergencyToday = leaves.filter((l: any) => l.type === "darurat" && l.date === today);
  const totalPay = payroll.reduce((a: number, p: any) => a + (p.gross ?? 0), 0);
  const totalDays = payroll.reduce((a: number, p: any) => a + (p.hari_hadir ?? 0), 0);
  const rate = recent?.coverage ?? 100;

  const todayLong = fmtTanggalPanjang(today);
  const todayShort = new Date(today + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  async function act(id: string, action: "approve" | "reject") {
    await api(`/leaves/${id}/${action}`, { method: "POST" });
    qc.invalidateQueries({ queryKey: ["leaves"] });
  }

  function hariHadir(id: string): number {
    return payroll.find((p: any) => p.worker_id === id)?.hari_hadir ?? 0;
  }
  function izinDiambil(id: string): number {
    return leaves.filter((l: any) => (l.worker_id ?? l.workerId) === id && l.status !== "ditolak").length;
  }

  function jadwalNote(date: string, ids: string[]): string {
    if (date === today) {
      const cuti = leaves.filter((l: any) => l.date === date && l.status !== "ditolak");
      if (cuti.length > 0) {
        const c = cuti[0];
        return `Hari ini — ${(c.worker_name ?? c.workerName ?? "").split(" ")[0]} izin ${c.type}.`;
      }
      return "Hari ini — semua terjadwal hadir.";
    }
    const pendingList = leaves.filter((l: any) => l.date === date && l.status === "pending");
    if (pendingList.length > 0) {
      const p = pendingList[0];
      return `${(p.worker_name ?? p.workerName ?? "").split(" ")[0]} mengajukan izin ${p.reason}, menunggu persetujuan.`;
    }
    return ids.length >= 3 ? "Jadwal normal shift pagi." : "Jadwal akhir pekan, dua asisten.";
  }

  return (
    <>
      <TopNav
        dateLabel={todayShort}
        links={[
          { href: "#status-klinik", label: "Status" },
          { href: "#tim-hari-ini", label: "Tim Hari Ini" },
          { href: "#semua-karyawan", label: "Karyawan" },
          { href: "#kelola-karyawan", label: "Kelola" },
          { href: "#jadwal-minggu-ini", label: "Jadwal" },
          { href: "#izin-menunggu", label: "Izin" },
          { href: "/login", label: "Ganti Peran" },
        ]}
      />

      <div className="container" style={{ paddingTop: 16, display: "flex", justifyContent: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <button className="btn btn-primary" type="button" onClick={() => setAkunBuka(true)}>+ Buat akun karyawan</button>
        <LogoutButton />
      </div>

      <main id="content">
        {/* Status klinik */}
        <section className="section hero" id="status-klinik" aria-labelledby="judul-status">
          <div className="container stack" style={{ gap: 24 }}>
            <div>
              <p className="eyebrow">Dashboard dokter · dr. Santoso · {todayLong}</p>
              <h1 id="judul-status">Status klinik hari ini</h1>
              <p className="lead" style={{ marginTop: 12 }}>Data real-time via RFID — kehadiran asisten, daftar karyawan, jadwal jaga mingguan, dan permintaan izin yang menunggu keputusan Anda.</p>
            </div>
            <StatusCard
              variant="hadir" icon="check"
              title={coverageOk ? "Klinik Beroperasi Normal" : "Klinik Tidak Dapat Beroperasi"}
              sub={<><span className="num">{present.length}</span> asisten hadir · {coverageOk ? "Dokter dapat bekerja dengan nyaman" : "Dokter tidak boleh bekerja sendirian"}</>}
              kickerTop="Coverage rate" num={`${rate}%`} kickerBottom="bulan September"
            />
            <div className="grid-3">
              <Kpi icon="users" label="Kehadiran hari ini" value={`${present.length} / ${workers.length}`} sub={coverageOk ? "Klinik aman beroperasi" : "Klinik tidak dapat beroperasi"} tone={coverageOk ? "ok" : undefined} />
              <Kpi icon="check" label="Coverage bulan ini" value={`${rate}%`} sub="Hari kerja terpenuhi (data RFID)" tone={rate >= 90 ? "ok" : "warn"} />
              <Kpi icon="calendar" label="Total hari hadir tercatat" value={`${totalDays} hari`} sub="Data RFID tercatat bulan ini" />
              <Kpi icon="clock" label="Estimasi tagihan gaji" value={`Rp ${fmtIDR(Math.round(totalPay / 1000))} rb`} sub={`${workers.length} karyawan · Rp ${fmtIDR(tarif)}/hari`} />
              <Kpi icon="inbox" label="Izin menunggu keputusan" value={`${pending.length} permintaan`} sub={pending.length > 0 ? "Perlu persetujuan segera" : "Semua sudah ditangani"} tone={pending.length > 0 ? "warn" : "ok"} />
              <Kpi
                icon="bell" label="Izin darurat hari ini"
                value={emergencyToday.length > 0 ? `${emergencyToday.length} karyawan` : "Tidak ada"}
                sub={emergencyToday.length > 0 ? `${(emergencyToday[0].worker_name ?? "").split(" ")[0]} · pastikan ada pengganti` : "Tidak ada insiden darurat"}
              />
            </div>
          </div>
        </section>

        {/* Tim hari ini */}
        <section className="section" id="tim-hari-ini" aria-labelledby="judul-tim">
          <div className="container stack" style={{ gap: 24 }}>
            <div style={{ maxWidth: "60ch" }}>
              <p className="eyebrow">Kehadiran tim · Data RFID real-time</p>
              <h2 id="judul-tim">Siapa hadir hari ini?</h2>
              <p className="lead" style={{ marginTop: 12 }}>Kolom kiri berisi nama karyawan. Kolom kanan menunjukkan status masing-masing: hadir, izin, libur, atau absen.</p>
            </div>
            <TeamDuaKolom workers={workers} records={records} leaves={leaves} today={today} leftTitle="Daftar karyawan" idPrefix="tim" />
          </div>
        </section>

        {/* Semua karyawan */}
        <section className="section" id="semua-karyawan" aria-labelledby="judul-karyawan">
          <div className="container stack" style={{ gap: 24 }}>
            <div style={{ maxWidth: "60ch" }}>
              <p className="eyebrow">Data karyawan · versi dokter</p>
              <h2 id="judul-karyawan">Semua karyawan</h2>
              <p className="lead" style={{ marginTop: 12 }}>Tampilan ringkas untuk dokter: status, kehadiran, dan izin. Kolom fill obligation sengaja tidak ditampilkan di sini.</p>
            </div>
            <div className="table-wrap">
              <table className="ds-table">
                <thead><tr><th>Karyawan</th><th>Status</th><th>Hari hadir</th><th>Izin diambil</th><th>Bergabung</th></tr></thead>
                <tbody>
                  {workers.map((w: any) => {
                    const st = resolveStatus(w, records, today);
                    const gabung = w.join_date
                      ? new Date(w.join_date + "T00:00:00").toLocaleDateString("id-ID", { month: "short", year: "numeric" })
                      : "—";
                    return (
                      <tr key={w.id}>
                        <td>
                          <div className="row" style={{ gap: 10 }}>
                            <Avatar initials={w.initials} />
                            <div>
                              <div style={{ fontWeight: 600 }}>{w.name}</div>
                              <div className="meta num">{w.phone}</div>
                            </div>
                          </div>
                        </td>
                        <td><Badge status={st} /></td>
                        <td><span className="num" style={{ fontWeight: 700 }}>{hariHadir(w.id)}</span> <span className="meta">hari</span></td>
                        <td>{izinDiambil(w.id) > 0 ? <><span className="num">{izinDiambil(w.id)}</span> <span className="meta">hari</span></> : <span className="meta">—</span>}</td>
                        <td className="meta">{gabung}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="note"><strong>Catatan data:</strong> angka kehadiran dihitung dari rekap payroll API. Tanda <span className="meta">—</span> berarti belum ada izin tercatat, bukan nol kehadiran.</div>
            <div className="table-wrap">
              <table className="ds-table">
                <thead><tr><th>UID RFID</th><th>Aksi</th></tr></thead>
                <tbody>
                  {workers.map((w: any) => (
                    <tr key={w.id}>
                      <td className="num">{w.rfid_uid ?? "—"}</td>
                      <td>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button className="btn" type="button" style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }} onClick={() => mulaiEdit(w)}>Edit</button>
                          <button className="btn btn-reject" type="button" style={{ minHeight: 32, padding: "4px 10px", fontSize: 12 }} onClick={() => hapusWorker(w.id, w.name)}>Hapus</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Kelola karyawan (CRUD → Supabase) */}
        <section className="section" id="kelola-karyawan" aria-labelledby="judul-kelola">
          <div className="container stack" style={{ gap: 24 }}>
            <div style={{ maxWidth: "60ch" }}>
              <p className="eyebrow">CRUD karyawan · tersimpan ke Supabase</p>
              <h2 id="judul-kelola">{editId ? "Edit karyawan" : "Tambah karyawan baru"}</h2>
              <p className="lead" style={{ marginTop: 12 }}>POST /workers · PUT /workers/:id · DELETE /workers/:id. UID RFID wajib unik, contoh: A1B2C3D4.</p>
            </div>
            <div className="card">
              <div className="panel-h"><h3>{editId ? "Form edit" : "Form tambah"}</h3><span className="meta">{workers.length} karyawan</span></div>
              {wMsg && <div className="note" style={{ marginBottom: 16 }}>{wMsg}</div>}
              <form className="stack" onSubmit={simpanWorker}>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="w-nama">Nama lengkap</label>
                    <input className="input" id="w-nama" value={wName} onChange={(e) => setWName(e.target.value)} placeholder="Contoh: Fajar Nugroho" required minLength={2} />
                  </div>
                  <div className="field">
                    <label htmlFor="w-hp">No. HP</label>
                    <input className="input" id="w-hp" value={wPhone} onChange={(e) => setWPhone(e.target.value)} placeholder="08xx-xxxx-xxxx" />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="w-uid">UID Kartu RFID (unik)</label>
                  <input className="input num" id="w-uid" value={wUid} onChange={(e) => setWUid(e.target.value.toUpperCase())} placeholder="A1B2C3D4" required minLength={4} style={{ textTransform: "uppercase" }} />
                </div>
                <div style={{ display: "flex", gap: 12 }}>
                  <button className="btn btn-primary" type="submit">{editId ? "Simpan perubahan" : "Tambah karyawan"}</button>
                  {editId && <button className="btn" type="button" onClick={() => { setEditId(null); setWName(""); setWPhone(""); setWUid(""); }}>Batal</button>}
                </div>
              </form>
            </div>
            <div className="card">
              <div className="panel-h"><h3>Device RFID</h3><span className="meta">{devices.length} device · GET /devices</span></div>
              <div className="roster-list">
                {devices.map((d: any) => (
                  <div key={d.device_id} className="roster-row">
                    <div>
                      <p className="roster-name num">{d.device_id}</p>
                      <p className="roster-sub">{d.location} · mode {d.mode}</p>
                    </div>
                    <div className="roster-side">
                      <button className="btn" type="button" style={{ minHeight: 30, padding: "4px 10px", fontSize: 12 }} onClick={() => hapusDevice(d.device_id)}>Hapus</button>
                    </div>
                  </div>
                ))}
                {devices.length === 0 && <div className="empty">Belum ada device (mode memori tanpa Supabase menampilkan 1 device default di API).</div>}
              </div>
              <form className="stack" style={{ marginTop: 16 }} onSubmit={tambahDevice}>
                <div className="grid-2">
                  <div className="field"><label htmlFor="d-id">Device ID</label><input className="input num" id="d-id" value={devId} onChange={(e) => setDevId(e.target.value)} placeholder="pintu-belakang" required /></div>
                  <div className="field"><label htmlFor="d-loc">Lokasi</label><input className="input" id="d-loc" value={devLoc} onChange={(e) => setDevLoc(e.target.value)} placeholder="Pintu Belakang" required /></div>
                </div>
                <div className="field"><label htmlFor="d-sec">Secret (min 6)</label><input className="input" id="d-sec" type="password" value={devSecret} onChange={(e) => setDevSecret(e.target.value)} required minLength={6} /></div>
                <button className="btn" type="submit">Tambah device</button>
              </form>
            </div>
          </div>
        </section>

        {/* Jadwal mingguan — khusus Dokter/Admin */}
        <section className="section" id="jadwal-minggu-ini" aria-labelledby="judul-jadwal">
          <div className="container">
            <div className="row-between" style={{ marginBottom: 24, flexWrap: "wrap" }}>
              <div style={{ maxWidth: "60ch" }}>
                <p className="eyebrow">Jadwal klinik minggu ini · khusus dokter</p>
                <h2 id="judul-jadwal">Siapa berjaga kapan</h2>
                <p className="lead" style={{ marginTop: 12 }}>Jadwal jaga hanya tampil di dashboard dokter. Karyawan melihat status dan riwayatnya masing-masing.</p>
              </div>
              <span className="meta num">9–13 Sep 2026</span>
            </div>
            <div>
              {WEEK.map((d) => {
                const names = d.workerIds.map((id) => workers.find((w: any) => w.id === id)?.name?.split(" ")[0] ?? id);
                return (
                  <article key={d.date} className="log-row">
                    <span className="meta num">{fmtTanggalPendek(d.date)}{d.date === today ? " · Hari ini" : ""}</span>
                    <div>
                      <h3>{names.join(" · ")}</h3>
                      <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 14 }}>{jadwalNote(d.date, d.workerIds)}</p>
                    </div>
                    <span className="pull meta num">{d.workerIds.length} asisten</span>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Izin menunggu */}
        <section className="section" id="izin-menunggu" aria-labelledby="judul-izin">
          <div className="container stack" style={{ gap: 24 }}>
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <div style={{ maxWidth: "52ch" }}>
                <p className="eyebrow">Persetujuan dokter</p>
                <h2 id="judul-izin">Permintaan izin menunggu (<span className="num">{pending.length}</span>)</h2>
                <p className="lead" style={{ marginTop: 12 }}>Setujui atau tolak pengajuan di bawah. Keputusan langsung tercatat dan mengubah angka di atas.</p>
              </div>
            </div>
            <div className="stack" id="daftar-izin">
              {pending.map((r: any) => {
                const nama = r.worker_name ?? r.workerName ?? "—";
                const initials = nama.split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <div key={r.id} className="izin-card" data-izin={r.id}>
                    <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                      <Avatar initials={initials} />
                      <div>
                        <div style={{ fontWeight: 600 }}>{nama}</div>
                        <div className="meta">{fmtTanggalPanjang(r.date)} · <strong>{r.type === "darurat" ? "Darurat" : "Terencana"}</strong> · diajukan {r.submitted_at ?? r.submittedAt ?? "—"}</div>
                        <div style={{ fontSize: 13, marginTop: 4 }}>{r.reason}</div>
                      </div>
                    </div>
                    <div className="izin-actions">
                      <button className="btn btn-approve" type="button" onClick={() => act(r.id, "approve")}>Setujui</button>
                      <button className="btn btn-reject" type="button" onClick={() => act(r.id, "reject")}>Tolak</button>
                      <button className="btn" type="button" onClick={() => hapusLeave(r.id)}>Hapus</button>
                    </div>
                  </div>
                );
              })}
            </div>
            {pending.length === 0 && <div className="empty">Semua permintaan izin sudah ditangani. Tidak ada yang menunggu persetujuan.</div>}
            {decidedToday.length > 0 && (
              <div className="note"><strong>Sudah diputuskan hari ini:</strong> {decidedToday.map((r: any) => `izin ${r.type} ${(r.worker_name ?? "").split(" ")[0]} (${r.reason}) — ${r.status}`).join("; ")}.</div>
            )}
          </div>
        </section>

        {/* Penutup */}
        <section className="section" style={{ textAlign: "center" }} aria-labelledby="judul-tutup">
          <div className="container" style={{ maxWidth: 600 }}>
            <h2 id="judul-tutup">Butuh rekap bulan ini?</h2>
            <p className="lead" style={{ margin: "16px auto 32px" }}>Unduh ringkasan kehadiran, izin, dan estimasi gaji seluruh karyawan.</p>
            <button className="btn btn-primary" type="button" onClick={() => exportExcel(payroll, "rekap-september.xlsx")}>Unduh rekap September</button>
          </div>
        </section>
      </main>

      <PageFoot right="Dashboard dokter · data absensi via RFID" />

      {akunBuka && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) tutupAkun(); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="judul-akun">
            <div className="modal-head">
              <div>
                <p className="eyebrow">Buat akun karyawan · Supabase</p>
                <h3 id="judul-akun">Akun baru</h3>
              </div>
              <button className="btn" type="button" style={{ minHeight: 32, padding: "4px 10px" }} onClick={tutupAkun} aria-label="Tutup dialog">Tutup</button>
            </div>
            {akHasil ? (
              <div className="stack">
                <div className="note">Akun <strong>{akHasil.user.email}</strong> berhasil dibuat. Tersimpan ke tabel <span className="num">workers</span> dan <span className="num">users</span> di Supabase.</div>
                <div className="credential-box">
                  <div>Email: <strong>{akHasil.email}</strong></div>
                  <div>Password: <strong>{akHasil.password}</strong></div>
                  <div>UID RFID: <strong>{akHasil.rfid_uid}</strong></div>
                  <div>Role: <strong>{akHasil.user.role}</strong> · Initials: <strong>{akHasil.worker.initials}</strong></div>
                </div>
                <p className="meta">Simpan kredensial ini sekarang — password tidak ditampilkan lagi setelah dialog ditutup.</p>
                <button className="btn btn-primary" type="button" onClick={tutupAkun}>Selesai</button>
              </div>
            ) : (
              <form className="stack" onSubmit={buatAkun}>
                <p className="meta">Password dan UID RFID boleh dikosongkan — sistem akan membuatkan otomatis.</p>
                <div className="field">
                  <label htmlFor="ak-nama">Nama karyawan</label>
                  <input className="input" id="ak-nama" value={akNama} onChange={(e) => setAkNama(e.target.value)} placeholder="Contoh: Fajar Nugroho" required minLength={2} autoFocus />
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="ak-email">Email</label>
                    <input className="input" id="ak-email" type="email" value={akEmail} onChange={(e) => setAkEmail(e.target.value)} placeholder="fajar@sunnysmile.id" required />
                  </div>
                  <div className="field">
                    <label htmlFor="ak-phone">No. HP</label>
                    <input className="input" id="ak-phone" value={akPhone} onChange={(e) => setAkPhone(e.target.value)} placeholder="08xx-xxxx-xxxx" />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="ak-role">Role</label>
                  <select className="input" id="ak-role" value={akRole} onChange={(e) => setAkRole(e.target.value)}>
                    <option value="asisten">Asisten / karyawan</option>
                    <option value="dokter">Dokter</option>
                    <option value="admin">Admin</option>
                    <option value="hrd">HRD</option>
                  </select>
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="ak-pass">Password (opsional)</label>
                    <input className="input" id="ak-pass" type="text" value={akPassword} onChange={(e) => setAkPassword(e.target.value)} placeholder="Min. 8 karakter" minLength={8} maxLength={72} />
                  </div>
                  <div className="field">
                    <label htmlFor="ak-rfid">UID RFID (opsional)</label>
                    <input className="input num" id="ak-rfid" value={akRfid} onChange={(e) => setAkRfid(e.target.value.toUpperCase())} placeholder="A1B2C3D4" minLength={4} maxLength={32} style={{ textTransform: "uppercase" }} />
                  </div>
                </div>
                {akError && <div className="note">{akError}</div>}
                <div style={{ display: "flex", gap: 12 }}>
                  <button className="btn btn-primary" type="submit" disabled={akLoading}>{akLoading ? "Menyimpan…" : "Buat akun"}</button>
                  <button className="btn" type="button" onClick={tutupAkun}>Batal</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
