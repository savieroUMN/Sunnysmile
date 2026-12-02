// Frontend HANYA panggil Bun API — tidak pernah langsung ke DB (tech stack final).
export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";
export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:3000/ws/attendance";

function authHeader(): Record<string, string> {
  try {
    const raw =
      typeof window !== "undefined"
        ? window.localStorage.getItem("sunnysmile_session")
        : null;
    if (!raw) return {};
    const s = JSON.parse(raw) as { token?: string };
    return s.token ? { authorization: `Bearer ${s.token}` } : {};
  } catch {
    return {};
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...authHeader(),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(errorMessage(text) ?? `${res.status} ${path}`);
  }
  return res.json() as Promise<T>;
}

function errorMessage(text: string): string | null {
  try {
    const body = JSON.parse(text) as { error?: unknown };
    return typeof body.error === "string" && body.error ? body.error : null;
  } catch {
    return null;
  }
}

// Export laporan di FRONTEND (tanpa bebani backend) — xlsx + jspdf-autotable
export async function exportExcel(
  rows: Record<string, unknown>[],
  filename: string,
) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Rekap");
  XLSX.writeFile(wb, filename);
}

export async function exportPDF(
  title: string,
  head: string[][],
  body: string[][],
  filename: string,
) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF();
  doc.text(title, 14, 16);
  autoTable(doc, { head, body, startY: 24 });
  doc.save(filename);
}
