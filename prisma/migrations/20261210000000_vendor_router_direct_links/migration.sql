-- Per vendor: Toluna studies get their own direct link instead of the router link
ALTER TABLE "VendorApiAccess" ADD COLUMN IF NOT EXISTS "routerDirectLinks" BOOLEAN NOT NULL DEFAULT false;
