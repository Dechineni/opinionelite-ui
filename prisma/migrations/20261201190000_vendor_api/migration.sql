-- Vendor API: share projects with API vendors. Additive only.
ALTER TABLE "Project"
  ADD COLUMN IF NOT EXISTS "vendorApiEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "vendorApiChangedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "VendorApiAccess" (
  "id" TEXT NOT NULL,
  "supplierId" TEXT NOT NULL,
  "keyHash" TEXT NOT NULL,
  "keyPrefix" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "regularEnabled" BOOLEAN NOT NULL DEFAULT true,
  "routerEnabled" BOOLEAN NOT NULL DEFAULT true,
  "webhookUrl" TEXT,
  "webhookSecret" TEXT,
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VendorApiAccess_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "VendorApiAccess_supplierId_key" ON "VendorApiAccess"("supplierId");
CREATE UNIQUE INDEX IF NOT EXISTS "VendorApiAccess_keyHash_key" ON "VendorApiAccess"("keyHash");

CREATE TABLE IF NOT EXISTS "VendorEvent" (
  "id" TEXT NOT NULL,
  "supplierId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "projectCode" TEXT,
  "payloadJson" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sentAt" TIMESTAMP(3),
  CONSTRAINT "VendorEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "VendorEvent_supplierId_createdAt_idx" ON "VendorEvent"("supplierId", "createdAt");
CREATE INDEX IF NOT EXISTS "VendorEvent_status_idx" ON "VendorEvent"("status");
