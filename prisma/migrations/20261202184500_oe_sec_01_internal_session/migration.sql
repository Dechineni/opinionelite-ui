-- OE-SEC-01: Additive verified internal sessions table.
-- No existing table is altered or removed.
CREATE TABLE "InternalSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "InternalSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InternalSession_tokenHash_key" ON "InternalSession"("tokenHash");
CREATE INDEX "InternalSession_email_createdAt_idx" ON "InternalSession"("email", "createdAt");
CREATE INDEX "InternalSession_expiresAt_idx" ON "InternalSession"("expiresAt");
