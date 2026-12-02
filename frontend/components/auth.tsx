"use client";
import { type Role, type Session, clearSession, getSession } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function useSession(): Session | null {
  const [s, setS] = useState<Session | null>(null);
  useEffect(() => {
    setS(getSession());
  }, []);
  return s;
}

// Paksa login dulu. allow = peran yang boleh buka halaman ini.
export function RequireRole({
  allow,
  children,
}: { allow: Role; children: React.ReactNode }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/login");
      return;
    }
    if (s.role !== allow) {
      router.replace(s.role === "dokter" ? "/admin" : "/");
      return;
    }
    setOk(true);
  }, [router, allow]);

  if (!ok)
    return (
      <main className="section">
        <div className="container">
          <p className="meta">Memeriksa sesi login…</p>
        </div>
      </main>
    );
  return <>{children}</>;
}

export function LogoutButton() {
  const router = useRouter();
  const s = useSession();
  if (!s) return null;
  return (
    <button
      className="btn"
      type="button"
      style={{
        minHeight: 36,
        padding: "6px 12px",
        fontSize: 13,
        border: "1px solid var(--border)",
        background: "var(--surface)",
      }}
      onClick={() => {
        clearSession();
        router.replace("/login");
      }}
      title={
        s.role === "dokter"
          ? `Keluar (${s.email ?? "dokter"})`
          : `Keluar (${s.name ?? "karyawan"})`
      }
    >
      Keluar
      {s.role === "dokter"
        ? " · Dokter"
        : ` · ${s.name?.split(" ")[0] ?? "Karyawan"}`}
    </button>
  );
}
