-- Phase 1: tenant boundary and metadata platform persistence.
CREATE TABLE "Tenant" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "nameEn" TEXT NOT NULL,
  "nameAr" TEXT NOT NULL,
  "isolationMode" TEXT NOT NULL DEFAULT 'shared_rls',
  "plan" TEXT NOT NULL DEFAULT 'starter',
  "status" TEXT NOT NULL DEFAULT 'active',
  "defaultLanguage" TEXT NOT NULL DEFAULT 'ar',
  "defaultCurrency" TEXT NOT NULL DEFAULT 'SAR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Tenant_code_key" ON "Tenant"("code");
CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");
CREATE INDEX "Tenant_status_isolationMode_idx" ON "Tenant"("status", "isolationMode");

INSERT INTO "Tenant" ("id", "code", "slug", "nameEn", "nameAr", "isolationMode", "plan", "status", "createdAt", "updatedAt")
VALUES ('tenant_manara_default', 'MANARA-TENANT', 'manara-edu', 'Manara Education Tenant', 'مستأجر منارة التعليمي', 'shared_rls', 'on_prem', 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

ALTER TABLE "Organization" ADD COLUMN "tenantId" TEXT;
UPDATE "Organization" SET "tenantId" = (SELECT "id" FROM "Tenant" WHERE "code" = 'MANARA-TENANT') WHERE "tenantId" IS NULL;
ALTER TABLE "Organization" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Organization_tenantId_idx" ON "Organization"("tenantId");

ALTER TABLE "Guardian" ADD COLUMN "tenantId" TEXT;
UPDATE "Guardian" g
SET "tenantId" = COALESCE(
  (SELECT o."tenantId" FROM "StudentGuardian" sg JOIN "Student" s ON s."id" = sg."studentId" JOIN "Branch" b ON b."id" = s."branchId" JOIN "Organization" o ON o."id" = b."organizationId" WHERE sg."guardianId" = g."id" LIMIT 1),
  (SELECT o."tenantId" FROM "AdmissionGuardian" ag JOIN "Admission" a ON a."id" = ag."admissionId" JOIN "Branch" b ON b."id" = a."branchId" JOIN "Organization" o ON o."id" = b."organizationId" WHERE ag."guardianId" = g."id" LIMIT 1),
  (SELECT "id" FROM "Tenant" WHERE "code" = 'MANARA-TENANT')
);
ALTER TABLE "Guardian" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "Guardian" ADD CONSTRAINT "Guardian_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "Guardian_tenantId_idx" ON "Guardian"("tenantId");

CREATE TABLE "TenantMembership" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "roleCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "groupCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "branchIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "defaultBranchId" TEXT,
  "isDefaultTenant" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL DEFAULT 'active',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TenantMembership_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TenantMembership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantMembership_tenantId_userId_key" ON "TenantMembership"("tenantId", "userId");
CREATE INDEX "TenantMembership_userId_status_idx" ON "TenantMembership"("userId", "status");
CREATE INDEX "TenantMembership_tenantId_status_idx" ON "TenantMembership"("tenantId", "status");

-- Preserve access for existing accounts by migrating their current role and branch grants.
INSERT INTO "TenantMembership" ("id", "tenantId", "userId", "roleCodes", "branchIds", "defaultBranchId", "isDefaultTenant", "status", "createdAt", "updatedAt")
SELECT
  'tm_' || u."id" || '_tenant_manara_default',
  t."id",
  u."id",
  COALESCE((SELECT ARRAY_AGG(r."code") FROM "UserRole" ur JOIN "Role" r ON r."id" = ur."roleId" WHERE ur."userId" = u."id"), ARRAY[]::TEXT[]),
  COALESCE((SELECT ARRAY_AGG(ub."branchId") FROM "UserBranch" ub WHERE ub."userId" = u."id"), ARRAY[]::TEXT[]),
  (SELECT ub."branchId" FROM "UserBranch" ub WHERE ub."userId" = u."id" AND ub."isDefault" = true LIMIT 1),
  true,
  'active',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User" u
CROSS JOIN "Tenant" t
WHERE t."code" = 'MANARA-TENANT'
ON CONFLICT ("tenantId", "userId") DO NOTHING;

-- Legacy super administrators inherit every branch in their migrated tenant.
UPDATE "TenantMembership" tm
SET
  "branchIds" = tenant_branches."branchIds",
  "defaultBranchId" = COALESCE(tm."defaultBranchId", tenant_branches."branchIds"[1])
FROM (
  SELECT
    o."tenantId",
    ARRAY_AGG(b."id" ORDER BY b."createdAt", b."id") AS "branchIds"
  FROM "Branch" b
  JOIN "Organization" o ON o."id" = b."organizationId"
  GROUP BY o."tenantId"
) tenant_branches
WHERE tm."tenantId" = tenant_branches."tenantId"
  AND tm."roleCodes" @> ARRAY['super_admin']::TEXT[];

INSERT INTO "UserBranch" ("userId", "branchId", "isDefault")
SELECT tm."userId", branch_id, branch_id = tm."defaultBranchId"
FROM "TenantMembership" tm
CROSS JOIN LATERAL UNNEST(tm."branchIds") AS branch_id
WHERE tm."roleCodes" @> ARRAY['super_admin']::TEXT[]
ON CONFLICT ("userId", "branchId") DO NOTHING;

ALTER TABLE "Notification" ADD COLUMN "tenantId" TEXT;
UPDATE "Notification" n
SET "tenantId" = COALESCE(
  (
    SELECT tm."tenantId"
    FROM "TenantMembership" tm
    WHERE tm."userId" = n."userId" AND tm."isDefaultTenant" = TRUE
    ORDER BY tm."createdAt"
    LIMIT 1
  ),
  (SELECT t."id" FROM "Tenant" t WHERE t."code" = 'MOMKEN' LIMIT 1)
);
ALTER TABLE "Notification" ALTER COLUMN "tenantId" SET NOT NULL;
ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "Notification_tenantId_userId_createdAt_idx"
  ON "Notification"("tenantId", "userId", "createdAt");

CREATE TABLE "TenantModuleInstallation" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "moduleCode" TEXT NOT NULL,
  "version" TEXT NOT NULL DEFAULT '1.0.0',
  "status" TEXT NOT NULL DEFAULT 'installed',
  "configJson" JSONB,
  "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TenantModuleInstallation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TenantModuleInstallation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantModuleInstallation_tenantId_moduleCode_key" ON "TenantModuleInstallation"("tenantId", "moduleCode");
CREATE INDEX "TenantModuleInstallation_tenantId_status_idx" ON "TenantModuleInstallation"("tenantId", "status");

CREATE TABLE "IrModel" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "moduleCode" TEXT NOT NULL,
  "labelEn" TEXT NOT NULL,
  "labelAr" TEXT NOT NULL,
  "isDynamicOnly" BOOLEAN NOT NULL DEFAULT true,
  "supportsAudit" BOOLEAN NOT NULL DEFAULT true,
  "supportsWorkflow" BOOLEAN NOT NULL DEFAULT false,
  "supportsCustomFields" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IrModel_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IrModel_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "IrModel_tenantId_code_key" ON "IrModel"("tenantId", "code");
CREATE INDEX "IrModel_tenantId_moduleCode_idx" ON "IrModel"("tenantId", "moduleCode");

CREATE TABLE "IrField" (
  "id" TEXT NOT NULL,
  "modelId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "labelEn" TEXT NOT NULL,
  "labelAr" TEXT NOT NULL,
  "fieldType" TEXT NOT NULL,
  "required" BOOLEAN NOT NULL DEFAULT false,
  "searchable" BOOLEAN NOT NULL DEFAULT false,
  "isCustom" BOOLEAN NOT NULL DEFAULT false,
  "min" DOUBLE PRECISION,
  "max" DOUBLE PRECISION,
  "computedExpr" TEXT,
  CONSTRAINT "IrField_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IrField_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "IrModel"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "IrField_modelId_name_key" ON "IrField"("modelId", "name");

CREATE TABLE "IrRecordRule" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "modelCode" TEXT NOT NULL,
  "nameEn" TEXT NOT NULL,
  "nameAr" TEXT NOT NULL,
  "isGlobal" BOOLEAN NOT NULL DEFAULT false,
  "roleCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "domainJson" JSONB NOT NULL,
  "permRead" BOOLEAN NOT NULL DEFAULT true,
  "permWrite" BOOLEAN NOT NULL DEFAULT false,
  "permCreate" BOOLEAN NOT NULL DEFAULT false,
  "permDelete" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IrRecordRule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IrRecordRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IrRecordRule_tenantId_modelCode_fkey" FOREIGN KEY ("tenantId", "modelCode") REFERENCES "IrModel"("tenantId", "code") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "IrRecordRule_tenantId_modelCode_isActive_idx" ON "IrRecordRule"("tenantId", "modelCode", "isActive");

CREATE TABLE "IrFieldRule" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "modelCode" TEXT NOT NULL,
  "fieldName" TEXT NOT NULL,
  "roleCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "canRead" BOOLEAN NOT NULL DEFAULT true,
  "canWrite" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "IrFieldRule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IrFieldRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "IrFieldRule_tenantId_modelCode_fkey" FOREIGN KEY ("tenantId", "modelCode") REFERENCES "IrModel"("tenantId", "code") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "IrFieldRule_tenantId_modelCode_fieldName_key" ON "IrFieldRule"("tenantId", "modelCode", "fieldName");
CREATE INDEX "IrFieldRule_tenantId_modelCode_idx" ON "IrFieldRule"("tenantId", "modelCode");

CREATE TABLE "DynamicRecord" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "modelCode" TEXT NOT NULL,
  "branchId" TEXT,
  "state" TEXT NOT NULL DEFAULT 'draft',
  "dataJson" JSONB NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DynamicRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DynamicRecord_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DynamicRecord_tenantId_modelCode_branchId_idx" ON "DynamicRecord"("tenantId", "modelCode", "branchId");
CREATE INDEX "DynamicRecord_tenantId_modelCode_state_idx" ON "DynamicRecord"("tenantId", "modelCode", "state");

CREATE TABLE "UiDocument" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "moduleCode" TEXT NOT NULL,
  "modelCode" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "titleEn" TEXT NOT NULL,
  "titleAr" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "activeVersion" INTEGER NOT NULL DEFAULT 0,
  "draftSchemaJson" JSONB,
  "publishedSchemaJson" JSONB,
  "draftUpdatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UiDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UiDocument_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "UiDocument_tenantId_code_key" ON "UiDocument"("tenantId", "code");
CREATE INDEX "UiDocument_tenantId_modelCode_idx" ON "UiDocument"("tenantId", "modelCode");

CREATE TABLE "UiDocumentVersion" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "schemaJson" JSONB NOT NULL,
  "publishedBy" TEXT NOT NULL,
  "changelog" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UiDocumentVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UiDocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "UiDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "UiDocumentVersion_documentId_version_key" ON "UiDocumentVersion"("documentId", "version");

CREATE TABLE "SecretRef" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "scope" TEXT NOT NULL DEFAULT 'tenant',
  "key" TEXT NOT NULL,
  "encryptedCiphertext" TEXT NOT NULL,
  "iv" TEXT NOT NULL,
  "authTag" TEXT NOT NULL,
  "maskedPreview" TEXT NOT NULL,
  "keyVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SecretRef_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SecretRef_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SecretRef_tenantId_scope_key_key" ON "SecretRef"("tenantId", "scope", "key");
CREATE INDEX "SecretRef_tenantId_scope_idx" ON "SecretRef"("tenantId", "scope");

CREATE TABLE "OutboxEvent" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "aggregateType" TEXT NOT NULL,
  "aggregateId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payloadJson" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OutboxEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "OutboxEvent_tenantId_status_nextRetryAt_idx" ON "OutboxEvent"("tenantId", "status", "nextRetryAt");
CREATE INDEX "OutboxEvent_aggregateType_aggregateId_idx" ON "OutboxEvent"("aggregateType", "aggregateId");
