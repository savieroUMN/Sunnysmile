"use client";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "@/lib/api";
import { getSession } from "@/lib/auth";
import {
  TopNav, PageFoot, StatusCard, TeamDuaKolom, Badge, Avatar,
  fmtTanggalPanjang, fmtTanggalPendek,
  resolveStatus, checkInOf, type Presence,
} from "@/components/ui";
import { useLiveAttendance } from "@/components/live";
import { LogoutButton, RequireRole } from "@/components/auth";

const IzinSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib YYYY-MM-DD"),
  reason: z.string().min(3, "Alasan min. 3 huruf"),
  type: z.enum(["terencana", "darurat"]),
});
type IzinForm = z.infer<typeof IzinSchema>;

export default function Home() {
  return (
    <RequireRole allow="karyawan">
      <KaryawanPortal />
    </RequireRole>
  );
}

function KaryawanPortal() {
  useLiveAttendance();
  const qc = useQueryClient();
  const { data: workers = [] } = useQuery({ queryKey: ["workers"], queryFn: () => api<any[]>("/workers") });
  const { data: recent } = useQuery({ queryKey: ["recent"], queryFn: () => api<any>("/attendance/recent") });
  const { data: leaves = [] } = useQuery({ queryKey: ["leaves"], queryFn: () => api<any[]>("/leaves") });
  const { data: payroll = [] } = useQuery({ queryKey: ["payroll"], queryFn: () => api<any[]>("/payroll/summary") });

  const records: any[] = recent?.records ?? [];
  const today: string = recent?.today ?? "2026-09-09";

  const [meId, setMeId] = useState<string | null>(null);
  useEffect(() => {
    const s = getSession();
    if (s?.role === "karyawan" && s.workerId) setMeId((v) => v ?? s.workerId!);
  }, []);
  const me = workers.find((w: any) => w.id === (meId ?? workers[0]?.id)) ?? workers[0];
  const myId = me?.id ?? "w1";
  const myUid = me?.rfid_uid ?? "A1B2C3D4";

  const { data: myHistory } = useQuery({
    queryKey: ["my-history", myUid],
    queryFn: () => api<any>(`/schedule/daily?uid=${myUid}`),
    enabled: !!myUid,
  });
  const historyRows: any[] = useMemo(
    () => [...(myHistory?.records ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [myHistory],
  );

  const myPay = payroll.find((p: any) => p.worker_id === myId);
  const myDays = myPay?.hari_hadir ?? historyRows.filter((r) => r.status === "hadir").length;
  const myLeaves = leaves.filter((l: any) => (l.worker_id ?? l.workerId) === myId && l.status === "disetujui").length;
  const myFillLeft = myLeaves; // 1 izin = 1 kewajiban fill (API demo belum mencatat cover)
  const myRequests = leaves
    .filter((l: any) => (l.worker_id ?? l.workerId) === myId)
    .sort((a: any, b: any) => b.date.localeCompare(a.date));

  const myStatus: Presence = me ? resolveStatus(me, records, today) : "absen";
  const myCheckIn = me ? checkInOf(records, today, me.id) : null;
  const myLeave = leaves.find((l: any) => (l.worker_id ?? l.workerId) === myId && l.date === today);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 11) return "Selamat pagi";
    if (h < 15) return "Selamat siang";
    if (h < 19) return "Selamat sore";
    return "Selamat malam";
  }, []);

  const todayLong = fmtTanggalPanjang(today);
  const todayShort = new Date(today + "T00:00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  const jadwalHariIni = leaves.filter((l: any) => l.date === today && l.status === "disetujui");
  const fillNote = jadwalHariIni.length > 0
    ? `${jadwalHariIni.map((l: any) => l.worker_name ?? l.workerName).join(", ")} mengajukan izin ${jadwalHariIni[0].type} dan sudah disetujui. Jika ada karyawan yang absen tanpa keterangan, barisnya muncul di sini dengan lencana merah Absen.`
    : "Jika ada karyawan yang absen tanpa keterangan, barisnya muncul di sini dengan lencana merah Absen.";

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<IzinForm>({
    resolver: zodResolver(IzinSchema),
    defaultValues: { type: "terencana" },
  });
  const watchType = watch("type");
  const [izinOk, setIzinOk] = useState(false);
  const [izinErr, setIzinErr] = useState<string | null>(null);

  async function kirimIzin(form: IzinForm) {
    setIzinErr(null);
    try {
      await api("/leaves", {
        method: "POST",
        body: JSON.stringify({ worker_id: myId, type: form.type, date: form.date, reason: form.reason }),
      });
      setIzinOk(true);
      setTimeout(() => setIzinOk(false), 4000);
      reset({ type: "terencana" } as IzinForm);
      qc.invalidateQueries({ queryKey: ["leaves"] });
    } catch (e) {
      setIzinErr(e instanceof Error ? e.message : "Gagal kirim izin");
    }
  }

  async function hapusIzin(id: string) {
    if (!confirm("Hapus pengajuan izin ini?")) return;
    try {
      await api(`/leaves/${id}`, { method: "DELETE" });
      qc.invalidateQueries({ queryKey: ["leaves"] });
    } catch (e) {
      setIzinErr(e instanceof Error ? e.message : "Gagal hapus izin");
    }
  }

  const rangeLabel = historyRows.length > 0
    ? `${fmtTanggalPendek(historyRows[historyRows.length - 1].date).replace(/\d{4}/, "").trim()}–${fmtTanggalPendek(historyRows[0].date)}`
    : fmtTanggalPendek(today);

  return (
    <>
      <TopNav
        dateLabel={todayShort}
        links={[
          { href: "#sapaan", label: "Beranda" },
          { href: "#tim-hari-ini", label: "Tim Hari Ini" },
          { href: "#riwayat", label: "Riwayat" },
          { href: "#izin", label: "Izin" },
          { href: "/login", label: "Ganti Peran" },
        ]}
      />

      <div className="container" style={{ paddingTop: 16, display: "flex", justifyContent: "flex-end" }}>
        <LogoutButton />
      </div>

      <main id="content">
        {/* Sapaan */}
        <section className="section hero" id="sapaan" aria-labelledby="judul-sapaan">
          <div className="container stack" style={{ gap: 24 }}>
            <div>
              <p className="eyebrow">Portal karyawan · {todayLong}</p>
              <div className="sapaan-row" style={{ marginBottom: 12 }}>
                <Avatar initials={me?.initials ?? "··"} large />
                <h1 id="judul-sapaan">{greeting}, <span>{me?.name?.split(" ")[0] ?? "…"}</span></h1>
              </div>
              <p className="lead">Satu halaman untuk semua karyawan: status kamu hari ini, siapa saja yang hadir, riwayat absensi, dan pengajuan izin.</p>
            </div>
            {myStatus === "hadir" && (
              <StatusCard
                variant="hadir" icon="check" title="Sudah Hadir Hari Ini"
                sub={<>Scan RFID tercatat pukul <span className="num">{myCheckIn ?? "—"}</span> WIB · Klinik beroperasi normal</>}
                kickerTop="Hari kerja ke-" num={String(myDays)} kickerBottom="bulan ini"
              />
            )}
            {myStatus === "izin" && (
              <StatusCard
                variant="izin" icon="bell" title="Izin Hari Ini"
                sub={myLeave ? <>{myLeave.reason} · {myLeave.status === "disetujui" ? "sudah disetujui" : "menunggu persetujuan"}</> : "Izin — tidak hadir hari ini"}
                kickerTop="Sisa kewajiban fill" num={String(myFillLeft)} kickerBottom="slot"
              />
            )}
            {myStatus !== "hadir" && myStatus !== "izin" && (
              <StatusCard
                variant="libur" icon="calendar" title={myStatus === "libur" ? "Libur Hari Ini" : "Belum Tercatat Hari Ini"}
                sub={myStatus === "libur" ? "Tidak dijadwalkan. Tempelkan kartu RFID jika kamu menggantikan rekan." : "Belum ada scan RFID atas namamu hari ini."}
                kickerTop="Hari kerja ke-" num={String(myDays)} kickerBottom="bulan ini"
              />
            )}
          </div>
        </section>

        {/* Tim hari ini */}
        <section className="section" id="tim-hari-ini" aria-labelledby="judul-tim">
          <div className="container stack" style={{ gap: 24 }}>
            <div style={{ maxWidth: "60ch" }}>
              <p className="eyebrow">Kehadiran tim · Data RFID real-time</p>
              <h2 id="judul-tim">Siapa hadir hari ini?</h2>
              <p className="lead" style={{ marginTop: 12 }}>Kolom kiri berisi nama rekan. Kolom kanan menunjukkan status masing-masing: hadir, izin, libur, atau absen.</p>
            </div>
            <TeamDuaKolom workers={workers} records={records} leaves={leaves} today={today} meId={myId} leftTitle="Daftar rekan" idPrefix="tim" note={<><strong>Catatan fill:</strong> {fillNote}</>} />
          </div>
        </section>

        {/* Riwayat */}
        <section className="section" id="riwayat" aria-labelledby="judul-riwayat">
          <div className="container stack" style={{ gap: 24 }}>
            <div className="row-between" style={{ flexWrap: "wrap" }}>
              <div style={{ maxWidth: "52ch" }}>
                <p className="eyebrow">Riwayat absensi · via RFID</p>
                <h2 id="judul-riwayat">Kehadiran {me?.name ?? "—"}</h2>
                <p className="lead" style={{ marginTop: 12 }}>Rekap harian milik karyawan yang sedang dilihat. Baris hari ini selalu di paling atas.</p>
              </div>
              <span className="meta num">{rangeLabel}</span>
            </div>
            {historyRows.length > 0 ? (
              <div className="table-wrap">
                <table className="ds-table">
                  <thead><tr><th>Tanggal</th><th>Masuk</th><th>Pulang</th><th>Status</th></tr></thead>
                  <tbody>
                    {historyRows.map((r: any) => {
                      const isToday = r.date === today;
                      return (
                        <tr key={r.date} className={isToday ? "row-today" : undefined}>
                          <td>{fmtTanggalPendek(r.date)}{isToday && <span className="badge badge-hadir" style={{ marginLeft: 8 }}>Hari ini</span>}</td>
                          <td className={r.check_in ? "num" : "meta"}>{r.check_in ?? "—"}</td>
                          <td className={r.check_out ? "num" : "meta"}>{r.check_out ?? (r.status === "hadir" ? "Belum" : "—")}</td>
                          <td><Badge status={r.status} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="placeholder-box">Riwayat milik karyawan ini belum dimuat — data contoh riwayat hanya tersedia untuk {workers[0]?.name ?? "—"}.</div>
            )}
            <div className="legend" aria-label="Arti setiap lencana status">
              <Badge status="hadir" /><Badge status="izin" /><Badge status="libur" /><Badge status="absen" />
              <span className="meta">Absen = tanpa keterangan</span>
            </div>
          </div>
        </section>

        {/* Ajukan izin */}
        <section className="section" id="izin" aria-labelledby="judul-izin-baru">
          <div className="container stack" style={{ gap: 24 }}>
            <div style={{ maxWidth: "60ch" }}>
              <p className="eyebrow">Izin · terencana & darurat</p>
              <h2 id="judul-izin-baru">Ajukan izin</h2>
              <p className="lead" style={{ marginTop: 12 }}>Satu skema Zod dipakai API dan form ini. Setiap izin menambah 1 kewajiban fill.</p>
            </div>
            <div className="grid-2">
              <div className="card">
                <div className="panel-h"><h3>Formulir izin</h3><span className="meta">RHF + Zod → POST /leaves</span></div>
                {izinOk && <div className="note" style={{ marginBottom: 16 }}><strong>Terkirim.</strong> Permintaan izin tersimpan ke Supabase.</div>}
                {izinErr && <div className="note" role="alert" style={{ marginBottom: 16 }}><strong>Gagal.</strong> {izinErr}</div>}
                <form className="stack" onSubmit={handleSubmit(kirimIzin)}>
                  <div className="field">
                    <label htmlFor="izin-tanggal">Tanggal izin</label>
                    <input className="input" id="izin-tanggal" type="date" {...register("date")} />
                    {errors.date && <span className="meta">{errors.date.message}</span>}
                  </div>
                  <div className="field">
                    <label htmlFor="izin-jenis">Jenis izin</label>
                    <div className="tabs" role="tablist" aria-label="Jenis izin">
                      {(["terencana", "darurat"] as const).map((t) => (
                        <button key={t} type="button" role="tab" aria-selected={watchType === t} className="tab" onClick={() => setValue("type", t)}>
                          {t === "terencana" ? "Terencana" : "Darurat"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="izin-alasan">Alasan</label>
                    <textarea className="input" id="izin-alasan" rows={3} placeholder="Tuliskan alasan izin kamu..." {...register("reason")} />
                    {errors.reason && <span className="meta">{errors.reason.message}</span>}
                  </div>
                  <button className="btn btn-primary" type="submit">Kirim permintaan izin</button>
                </form>
              </div>
              <div className="card">
                <div className="panel-h"><h3>Riwayat izin saya</h3><span className="meta">{myRequests.length} pengajuan</span></div>
                {myRequests.length === 0 && <div className="empty">Belum ada pengajuan izin.</div>}
                <div className="roster-list">
                  {myRequests.map((r: any) => (
                    <div key={r.id} className="roster-row">
                      <div>
                        <p className="roster-name">{fmtTanggalPendek(r.date)} · {r.type}</p>
                        <p className="roster-sub">{r.reason}</p>
                      </div>
                      <div className="roster-side" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span className={`badge ${r.status === "disetujui" ? "badge-done" : r.status === "ditolak" ? "badge-tolak" : "badge-izin"}`}>{r.status}</span>
                        {r.status === "pending" && (
                          <button className="btn" type="button" style={{ minHeight: 30, padding: "4px 10px", fontSize: 12 }} onClick={() => hapusIzin(r.id)}>Hapus</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bantuan RFID */}
        <section className="section" style={{ textAlign: "center" }} aria-labelledby="judul-bantuan">
          <div className="container" style={{ maxWidth: 600 }}>
            <h2 id="judul-bantuan">Kartu RFID tidak terbaca?</h2>
            <p className="lead" style={{ margin: "16px auto 32px" }}>Laporkan ke admin agar kehadiran kamu tetap tercatat dan tidak dihitung absen.</p>
            <button className="btn btn-primary" type="button" onClick={() => document.getElementById("izin")?.scrollIntoView({ behavior: "smooth" })}>Lapor ke admin</button>
          </div>
        </section>
      </main>

      <PageFoot right="Portal karyawan · data absensi via RFID" />
    </>
  );
}
