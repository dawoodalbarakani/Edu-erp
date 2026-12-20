-- CreateTable
CREATE TABLE "AcademicDepartment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "headNameAr" TEXT NOT NULL,
    "headNameEn" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademicDepartment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolBuilding" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "branchId" TEXT NOT NULL,
    "floorsCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolBuilding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubjectCategory" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubjectCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YearworkCriterion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "alias" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "defaultScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "YearworkCriterion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KgEvaluationCriterion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "alias" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,

    CONSTRAINT "KgEvaluationCriterion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubjectGradeWeight" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "termName" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "activityOnly" BOOLEAN NOT NULL DEFAULT false,
    "addToTotal" BOOLEAN NOT NULL DEFAULT true,
    "addToCertificate" BOOLEAN NOT NULL DEFAULT true,
    "weeklyHours" INTEGER NOT NULL DEFAULT 4,
    "periodPassScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "periodExamScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "periodCourseworkScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "termPassScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "termExamScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "termCourseworkScore" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "SubjectGradeWeight_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeriodCoverage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "day" TEXT NOT NULL,
    "period" INTEGER NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "absentTeacherAr" TEXT NOT NULL,
    "absentTeacherEn" TEXT NOT NULL,
    "substituteTeacherAr" TEXT NOT NULL,
    "substituteTeacherEn" TEXT NOT NULL,
    "notified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PeriodCoverage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherReplacementLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fromTeacherAr" TEXT NOT NULL,
    "fromTeacherEn" TEXT NOT NULL,
    "toTeacherAr" TEXT NOT NULL,
    "toTeacherEn" TEXT NOT NULL,
    "transferredClasses" INTEGER NOT NULL DEFAULT 0,
    "transferredSlots" INTEGER NOT NULL DEFAULT 0,
    "transferredAssignments" INTEGER NOT NULL DEFAULT 0,
    "transferredExams" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TeacherReplacementLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademicMonth" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "termName" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "fromDate" TIMESTAMP(3) NOT NULL,
    "toDate" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademicMonth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamCommittee" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "termName" TEXT NOT NULL,
    "committeeNo" INTEGER NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'auto',
    "maxCapacity" INTEGER NOT NULL DEFAULT 15,
    "gradeLevels" TEXT[],
    "studentIds" TEXT[],
    "room" TEXT NOT NULL,

    CONSTRAINT "ExamCommittee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeatingAssignment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentNo" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "studentNameEn" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "committeeNo" INTEGER NOT NULL,
    "seatNo" TEXT NOT NULL,
    "isMinisterial" BOOLEAN NOT NULL DEFAULT false,
    "secretCode" TEXT,

    CONSTRAINT "SeatingAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommitteeInvigilator" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "committeeNo" INTEGER NOT NULL,
    "examTitle" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "invigilatorAr" TEXT NOT NULL,
    "invigilatorEn" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,

    CONSTRAINT "CommitteeInvigilator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommitteeAttendance" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "committeeNo" INTEGER NOT NULL,
    "examTitle" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "studentId" TEXT NOT NULL,
    "seatNo" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "studentNameEn" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'present',

    CONSTRAINT "CommitteeAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnregisteredExamStudent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "studentNameEn" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "termName" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "decision" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "UnregisteredExamStudent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GradeAuditLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorName" TEXT NOT NULL,
    "examTitle" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "previousScore" DOUBLE PRECISION NOT NULL,
    "newScore" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "GradeAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromotionBatch" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "type" TEXT NOT NULL,
    "fromGrade" TEXT NOT NULL,
    "toGrade" TEXT NOT NULL,
    "studentCount" INTEGER NOT NULL,
    "passedOnly" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "PromotionBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonResource" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'lesson',
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "publishDate" TIMESTAMP(3) NOT NULL,
    "videoUrl" TEXT,
    "attachmentName" TEXT,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LessonResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudyMemo" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "fileName" TEXT NOT NULL,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StudyMemo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HomeworkAssignment" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'online',
    "publishDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "gradingDate" TIMESTAMP(3) NOT NULL,
    "answerRevealDate" TIMESTAMP(3) NOT NULL,
    "submittedStudentIds" TEXT[],
    "verifiedStudentIds" TEXT[],

    CONSTRAINT "HomeworkAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentTask" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "publishDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "submissionsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StudentTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineExam" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "examType" TEXT NOT NULL DEFAULT 'coursework',
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 20,
    "passScore" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "totalScore" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "showResultAfterSubmit" BOOLEAN NOT NULL DEFAULT true,
    "attemptsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OnlineExam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineExamQuestion" (
    "id" TEXT NOT NULL,
    "onlineExamId" TEXT NOT NULL,
    "typeLabel" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "promptAr" TEXT NOT NULL,
    "promptEn" TEXT NOT NULL,
    "marks" DOUBLE PRECISION NOT NULL,
    "options" TEXT[],
    "correctOptions" TEXT[],
    "acceptedTextValues" TEXT[],

    CONSTRAINT "OnlineExamQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualQuiz" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "passScore" DOUBLE PRECISION NOT NULL,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "scoresEntered" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ManualQuiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherLessonPrep" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "teacherAr" TEXT NOT NULL,
    "teacherEn" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherLessonPrep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupervisorEvaluation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "supervisorNameAr" TEXT NOT NULL,
    "supervisorNameEn" TEXT NOT NULL,
    "teacherNameAr" TEXT NOT NULL,
    "teacherNameEn" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "titleAr" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rating" TEXT NOT NULL,

    CONSTRAINT "SupervisorEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VirtualClassroomSession" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "subjectAr" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "joinUrl" TEXT NOT NULL,

    CONSTRAINT "VirtualClassroomSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurrencyRate" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "subUnit" TEXT NOT NULL,
    "isLocal" BOOLEAN NOT NULL DEFAULT false,
    "rate" DOUBLE PRECISION NOT NULL,
    "minRate" DOUBLE PRECISION NOT NULL,
    "maxRate" DOUBLE PRECISION NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CurrencyRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountGroup" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "accountCodes" TEXT[],

    CONSTRAINT "AccountGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherType" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "hasTransactions" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "VoucherType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpeningBalance" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "accountCode" TEXT NOT NULL,
    "accountNameAr" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "fxRate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "localDebit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "localCredit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "foreignDebit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "foreignCredit" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "OpeningBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherRecord" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "voucherNo" TEXT NOT NULL,
    "recordKind" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "bankChannel" TEXT,
    "treasuryAccount" TEXT NOT NULL,
    "partyName" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "fxRate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "amount" DOUBLE PRECISION NOT NULL,
    "costCenter" TEXT NOT NULL,
    "reference" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "sourceRequestNo" TEXT,
    "linesJson" JSONB NOT NULL,

    CONSTRAINT "VoucherRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxDefinition" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "authorityNameAr" TEXT NOT NULL,
    "liabilityAccount" TEXT NOT NULL,
    "defaultRatePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exempt" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TaxDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscountCode" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DiscountCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesReturn" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "returnNo" TEXT NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankDepositNotice" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "noticeNo" TEXT NOT NULL,
    "studentNameAr" TEXT NOT NULL,
    "gradeLevel" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BankDepositNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiscalClosingRecord" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "closingAccountCode" TEXT NOT NULL,
    "byCurrency" BOOLEAN NOT NULL DEFAULT false,
    "netProfitOrLoss" DOUBLE PRECISION NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiscalClosingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolNewsItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "date" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SchoolNewsItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolEventItem" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "locationAr" TEXT NOT NULL,
    "locationEn" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "date" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SchoolEventItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaAlbum" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "itemsCount" INTEGER NOT NULL DEFAULT 0,
    "type" TEXT NOT NULL DEFAULT 'photo',

    CONSTRAINT "MediaAlbum_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionPoll" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "comments" TEXT[],

    CONSTRAINT "OpinionPoll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpinionPollOption" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "labelAr" TEXT NOT NULL,
    "labelEn" TEXT NOT NULL,
    "votes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OpinionPollOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaticCmsPage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "bodyAr" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StaticCmsPage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactInquiry" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentDormitory" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "supervisorAr" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 20,
    "residentNames" TEXT[],

    CONSTRAINT "StudentDormitory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibrarySubscription" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "memberNo" TEXT NOT NULL,
    "memberNameAr" TEXT NOT NULL,
    "memberNameEn" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'student',
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LibrarySubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LibraryBorrowRecord" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "borrowCode" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "bookTitleAr" TEXT NOT NULL,
    "memberNo" TEXT NOT NULL,
    "memberNameAr" TEXT NOT NULL,
    "borrowDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "returnedDate" TIMESTAMP(3),

    CONSTRAINT "LibraryBorrowRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportHeaderConfig" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "rightLines" TEXT[],
    "leftLines" TEXT[],
    "signaturesTitle" TEXT NOT NULL,
    "signaturesJson" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReportHeaderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AcademicDepartment_tenantId_branchId_idx" ON "AcademicDepartment"("tenantId", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "AcademicDepartment_tenantId_code_key" ON "AcademicDepartment"("tenantId", "code");

-- CreateIndex
CREATE INDEX "SchoolBuilding_tenantId_branchId_idx" ON "SchoolBuilding"("tenantId", "branchId");

-- CreateIndex
CREATE INDEX "SubjectCategory_tenantId_idx" ON "SubjectCategory"("tenantId");

-- CreateIndex
CREATE INDEX "YearworkCriterion_tenantId_sortOrder_idx" ON "YearworkCriterion"("tenantId", "sortOrder");

-- CreateIndex
CREATE INDEX "KgEvaluationCriterion_tenantId_sortOrder_idx" ON "KgEvaluationCriterion"("tenantId", "sortOrder");

-- CreateIndex
CREATE INDEX "SubjectGradeWeight_tenantId_gradeLevel_subjectCode_idx" ON "SubjectGradeWeight"("tenantId", "gradeLevel", "subjectCode");

-- CreateIndex
CREATE INDEX "PeriodCoverage_tenantId_branchId_date_idx" ON "PeriodCoverage"("tenantId", "branchId", "date");

-- CreateIndex
CREATE INDEX "TeacherReplacementLog_tenantId_idx" ON "TeacherReplacementLog"("tenantId");

-- CreateIndex
CREATE INDEX "AcademicMonth_tenantId_termName_idx" ON "AcademicMonth"("tenantId", "termName");

-- CreateIndex
CREATE UNIQUE INDEX "ExamCommittee_tenantId_termName_committeeNo_key" ON "ExamCommittee"("tenantId", "termName", "committeeNo");

-- CreateIndex
CREATE INDEX "SeatingAssignment_tenantId_committeeNo_idx" ON "SeatingAssignment"("tenantId", "committeeNo");

-- CreateIndex
CREATE INDEX "SeatingAssignment_tenantId_seatNo_idx" ON "SeatingAssignment"("tenantId", "seatNo");

-- CreateIndex
CREATE INDEX "CommitteeInvigilator_tenantId_committeeNo_date_idx" ON "CommitteeInvigilator"("tenantId", "committeeNo", "date");

-- CreateIndex
CREATE INDEX "CommitteeAttendance_tenantId_committeeNo_date_idx" ON "CommitteeAttendance"("tenantId", "committeeNo", "date");

-- CreateIndex
CREATE INDEX "UnregisteredExamStudent_tenantId_termName_idx" ON "UnregisteredExamStudent"("tenantId", "termName");

-- CreateIndex
CREATE INDEX "GradeAuditLog_tenantId_studentId_idx" ON "GradeAuditLog"("tenantId", "studentId");

-- CreateIndex
CREATE INDEX "PromotionBatch_tenantId_idx" ON "PromotionBatch"("tenantId");

-- CreateIndex
CREATE INDEX "LessonResource_tenantId_gradeLevel_section_idx" ON "LessonResource"("tenantId", "gradeLevel", "section");

-- CreateIndex
CREATE INDEX "StudyMemo_tenantId_gradeLevel_idx" ON "StudyMemo"("tenantId", "gradeLevel");

-- CreateIndex
CREATE INDEX "HomeworkAssignment_tenantId_gradeLevel_dueDate_idx" ON "HomeworkAssignment"("tenantId", "gradeLevel", "dueDate");

-- CreateIndex
CREATE INDEX "StudentTask_tenantId_gradeLevel_idx" ON "StudentTask"("tenantId", "gradeLevel");

-- CreateIndex
CREATE INDEX "OnlineExam_tenantId_gradeLevel_idx" ON "OnlineExam"("tenantId", "gradeLevel");

-- CreateIndex
CREATE INDEX "OnlineExamQuestion_onlineExamId_idx" ON "OnlineExamQuestion"("onlineExamId");

-- CreateIndex
CREATE INDEX "ManualQuiz_tenantId_gradeLevel_idx" ON "ManualQuiz"("tenantId", "gradeLevel");

-- CreateIndex
CREATE INDEX "TeacherLessonPrep_tenantId_gradeLevel_idx" ON "TeacherLessonPrep"("tenantId", "gradeLevel");

-- CreateIndex
CREATE INDEX "SupervisorEvaluation_tenantId_teacherNameEn_idx" ON "SupervisorEvaluation"("tenantId", "teacherNameEn");

-- CreateIndex
CREATE INDEX "VirtualClassroomSession_tenantId_provider_idx" ON "VirtualClassroomSession"("tenantId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "CurrencyRate_tenantId_code_key" ON "CurrencyRate"("tenantId", "code");

-- CreateIndex
CREATE INDEX "AccountGroup_tenantId_idx" ON "AccountGroup"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "VoucherType_tenantId_code_key" ON "VoucherType"("tenantId", "code");

-- CreateIndex
CREATE INDEX "OpeningBalance_tenantId_accountCode_idx" ON "OpeningBalance"("tenantId", "accountCode");

-- CreateIndex
CREATE INDEX "VoucherRecord_tenantId_status_direction_idx" ON "VoucherRecord"("tenantId", "status", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "VoucherRecord_tenantId_voucherNo_key" ON "VoucherRecord"("tenantId", "voucherNo");

-- CreateIndex
CREATE INDEX "TaxDefinition_tenantId_idx" ON "TaxDefinition"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscountCode_tenantId_code_key" ON "DiscountCode"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "SalesReturn_tenantId_returnNo_key" ON "SalesReturn"("tenantId", "returnNo");

-- CreateIndex
CREATE UNIQUE INDEX "BankDepositNotice_tenantId_noticeNo_key" ON "BankDepositNotice"("tenantId", "noticeNo");

-- CreateIndex
CREATE INDEX "FiscalClosingRecord_tenantId_periodLabel_idx" ON "FiscalClosingRecord"("tenantId", "periodLabel");

-- CreateIndex
CREATE INDEX "SchoolNewsItem_tenantId_active_idx" ON "SchoolNewsItem"("tenantId", "active");

-- CreateIndex
CREATE INDEX "SchoolEventItem_tenantId_active_idx" ON "SchoolEventItem"("tenantId", "active");

-- CreateIndex
CREATE INDEX "MediaAlbum_tenantId_idx" ON "MediaAlbum"("tenantId");

-- CreateIndex
CREATE INDEX "OpinionPoll_tenantId_active_idx" ON "OpinionPoll"("tenantId", "active");

-- CreateIndex
CREATE INDEX "OpinionPollOption_pollId_idx" ON "OpinionPollOption"("pollId");

-- CreateIndex
CREATE INDEX "StaticCmsPage_tenantId_idx" ON "StaticCmsPage"("tenantId");

-- CreateIndex
CREATE INDEX "ContactInquiry_tenantId_idx" ON "ContactInquiry"("tenantId");

-- CreateIndex
CREATE INDEX "StudentDormitory_tenantId_idx" ON "StudentDormitory"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "LibrarySubscription_tenantId_memberNo_key" ON "LibrarySubscription"("tenantId", "memberNo");

-- CreateIndex
CREATE INDEX "LibraryBorrowRecord_tenantId_bookId_idx" ON "LibraryBorrowRecord"("tenantId", "bookId");

-- CreateIndex
CREATE UNIQUE INDEX "LibraryBorrowRecord_tenantId_borrowCode_key" ON "LibraryBorrowRecord"("tenantId", "borrowCode");

-- CreateIndex
CREATE UNIQUE INDEX "ReportHeaderConfig_tenantId_key" ON "ReportHeaderConfig"("tenantId");

-- AddForeignKey
ALTER TABLE "OnlineExamQuestion" ADD CONSTRAINT "OnlineExamQuestion_onlineExamId_fkey" FOREIGN KEY ("onlineExamId") REFERENCES "OnlineExam"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpinionPollOption" ADD CONSTRAINT "OpinionPollOption_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "OpinionPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

