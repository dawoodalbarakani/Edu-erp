import {
  calculateGradeTotal,
  calculateInvoiceBalance,
  calculateInvoiceNetAmount,
  calculateLetterGrade,
  calculateWeightedGpa,
  getNextGradeLevel,
  normalizePhoneDigits,
  sanitizeCodeId,
  type Branch,
  type GradeRecord,
  type Guardian,
  type Invoice,
  type Student,
  type SystemRole,
} from '@manara/domain';
import type {
  BehaviorSummary,
  ClearanceReadinessResult,
  CounselorNote,
  GuardianHouseholdSummary,
  LeavingCertificatePayload,
  OfficialTranscriptSummary,
  PickupVerificationResult,
  PromotionCohortSummary,
  PromotionDecision,
  PromotionEvaluationItem,
  SisOverviewMetrics,
  StudentBehaviorRecord,
  StudentClearance,
  StudentDocumentRecord,
  StudentHealthProfile,
  StudentIdCardPayload,
  StudentTransferRecord,
  StudentVaccination,
  TransferValidationResult,
  VaccinationComplianceSummary,
} from './entities';

export const COUNSELOR_ACCESS_ROLES: ReadonlyArray<SystemRole> = [
  'super_admin',
  'branch_admin',
  'academic_director',
  'teacher',
];

export function canViewCounselorNotes(role: SystemRole): boolean {
  return COUNSELOR_ACCESS_ROLES.includes(role);
}

export function filterVisibleCounselorNotes(notes: CounselorNote[], role: SystemRole): CounselorNote[] {
  if (canViewCounselorNotes(role)) return notes;
  return notes.filter((n) => !n.confidential);
}

export function computeBehaviorSummary(records: StudentBehaviorRecord[]): BehaviorSummary {
  let meritsCount = 0;
  let incidentsCount = 0;
  let netPoints = 0;
  let unresolvedIncidents = 0;
  let hasHighSeverityOpen = false;

  for (const r of records) {
    if (r.kind === 'merit') {
      meritsCount += 1;
      netPoints += Math.abs(r.points);
    } else {
      incidentsCount += 1;
      netPoints -= Math.abs(r.points);
      if (r.status !== 'resolved') {
        unresolvedIncidents += 1;
        if (r.severity === 'high') hasHighSeverityOpen = true;
      }
    }
  }

  return {
    totalRecords: records.length,
    meritsCount,
    incidentsCount,
    netPoints,
    unresolvedIncidents,
    hasHighSeverityOpen,
  };
}

export function computeVaccinationCompliance(vaccinations: StudentVaccination[]): VaccinationComplianceSummary {
  const totalDoses = vaccinations.length;
  if (totalDoses === 0) {
    return { totalDoses: 0, verifiedDoses: 0, pendingDoses: 0, compliancePercent: 0 };
  }
  const verifiedDoses = vaccinations.filter((v) => v.verified).length;
  const pendingDoses = totalDoses - verifiedDoses;
  const compliancePercent = Math.round((verifiedDoses / totalDoses) * 100);
  return { totalDoses, verifiedDoses, pendingDoses, compliancePercent };
}

export function computeClearanceReadiness(params: {
  student: Student;
  invoices: Invoice[];
  documents: StudentDocumentRecord[];
  clearance?: StudentClearance | null;
}): ClearanceReadinessResult {
  const studentInvoices = params.invoices.filter((i) => i.studentId === params.student.id);
  const outstandingFinanceBalance = Math.round(
    studentInvoices.reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0) * 100
  ) / 100;
  const financeAutoCleared = outstandingFinanceBalance <= 0;

  const studentDocs = params.documents.filter((d) => d.studentId === params.student.id);
  const pendingVerificationDocs = studentDocs.filter((d) => d.status !== 'verified').length;

  const clearance = params.clearance;
  const libraryOk = Boolean(clearance?.libraryCleared);
  const facilitiesOk = Boolean(clearance?.facilitiesCleared);
  const registrarOk = Boolean(clearance?.registrarCleared);
  const financeFlagOk = financeAutoCleared && Boolean(clearance?.financeCleared ?? true);

  const blockingReasonsEn: string[] = [];
  const blockingReasonsAr: string[] = [];

  if (!financeAutoCleared) {
    blockingReasonsEn.push(`Outstanding tuition balance: SAR ${outstandingFinanceBalance.toLocaleString()}`);
    blockingReasonsAr.push(`رصيد رسوم غير مسدد بقيمة ${outstandingFinanceBalance.toLocaleString()} ر.س.`);
  }
  if (!libraryOk) {
    blockingReasonsEn.push('Library circulation clearance pending');
    blockingReasonsAr.push('براءة ذمة المكتبة المدرسية غير مكتملة');
  }
  if (!facilitiesOk) {
    blockingReasonsEn.push('Facilities / locker / ID return clearance pending');
    blockingReasonsAr.push('إخلاء طرف المرافق والخزائن قيد الانتظار');
  }
  if (!registrarOk) {
    blockingReasonsEn.push('Registrar record verification pending');
    blockingReasonsAr.push('مراجعة السجل الأكاديمي من شؤون الطلاب قيد الانتظار');
  }
  if (pendingVerificationDocs > 0) {
    blockingReasonsEn.push(`${pendingVerificationDocs} student document(s) require verification`);
    blockingReasonsAr.push(`${pendingVerificationDocs} مستندات طلابية بانتظار الاعتماد`);
  }

  const allDepartmentsCleared = libraryOk && facilitiesOk && registrarOk && financeFlagOk;
  const readyForSignOff = allDepartmentsCleared && financeAutoCleared && pendingVerificationDocs === 0;

  return {
    outstandingFinanceBalance,
    financeAutoCleared,
    pendingVerificationDocs,
    allDepartmentsCleared,
    readyForSignOff,
    blockingReasonsEn,
    blockingReasonsAr,
  };
}

export function computeHouseholdSummaries(params: {
  guardians: Guardian[];
  students: Student[];
  invoices: Invoice[];
}): GuardianHouseholdSummary[] {
  return params.guardians.map((guardian) => {
    const phoneKey = normalizePhoneDigits(guardian.phone);
    const linkedStudents: GuardianHouseholdSummary['linkedStudents'] = [];

    for (const student of params.students) {
      const explicit = (student.linkedGuardians ?? []).find((lg) => lg.guardianId === guardian.id);
      if (explicit) {
        linkedStudents.push({ student, link: explicit });
        continue;
      }
      // Fallback match by primary guardian phone/email if explicit link array isn't populated
      const phoneMatch = phoneKey.length >= 7 && normalizePhoneDigits(student.guardianPhone) === phoneKey;
      const emailMatch = Boolean(guardian.email) && student.guardianEmail.toLowerCase() === guardian.email.toLowerCase();
      if (phoneMatch || emailMatch) {
        linkedStudents.push({
          student,
          link: { guardianId: guardian.id, relationship: 'father', isPrimary: true, pickupAuthorized: true },
        });
      }
    }

    const activeChildrenCount = linkedStudents.filter((s) => s.student.status === 'active').length;
    const siblingDiscountEligible = activeChildrenCount >= 2;

    const studentIds = new Set(linkedStudents.map((s) => s.student.id));
    const householdInvoices = params.invoices.filter((inv) => studentIds.has(inv.studentId));
    const totalBilled = Math.round(householdInvoices.reduce((s, inv) => s + calculateInvoiceNetAmount(inv), 0) * 100) / 100;
    const totalPaid = Math.round(householdInvoices.reduce((s, inv) => s + inv.paidAmount, 0) * 100) / 100;
    const totalBalance = Math.max(0, Math.round((totalBilled - totalPaid) * 100) / 100);

    return {
      guardian,
      linkedStudents,
      activeChildrenCount,
      siblingDiscountEligible,
      totalBilled,
      totalPaid,
      totalBalance,
    };
  });
}

export function findHouseholdSiblings(student: Student, students: Student[]): Student[] {
  const targetGuardianIds = new Set((student.linkedGuardians ?? []).map((g) => g.guardianId));
  const phoneKey = normalizePhoneDigits(student.guardianPhone);

  return students.filter((other) => {
    if (other.id === student.id) return false;
    if ((other.linkedGuardians ?? []).some((lg) => targetGuardianIds.has(lg.guardianId))) return true;
    if (phoneKey.length >= 7 && normalizePhoneDigits(other.guardianPhone) === phoneKey) return true;
    return false;
  });
}

export function computeOfficialTranscript(params: {
  student: Student;
  grades: GradeRecord[];
  branch?: Branch;
  academicYear?: string;
}): OfficialTranscriptSummary {
  const studentGrades = params.grades.filter((g) => g.studentId === params.student.id);
  const byTerm = new Map<string, GradeRecord[]>();

  for (const record of studentGrades) {
    const key = record.term || 'Term 2';
    const list = byTerm.get(key) ?? [];
    list.push(record);
    byTerm.set(key, list);
  }

  const terms = Array.from(byTerm.entries()).map(([term, list]) => {
    const enriched = list.map((g) => {
      const totalScore = calculateGradeTotal(g);
      const { letter, points } = calculateLetterGrade(totalScore);
      return { ...g, totalScore, letter, points };
    });
    const termCredits = enriched.reduce((sum, g) => sum + Math.max(0, g.creditHours), 0);
    const termGpa = calculateWeightedGpa(list);
    return { term, records: enriched, termCredits, termGpa };
  });

  const totalCredits = terms.reduce((sum, t) => sum + t.termCredits, 0);
  const cumulativeGpa = studentGrades.length > 0 ? calculateWeightedGpa(studentGrades) : params.student.gpa;

  let standingEn = 'Good Academic Standing';
  let standingAr = 'وضع أكاديمي منتظم';
  if (cumulativeGpa >= 3.75) {
    standingEn = 'Principal Honor Roll';
    standingAr = 'لوحة الشرف والتميز الأكاديمي';
  } else if (cumulativeGpa > 0 && cumulativeGpa < 2.2) {
    standingEn = 'Academic Support Watch';
    standingAr = 'تحت المتابعة الأكاديمية';
  }

  const cleanNo = sanitizeCodeId(params.student.studentNo || params.student.id).toUpperCase();
  const verificationCode = `TRN-${cleanNo}-2026`;

  return {
    student: params.student,
    branch: params.branch,
    academicYear: params.academicYear || '2026-2027',
    terms,
    totalCredits,
    cumulativeGpa,
    standingEn,
    standingAr,
    verificationCode,
  };
}

export function generateStudentIdCardPayload(params: {
  student: Student;
  branch?: Branch;
  guardians: Guardian[];
  healthProfile?: StudentHealthProfile | null;
  academicYear?: string;
}): StudentIdCardPayload {
  const primaryLink = (params.student.linkedGuardians ?? []).find((g) => g.isPrimary) ?? params.student.linkedGuardians?.[0];
  const matchedGuardian = primaryLink ? params.guardians.find((g) => g.id === primaryLink.guardianId) : undefined;
  const cleanNo = sanitizeCodeId(params.student.studentNo || params.student.id).toUpperCase();

  return {
    studentId: params.student.id,
    studentNo: params.student.studentNo,
    nameEn: params.student.nameEn,
    nameAr: params.student.nameAr,
    branchNameEn: params.branch?.nameEn || 'Manara Campus',
    branchNameAr: params.branch?.nameAr || 'فرع منارة التعليمي',
    branchCode: params.branch?.code || 'MNR',
    gradeLevel: params.student.gradeLevel,
    section: params.student.section,
    academicYear: params.academicYear || '2026-2027',
    bloodType: params.healthProfile?.bloodType || 'Unknown',
    emergencyPhone: matchedGuardian?.phone || params.student.guardianPhone,
    primaryGuardianEn: matchedGuardian?.fullNameEn || params.student.guardianNameEn,
    primaryGuardianAr: matchedGuardian?.fullNameAr || params.student.guardianNameAr,
    status: params.student.status,
    serialCode: `ID-${cleanNo}-26`,
    photoUrl: params.student.photoUrl,
  };
}

export function validateTransferRequest(params: {
  student: Student;
  toBranchId: string;
  toSection: string;
  reason: string;
}): TransferValidationResult {
  const cleanBranch = params.toBranchId.trim();
  const cleanSection = params.toSection.trim();
  const cleanReason = params.reason.trim();

  if (!cleanBranch) {
    return { valid: false, errorEn: 'Destination branch is required.', errorAr: 'الفرع الوجهة مطلوب.' };
  }
  if (!cleanSection) {
    return { valid: false, errorEn: 'Destination section is required.', errorAr: 'الشعبة الجديدة مطلوبة.' };
  }
  if (cleanBranch === params.student.branchId && cleanSection.toLowerCase() === params.student.section.trim().toLowerCase()) {
    return {
      valid: false,
      errorEn: 'Destination branch and section must differ from the current enrollment.',
      errorAr: 'يجب أن يختلف الفرع أو الشعبة الجديدة عن التسجيل الحالي للطالب.',
    };
  }
  if (cleanReason.length < 3) {
    return {
      valid: false,
      errorEn: 'Please provide a brief transfer reason (at least 3 characters).',
      errorAr: 'يرجى إدخال سبب النقل (3 أحرف على الأقل).',
    };
  }
  return { valid: true };
}

export function evaluatePromotionEligibility(params: {
  student: Student;
  behaviorRecords: StudentBehaviorRecord[];
  invoices: Invoice[];
  clearance?: StudentClearance | null;
  minGpa?: number;
  minAttendanceRate?: number;
}): PromotionEvaluationItem {
  const minGpa = params.minGpa ?? 2.0;
  const minAttendanceRate = params.minAttendanceRate ?? 85;
  const studentBehavior = params.behaviorRecords.filter((b) => b.studentId === params.student.id);
  const unresolvedHighSeverity = studentBehavior.filter(
    (b) => b.kind === 'incident' && b.status !== 'resolved' && b.severity === 'high'
  ).length;
  const outstandingBalance = Math.round(
    params.invoices
      .filter((inv) => inv.studentId === params.student.id)
      .reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0) * 100
  ) / 100;

  const isGraduating = /^grade\s*12$/i.test(params.student.gradeLevel.trim());
  const nextGrade = isGraduating ? 'Graduated' : getNextGradeLevel(params.student.gradeLevel);
  const clearanceStatus = params.clearance?.status ?? 'not_started';

  const reasonsEn: string[] = [];
  const reasonsAr: string[] = [];
  let holdBack = false;
  let blocked = false;

  if (params.student.gpa < minGpa) {
    holdBack = true;
    reasonsEn.push(`GPA ${params.student.gpa.toFixed(2)} below minimum ${minGpa.toFixed(2)}`);
    reasonsAr.push(`المعدل التراكمي ${params.student.gpa.toFixed(2)} أقل من الحد الأدنى ${minGpa.toFixed(2)}`);
  }
  if (params.student.attendanceRate < minAttendanceRate) {
    holdBack = true;
    reasonsEn.push(`Attendance ${params.student.attendanceRate.toFixed(1)}% below minimum ${minAttendanceRate}%`);
    reasonsAr.push(`نسبة الحضور ${params.student.attendanceRate.toFixed(1)}% أقل من الحد الأدنى ${minAttendanceRate}%`);
  }
  if (unresolvedHighSeverity > 0) {
    blocked = true;
    reasonsEn.push(`${unresolvedHighSeverity} unresolved high-severity behavior incident(s)`);
    reasonsAr.push(`${unresolvedHighSeverity} مخالفات سلوكية عالية الخطورة غير مغلقة`);
  }
  if (isGraduating && outstandingBalance > 0) {
    blocked = true;
    reasonsEn.push(`Outstanding graduation balance: SAR ${outstandingBalance.toLocaleString()}`);
    reasonsAr.push(`رصيد رسوم متبقٍ للتخرج: ${outstandingBalance.toLocaleString()} ر.س.`);
  }
  if (isGraduating && clearanceStatus !== 'cleared' && clearanceStatus !== 'ready') {
    blocked = true;
    reasonsEn.push('Graduation clearance checklist not signed off');
    reasonsAr.push('براءة ذمة التخرج غير معتمدة بعد');
  }

  let decision: PromotionDecision = isGraduating ? 'graduate' : 'promote';
  if (blocked) decision = 'blocked';
  else if (holdBack) decision = 'hold_back';

  if (reasonsEn.length === 0) {
    reasonsEn.push(isGraduating ? 'Eligible for graduation' : `Ready for ${nextGrade}`);
    reasonsAr.push(isGraduating ? 'مؤهل للتخرج' : `جاهز للترفيع إلى ${nextGrade}`);
  }

  return {
    student: params.student,
    currentGrade: params.student.gradeLevel,
    nextGrade,
    gpa: params.student.gpa,
    attendanceRate: params.student.attendanceRate,
    unresolvedHighSeverity,
    outstandingBalance,
    clearanceStatus,
    decision,
    reasonsEn,
    reasonsAr,
  };
}

export function evaluateCohortPromotions(params: {
  students: Student[];
  behaviorRecords: StudentBehaviorRecord[];
  invoices: Invoice[];
  clearances: StudentClearance[];
  gradeFilter?: string;
  minGpa?: number;
  minAttendanceRate?: number;
}): PromotionCohortSummary {
  const activeStudents = params.students.filter(
    (s) => s.status === 'active' && (!params.gradeFilter || params.gradeFilter === 'all' || s.gradeLevel === params.gradeFilter)
  );
  const clearanceMap = new Map(params.clearances.map((c) => [c.studentId, c]));

  const items = activeStudents.map((student) =>
    evaluatePromotionEligibility({
      student,
      behaviorRecords: params.behaviorRecords,
      invoices: params.invoices,
      clearance: clearanceMap.get(student.id) ?? null,
      minGpa: params.minGpa,
      minAttendanceRate: params.minAttendanceRate,
    })
  );

  return {
    total: items.length,
    promoteCount: items.filter((i) => i.decision === 'promote').length,
    graduateCount: items.filter((i) => i.decision === 'graduate').length,
    holdBackCount: items.filter((i) => i.decision === 'hold_back').length,
    blockedCount: items.filter((i) => i.decision === 'blocked').length,
    items,
  };
}

export function computeSisOverviewMetrics(params: {
  students: Student[];
  guardians: Guardian[];
  behaviorRecords: StudentBehaviorRecord[];
  healthProfiles: StudentHealthProfile[];
  vaccinations: StudentVaccination[];
  documents: StudentDocumentRecord[];
  clearances: StudentClearance[];
  transfers: StudentTransferRecord[];
  invoices: Invoice[];
}): SisOverviewMetrics {
  const households = computeHouseholdSummaries({
    guardians: params.guardians,
    students: params.students,
    invoices: params.invoices,
  });
  const vaccination = computeVaccinationCompliance(params.vaccinations);
  const cohort = evaluateCohortPromotions({
    students: params.students,
    behaviorRecords: params.behaviorRecords,
    invoices: params.invoices,
    clearances: params.clearances,
  });
  const allergyFlaggedCount = params.healthProfiles.filter(
    (h) => Boolean(h.allergiesEn && !/^(none|none reported|no)$/i.test(h.allergiesEn.trim()))
  ).length;
  const openHighSeverityIncidents = params.behaviorRecords.filter(
    (b) => b.kind === 'incident' && b.status !== 'resolved' && b.severity === 'high'
  ).length;

  return {
    totalStudents: params.students.length,
    activeStudents: params.students.filter((s) => s.status === 'active').length,
    graduatedStudents: params.students.filter((s) => s.status === 'graduated').length,
    transferredStudents: params.students.filter((s) => s.status === 'transferred').length,
    inactiveStudents: params.students.filter((s) => s.status === 'inactive').length,
    totalGuardians: params.guardians.length,
    siblingHouseholds: households.filter((h) => h.siblingDiscountEligible).length,
    allergyFlaggedCount,
    vaccinationCompliancePercent: vaccination.compliancePercent,
    openHighSeverityIncidents,
    pendingDocuments: params.documents.filter((d) => d.status === 'pending').length,
    pendingClearances: params.clearances.filter((c) => c.status !== 'cleared').length,
    totalTransfers: params.transfers.length,
    promotionEligibleCount: cohort.promoteCount + cohort.graduateCount,
  };
}

export function verifyPickupAuthorization(params: {
  student: Student;
  guardians: Guardian[];
  identifier: string;
}): PickupVerificationResult {
  const raw = params.identifier.trim();
  if (!raw) {
    return {
      authorized: false,
      reasonEn: 'Enter a guardian ID, national ID, or phone number to verify pickup.',
      reasonAr: 'أدخل معرّف ولي الأمر أو رقم الهوية أو الجوال للتحقق من الاستلام.',
    };
  }

  const normalizedDigits = normalizePhoneDigits(raw);
  const linked = params.student.linkedGuardians ?? [];
  const guardianMap = new Map(params.guardians.map((g) => [g.id, g]));

  for (const link of linked) {
    const g = guardianMap.get(link.guardianId);
    if (!g) continue;
    const phoneMatch = normalizedDigits.length >= 7 && normalizePhoneDigits(g.phone) === normalizedDigits;
    const idMatch = g.id.toLowerCase() === raw.toLowerCase();
    const natIdMatch = Boolean(g.nationalId) && g.nationalId.trim() === raw;
    if (idMatch || phoneMatch || natIdMatch) {
      if (link.pickupAuthorized) {
        return {
          authorized: true,
          matchedGuardian: g,
          relationship: link.relationship,
          reasonEn: `${g.fullNameEn} is authorized for campus pickup (${link.relationship.replace('_', ' ')}).`,
          reasonAr: `${g.fullNameAr} مخوّل باستلام الطالب من الحرم المدرسي.`,
        };
      }
      return {
        authorized: false,
        matchedGuardian: g,
        relationship: link.relationship,
        reasonEn: `${g.fullNameEn} is linked to this student but NOT authorized for pickup.`,
        reasonAr: `${g.fullNameAr} مرتبط بملف الطالب ولكنه غير مخوّل بالاستلام.`,
      };
    }
  }

  // Fallback check against primary student record phone when explicit link list is empty
  if (linked.length === 0 && normalizedDigits.length >= 7 && normalizePhoneDigits(params.student.guardianPhone) === normalizedDigits) {
    return {
      authorized: true,
      relationship: 'father',
      reasonEn: `${params.student.guardianNameEn} matches primary guardian phone on file.`,
      reasonAr: `${params.student.guardianNameAr} يطابق رقم ولي الأمر الأساسي المسجل.`,
    };
  }

  return {
    authorized: false,
    reasonEn: 'No matching authorized guardian found for this student.',
    reasonAr: 'لم يتم العثور على ولي أمر مخوّل مطابق لهذا الطالب.',
  };
}

export function generateLeavingCertificatePayload(params: {
  student: Student;
  branch?: Branch;
  behaviorRecords: StudentBehaviorRecord[];
  clearance?: StudentClearance | null;
  invoices: Invoice[];
  academicYear?: string;
  issuedBy?: string;
}): LeavingCertificatePayload {
  const cleanNo = sanitizeCodeId(params.student.studentNo || params.student.id).toUpperCase();
  const behavior = computeBehaviorSummary(params.behaviorRecords.filter((b) => b.studentId === params.student.id));
  const outstandingBalance = Math.round(
    params.invoices
      .filter((inv) => inv.studentId === params.student.id)
      .reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0) * 100
  ) / 100;

  let conductStandingEn = 'Good Conduct';
  let conductStandingAr = 'سلوك حسن ومواظبة منتظمة';
  if (behavior.hasHighSeverityOpen) {
    conductStandingEn = 'Pending Behavioral Review';
    conductStandingAr = 'قيد المراجعة السلوكية';
  } else if (behavior.netPoints >= 10) {
    conductStandingEn = 'Exemplary Conduct';
    conductStandingAr = 'سلوك متميز وقدوة طلابية';
  }

  return {
    serialCode: `LVC-${cleanNo}-26`,
    verificationCode: `VER-${cleanNo}-LVC-2026`,
    studentId: params.student.id,
    studentNo: params.student.studentNo,
    nameEn: params.student.nameEn,
    nameAr: params.student.nameAr,
    branchNameEn: params.branch?.nameEn || 'Manara Campus',
    branchNameAr: params.branch?.nameAr || 'فرع منارة التعليمي',
    lastGradeLevel: params.student.gradeLevel,
    section: params.student.section,
    status: params.student.status,
    academicYear: params.academicYear || '2026-2027',
    enrolledDate: params.student.enrolledDate,
    leavingDate: new Date().toISOString().slice(0, 10),
    gpa: params.student.gpa,
    attendanceRate: params.student.attendanceRate,
    conductStandingEn,
    conductStandingAr,
    clearanceStatus: params.clearance?.status ?? 'not_started',
    outstandingBalance,
    issuedBy: params.issuedBy || 'Registrar Office',
  };
}

