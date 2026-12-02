"use client";
import Link from "next/link";
import { useMemo, useState, type ReactElement, type ReactNode } from "react";

/* ── Ikon garis (gaya ZIP: stroke currentColor, ukuran diatur CSS induk) ── */
export function Icon({ name, className }: { name: string; className?: string }) {
  const icons: Record<string, ReactElement> = {
    home: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0h6" />
      </svg>
    ),
    clipboard: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
    calendar: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
    hand: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
      </svg>
    ),
    building: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
    users: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5M16 5.5a3 3 0 010 5.8M17.5 14.7c1.7.7 2.7 2 3 4.3" />
      </svg>
    ),
    creditcard: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    ),
    inbox: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <path d="M4 5h16v11H9l-5 4V5z" />
      </svg>
    ),
    wifi: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
      </svg>
    ),
    warning: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    check: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M4 12.5l5 5L20 6.5" />
      </svg>
    ),
    checkcircle: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    bell: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <path d="M12 4a7 7 0 017 7v4l1.5 2.5h-17L5 15v-4a7 7 0 017-7zM10 20a2 2 0 004 0" />
      </svg>
    ),
    cross: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    ),
    coins: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" />
      </svg>
    ),
    clock: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" />
      </svg>
    ),
    list: (
      <svg width="16" height="16" style={{ flexShrink: 0 }} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
        <path d="M4 7h16M4 12h10M4 17h16" />
      </svg>
    ),
  };
  return icons[name] ?? <span className={className} />;
}

/* ── Topnav persis ZIP ── */
export function TopNav({ links, dateLabel }: { links: { href: string; label: string }[]; dateLabel: string }) {
  return (
    <header className="topnav">
      <div className="container topnav-inner">
        <span className="logo">SunnySmile</span>
        <nav aria-label="Navigasi portal">
          {links.map((l) =>
            l.href.startsWith("#") ? (
              <a key={l.href + l.label} href={l.href}>{l.label}</a>
            ) : (
              <Link key={l.href + l.label} href={l.href as never}>{l.label}</Link>
            ),
          )}
        </nav>
        <div className="row" style={{ gap: 12 }}>
          <span className="pill"><span className="dot" />RFID Online</span>
          <span className="meta num">{dateLabel}</span>
        </div>
      </div>
    </header>
  );
}

/* ── Footer persis ZIP ── */
export function PageFoot({ right }: { right: string }) {
  return (
    <footer className="pagefoot">
      <div className="container row-between">
        <span>© SunnySmile · 2026</span>
        <span className="meta">{right}</span>
      </div>
    </footer>
  );
}

/* ── Badge + Avatar persis ZIP ── */
export function Badge({ status, label }: { status: "hadir" | "izin" | "libur" | "absen"; label?: string }) {
  const text = label ?? status[0].toUpperCase() + status.slice(1);
  return (
    <span className={`badge badge-${status}`}><span className="dot" />{text}</span>
  );
}

export function Avatar({ initials, large }: { initials: string; large?: boolean }) {
  return <div className={large ? "avatar avatar-lg" : "avatar"} aria-hidden="true">{initials}</div>;
}

/* ── Kartu status persis ZIP ── */
export function StatusCard({
  variant,
  title,
  sub,
  kickerTop,
  num,
  kickerBottom,
  icon,
}: {
  variant: "hadir" | "izin" | "libur";
  title: string;
  sub: ReactNode;
  kickerTop: string;
  num: string;
  kickerBottom: string;
  icon: string;
}) {
  const cls = variant === "hadir" ? "status-card" : `status-card is-${variant}`;
  return (
    <div className={cls} role="status" aria-live="polite">
      <div className="status-left">
        <div className="status-icon" aria-hidden="true"><Icon name={icon} /></div>
        <div>
          <div className="status-title">{title}</div>
          <div className="status-sub">{sub}</div>
        </div>
      </div>
      <div className="status-right">
        <div className="status-kicker">{kickerTop}</div>
        <div className="status-num num">{num}</div>
        <div className="status-kicker">{kickerBottom}</div>
      </div>
    </div>
  );
}

/* ── Tipe data live API ── */
export type WorkerLike = {
  id: string;
  name: string;
  initials: string;
  phone?: string;
  join_date?: string;
  status_today?: string;
  status?: string;
};
export type RecordLike = {
  worker_id?: string;
  workerId?: string;
  date: string;
  check_in?: string | null;
  checkIn?: string | null;
  check_out?: string | null;
  checkOut?: string | null;
  status?: string;
};
export type LeaveLike = {
  id: string;
  worker_id?: string;
  workerId?: string;
  worker_name?: string;
  workerName?: string;
  type: string;
  date: string;
  reason: string;
  status: string;
  submitted_at?: string;
  submittedAt?: string;
};

export type Presence = "hadir" | "izin" | "libur" | "absen";

export function resolveStatus(w: WorkerLike, records: RecordLike[], today?: string): Presence {
  const rec = records.find((r) => (r.worker_id ?? r.workerId) === w.id && (!today || r.date === today));
  const s = rec?.status ?? w.status_today ?? (w as { status?: string }).status ?? "absen";
  return (["hadir", "izin", "libur", "absen"] as const).includes(s as Presence) ? (s as Presence) : "absen";
}

export function checkInOf(records: RecordLike[], today: string | undefined, workerId: string): string | null {
  const rec = records.find((r) => (r.worker_id ?? r.workerId) === workerId && (!today || r.date === today));
  return (rec?.check_in ?? rec?.checkIn ?? null) as string | null;
}

export function leaveOf(leaves: LeaveLike[], workerId: string, today?: string): LeaveLike | undefined {
  return leaves.find((l) => (l.worker_id ?? l.workerId) === workerId && (!today || l.date === today));
}

const STATUS_LABEL: Record<Presence, string> = { hadir: "Hadir", izin: "Izin", libur: "Libur", absen: "Absen" };

/* ── Panel tim dua kolom persis ZIP ── */
type Filter = "semua" | Presence;
const FILTERS: { key: Filter; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "hadir", label: "Hadir" },
  { key: "izin", label: "Izin" },
  { key: "libur", label: "Libur" },
  { key: "absen", label: "Absen" },
];

function leftNote(st: Presence, w: WorkerLike, leaves: LeaveLike[], today?: string): string {
  if (st === "hadir") return "Terjadwal hari ini";
  if (st === "izin") {
    const lv = leaveOf(leaves, w.id, today);
    return lv?.status === "disetujui" ? "Izin disetujui" : "Izin menunggu";
  }
  if (st === "libur") return "Tidak dijadwalkan";
  return "Tanpa keterangan";
}

function rightNote(st: Presence, checkIn: string | null, w: WorkerLike, leaves: LeaveLike[], today?: string): string {
  if (st === "hadir") return checkIn ? `Masuk ${checkIn} WIB · Scan tercatat` : "Scan masuk tercatat";
  if (st === "izin") {
    const lv = leaveOf(leaves, w.id, today);
    return lv ? `Izin ${lv.type}` : "Izin — tidak hadir hari ini";
  }
  if (st === "libur") return "Tidak dijadwalkan hari ini";
  return "Tanpa keterangan";
}

export function TeamDuaKolom({
  workers,
  records,
  leaves,
  today,
  meId,
  leftTitle,
  note,
  idPrefix = "tim",
}: {
  workers: WorkerLike[];
  records: RecordLike[];
  leaves: LeaveLike[];
  today: string;
  meId?: string;
  leftTitle: string;
  note?: ReactNode;
  idPrefix?: string;
}) {
  const [filter, setFilter] = useState<Filter>("semua");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { semua: workers.length, hadir: 0, izin: 0, libur: 0, absen: 0 };
    for (const w of workers) c[resolveStatus(w, records, today)] += 1;
    return c;
  }, [workers, records, today]);

  const visible = useMemo(() => {
    const q = query.toLowerCase().trim();
    return workers.filter((w) => {
      const s = resolveStatus(w, records, today);
      return (filter === "semua" || s === filter) && (!q || w.name.toLowerCase().includes(q));
    });
  }, [workers, records, today, filter, query]);

  return (
    <>
      <div className="controls">
        <div className="tabs" role="tablist" aria-label="Saring berdasarkan status">
          {FILTERS.map((t) => (
            <button key={t.key} className="tab" role="tab" aria-selected={filter === t.key} data-filter={t.key} onClick={() => setFilter(t.key)}>
              {t.label} <span className="count num">{counts[t.key]}</span>
            </button>
          ))}
        </div>
        <div className="search-wrap field">
          <label htmlFor={`${idPrefix}-cari`}>Cari nama {meId ? "rekan" : "karyawan"}</label>
          <input className="input" id={`${idPrefix}-cari`} type="search" placeholder="Contoh: Cantika" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <p className="meta" aria-live="polite">Menampilkan {visible.length} dari {workers.length} karyawan</p>
      <div className="grid-2">
        <div className="card" aria-labelledby={`${idPrefix}-judul-nama`}>
          <div className="panel-h">
            <h3 id={`${idPrefix}-judul-nama`}>{leftTitle}</h3>
            <span className="meta">Nama · kontak</span>
          </div>
          <div className="roster-list">
            {visible.map((w) => {
              const st = resolveStatus(w, records, today);
              return (
                <div key={w.id} className="roster-row" data-id={w.id} data-status={st} data-name={w.name}>
                  <Avatar initials={w.initials} />
                  <div>
                    <p className="roster-name">{w.name}{meId === w.id && <span className="kamu-tag">Kamu</span>}</p>
                    <p className="roster-sub num">{w.phone ?? "—"} · {leftNote(st, w, leaves, today)}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {visible.length === 0 && <div className="empty">Tidak ada nama yang cocok dengan saringan ini.</div>}
        </div>
        <div className="card" aria-labelledby={`${idPrefix}-judul-status`}>
          <div className="panel-h">
            <h3 id={`${idPrefix}-judul-status`}>Status kehadiran</h3>
            <span className="meta">Hadir · izin · libur · absen</span>
          </div>
          <div className="roster-list">
            {visible.map((w) => {
              const st = resolveStatus(w, records, today);
              return (
                <div key={w.id} className="roster-row" data-id={w.id} data-status={st} data-name={w.name}>
                  <div>
                    <p className="roster-name">{w.name}</p>
                    <p className="roster-time num">{rightNote(st, checkInOf(records, today, w.id), w, leaves, today)}</p>
                  </div>
                  <div className="roster-side"><Badge status={st} /></div>
                </div>
              );
            })}
          </div>
          {visible.length === 0 && <div className="empty">Tidak ada status yang cocok dengan saringan ini.</div>}
          <div className="legend" aria-label="Arti setiap lencana">
            {(["hadir", "izin", "libur", "absen"] as const).map((s) => (
              <Badge key={s} status={s} />
            ))}
            <span className="meta">Absen = tanpa keterangan{meId ? " · belum ada hari ini" : ""}</span>
          </div>
        </div>
      </div>
      {note && <div className="note">{note}</div>}
    </>
  );
}

/* ── KPI + kartu izin persis ZIP ── */
export function Kpi({ icon, label, value, sub, tone }: { icon: string; label: string; value: string; sub: string; tone?: "ok" | "warn" }) {
  return (
    <div className="kpi">
      <div className="kpi-mark" aria-hidden="true"><Icon name={icon} /></div>
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value num${tone ? ` kpi-${tone}` : ""}`}>{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

export function fmtIDR(n: number): string {
  return new Intl.NumberFormat("id-ID").format(n);
}

export function fmtTanggalPanjang(iso: string): string {
  try {
    return new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  } catch {
    return iso;
  }
}

export function fmtTanggalPendek(iso: string): string {
  try {
    return new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });
  } catch {
    return iso;
  }
}
