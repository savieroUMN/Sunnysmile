"use client";
import { useState } from "react";
import { API, api } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { PageFoot, TopNav } from "@/components/ui";
import { LogoutButton, RequireRole } from "@/components/auth";

type Result = { ok: boolean; status: number; body: unknown } | null;

async function rawFetch(path: string, init?: RequestInit): Promise<Result> {
  try {
    const res = await fetch(`${API}${path}`, init);
    let body: unknown;
    const text = await res.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    return { ok: res.ok, status: res.status, body };
  } catch (e) {
    return { ok: false, status: 0, body: String(e) };
  }
}

function Box({ title, result }: { title: string; result: Result }) {
  if (!result) return null;
  return (
    <div className="note" style={{ marginTop: 12, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
      <strong>{title}</strong>
      <div className="meta" style={{ marginTop: 6 }}>
        HTTP {result.status} {result.ok ? "(OK)" : "(Ditolak/Gagal)"}
      </div>
      <pre style={{ margin: "8px 0 0", fontSize: 12, overflowX: "auto" }}>
        {JSON.stringify(result.body, null, 2)}
      </pre>
    </div>
  );
}

export default function SimulasiPage() {
  return (
    <RequireRole allow="dokter">
      <Simulasi />
    </RequireRole>
  );
}

function Simulasi() {
  // --- AuthN: login test ---
  const [loginEmail, setLoginEmail] = useState("aisyah@sunnysmile.id");
  const [loginPass, setLoginPass] = useState("salah123");
  const [loginRes, setLoginRes] = useState<Result>(null);

  async function testLogin(e: React.FormEvent) {
    e.preventDefault();
    const r = await rawFetch("/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: loginEmail, password: loginPass }),
    });
    setLoginRes(r);
  }

  // --- AuthZ: protected API ---
  const [apiRes, setApiRes] = useState<Result>(null);
  async function testNoToken() {
    const r = await rawFetch("/workers");
    setApiRes(r);
  }
  async function testWithToken() {
    const s = getSession();
    if (!s?.token) {
      setApiRes({ ok: false, status: 0, body: "Tidak ada token di session. Login dulu." });
      return;
    }
    const r = await rawFetch("/workers", {
      headers: { authorization: `Bearer ${s.token}` },
    });
    setApiRes(r);
  }

  // --- IoT scan simulation ---
  const [devId, setDevId] = useState("pintu-utama");
  const [devSecret, setDevSecret] = useState("sunnysmile-dev-001");
  const [uid, setUid] = useState("A1B2C3D4");
  const [arah, setArah] = useState<"masuk" | "pulang">("masuk");
  const [scanRes, setScanRes] = useState<Result>(null);

  function preset(kind: "valid" | "unknown" | "badsecret") {
    setUid("A1B2C3D4");
    setArah("masuk");
    if (kind === "valid") {
      setDevId("pintu-utama");
      setDevSecret("sunnysmile-dev-001");
    } else if (kind === "unknown") {
      setDevId("device-tidak-terdaftar");
      setDevSecret("asalaja");
    } else {
      setDevId("pintu-utama");
      setDevSecret("secret-salah");
    }
  }

  async function testScan(e: React.FormEvent) {
    e.preventDefault();
    const waktu = new Date().toISOString();
    const r = await rawFetch("/scan", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-device-id": devId,
        "x-device-secret": devSecret,
      },
      body: JSON.stringify({ uid, waktu, arah, device_id: devId }),
    });
    setScanRes(r);
  }

  return (
    <>
      <TopNav
        dateLabel="Simulasi Auth & IoT"
        links={[
          { href: "/admin", label: "Admin" },
          { href: "/simulasi", label: "Simulasi" },
          { href: "/login", label: "Ganti Peran" },
        ]}
      />
      <div className="container" style={{ paddingTop: 16, display: "flex", justifyContent: "flex-end" }}>
        <LogoutButton />
      </div>

      <main id="content">
        <section className="section hero" aria-labelledby="judul-simulasi">
          <div className="container stack" style={{ gap: 16, maxWidth: 900 }}>
            <div>
              <p className="eyebrow">Demo tanpa DevTools & tanpa Postman · Tanpa alat IoT fisik</p>
              <h1 id="judul-simulasi">Simulasi Authentication & Authorization</h1>
              <p className="lead" style={{ marginTop: 12 }}>
                Halaman ini mensimulasikan login (AuthN), akses API terproteksi (AuthZ), dan
                scan RFID dari perangkat IoT (AuthN device) langsung dari browser.
              </p>
            </div>
          </div>
        </section>

        {/* A: Authentication */}
        <section className="section" aria-labelledby="judul-authn">
          <div className="container stack" style={{ gap: 16, maxWidth: 900 }}>
            <div>
              <p className="eyebrow">Bagian A</p>
              <h2 id="judul-authn">Simulasi Authentication (Login)</h2>
              <p className="lead" style={{ marginTop: 8 }}>
                Uji verifikasi identitas user. Password salah harus ditolak (401). Password benar
                harus mengembalikan token.
              </p>
            </div>
            <div className="card">
              <div className="panel-h">
                <h3>POST /auth/login</h3>
                <span className="meta">backend/src/index.ts:106-122 · bcrypt verify</span>
              </div>
              <form className="stack" onSubmit={testLogin}>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="s-email">Email</label>
                    <input className="input" id="s-email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="s-pass">Password</label>
                    <input className="input" id="s-pass" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn" type="button" onClick={() => { setLoginEmail("aisyah@sunnysmile.id"); setLoginPass("salah123"); }}>Preset: Password Salah</button>
                  <button className="btn" type="button" onClick={() => { setLoginEmail("aisyah@sunnysmile.id"); setLoginPass("karyawan123"); }}>Preset: Password Benar</button>
                  <button className="btn btn-primary" type="submit">Kirim Login</button>
                </div>
              </form>
              <Box title="Hasil Authentication" result={loginRes} />
            </div>
          </div>
        </section>

        {/* B: Authorization API */}
        <section className="section" aria-labelledby="judul-authz">
          <div className="container stack" style={{ gap: 16, maxWidth: 900 }}>
            <div>
              <p className="eyebrow">Bagian B</p>
              <h2 id="judul-authz">Simulasi Authorization (API Terproteksi)</h2>
              <p className="lead" style={{ marginTop: 8 }}>
                Endpoint seperti <code>/workers</code> dilindungi middleware JWT
                (<code>backend/src/index.ts:125-138</code>). Tanpa token harus ditolak.
                Dengan token session yang valid, akses diizinkan.
              </p>
            </div>
            <div className="card">
              <div className="panel-h">
                <h3>GET /workers</h3>
                <span className="meta">requireAdmin + verifyAccess</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn" type="button" onClick={testNoToken}>Tes Tanpa Token (Harus 401)</button>
                <button className="btn btn-primary" type="button" onClick={testWithToken}>Tes Dengan Token Session (Harus 200)</button>
              </div>
              <Box title="Hasil Authorization API" result={apiRes} />
            </div>
            <div className="note">
              <strong>Catatan Authorization UI:</strong> Untuk bukti role-based access di frontend,
              login sebagai <code>aisyah@sunnysmile.id</code> (karyawan), lalu ketik
              <code> http://localhost:3001/admin </code> di address bar. Kamu akan di-redirect karena
              <code> frontend/components/auth.tsx:28-31 </code> mengecek <code>s.role !== allow</code>.
            </div>
          </div>
        </section>

        {/* C: IoT device simulation */}
        <section className="section" aria-labelledby="judul-iot">
          <div className="container stack" style={{ gap: 16, maxWidth: 900 }}>
            <div>
              <p className="eyebrow">Bagian C</p>
              <h2 id="judul-iot">Simulasi Perangkat IoT (Tanpa Alat Fisik)</h2>
              <p className="lead" style={{ marginTop: 8 }}>
                Menggantikan ESP32/RFID reader. Endpoint <code>POST /scan</code> memverifikasi
                <code> X-Device-Id</code> dan <code>X-Device-Secret</code>
                (<code>backend/src/index.ts:143-156</code>, <code>backend/src/auth.ts:40-43</code>).
              </p>
            </div>
            <div className="card">
              <div className="panel-h">
                <h3>POST /scan (Simulasi RFID Tap)</h3>
                <span className="meta">Device auth + rate limit</span>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                <button className="btn" type="button" onClick={() => preset("valid")}>Preset: Device Valid</button>
                <button className="btn" type="button" onClick={() => preset("unknown")}>Preset: Device Tidak Terdaftar</button>
                <button className="btn" type="button" onClick={() => preset("badsecret")}>Preset: Secret Salah</button>
              </div>
              <form className="stack" onSubmit={testScan}>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="d-id">X-Device-Id</label>
                    <input className="input num" id="d-id" value={devId} onChange={(e) => setDevId(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="d-sec">X-Device-Secret</label>
                    <input className="input" id="d-sec" value={devSecret} onChange={(e) => setDevSecret(e.target.value)} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="d-uid">UID Kartu RFID</label>
                    <input className="input num" id="d-uid" value={uid} onChange={(e) => setUid(e.target.value.toUpperCase())} />
                    <span className="meta">Contoh: A1B2C3D4 (Aisyah)</span>
                  </div>
                  <div className="field">
                    <label htmlFor="d-arah">Arah</label>
                    <select className="input" id="d-arah" value={arah} onChange={(e) => setArah(e.target.value as "masuk" | "pulang")}>
                      <option value="masuk">masuk</option>
                      <option value="pulang">pulang</option>
                    </select>
                  </div>
                </div>
                <button className="btn btn-primary" type="submit">Kirim Scan (Simulasi Tap RFID)</button>
              </form>
              <Box title="Hasil Scan / Device Auth" result={scanRes} />
            </div>
          </div>
        </section>
      </main>

      <PageFoot right="Simulasi AuthN/AuthZ & IoT · tanpa alat fisik" />
    </>
  );
}
