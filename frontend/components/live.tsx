"use client";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { WS_URL } from "@/lib/api";

// Pengganti Supabase Realtime: Bun broadcast tiap tap baru → invalidate TanStack Query, tanpa refresh.
export function useLiveAttendance() {
  const qc = useQueryClient();
  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout>;
    function connect() {
      try {
        ws = new WebSocket(WS_URL);
        ws.onmessage = (ev) => {
          try {
            const m = JSON.parse(ev.data);
            if (m.type === "new-tap") {
              qc.invalidateQueries({ queryKey: ["recent"] });
              qc.invalidateQueries({ queryKey: ["workers"] });
            }
          } catch {}
        };
        ws.onclose = () => { retry = setTimeout(connect, 3000); };
      } catch { retry = setTimeout(connect, 3000); }
    }
    connect();
    return () => { clearTimeout(retry); ws?.close(); };
  }, [qc]);
}
