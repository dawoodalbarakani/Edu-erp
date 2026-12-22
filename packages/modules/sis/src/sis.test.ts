import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_BRANCHES, INITIAL_GRADES, INITIAL_GUARDIANS, INITIAL_INVOICES, INITIAL_STUDENTS } from '@manara/domain';
import {
  InMemorySisRepository,
  SisUseCases,
  canViewCounselorNotes,
  computeBehaviorSummary,
  computeClearanceReadiness,
  computeHouseholdSummaries,
  computeOfficialTranscript,
  computeSisOverviewMetrics,
  computeVaccinationCompliance,
  evaluateCohortPromotions,
  evaluatePromotionEligibility,
  filterVisibleCounselorNotes,
  generateLeavingCertificatePayload,
  generateStudentIdCardPayload,
  validateTransferRequest,
  verifyPickupAuthorization,
} from './index';

test('behavior summary computes net points, merit/incident counts, and high-severity flags', () => {
  const summary = computeBehaviorSummary([
    {
      id: 'b1', studentId: 'stu-001', branchId: 'br-riyadh', kind: 'merit', category: 'academic_excellence',
      titleEn: 'Math Olympiad', titleAr: 'أولمبياد الرياضيات', description: '', points: 10,
      severity: 'low', actionTaken: 'Certificate', parentNotified: true, recordedBy: 'Dr. Huda', recordedDate: '2026-12-01', status: 'resolved',
    },
    {
      id: 'b2', studentId: 'stu-001', branchId: 'br-riyadh', kind: 'incident', category: 'policy_violation',
      titleEn: 'Lab safety breach', titleAr: 'مخالفة سلامة المختبر', description: '', points: -6,
      severity: 'high', actionTaken: 'Parent call', parentNotified: true, recordedBy: 'Dr. Rami', recordedDate: '2026-12-10', status: 'open',
    },
  ]);

  assert.equal(summary.meritsCount, 1);
  assert.equal(summary.incidentsCount, 1);
  assert.equal(summary.netPoints, 4);
  assert.equal(summary.unresolvedIncidents, 1);
  assert.equal(summary.hasHighSeverityOpen, true);
});

test('counselor note visibility restricts confidential notes to authorized roles', () => {
  const notes = [
    {
      id: 'c1', studentId: 'stu-001', branchId: 'br-riyadh', category: 'wellbeing' as const,
      titleEn: 'Confidential Support', titleAr: 'متابعة سرية', summary: 'Private counselor session',
      confidential: true, authorName: 'Counselor', authorRole: 'branch_admin' as const, createdAt: '2026-12-15',
    },
    {
      id: 'c2', studentId: 'stu-001', branchId: 'br-riyadh', category: 'academic_guidance' as const,
      titleEn: 'Study Plan', titleAr: 'خطة مذاكرة', summary: 'Weekly math tutoring',
      confidential: false, authorName: 'Advisor', authorRole: 'teacher' as const, createdAt: '2026-12-16',
    },
  ];

  assert.equal(canViewCounselorNotes('branch_admin'), true);
  assert.equal(canViewCounselorNotes('accountant'), false);
  assert.equal(filterVisibleCounselorNotes(notes, 'branch_admin').length, 2);
  assert.equal(filterVisibleCounselorNotes(notes, 'accountant').length, 1);
});

test('vaccination compliance and clearance readiness detect blocking balances and pending docs', () => {
  const compliance = computeVaccinationCompliance([
    { id: 'v1', studentId: 'stu-001', branchId: 'br-riyadh', vaccineNameEn: 'MMR', vaccineNameAr: 'الحصبة', doseNumber: 2, administeredDate: '2023-01-10', verified: true },
    { id: 'v2', studentId: 'stu-001', branchId: 'br-riyadh', vaccineNameEn: 'Tdap', vaccineNameAr: 'الثلاثي', doseNumber: 1, administeredDate: '2026-11-12', verified: false },
  ]);
  assert.equal(compliance.compliancePercent, 50);
  assert.equal(compliance.pendingDoses, 1);

  const blocked = computeClearanceReadiness({
    student: INITIAL_STUDENTS[1], // Omar has unpaid/partial balance in INITIAL_INVOICES
    invoices: INITIAL_INVOICES,
    documents: [],
    clearance: {
      id: 'clr-1', studentId: INITIAL_STUDENTS[1].id, branchId: 'br-riyadh', academicYear: '2026-2027',
      purpose: 'annual_promotion', libraryCleared: true, financeCleared: true, facilitiesCleared: true, registrarCleared: true,
      notes: '', status: 'pending',
    },
  });
  assert.equal(blocked.financeAutoCleared, false);
  assert.equal(blocked.readyForSignOff, false);
  assert.ok(blocked.blockingReasonsEn.some((r) => r.includes('Outstanding tuition balance')));

  const ready = computeClearanceReadiness({
    student: INITIAL_STUDENTS[0], // Layla paid in full
    invoices: INITIAL_INVOICES,
    documents: [],
    clearance: {
      id: 'clr-2', studentId: INITIAL_STUDENTS[0].id, branchId: 'br-riyadh', academicYear: '2026-2027',
      purpose: 'annual_promotion', libraryCleared: true, financeCleared: true, facilitiesCleared: true, registrarCleared: true,
      notes: '', status: 'ready',
    },
  });
  assert.equal(ready.financeAutoCleared, true);
  assert.equal(ready.readyForSignOff, true);
});

test('household summaries detect multi-child families and aggregate balances', () => {
  const seededHouseholds = computeHouseholdSummaries({
    guardians: INITIAL_GUARDIANS,
    students: INITIAL_STUDENTS,
    invoices: INITIAL_INVOICES,
  });
  const rashidSeeded = seededHouseholds.find((h) => h.guardian.id === 'grd-001');
  assert.ok(rashidSeeded);
  assert.equal(rashidSeeded.activeChildrenCount, 2);
  assert.equal(rashidSeeded.siblingDiscountEligible, true);

  const stuExtra = {
    ...INITIAL_STUDENTS[1],
    id: 'stu-sibling-test',
    studentNo: 'MNR-26-9999',
    guardianPhone: INITIAL_STUDENTS[0].guardianPhone,
    linkedGuardians: [{ guardianId: 'grd-001', relationship: 'father' as const, isPrimary: true, pickupAuthorized: true }],
  };
  const extendedHouseholds = computeHouseholdSummaries({
    guardians: INITIAL_GUARDIANS,
    students: [...INITIAL_STUDENTS, stuExtra],
    invoices: INITIAL_INVOICES,
  });
  const rashidExtended = extendedHouseholds.find((h) => h.guardian.id === 'grd-001');
  assert.ok(rashidExtended);
  assert.equal(rashidExtended.activeChildrenCount, 3);
  assert.equal(rashidExtended.siblingDiscountEligible, true);
});

test('official transcript and ID card payload compute GPA standing and serials cleanly', () => {
  const transcript = computeOfficialTranscript({
    student: INITIAL_STUDENTS[0],
    grades: INITIAL_GRADES,
    branch: INITIAL_BRANCHES[0],
    academicYear: '2026-2027',
  });
  assert.ok(transcript.terms.length >= 1);
  assert.ok(transcript.cumulativeGpa >= 3.5);
  assert.equal(transcript.verificationCode, 'TRN-MNR-26-1001-2026');

  const idCard = generateStudentIdCardPayload({
    student: INITIAL_STUDENTS[0],
    branch: INITIAL_BRANCHES[0],
    guardians: INITIAL_GUARDIANS,
    healthProfile: {
      id: 'h1', studentId: INITIAL_STUDENTS[0].id, branchId: 'br-riyadh', bloodType: 'O+',
      allergiesEn: 'None', allergiesAr: 'لا يوجد', chronicConditionsEn: 'None', chronicConditionsAr: 'لا يوجد',
      medications: '', emergencyProtocol: '', insuranceProvider: 'Bupa Arabia', lastCheckupDate: '2026-10-01',
    },
  });
  assert.equal(idCard.bloodType, 'O+');
  assert.equal(idCard.serialCode, 'ID-MNR-26-1001-26');
});

test('SisUseCases orchestrate Student 360 assembly, behavior logging, clinic visits, and clearance sign-off', async () => {
  const repo = new InMemorySisRepository({
    branches: [...INITIAL_BRANCHES],
    students: [...INITIAL_STUDENTS],
    guardians: [...INITIAL_GUARDIANS],
    behaviorRecords: [],
    counselorNotes: [],
    healthProfiles: [],
    vaccinations: [],
    clinicVisits: [],
    documents: [],
    clearances: [],
    transfers: [],
    grades: [...INITIAL_GRADES],
    invoices: [...INITIAL_INVOICES],
  });
  const audits: string[] = [];
  const useCases = new SisUseCases(repo, {
    recordAudit: async (e) => {
      audits.push(e.action);
    },
  });

  await useCases.recordBehavior({
    studentId: INITIAL_STUDENTS[0].id,
    branchId: INITIAL_STUDENTS[0].branchId,
    kind: 'merit',
    category: 'leadership',
    titleEn: 'Student Council Lead',
    titleAr: 'رئيسة مجلس الطالبات',
    description: 'Led orientation week',
    points: 15,
    severity: 'low',
    actionTaken: 'Commendation',
    parentNotified: true,
    recordedBy: 'Dr. Tariq',
    recordedDate: '2026-12-18',
    status: 'resolved',
  });

  await useCases.logClinicVisit({
    studentId: INITIAL_STUDENTS[0].id,
    branchId: INITIAL_STUDENTS[0].branchId,
    visitDate: '2026-12-18',
    visitTime: '10:15',
    symptomsEn: 'Mild headache',
    symptomsAr: 'صداع خفيف',
    temperatureC: 36.8,
    actionTakenEn: 'Rest and hydration',
    actionTakenAr: 'راحة وسوائل',
    guardianNotified: false,
    sentHome: false,
    nurseName: 'Nurse Amal',
  });

  const clrResult = await useCases.updateClearance(
    {
      studentId: INITIAL_STUDENTS[0].id,
      branchId: INITIAL_STUDENTS[0].branchId,
      academicYear: '2026-2027',
      purpose: 'annual_promotion',
      libraryCleared: true,
      financeCleared: true,
      facilitiesCleared: true,
      registrarCleared: true,
      notes: 'Cleared for next year',
      signOff: true,
    },
    'Dr. Tariq Al-Mansoor'
  );
  assert.equal(clrResult.clearance.status, 'cleared');

  const bundle = await useCases.getStudent360(INITIAL_STUDENTS[0].id, 'super_admin');
  assert.ok(bundle);
  assert.equal(bundle.behaviorSummary.netPoints, 15);
  assert.equal(bundle.clinicVisits.length, 1);
  assert.equal(bundle.clearance?.status, 'cleared');
  assert.ok(audits.includes('RECORD_MERIT'));
  assert.ok(audits.includes('LOG_CLINIC_VISIT'));
  assert.ok(audits.includes('SIGN_OFF_CLEARANCE'));
});

test('validateTransferRequest rejects same-branch same-section no-ops and short reasons', () => {
  const stu = INITIAL_STUDENTS[0];
  assert.equal(
    validateTransferRequest({ student: stu, toBranchId: stu.branchId, toSection: stu.section, reason: 'Moving' }).valid,
    false
  );
  assert.equal(
    validateTransferRequest({ student: stu, toBranchId: 'br-jeddah', toSection: '10-B', reason: 'hi' }).valid,
    false
  );
  assert.equal(
    validateTransferRequest({ student: stu, toBranchId: 'br-jeddah', toSection: '10-B', reason: 'Family relocation' }).valid,
    true
  );
});

test('evaluatePromotionEligibility and evaluateCohortPromotions handle promote, graduate, hold_back, and blocked states', () => {
  const regular = { ...INITIAL_STUDENTS[0], gradeLevel: 'Grade 10', gpa: 3.8, attendanceRate: 96 };
  const seniorClear = { ...INITIAL_STUDENTS[0], id: 'stu-sr-ok', gradeLevel: 'Grade 12', gpa: 3.6, attendanceRate: 92 };
  const seniorBlocked = { ...INITIAL_STUDENTS[1], id: 'stu-sr-blk', gradeLevel: 'Grade 12', gpa: 3.4, attendanceRate: 91 };
  const lowGpa = { ...INITIAL_STUDENTS[0], id: 'stu-low', gradeLevel: 'Grade 9', gpa: 1.7, attendanceRate: 88 };
  const behaviorBlocked = { ...INITIAL_STUDENTS[0], id: 'stu-beh', gradeLevel: 'Grade 11', gpa: 3.2, attendanceRate: 95 };

  const okRes = evaluatePromotionEligibility({ student: regular, behaviorRecords: [], invoices: [] });
  assert.equal(okRes.decision, 'promote');
  assert.equal(okRes.nextGrade, 'Grade 11');

  const gradRes = evaluatePromotionEligibility({
    student: seniorClear,
    behaviorRecords: [],
    invoices: [],
    clearance: {
      id: 'clr-sr', studentId: seniorClear.id, branchId: seniorClear.branchId, academicYear: '2026-2027',
      purpose: 'graduation', libraryCleared: true, financeCleared: true, facilitiesCleared: true, registrarCleared: true,
      notes: '', status: 'cleared',
    },
  });
  assert.equal(gradRes.decision, 'graduate');

  const blkGradRes = evaluatePromotionEligibility({ student: seniorBlocked, behaviorRecords: [], invoices: [] });
  assert.equal(blkGradRes.decision, 'blocked');

  const cohort = evaluateCohortPromotions({
    students: [regular, seniorClear, seniorBlocked, lowGpa, behaviorBlocked],
    behaviorRecords: [
      {
        id: 'inc-blk', studentId: behaviorBlocked.id, branchId: behaviorBlocked.branchId, kind: 'incident',
        category: 'policy_violation', titleEn: 'Severe Incident', titleAr: 'مخالفة جسيمة', description: '',
        points: -10, severity: 'high', actionTaken: '', parentNotified: true, recordedBy: 'Admin',
        recordedDate: '2026-12-01', status: 'open',
      },
    ],
    invoices: [],
    clearances: [
      {
        id: 'clr-sr', studentId: seniorClear.id, branchId: seniorClear.branchId, academicYear: '2026-2027',
        purpose: 'graduation', libraryCleared: true, financeCleared: true, facilitiesCleared: true, registrarCleared: true,
        notes: '', status: 'cleared',
      },
    ],
  });
  assert.equal(cohort.total, 5);
  assert.equal(cohort.promoteCount, 1);
  assert.equal(cohort.graduateCount, 1);
  assert.equal(cohort.holdBackCount, 1);
  assert.equal(cohort.blockedCount, 2);
});

test('verifyPickupAuthorization and generateLeavingCertificatePayload verify safety and conduct standing', () => {
  const stu = INITIAL_STUDENTS[0];
  const grd = INITIAL_GUARDIANS[0];
  const authOk = verifyPickupAuthorization({ student: stu, guardians: INITIAL_GUARDIANS, identifier: grd.phone });
  assert.equal(authOk.authorized, true);

  const authDeny = verifyPickupAuthorization({ student: stu, guardians: INITIAL_GUARDIANS, identifier: '+966 59 999 0000' });
  assert.equal(authDeny.authorized, false);

  const stuUnauthorized = {
    ...stu,
    linkedGuardians: [{ guardianId: grd.id, relationship: 'father' as const, isPrimary: true, pickupAuthorized: false }],
  };
  const authRevoked = verifyPickupAuthorization({ student: stuUnauthorized, guardians: INITIAL_GUARDIANS, identifier: grd.id });
  assert.equal(authRevoked.authorized, false);

  const cert = generateLeavingCertificatePayload({
    student: stu,
    branch: INITIAL_BRANCHES[0],
    behaviorRecords: [
      {
        id: 'm1', studentId: stu.id, branchId: stu.branchId, kind: 'merit', category: 'leadership',
        titleEn: 'Honor', titleAr: 'تميز', description: '', points: 12, severity: 'low', actionTaken: '',
        parentNotified: true, recordedBy: 'Admin', recordedDate: '2026-12-01', status: 'resolved',
      },
    ],
    invoices: INITIAL_INVOICES,
  });
  assert.equal(cert.conductStandingEn, 'Exemplary Conduct');
  assert.equal(cert.serialCode, 'LVC-MNR-26-1001-26');
});

test('SisUseCases executeTransfer, verifyVaccination, deleteStudentDocument, deleteCounselorNote, and getSisOverview', async () => {
  const repo = new InMemorySisRepository({
    branches: [...INITIAL_BRANCHES],
    students: INITIAL_STUDENTS.map((s) => ({ ...s })),
    guardians: [...INITIAL_GUARDIANS],
    behaviorRecords: [],
    counselorNotes: [
      {
        id: 'cns-del-1', studentId: INITIAL_STUDENTS[0].id, branchId: INITIAL_STUDENTS[0].branchId,
        category: 'academic_guidance', titleEn: 'Follow-up', titleAr: 'متابعة', summary: 'Check progress',
        confidential: false, authorName: 'Advisor', authorRole: 'teacher', createdAt: '2026-12-01',
      },
    ],
    healthProfiles: [],
    vaccinations: [
      {
        id: 'vac-1', studentId: INITIAL_STUDENTS[0].id, branchId: INITIAL_STUDENTS[0].branchId,
        vaccineNameEn: 'MMR', vaccineNameAr: 'الحصبة', doseNumber: 1, administeredDate: '2025-05-01', verified: false,
      },
    ],
    clinicVisits: [],
    documents: [
      {
        id: 'doc-1', studentId: INITIAL_STUDENTS[0].id, branchId: INITIAL_STUDENTS[0].branchId,
        category: 'transcript', titleEn: 'Old Record', titleAr: 'سجل قديم', fileName: 'old.pdf',
        mimeType: 'application/pdf', sizeBytes: 12000, uploadedAt: '2026-11-01', uploadedBy: 'Registrar', status: 'pending',
      },
    ],
    clearances: [],
    transfers: [],
    grades: [...INITIAL_GRADES],
    invoices: [...INITIAL_INVOICES],
  });
  const audits: string[] = [];
  const useCases = new SisUseCases(repo, {
    recordAudit: async (entry) => {
      audits.push(entry.action);
    },
  });

  const transfer = await useCases.executeTransfer(
    {
      studentId: INITIAL_STUDENTS[0].id,
      toBranchId: INITIAL_BRANCHES[1].id,
      toSection: '10-C',
      reason: 'Guardian relocation',
    },
    'Dr. Admin'
  );
  assert.equal(transfer.toBranchId, INITIAL_BRANCHES[1].id);
  const moved = await repo.findStudentById(INITIAL_STUDENTS[0].id);
  assert.equal(moved?.branchId, INITIAL_BRANCHES[1].id);

  const vac = await useCases.verifyVaccination('vac-1', true, INITIAL_STUDENTS[0].branchId);
  assert.equal(vac.verified, true);

  await useCases.deleteStudentDocument('doc-1', INITIAL_STUDENTS[0].branchId);
  assert.equal((await repo.listStudentDocuments()).length, 0);

  await useCases.deleteCounselorNote('cns-del-1', INITIAL_STUDENTS[0].branchId);
  assert.equal((await repo.listCounselorNotes()).length, 0);

  const overview = await useCases.getSisOverview();
  assert.equal(overview.totalStudents, INITIAL_STUDENTS.length);
  assert.equal(overview.totalTransfers, 1);
  assert.equal(overview.vaccinationCompliancePercent, 100);
  assert.equal(computeSisOverviewMetrics({
    students: repo.db.students,
    guardians: repo.db.guardians,
    behaviorRecords: repo.db.behaviorRecords,
    healthProfiles: repo.db.healthProfiles,
    vaccinations: repo.db.vaccinations,
    documents: repo.db.documents,
    clearances: repo.db.clearances,
    transfers: repo.db.transfers,
    invoices: repo.db.invoices,
  }).totalTransfers, 1);
  assert.ok(audits.includes('TRANSFER_STUDENT'));
  assert.ok(audits.includes('VERIFY_VACCINATION'));
  assert.ok(audits.includes('DELETE_STUDENT_DOC'));
  assert.ok(audits.includes('DELETE_COUNSELOR_NOTE'));
});

