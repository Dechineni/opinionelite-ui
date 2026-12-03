// OE-SEC-01: application pages trust only database-verified sessions.
import { cookies } from "next/headers";
import { validateInternalSession } from "@/lib/auth/internal-session";

export type Session =
  | { user: { role: "admin" | "manager"; name: string; email: string } }
  | null;

export async function getSession(): Promise<Session> {
  const jar = await cookies();
  const verified = await validateInternalSession(jar.get("OE_AUTH")?.value);
  return verified
    ? { user: { role: verified.role, name: verified.name, email: verified.email } }
    : null;
}
