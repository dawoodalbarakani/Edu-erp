-- Align transport trip foreign keys with Prisma's default ON UPDATE CASCADE behavior.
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
