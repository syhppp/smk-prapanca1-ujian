import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ujian Online · SMK Prapanca 1 Surabaya",
  icons: { icon: "/logo-smk.jpg" },
  description: "Ujian PTS dan PAS online",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0071e3" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* SF Pro on Apple devices, Inter (closest free match) elsewhere; one font for the whole app; falls back to system-ui when offline */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
