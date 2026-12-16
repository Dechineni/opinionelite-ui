export const runtime = 'edge';
import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Opinion Elite",
  description: "UI",
  // phones must not turn CPIs, counts or IDs into phone/email/address links
  formatDetection: { telephone: false, email: false, address: false, date: false },
};

// one light theme on every device, also when the device is in dark mode
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
  themeColor: "#f8fafc",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}