CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'GRADUATED', 'TRANSFERRED');
CREATE TYPE "StudentGender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

CREATE TABLE "Student" (
  "id" UUID NOT NULL,
  "organizationId" UUID NOT NULL,
  "branchId" UUID NOT NULL,
  "studentNo" VARCHAR(40) NOT NULL,
  "nameEn" TEXT NOT NULL,
  "nameAr" TEXT NOT NULL,
  "gradeLevel" VARCHAR(40) NOT NULL,
  "section" VARCHAR(20) NOT NULL,
  "guardianNameEn" TEXT,
  "guardianNameAr" TEXT,
  "guardianPhone" VARCHAR(30),
  "guardianEmail" VARCHAR(180),
  "gender" "StudentGender" NOT NULL DEFAULT 'OTHER',
  "dateOfBirth" DATE,
  "enrolledAt" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
  "gpa" DECIMAL(5,2),
  "attendanceRate" DECIMAL(5,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Student_organizationId_studentNo_key" ON "Student"("organizationId", "studentNo");
CREATE INDEX "Student_organizationId_branchId_status_idx" ON "Student"("organizationId", "branchId", "status");
CREATE INDEX "Student_organizationId_nameEn_idx" ON "Student"("organizationId", "nameEn");
CREATE INDEX "Student_organizationId_nameAr_idx" ON "Student"("organizationId", "nameAr");
ALTER TABLE "Student" ADD CONSTRAINT "Student_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Student" ADD CONSTRAINT "Student_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
