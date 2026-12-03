// OE-SEC-01: Edge-safe verified internal sessions.
// Shared by login, logout, and protected request authorization.
import { getPrisma } from "@/lib/prisma";

export const INTERNAL_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export type InternalUser = {
  email: string;
  name: string;
  role: "admin" | "manager";
};

export type VerifiedInternalSession = InternalUser & {
  id: string;
  expiresAt: Date;
};

async function tokenHash(token: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function isSessionToken(token: string): boolean {
  return /^[0-9a-f]{64}$/.test(token);
}

/** Only call after successful validation of the configured login credentials. */
export async function createInternalSession(user: InternalUser): Promise<string> {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  const expiresAt = new Date(Date.now() + INTERNAL_SESSION_TTL_SECONDS * 1000);

  await getPrisma().internalSession.create({
    data: {
      tokenHash: await tokenHash(token),
      email: user.email.toLowerCase(),
      name: user.name,
      role: user.role,
      expiresAt,
    },
  });
  return token; // Send only as an HttpOnly, Secure cookie at login.
}

/** Returns null for fabricated, expired, revoked, or unrecognized tokens. */
export async function validateInternalSession(
  token: string | null | undefined
): Promise<VerifiedInternalSession | null> {
  if (!token || !isSessionToken(token)) return null;

  const record = await getPrisma().internalSession.findUnique({
    where: { tokenHash: await tokenHash(token) },
  });
  if (
    !record ||
    record.revokedAt !== null ||
    record.expiresAt.getTime() <= Date.now() ||
    (record.role !== "admin" && record.role !== "manager")
  ) {
    return null;
  }
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    expiresAt: record.expiresAt,
  };
}

/** Revokes the session immediately; repeated revocations are harmless. */
export async function revokeInternalSession(
  token: string | null | undefined
): Promise<void> {
  if (!token || !isSessionToken(token)) return;

  try {
    await getPrisma().internalSession.update({
      where: {
        tokenHash: await tokenHash(token),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
      select: {
        id: true,
      },
    });
  } catch (error: unknown) {
    // Already revoked or nonexistent: no active session remains.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return;
    }

    // Preserve genuine database failures.
    throw error;
  }
}
