-- Enterprise Competitive Expansion Migration
-- Adds optional multi-curriculum metadata to GradingScale, GPS coords to RouteStop,
-- and vertical tables for live transport trips, teacher substitutions, read receipts,
-- biometric/WhatsApp connector logs, early warning rules/snapshots, OAuth API clients, and batch export jobs.

ALTER TABLE "GradingScale"
  ADD COLUMN IF NOT EXISTS "frameworkCode" TEXT,
  ADD COLUMN IF NOT EXISTS "isTemplate" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "maxPoints" DECIMAL(6,2);

ALTER TABLE "RouteStop"
  ADD COLUMN IF NOT EXISTS "lat" DECIMAL(9,6),
  ADD COLUMN IF NOT EXISTS "lng" DECIMAL(9,6);

CREATE TABLE IF NOT EXISTS "TransportTrip" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "routeId" TEXT,
  "routeCode" TEXT NOT NULL,
  "routeNameEn" TEXT NOT NULL,
  "routeNameAr" TEXT NOT NULL,
  "vehicleId" TEXT,
  "vehiclePlate" TEXT NOT NULL,
  "driverNameEn" TEXT NOT NULL,
  "driverNameAr" TEXT NOT NULL,
  "direction" TEXT NOT NULL DEFAULT 'pickup',
  "serviceDate" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'scheduled',
  "currentStopSeq" INTEGER NOT NULL DEFAULT 0,
  "currentLat" DECIMAL(9,6),
  "currentLng" DECIMAL(9,6),
  "speedKph" DECIMAL(5,2),
  "stopsJson" JSONB NOT NULL,
  "startedAt" TIMESTAMP(3),
  "endedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "TransportTrip_tenantId_branchId_serviceDate_idx" ON "TransportTrip"("tenantId", "branchId", "serviceDate");
CREATE INDEX IF NOT EXISTS "TransportTrip_tenantId_status_idx" ON "TransportTrip"("tenantId", "status");

CREATE TABLE IF NOT EXISTS "TripLocationPing" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tripId" TEXT NOT NULL REFERENCES "TransportTrip"("id") ON DELETE CASCADE,
  "lat" DECIMAL(9,6) NOT NULL,
  "lng" DECIMAL(9,6) NOT NULL,
  "speedKph" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "heading" DECIMAL(5,2),
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "TripLocationPing_tripId_recordedAt_idx" ON "TripLocationPing"("tripId", "recordedAt");

CREATE TABLE IF NOT EXISTS "TripStudentBoarding" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tripId" TEXT NOT NULL REFERENCES "TransportTrip"("id") ON DELETE CASCADE,
  "studentId" TEXT NOT NULL,
  "studentNameEn" TEXT NOT NULL,
  "studentNameAr" TEXT NOT NULL,
  "stopSeq" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "actorUserId" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TripStudentBoarding_tripId_studentId_key" UNIQUE ("tripId", "studentId")
);
CREATE INDEX IF NOT EXISTS "TripStudentBoarding_studentId_status_idx" ON "TripStudentBoarding"("studentId", "status");

CREATE TABLE IF NOT EXISTS "TeacherSubstitution" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "timetableId" TEXT,
  "leaveRequestId" TEXT,
  "serviceDate" TEXT NOT NULL,
  "dayOfWeek" TEXT NOT NULL,
  "period" INTEGER NOT NULL,
  "startTime" TEXT NOT NULL,
  "sectionLabel" TEXT NOT NULL,
  "subjectEn" TEXT NOT NULL,
  "subjectAr" TEXT NOT NULL,
  "absentTeacherId" TEXT NOT NULL,
  "absentTeacherEn" TEXT NOT NULL,
  "absentTeacherAr" TEXT NOT NULL,
  "substituteTeacherId" TEXT,
  "substituteTeacherEn" TEXT,
  "substituteTeacherAr" TEXT,
  "status" TEXT NOT NULL DEFAULT 'open',
  "assignedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TeacherSubstitution_unique_slot" UNIQUE ("tenantId", "branchId", "serviceDate", "period", "absentTeacherId")
);
CREATE INDEX IF NOT EXISTS "TeacherSubstitution_tenantId_branchId_status_idx" ON "TeacherSubstitution"("tenantId", "branchId", "status");

CREATE TABLE IF NOT EXISTS "AnnouncementReadReceipt" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "announcementId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'portal',
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acknowledgedAt" TIMESTAMP(3),
  CONSTRAINT "AnnouncementReadReceipt_announcementId_userId_key" UNIQUE ("announcementId", "userId")
);
CREATE INDEX IF NOT EXISTS "AnnouncementReadReceipt_tenantId_announcementId_idx" ON "AnnouncementReadReceipt"("tenantId", "announcementId");

CREATE TABLE IF NOT EXISTS "BiometricDevice" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "deviceCode" TEXT NOT NULL,
  "protocol" TEXT NOT NULL DEFAULT 'rfid',
  "secretHash" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BiometricDevice_tenantId_deviceCode_key" UNIQUE ("tenantId", "deviceCode")
);

CREATE TABLE IF NOT EXISTS "BiometricPunchLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "deviceId" TEXT REFERENCES "BiometricDevice"("id") ON DELETE SET NULL,
  "deviceCode" TEXT NOT NULL,
  "externalUserCode" TEXT NOT NULL,
  "direction" TEXT NOT NULL DEFAULT 'check_in',
  "resolutionStatus" TEXT NOT NULL,
  "resolvedEntityId" TEXT,
  "resolvedName" TEXT,
  "punchedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BiometricPunchLog_dedupe_key" UNIQUE ("tenantId", "deviceCode", "externalUserCode", "punchedAt")
);
CREATE INDEX IF NOT EXISTS "BiometricPunchLog_tenantId_branchId_punchedAt_idx" ON "BiometricPunchLog"("tenantId", "branchId", "punchedAt");

CREATE TABLE IF NOT EXISTS "MessageDispatchLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT,
  "channel" TEXT NOT NULL,
  "templateCode" TEXT NOT NULL,
  "recipientRef" TEXT NOT NULL,
  "providerMode" TEXT NOT NULL DEFAULT 'sandbox',
  "deliveryStatus" TEXT NOT NULL DEFAULT 'delivered_sandbox',
  "payloadSummary" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "MessageDispatchLog_tenantId_channel_createdAt_idx" ON "MessageDispatchLog"("tenantId", "channel", "createdAt");

CREATE TABLE IF NOT EXISTS "EarlyWarningRule" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT,
  "absenceThresholdPct" DECIMAL(5,2) NOT NULL DEFAULT 10,
  "absenceWeight" INTEGER NOT NULL DEFAULT 35,
  "consecutiveAbsenceWeight" INTEGER NOT NULL DEFAULT 20,
  "gradeDropThresholdPct" DECIMAL(5,2) NOT NULL DEFAULT 12,
  "gradeDropWeight" INTEGER NOT NULL DEFAULT 25,
  "behaviorIncidentWeight" INTEGER NOT NULL DEFAULT 12,
  "missingTaskWeight" INTEGER NOT NULL DEFAULT 8,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EarlyWarningRule_tenantId_branchId_key" UNIQUE ("tenantId", "branchId")
);

CREATE TABLE IF NOT EXISTS "StudentRiskSnapshot" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "branchId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "tier" TEXT NOT NULL,
  "factorsJson" JSONB NOT NULL,
  "interventionNote" TEXT,
  "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "StudentRiskSnapshot_tenantId_branchId_tier_idx" ON "StudentRiskSnapshot"("tenantId", "branchId", "tier");
CREATE INDEX IF NOT EXISTS "StudentRiskSnapshot_studentId_evaluatedAt_idx" ON "StudentRiskSnapshot"("studentId", "evaluatedAt");

CREATE TABLE IF NOT EXISTS "IntegrationApiClient" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "clientId" TEXT NOT NULL UNIQUE,
  "secretHash" TEXT NOT NULL,
  "scopes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "branchCode" TEXT NOT NULL DEFAULT 'ALL',
  "status" TEXT NOT NULL DEFAULT 'active',
  "expiresAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "IntegrationApiClient_tenantId_status_idx" ON "IntegrationApiClient"("tenantId", "status");

CREATE TABLE IF NOT EXISTS "BatchExportJob" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "requestedBy" TEXT,
  "dataset" TEXT NOT NULL,
  "format" TEXT NOT NULL DEFAULT 'csv',
  "status" TEXT NOT NULL DEFAULT 'queued',
  "rowCount" INTEGER NOT NULL DEFAULT 0,
  "artifactRef" TEXT,
  "errorText" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "BatchExportJob_tenantId_status_createdAt_idx" ON "BatchExportJob"("tenantId", "status", "createdAt");
