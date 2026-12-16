// FILE: src/app/(app)/layout.tsx
export const runtime = 'edge';
import "../globals.css";
import type { Metadata, Viewport } from "next";
import Shell from "../shell";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Opinion Elite", description: "UI",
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

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Enforce database-verified authentication for protected pages.
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <Shell
          role={(session?.user.role as "admin" | "manager") ?? "manager"}
          userName={session?.user.name ?? "User"}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}