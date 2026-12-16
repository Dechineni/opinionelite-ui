-- Hashed respondent IP at entry, system IP block list, vendor S2S postback URL
ALTER TABLE "SupplierEntry" ADD COLUMN IF NOT EXISTS "ipHash" TEXT;
CREATE INDEX IF NOT EXISTS "SupplierEntry_projectId_ipHash_idx" ON "SupplierEntry"("projectId", "ipHash");
CREATE INDEX IF NOT EXISTS "SupplierEntry_ipHash_idx" ON "SupplierEntry"("ipHash");
ALTER TABLE "VendorApiAccess" ADD COLUMN IF NOT EXISTS "postbackUrl" TEXT;
CREATE TABLE IF NOT EXISTS "BlockedIp" (
  "ipHash" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "blockedUntil" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BlockedIp_pkey" PRIMARY KEY ("ipHash")
);
CREATE INDEX IF NOT EXISTS "BlockedIp_blockedUntil_idx" ON "BlockedIp"("blockedUntil");
