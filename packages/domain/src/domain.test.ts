import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocatePaymentToInstallments,
  buildInstallmentSchedule,
  calculateAttendanceSummary,
  calculateGradeTotal,
  calculateInvoiceBalance,
  calculateLetterGrade,
  calculateNetSalary,
  calculateWeightedGpa,
  canAccessSection,
  computeAdmissionChecklist,
  computeExecutiveKpis,
  computeFeeAgingReport,
  computeIncomeStatement,
  computeInvoiceStatus,
  computeTrialBalance,
  detectPotentialSiblingLinks,
  detectTimetableConflict,
  escapeCsvCell,
  evaluateWizardDocumentPreVerification,
  filterByBranch,
  findMatchingGuardians,
  generateSystemAlerts,
  getNextGradeLevel,
  hasExistingEnrolledSibling,
  hasDuplicateClassSection,
  hasDuplicateSubjectCode,
  hasModulePermission,
  isSafePreviewDataUrl,
  isSafeUrl,
  linkGuardianToList,
  matchFeePlansForEnrollment,
  sanitizeCodeId,
  sanitizeUploadFileName,
  unlinkGuardianFromList,
  validateAdmissionTransition,
  validateAdmissionWizardStep,
  validateDoubleEntryBalance,
  validateUploadFile,
} from './domain';
import {
  INITIAL_ACCOUNTS,
  INITIAL_ADMISSIONS,
  INITIAL_FEE_PLANS,
  INITIAL_GUARDIANS,
  INITIAL_INVOICES,
  INITIAL_JOURNAL,
  INITIAL_ROLE_MATRIX,
  INITIAL_STAFF,
  INITIAL_STUDENTS,
  INITIAL_TIMETABLE,
} from './seed-data';

test('subject codes are unique case-insensitively and updates ignore their own record', () => {
  const subjects = [{ id: 'math', code: 'MATH-10' }, { id: 'arabic', code: 'AR-10' }];
  assert.equal(hasDuplicateSubjectCode(subjects, { code: ' math-10 ' }), true);
  assert.equal(hasDuplicateSubjectCode(subjects, { code: 'SCI-10' }), false);
  assert.equal(hasDuplicateSubjectCode(subjects, { id: 'math', code: 'math-10' }), false);
  assert.equal(hasDuplicateSubjectCode(subjects, { code: '   ' }), false);
});

test('class section uniqueness is scoped by branch and grade and ignores the current record', () => {
  const classes = [
    { id: 'a', branchId: 'north', gradeLevel: 'Grade 10', section: '10-A' },
    { id: 'b', branchId: 'south', gradeLevel: 'Grade 10', section: '10-A' },
    { id: 'c', branchId: 'north', gradeLevel: 'Grade 11', section: '10-A' },
  ];
  assert.equal(hasDuplicateClassSection(classes, { branchId: 'NORTH', gradeLevel: 'grade 10', section: ' 10-a ' }), true);
  assert.equal(hasDuplicateClassSection(classes, { branchId: 'east', gradeLevel: 'Grade 10', section: '10-A' }), false);
  assert.equal(hasDuplicateClassSection(classes, { branchId: 'north', gradeLevel: 'Grade 11', section: '10-A' }), true);
  assert.equal(hasDuplicateClassSection(classes, { id: 'a', branchId: 'north', gradeLevel: 'Grade 10', section: '10-A' }), false);
  assert.equal(hasDuplicateClassSection(classes, { branchId: 'north', gradeLevel: 'Grade 10', section: '   ' }), false);
});

test('grade total and letter grade boundaries evaluate accurately', () => {
  assert.equal(calculateGradeTotal({ midterm: 29, coursework: 19, finalExam: 48 }), 96);
  assert.equal(calculateLetterGrade(96).letter, 'A+');
  assert.equal(calculateLetterGrade(90).letter, 'A');
  assert.equal(calculateLetterGrade(84.9).letter, 'B');
  assert.equal(calculateLetterGrade(59.9).letter, 'F');
});

test('weighted GPA calculates credit-weighted average', () => {
  const gpa = calculateWeightedGpa([
    { id: '1', studentId: 's', branchId: 'b', term: 'T', subjectCode: 'M', subjectEn: 'M', subjectAr: 'م', creditHours: 4, midterm: 30, coursework: 20, finalExam: 47 },
    { id: '2', studentId: 's', branchId: 'b', term: 'T', subjectCode: 'A', subjectEn: 'A', subjectAr: 'ع', creditHours: 2, midterm: 24, coursework: 18, finalExam: 40 },
  ]);
  assert.equal(gpa, 3.67);
});

test('invoice balance and status transitions work for unpaid, partial, paid, and overdue', () => {
  assert.equal(calculateInvoiceBalance({ amount: 28000, discount: 2000, paidAmount: 26000 }), 0);
  assert.equal(computeInvoiceStatus(28000, 2000, 26000, '2026-11-30', '2026-12-18'), 'paid');
  assert.equal(computeInvoiceStatus(28000, 0, 14000, '2026-12-28', '2026-12-18'), 'partial');
  assert.equal(computeInvoiceStatus(31000, 1500, 0, '2026-12-05', '2026-12-18'), 'overdue');
  assert.equal(computeInvoiceStatus(2800, 0, 0, '2027-01-10', '2026-12-18'), 'unpaid');
});

test('double-entry ledger validation verifies balanced non-empty distinct accounts', () => {
  const check = validateDoubleEntryBalance(INITIAL_JOURNAL);
  assert.equal(check.isBalanced, true);
  assert.equal(check.totalDebit, check.totalCredit);
  assert.ok(check.totalDebit > 0);
});

test('attendance summary handles empty list and present/late/absent ratios', () => {
  assert.equal(calculateAttendanceSummary([]).rate, 0);
  const res = calculateAttendanceSummary([
    { id: '1', studentId: 's1', branchId: 'b', classLabel: '10A', date: '2026-12-18', status: 'present' },
    { id: '2', studentId: 's2', branchId: 'b', classLabel: '10A', date: '2026-12-18', status: 'late' },
    { id: '3', studentId: 's3', branchId: 'b', classLabel: '10A', date: '2026-12-18', status: 'absent' },
    { id: '4', studentId: 's4', branchId: 'b', classLabel: '10A', date: '2026-12-18', status: 'excused' },
  ]);
  assert.equal(res.rate, 50);
  assert.equal(res.absent, 1);
  assert.equal(res.excused, 1);
});

test('payroll net salary deducts absence penalty cleanly', () => {
  const result = calculateNetSalary({ baseSalary: 15000, allowances: 3000, deductions: 500, absenceDays: 2 });
  assert.equal(result.gross, 18000);
  assert.equal(result.absencePenalty, 1000);
  assert.equal(result.net, 16500);
});

test('branch filtering and executive KPI aggregation respect active branch', () => {
  const riyadhStudents = filterByBranch(INITIAL_STUDENTS, 'br-riyadh');
  assert.equal(riyadhStudents.length, 5);
  const kpis = computeExecutiveKpis({
    students: INITIAL_STUDENTS,
    admissions: INITIAL_ADMISSIONS,
    invoices: INITIAL_INVOICES,
    staff: INITIAL_STAFF,
    branchId: 'br-dammam',
  });
  assert.equal(kpis.totalStudents, 2);
  assert.ok(kpis.totalBilled > kpis.totalCollected);
});

test('CSV export prevents formula injection and URL/code sanitizers block unsafe values', () => {
  assert.equal(escapeCsvCell('=cmd|"/C calc"!A0'), '"\'=cmd|""/C calc""!A0"');
  assert.equal(escapeCsvCell('Safe, value'), '"Safe, value"');
  assert.equal(isSafeUrl('https://manara.edu.sa/logo.png'), true);
  assert.equal(isSafeUrl('/images/logo.jpg'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(sanitizeCodeId('MNR 26/1001!'), 'MNR-26-1001');
});

test('timetable conflict detection catches teacher, room, and class collisions', () => {
  const existing = INITIAL_TIMETABLE[0];
  const sameRoom = detectTimetableConflict(INITIAL_TIMETABLE, {
    ...existing,
    id: 'new-1',
    classLabel: '9-B',
    teacherEn: 'Other Teacher',
    teacherAr: 'معلم آخر',
  });
  assert.equal(sameRoom.hasConflict, true);
  assert.ok(sameRoom.reasons.includes('room'));

  const sameTeacher = detectTimetableConflict(INITIAL_TIMETABLE, {
    ...existing,
    id: 'new-2',
    classLabel: '9-B',
    room: 'Z-999',
  });
  assert.equal(sameTeacher.hasConflict, true);
  assert.ok(sameTeacher.reasons.includes('teacher'));

  const selfUpdate = detectTimetableConflict(INITIAL_TIMETABLE, existing, existing.id);
  assert.equal(selfUpdate.hasConflict, false);

  const openSlot = detectTimetableConflict(INITIAL_TIMETABLE, {
    ...existing,
    id: 'new-3',
    day: 'Thu',
    period: 5,
    room: 'R-404',
  });
  assert.equal(openSlot.hasConflict, false);
});

test('grade promotion advances KG and numbered grades up to graduation', () => {
  assert.equal(getNextGradeLevel('KG 1'), 'KG 2');
  assert.equal(getNextGradeLevel('KG 2'), 'Grade 1');
  assert.equal(getNextGradeLevel('Grade 10'), 'Grade 11');
  assert.equal(getNextGradeLevel('Grade 12'), 'graduated');
});

test('RBAC role matrix gates navigation sections and module actions accurately', () => {
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'super_admin', 'settings'), true);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'accountant', 'finance'), true);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'accountant', 'hr'), true);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'accountant', 'academics'), false);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'accountant', 'settings'), false);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'accountant', 'dashboard'), true);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'teacher', 'exams'), true);
  assert.equal(canAccessSection(INITIAL_ROLE_MATRIX, 'teacher', 'finance'), false);
  assert.equal(hasModulePermission(INITIAL_ROLE_MATRIX, 'hr_manager', 'hr'), true);
  assert.equal(hasModulePermission(INITIAL_ROLE_MATRIX, 'hr_manager', 'finance'), false);
});

test('automated alert generator surfaces overdue fees, low attendance, and low stock', () => {
  const alerts = generateSystemAlerts({
    students: [
      { ...INITIAL_STUDENTS[0], attendanceRate: 84, status: 'active' },
    ],
    invoices: [
      { ...INITIAL_INVOICES[0], status: 'overdue', paidAmount: 0, amount: 12000, discount: 0 },
    ],
    inventory: [
      { id: 'inv-1', sku: 'SKU-1', nameEn: 'Markers', nameAr: 'أقلام', category: 'Supply', branchId: 'br-riyadh', quantity: 2, reorderLevel: 10, unitCost: 15, unit: 'box' },
    ],
    leaves: [],
    tickets: [],
    branchId: 'all',
  });
  assert.ok(alerts.some((a) => a.category === 'overdue_fee'));
  assert.ok(alerts.some((a) => a.category === 'low_attendance'));
  assert.ok(alerts.some((a) => a.category === 'low_stock'));
});

test('admission workflow enforces valid stage transitions and reopen rules', () => {
  assert.equal(validateAdmissionTransition('inquiry', 'assessment').allowed, true);
  assert.equal(validateAdmissionTransition('inquiry', 'enrolled').allowed, false);
  assert.equal(validateAdmissionTransition('interview', 'approved').allowed, true);
  assert.equal(validateAdmissionTransition('approved', 'enrolled').allowed, true);
  assert.equal(validateAdmissionTransition('enrolled', 'rejected').allowed, false);
  assert.equal(validateAdmissionTransition('rejected', 'inquiry').allowed, true);
  assert.equal(validateAdmissionTransition('inquiry', 'inquiry').allowed, false);
});

test('document upload validator blocks unsafe types, oversized files, and traversal names', () => {
  const okPdf = validateUploadFile({ name: '../../transcript.pdf', type: 'application/pdf', size: 120_000 });
  assert.equal(okPdf.valid, true);
  assert.equal(okPdf.sanitizedName, 'transcript.pdf');

  const badMime = validateUploadFile({ name: 'shell.svg', type: 'image/svg+xml', size: 5000 });
  assert.equal(badMime.valid, false);
  assert.equal(badMime.error, 'invalid_type');

  const badExt = validateUploadFile({ name: 'payload.exe', type: 'application/pdf', size: 5000 });
  assert.equal(badExt.valid, false);
  assert.equal(badExt.error, 'invalid_extension');

  const tooBig = validateUploadFile({ name: 'scan.png', type: 'image/png', size: 6 * 1024 * 1024 });
  assert.equal(tooBig.valid, false);
  assert.equal(tooBig.error, 'too_large');

  assert.equal(sanitizeUploadFileName('..\\..\\my doc?.pdf'), 'my_doc_.pdf');
  assert.equal(isSafePreviewDataUrl('data:application/pdf;base64,JVBERi0='), true);
  assert.equal(isSafePreviewDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafePreviewDataUrl('javascript:alert(1)'), false);
});

test('admission checklist evaluates readiness accurately across seeded applicants', () => {
  const readyApp = INITIAL_ADMISSIONS[0];
  const readyChecklist = computeAdmissionChecklist(readyApp);
  assert.equal(readyChecklist.verifiedRequiredCount, 4);
  assert.equal(readyChecklist.hasPrimaryGuardian, true);
  assert.equal(readyChecklist.readyForApproval, true);
  assert.equal(readyChecklist.readyForEnrollment, true);
  assert.equal(readyChecklist.completionPercent, 100);

  const partialApp = INITIAL_ADMISSIONS[2];
  const partialChecklist = computeAdmissionChecklist(partialApp);
  assert.equal(partialChecklist.readyForApproval, false);
  assert.equal(partialChecklist.rejectedDocCount, 1);
  assert.ok(partialChecklist.missingCategories.includes('transcript'));
});

test('guardian linking enforces single primary guardian and detects sibling matches', () => {
  const first = linkGuardianToList([], { guardianId: 'grd-001', relationship: 'father', isPrimary: false, pickupAuthorized: true });
  assert.equal(first.length, 1);
  assert.equal(first[0].isPrimary, true);

  const second = linkGuardianToList(first, { guardianId: 'grd-013', relationship: 'mother', isPrimary: true, pickupAuthorized: true });
  assert.equal(second.length, 2);
  assert.equal(second.filter((g) => g.isPrimary).length, 1);
  assert.equal(second.find((g) => g.guardianId === 'grd-013')?.isPrimary, true);

  const afterUnlink = unlinkGuardianFromList(second, 'grd-013');
  assert.equal(afterUnlink.length, 1);
  assert.equal(afterUnlink[0].isPrimary, true);
  assert.equal(afterUnlink[0].guardianId, 'grd-001');

  const searchHits = findMatchingGuardians(INITIAL_GUARDIANS, '412 8831');
  assert.equal(searchHits.length, 1);
  assert.equal(searchHits[0].id, 'grd-001');

  const siblingApp = INITIAL_ADMISSIONS[3];
  const suggested = detectPotentialSiblingLinks(INITIAL_GUARDIANS, siblingApp.guardianPhone, siblingApp.guardianEmail);
  assert.ok(suggested.some((g) => g.id === 'grd-001'));
});

test('installment schedules distribute amounts accurately and allocate payments FIFO', () => {
  const schedule = buildInstallmentSchedule(10000, 3, '2026-12-01', 0, '2026-12-19', 'test');
  assert.equal(schedule.length, 3);
  assert.equal(schedule.reduce((s, i) => s + i.amount, 0), 10000);
  assert.equal(schedule[0].status, 'overdue');
  assert.equal(schedule[1].dueDate, '2027-02-01');

  const afterPartial = allocatePaymentToInstallments(schedule, 5000, '2026-12-19');
  assert.equal(afterPartial[0].status, 'paid');
  assert.equal(afterPartial[1].status, 'partial');
  assert.equal(afterPartial[2].status, 'unpaid');
});

test('enrollment fee plan matching and sibling discount detection resolve branch-specific plans', () => {
  const riyadhPlans = matchFeePlansForEnrollment(INITIAL_FEE_PLANS, 'br-riyadh', 'Grade 10');
  assert.equal(riyadhPlans.length, 1);
  assert.equal(riyadhPlans[0].id, 'fp-ruh-high');

  const fallbackPlans = matchFeePlansForEnrollment(INITIAL_FEE_PLANS, 'br-dammam', 'Grade 6');
  assert.equal(fallbackPlans.length, 1);
  assert.equal(fallbackPlans[0].id, 'fp-all-default');

  const siblingHit = hasExistingEnrolledSibling(
    INITIAL_STUDENTS,
    [{ guardianId: 'grd-001', relationship: 'father', isPrimary: true, pickupAuthorized: true }]
  );
  assert.equal(siblingHit, true);

  const nonSibling = hasExistingEnrolledSibling(
    INITIAL_STUDENTS,
    [{ guardianId: 'grd-999', relationship: 'father', isPrimary: true, pickupAuthorized: true }]
  );
  assert.equal(nonSibling, false);
});

test('trial balance, income statement, and fee aging reports balance and categorize buckets accurately', () => {
  const tb = computeTrialBalance(INITIAL_ACCOUNTS, INITIAL_JOURNAL, 'all');
  assert.equal(tb.isBalanced, true);
  assert.equal(tb.totalDebit, tb.totalCredit);
  assert.ok(tb.totalDebit > 10_000_000);

  const pnl = computeIncomeStatement(tb.rows);
  assert.ok(pnl.totalRevenue > pnl.totalExpense);
  assert.equal(pnl.netSurplus, Math.round((pnl.totalRevenue - pnl.totalExpense) * 100) / 100);

  const aging = computeFeeAgingReport(INITIAL_INVOICES, '2026-12-19', 'all');
  assert.ok(aging.current > 0);
  assert.ok(aging.days_1_30 > 0);
  assert.ok(aging.days_31_60 > 0);
  assert.equal(
    aging.totalReceivable,
    Math.round((aging.current + aging.days_1_30 + aging.days_31_60 + aging.days_60_plus) * 100) / 100
  );
});

test('admission wizard evaluates document pre-verification readiness and excludes errored files', () => {
  const empty = evaluateWizardDocumentPreVerification([]);
  assert.equal(empty.requiredTotal, 4);
  assert.equal(empty.uploadedRequiredCount, 0);
  assert.equal(empty.preVerifiedRequiredCount, 0);
  assert.equal(empty.readinessPercent, 0);
  assert.equal(empty.allRequiredUploaded, false);

  const mixed = evaluateWizardDocumentPreVerification([
    { category: 'birth_certificate', preVerified: true },
    { category: 'national_id', preVerified: false },
    { category: 'transcript', preVerified: false, validationError: 'invalid_type' },
  ]);
  assert.equal(mixed.uploadedRequiredCount, 2);
  assert.equal(mixed.preVerifiedRequiredCount, 1);
  assert.equal(mixed.pendingCount, 1);
  assert.equal(mixed.errorCount, 1);
  assert.equal(mixed.readinessPercent, 38);
  assert.deepEqual(mixed.missingCategories, ['transcript', 'immunization']);

  const full = evaluateWizardDocumentPreVerification([
    { category: 'birth_certificate', preVerified: true },
    { category: 'national_id', preVerified: true },
    { category: 'transcript', preVerified: true },
    { category: 'immunization', preVerified: true },
    { category: 'photo', preVerified: false },
  ]);
  assert.equal(full.allRequiredUploaded, true);
  assert.equal(full.allRequiredPreVerified, true);
  assert.equal(full.readinessPercent, 100);
});

test('admission wizard step validation enforces required fields, score bounds, guardian details, and doc integrity', () => {
  const invalidStep1 = validateAdmissionWizardStep(1, {
    nameAr: '',
    nameEn: 'Laila',
    branchId: 'br-riyadh',
    targetGrade: 'Grade 10',
    assessmentScore: '120',
    guardianMode: 'existing',
    linkedGuardiansCount: 0,
    newGuardian: { fullNameAr: '', fullNameEn: '', phone: '', email: '' },
    documents: [],
  });
  assert.equal(invalidStep1.valid, false);
  assert.equal(invalidStep1.errors.nameAr, 'required');
  assert.equal(invalidStep1.errors.assessmentScore, 'invalid_score');

  const invalidStep2Existing = validateAdmissionWizardStep(2, {
    nameAr: 'ليلى',
    nameEn: 'Laila',
    branchId: 'br-riyadh',
    targetGrade: 'Grade 10',
    assessmentScore: '88',
    guardianMode: 'existing',
    linkedGuardiansCount: 0,
    newGuardian: { fullNameAr: '', fullNameEn: '', phone: '', email: '' },
    documents: [],
  });
  assert.equal(invalidStep2Existing.valid, false);
  assert.equal(invalidStep2Existing.errors.guardian, 'guardian_required');

  const invalidStep2New = validateAdmissionWizardStep(2, {
    nameAr: 'ليلى',
    nameEn: 'Laila',
    branchId: 'br-riyadh',
    targetGrade: 'Grade 10',
    assessmentScore: '88',
    guardianMode: 'new',
    linkedGuardiansCount: 0,
    newGuardian: { fullNameAr: 'خالد', fullNameEn: 'Khaled', phone: '123', email: 'bad-email' },
    documents: [],
  });
  assert.equal(invalidStep2New.valid, false);
  assert.equal(invalidStep2New.errors.guardianPhone, 'invalid_phone');
  assert.equal(invalidStep2New.errors.guardianEmail, 'invalid_email');

  const invalidStep3 = validateAdmissionWizardStep(3, {
    nameAr: 'ليلى',
    nameEn: 'Laila',
    branchId: 'br-riyadh',
    targetGrade: 'Grade 10',
    assessmentScore: '88',
    guardianMode: 'existing',
    linkedGuardiansCount: 1,
    newGuardian: { fullNameAr: '', fullNameEn: '', phone: '', email: '' },
    documents: [{ category: 'birth_certificate', preVerified: false, validationError: 'too_large' }],
  });
  assert.equal(invalidStep3.valid, false);
  assert.equal(invalidStep3.errors.documents, 'doc_errors');

  const validAll = validateAdmissionWizardStep(4, {
    nameAr: 'ليلى العتيبي',
    nameEn: 'Laila Al-Otaibi',
    branchId: 'br-riyadh',
    targetGrade: 'Grade 10',
    assessmentScore: '92',
    guardianMode: 'existing',
    linkedGuardiansCount: 1,
    newGuardian: { fullNameAr: '', fullNameEn: '', phone: '', email: '' },
    documents: [{ category: 'birth_certificate', preVerified: true }],
  });
  assert.equal(validAll.valid, true);
  assert.deepEqual(validAll.errors, {});
});

