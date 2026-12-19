import {
  calculateGradeTotal,
  calculateInvoiceBalance,
  calculateInvoiceNetAmount,
  calculateLetterGrade,
  calculateWeightedGpa,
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
  OfficialTranscriptSummary,
  StudentBehaviorRecord,
  StudentClearance,
  StudentDocumentRecord,
  StudentHealthProfile,
  StudentIdCardPayload,
  StudentVaccination,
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
  };
}
