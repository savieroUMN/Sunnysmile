"use client";
import { PageFoot, TopNav } from "@/components/ui";
import { API } from "@/lib/api";
import { getSession, setSession } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Sudah login? Langsung ke halaman sesuai peran.
    const s = getSession();
    if (s) {
      router.replace(s.role === "dokter" ? "/admin" : "/");
      return;
    }
    emailRef.current?.focus();
  }, [router]);

  async function masuk(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok)
        throw new Error(
          "Email atau password salah. Periksa kembali akun kamu.",
        );
      const data = await res.json();
      const rawRole = data.user?.role as string | undefined;
      const role =
        rawRole === "asisten" || rawRole === "karyawan"
          ? "karyawan"
          : rawRole === "dokter" || rawRole === "admin" || rawRole === "hrd"
            ? "dokter"
            : null;
      if (!role || !data.access_token)
        throw new Error("Respon login dari server tidak valid.");
      if (role === "karyawan") {
        setSession({
          role: "karyawan",
          email,
          workerId: data.user?.worker_id ?? undefined,
          name: data.user?.name ?? undefined,
          token: data.access_token,
        });
        router.replace("/");
      } else {
        setSession({ role: "dokter", email, token: data.access_token });
        router.replace("/admin");
      }
    } catch (e: unknown) {
      if (e instanceof TypeError)
        setErr("Tidak dapat terhubung ke server. Pastikan backend aktif.");
      else
        setErr(
          e instanceof Error ? e.message : "Gagal masuk. Coba lagi nanti.",
        );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <TopNav
        dateLabel="Portal Klinik Gigi"
        links={[{ href: "/login", label: "Login" }]}
      />
      <main id="content">
        <section className="section hero" aria-labelledby="judul-login">
          <div className="container">
            <div className="card login-card">
              <div className="stack" style={{ gap: 22 }}>
                <div className="row" style={{ gap: 12 }}>
                  <span className="login-mark" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="4" />
                      <path
                        strokeLinecap="round"
                        d="M12 3v2m0 14v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3 12h2m14 0h2M5.6 18.4L7 17M17 7l1.4-1.4"
                      />
                    </svg>
                  </span>
                  <span className="login-wordmark">SunnySmile</span>
                </div>

                <div>
                  <p className="eyebrow">Portal Absensi RFID</p>
                  <h1
                    id="judul-login"
                    style={{ fontSize: "clamp(26px, 4vw, 32px)" }}
                  >
                    Masuk ke akun kamu
                  </h1>
                  <p className="lead" style={{ fontSize: 15, marginTop: 10 }}>
                    Masukkan email dan password akun kamu untuk melanjutkan.
                    Dokter masuk ke dashboard, karyawan masuk ke portal
                    kehadiran.
                  </p>
                </div>

                {err && (
                  <div className="note" role="alert">
                    <strong>Gagal masuk.</strong> {err}
                  </div>
                )}

                <form className="stack" onSubmit={masuk}>
                  <div className="field">
                    <label htmlFor="login-email">Email</label>
                    <input
                      className="input"
                      id="login-email"
                      type="email"
                      ref={emailRef}
                      placeholder="nama@sunnysmile.id"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="login-pass">Password</label>
                    <div className="login-pass-wrap">
                      <input
                        className="input"
                        id="login-pass"
                        type={showPass ? "text" : "password"}
                        placeholder="Masukkan password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className="login-eye"
                        onClick={() => setShowPass((v) => !v)}
                        aria-label={
                          showPass
                            ? "Sembunyikan password"
                            : "Tampilkan password"
                        }
                        aria-pressed={showPass}
                      >
                        {showPass ? "Sembunyi" : "Lihat"}
                      </button>
                    </div>
                  </div>
                  <button
                    className="btn btn-primary"
                    type="submit"
                    disabled={loading}
                    style={{ width: "100%" }}
                  >
                    {loading ? "Memeriksa…" : "Masuk"}
                  </button>
                </form>

                <p className="meta" style={{ textAlign: "center", margin: 0 }}>
                  Lupa password? Hubungi admin klinik untuk reset akun.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <PageFoot right="Login · Portal Absensi RFID SunnySmile" />
    </>
  );
}
