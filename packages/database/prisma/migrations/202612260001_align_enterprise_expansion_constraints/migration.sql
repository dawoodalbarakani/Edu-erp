-- Align the enterprise expansion migration with Prisma's current data model.
-- Keep this as a forward-only migration: previously released migration files are immutable.

-- Prisma's optional BiometricDevice relation uses SET NULL on delete and
-- the default CASCADE action on update.
ALTER TABLE "BiometricPunchLog"
  DROP CONSTRAINT IF EXISTS "BiometricPunchLog_deviceId_fkey";
ALTER TABLE "BiometricPunchLog"
  ADD CONSTRAINT "BiometricPunchLog_deviceId_fkey"
  FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Use the deterministic names generated from the Prisma @@unique declarations.
ALTER INDEX IF EXISTS "BiometricPunchLog_dedupe_key"
  RENAME TO "BiometricPunchLog_tenantId_deviceCode_externalUserCode_punc_key";
ALTER INDEX IF EXISTS "TeacherSubstitution_unique_slot"
  RENAME TO "TeacherSubstitution_tenantId_branchId_serviceDate_period_ab_key";

-- Prisma declares no default for IntegrationApiClient.scopes. Remove the
-- SQL-only default so database inserts and Prisma's data model agree.
ALTER TABLE "IntegrationApiClient"
  ALTER COLUMN "scopes" DROP DEFAULT;
