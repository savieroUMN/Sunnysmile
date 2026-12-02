// Sesi login demo di FRONTEND (localStorage). Backend tetap verifikasi JWT untuk /admin & /hrd.
// Dokter: POST /auth/login (admin@sunnysmile.id / admin123) → simpan token + role.
// Karyawan: pilih nama (demo UTS, tanpa password) → simpan workerId + role.

export type Role = "dokter" | "karyawan";

export interface Session {
  role: Role;
  email?: string;
  workerId?: string;
  name?: string;
  token?: string;
}

const KEY = "sunnysmile_session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (s.role !== "dokter" && s.role !== "karyawan") return null;
    return s;
  } catch {
    return null;
  }
}

export function setSession(s: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  window.localStorage.removeItem(KEY);
}
