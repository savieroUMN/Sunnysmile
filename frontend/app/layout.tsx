import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "SunnySmile — Absensi RFID Klinik Gigi",
  description:
    "Dashboard absensi RFID ESP32: login peran, karyawan, dokter, riwayat, izin, payroll.",
};

export default function RootLayout({
  children,
}: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
