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
  computeVaccinationCompliance,
  filterVisibleCounselorNotes,
  generateStudentIdCardPayload,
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
