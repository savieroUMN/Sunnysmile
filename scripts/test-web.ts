// Server testing OFFLINE — nol dependensi npm (hanya Bun bawaan).
// Mode: `bun run scripts/test-web.ts` → dashboard http://localhost:3001
//       `bun run scripts/test-web.ts selftest` → cek logika + rute, lalu exit.
const PORT = Number(process.env.PORT_WEB ?? 3001);

const WORKERS = [
  { id: "w1", name: "Aisyah Putri", initials: "AP", rfid_uid: "A1B2C3D4", status_today: "hadir" },
  { id: "w2", name: "Bintang Raharjo", initials: "BR", rfid_uid: "E5F60718", status_today: "izin" },
  { id: "w3", name: "Cantika Dewi", initials: "CD", rfid_uid: "C3D4E5F6", status_today: "hadir" },
  { id: "w4", name: "Dimas Kurniawan", initials: "DK", rfid_uid: "D4E5F607", status_today: "libur" },
  { id: "w5", name: "Ella Safitri", initials: "ES", rfid_uid: "F60718A9", status_today: "hadir" },
];
const ATTENDANCE = [
  { worker_id: "w1", date: "2026-09-09", check_in: "07:52", check_out: null, status: "hadir", late_minutes: 0, early_minutes: 0, device_id: "pintu-utama" },
];
const LEAVES = [
  { id: "r1", worker_name: "Bintang Raharjo", type: "darurat", date: "2026-09-09", reason: "Demam tinggi", status: "disetujui" },
  { id: "r2", worker_name: "Dimas Kurniawan", type: "terencana", date: "2026-09-11", reason: "Acara keluarga", status: "pending" },
  { id: "r3", worker_name: "Ella Safitri", type: "terencana", date: "2026-09-15", reason: "Kontrol kesehatan", status: "pending" },
];
const TODAY = "2026-09-09";

const toMin = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const lateOf = (iso: string) => Math.max(0, toMin(new Date(iso).toTimeString().slice(0, 5)) - toMin("08:00"));
const earlyOf = (iso: string) => Math.max(0, toMin("17:00") - toMin(new Date(iso).toTimeString().slice(0, 5)));
const byUid = (u: string) => WORKERS.find((w) => w.rfid_uid === u.replace(/:/g, "").toUpperCase());

// ── Auth testing: samakan kredensial demo dgn API asli (POST /auth/login) ──
const DEMO_EMAIL = "admin@sunnysmile.id";
const DEMO_PASS = "admin123";
const SESSIONS = new Map<string, { email: string; role: string }>();
function doLogin(email: string, password: string) {
  if (email === DEMO_EMAIL && password === DEMO_PASS) {
    const token = crypto.randomUUID();
    SESSIONS.set(token, { email, role: "admin" });
    return { token, email, role: "admin" };
  }
  return null;
}
function sessionOf(req: Request) {
  const m = (req.headers.get("cookie") ?? "").match(/sunny_session=([^;]+)/);
  return (m && SESSIONS.get(m[1])) || null;
}

const wsClients = new Set<any>();
function broadcast(o: unknown) {
  const m = JSON.stringify({ type: "new-tap", data: o });
  for (const c of wsClients) { try { c.send(m); } catch { wsClients.delete(c); } }
}

function doScan(uid: string, arah: "masuk" | "pulang", device_id = "pintu-utama") {
  const w = byUid(uid);
  if (!w) return { error: "Kartu tidak terdaftar", status: 404 as const };
  const now = new Date();
  const iso = new Date(now.getTime() - now.getTimezoneOffset() * -1).toISOString();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  let row = ATTENDANCE.find((a) => a.worker_id === w.id && a.date === TODAY);
  if (!row) { row = { worker_id: w.id, date: TODAY, check_in: null, check_out: null, status: "hadir", late_minutes: 0, early_minutes: 0, device_id }; ATTENDANCE.push(row); }
  if (arah === "masuk") { row.check_in = hhmm; row.late_minutes = lateOf(iso); }
  else { row.check_out = hhmm; row.early_minutes = earlyOf(iso); }
  w.status_today = "hadir";
  const res = { nama: w.name, status: "hadir", terlambat_menit: row.late_minutes, pulang_cepat_menit: row.early_minutes, waktu_tercatat: iso, uid, arah, device_id };
  broadcast(res);
  return { ...res, statusCode: 200 as const };
}

function pageFor(user: { email: string } | null) {
return `<!doctype html><html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>SunnySmile — Test Dashboard (offline)</title>
<style>:root{--bg:oklch(98% .012 295);--surface:#fff;--fg:oklch(20% .02 240);--muted:oklch(50% .018 240);--border:oklch(90% .006 240);--accent:oklch(56% .12 170)}
body{margin:0;background:var(--bg);color:var(--fg);font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif}
.wrap{max-width:960px;margin:0 auto;padding:24px}.card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:18px;margin:14px 0}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:720px){.grid{grid-template-columns:1fr}}
.row{display:flex;justify-content:space-between;align-items:center;padding:10px;border:1px solid var(--border);border-radius:10px;margin:6px 0}
.badge{font-size:11px;font-weight:700;padding:2px 10px;border-radius:999px}.hadir{background:#d1fae5;color:#047857}.izin{background:#fef3c7;color:#b45309}.libur{background:#f1f5f9;color:#64748b}.absen{background:#fee2e2;color:#dc2626}
button{background:oklch(56% .12 170);color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:600;cursor:pointer}button.ghost{background:#fff;color:var(--fg);border:1px solid var(--border)}
select,input{padding:10px;border:1px solid var(--border);border-radius:10px;font-size:14px}#live{font-size:12px;color:#047857}.mono{font-family:ui-monospace,monospace;font-size:12px;color:var(--muted)}</style></head>
<body><div class="wrap">
<h1>SunnySmile — Test Dashboard <span class="mono">offline · :PORT:</span></h1>
<p>${user ? `Login sebagai <b>${user.email}</b> · <a href="/logout">Keluar</a>` : `<a href="/login">Login admin</a> untuk membuka dashboard /admin`}</p>
<p class="mono">Tanpa npm install · data seed ZIP · <span id="live">● live</span> <span id="wsState">WS: …</span></p>
<div class="card"><h3>Simulasi Tap RFID (ganti ESP32 fisik)</h3>
<div style="display:flex;gap:8px;flex-wrap:wrap">
<select id="uid"><option>A1B2C3D4</option><option>E5F60718</option><option>C3D4E5F6</option><option>D4E5F607</option><option>F60718A9</option><option value="DEADBEEF">DEADBEEF (tak dikenal)</option></select>
<select id="arah"><option>masuk</option><option>pulang</option></select>
<button onclick="tap()">Kirim Tap</button></div><p id="tapRes" class="mono"></p></div>
<div class="card"><h3>Tim Hari Ini (<span id="today"></span>) — <span id="cnt"></span></h3><div id="team" class="grid"></div></div>
<div class="card"><h3>Izin Pending</h3><div id="leaves"></div></div>
<div class="card"><h3>Tap Terakhir (live)</h3><pre id="last" class="mono">—</pre></div>
</div><script>
async function j(p,o){const r=await fetch(p,o);return r.json()}
async function load(){const w=await j("/api/workers");const r=await j("/api/recent");const l=await j("/api/leaves");
document.getElementById("today").textContent=r.today;
const rec=r.records,team=document.getElementById("team");team.innerHTML="";
let n=0;w.forEach(x=>{const a=rec.find(y=>y.worker_id===x.id);const st=a?.status??x.status_today;if(st==="hadir")n++;
team.innerHTML+=\`<div class="row"><div><b>\${x.name}</b><br><span class="mono">\${a?.check_in?"Masuk "+a.check_in:"Belum scan"}\${a?.late_minutes?" · telat "+a.late_minutes+"m":""}\${a?.early_minutes?" · cepat "+a.early_minutes+"m":""}</span></div><span class="badge \${st}">\${st}</span></div>\`});
document.getElementById("cnt").textContent=n+" / "+w.length+" hadir";
const lv=document.getElementById("leaves");lv.innerHTML="";
l.filter(x=>x.status==="pending").forEach(x=>{lv.innerHTML+=\`<div class="row"><div><b>\${x.worker_name}</b> · \${x.date} · \${x.reason}</div><div><button onclick="act('\${x.id}',1)">Setujui</button> <button class="ghost" onclick="act('\${x.id}',0)">Tolak</button></div></div>\`})||(lv.innerHTML="—");}
async function tap(){const uid=document.getElementById("uid").value,arah=document.getElementById("arah").value;
const r=await j("/api/scan",{method:"POST",body:JSON.stringify({uid,arah})});document.getElementById("tapRes").textContent=JSON.stringify(r);load()}
async function act(id,ok){await j("/api/leaves/"+id+(ok?"/approve":"/reject"),{method:"POST"});load()}
function ws(){try{const s=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws");
s.onopen=()=>document.getElementById("wsState").textContent="WS: tersambung";
s.onmessage=e=>{try{const m=JSON.parse(e.data);if(m.type==="new-tap"){document.getElementById("last").textContent=JSON.stringify(m.data,null,1);load()}}catch{}};
s.onclose=()=>{document.getElementById("wsState").textContent="WS: putus, polling 3 dtk";setTimeout(ws,3000)}}catch{setInterval(load,3000)}}
load();ws();setInterval(load,10000);
</script></body></html>`.replaceAll(":PORT:", String(PORT));
}

const LOGIN_PAGE = `<!doctype html><html lang="id"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Login — SunnySmile</title>
<style>body{margin:0;background:oklch(98% .004 240);font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center}
.card{background:#fff;border:1px solid oklch(90% .006 240);border-radius:16px;padding:28px;width:min(360px,90vw)}
input{width:100%;box-sizing:border-box;padding:10px;border:1px solid oklch(90% .006 240);border-radius:10px;margin:6px 0;font-size:14px}
button{width:100%;background:oklch(56% .12 170);color:#fff;border:0;border-radius:10px;padding:11px;font-weight:700;cursor:pointer;margin-top:8px}
.err{color:#dc2626;font-size:13px;min-height:18px}.mono{font-family:ui-monospace,monospace;font-size:12px;color:oklch(50% .018 240)}</style></head>
<body><div class="card">
<h2 style="margin:0 0 4px">SunnySmile</h2>
<p class="mono">Login admin · akun demo: admin@sunnysmile.id / admin123</p>
<p class="err" id="err"></p>
<input id="email" type="email" value="admin@sunnysmile.id"/>
<input id="password" type="password" value="admin123"/>
<button onclick="go()">Masuk</button>
</div><script>
async function go(){const email=document.getElementById("email").value,password=document.getElementById("password").value;
const r=await fetch("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password})});
if(r.ok)location.href="/admin";else document.getElementById("err").textContent="Email atau password salah";}
</script></body></html>`;

function json(d: unknown, st = 200, setCookie?: string) {
  const h: Record<string, string> = { "content-type": "application/json" };
  if (setCookie) h["set-cookie"] = setCookie;
  return new Response(JSON.stringify(d), { status: st, headers: h });
}

const server = Bun.serve({
  port: PORT,
  async fetch(req, srv) {
    const u = new URL(req.url);
    if (u.pathname === "/ws") {
      if (srv.upgrade(req)) return new Response(null, { status: 101 });
      return new Response("Upgrade gagal", { status: 500 });
    }
    if (u.pathname === "/login") return new Response(LOGIN_PAGE, { headers: { "content-type": "text/html" } });
    if (u.pathname === "/logout") {
      const m = (req.headers.get("cookie") ?? "").match(/sunny_session=([^;]+)/);
      if (m) SESSIONS.delete(m[1]);
      return new Response(null, { status: 302, headers: { location: "/login", "set-cookie": "sunny_session=; Path=/; Max-Age=0" } });
    }
    if (u.pathname === "/api/login" && req.method === "POST") {
      const b: any = await req.json().catch(() => ({}));
      const s = doLogin(String(b.email ?? ""), String(b.password ?? ""));
      if (!s) return json({ error: "Email atau password salah" }, 401);
      return json({ ok: true, user: { email: s.email, role: s.role } }, 200, `sunny_session=${s.token}; Path=/; HttpOnly; SameSite=Lax`);
    }
    const me = sessionOf(req);
    if (u.pathname === "/admin" && !me) return new Response(null, { status: 302, headers: { location: "/login" } });
    if (u.pathname === "/" || u.pathname === "/admin") return new Response(pageFor(me), { headers: { "content-type": "text/html" } });
    if (u.pathname === "/api/health") return json({ ok: true, mode: "offline-test", today: TODAY });
    if (u.pathname === "/api/workers") return json(WORKERS);
    if (u.pathname === "/api/recent") return json({ today: TODAY, records: ATTENDANCE.filter((a) => a.date === TODAY) });
    if (u.pathname === "/api/leaves") return json(LEAVES);
    if (req.method === "POST" && u.pathname === "/api/scan") {
      return req.json().then((b: any) => {
        const r = doScan(String(b.uid ?? ""), b.arah === "pulang" ? "pulang" : "masuk");
        if ((r as any).error) return json(r, 404);
        return json(r);
      }).catch(() => json({ error: "Body JSON salah" }, 400));
    }
    const m = u.pathname.match(/^\/api\/leaves\/([^/]+)\/(approve|reject)$/);
    if (req.method === "POST" && m) {
      const l = LEAVES.find((x) => x.id === m[1]);
      if (!l) return json({ error: "Not found" }, 404);
      l.status = m[2] === "approve" ? "disetujui" : "ditolak";
      return json(l);
    }
    return new Response("Not found", { status: 404 });
  },
  websocket: {
    open(ws) { wsClients.add(ws); ws.send(JSON.stringify({ type: "hello", today: TODAY })); },
    message() {},
    close(ws) { wsClients.delete(ws); },
  },
});

if (process.argv[2] === "selftest") {
  const t: [string, boolean][] = [
    ["late 07:52 = 0", lateOf("2026-09-09T07:52:00+07:00") === 0],
    ["late 08:20 = 20", lateOf("2026-09-09T08:20:00+07:00") === 20],
    ["scan dikenal", (doScan("A1B2C3D4", "masuk") as any).nama === "Aisyah Putri"],
    ["scan asing 404", (doScan("DEADBEEF", "masuk") as any).status === 404],
    ["login demo benar", doLogin(DEMO_EMAIL, DEMO_PASS) !== null],
    ["login salah ditolak", doLogin("x@y.z", "salah") === null],
    ["sesi tersimpan", (() => { const s = doLogin(DEMO_EMAIL, DEMO_PASS)!; return SESSIONS.has(s.token); })()],
    ["server jalan", server.port === PORT],
  ];
  let fail = 0;
  for (const [n, c] of t) { console.log(`${c ? "PASS" : "FAIL"} ${n}`); if (!c) fail++; }
  server.stop();
  process.exit(fail ? 1 : 0);
}
console.log(`[test-web] Login: http://localhost:${PORT}/login (demo: ${DEMO_EMAIL} / ${DEMO_PASS}) → dashboard /admin  (Ctrl+C untuk berhenti)`);
