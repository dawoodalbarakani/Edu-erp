-- Align the hand-authored enterprise expansion migration with Prisma's
-- PostgreSQL referential-action, constraint-name, and scalar-list defaults.
-- This is a forward-only repair; previously applied migrations stay immutable.

ALTER TABLE "BiometricPunchLog"
  DROP CONSTRAINT IF EXISTS "BiometricPunchLog_deviceId_fkey";
ALTER TABLE "BiometricPunchLog"
  ADD CONSTRAINT "BiometricPunchLog_deviceId_fkey"
  FOREIGN KEY ("deviceId") REFERENCES "BiometricDevice"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TripLocationPing"
  DROP CONSTRAINT IF EXISTS "TripLocationPing_tripId_fkey";
ALTER TABLE "TripLocationPing"
  ADD CONSTRAINT "TripLocationPing_tripId_fkey"
  FOREIGN KEY ("tripId") REFERENCES "TransportTrip"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TripStudentBoarding"
  DROP CONSTRAINT IF EXISTS "TripStudentBoarding_tripId_fkey";
ALTER TABLE "TripStudentBoarding"
  ADD CONSTRAINT "TripStudentBoarding_tripId_fkey"
  FOREIGN KEY ("tripId") REFERENCES "TransportTrip"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BiometricPunchLog"
  RENAME CONSTRAINT "BiometricPunchLog_dedupe_key"
  TO "BiometricPunchLog_tenantId_deviceCode_externalUserCode_punc_key";

ALTER TABLE "TeacherSubstitution"
  RENAME CONSTRAINT "TeacherSubstitution_unique_slot"
  TO "TeacherSubstitution_tenantId_branchId_serviceDate_period_ab_key";

ALTER TABLE "IntegrationApiClient"
  ALTER COLUMN "scopes" DROP DEFAULT;
