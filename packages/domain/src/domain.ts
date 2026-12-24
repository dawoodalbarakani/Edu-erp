import type {
  AccountItem,
  AttendanceRecord,
  FeeAgingBucketKey,
  FeeAgingRow,
  FeeAgingSummary,
  FeePlan,
  GradeRecord,
  IncomeStatementReport,
  InventoryItem,
  Invoice,
  InvoiceInstallment,
  InvoiceStatus,
  JournalEntry,
  Language,
  LeaveRequest,
  MaintenanceTicket,
  NavSectionId,
  PermissionModuleKey,
  RolePermissionMatrixItem,
  StaffMember,
  Student,
  Admission,
  AdmissionDocumentCategory,
  AdmissionStage,
  Guardian,
  LinkedGuardian,
  SystemAlert,
  SystemRole,
  TimetableSlot,
  TrialBalanceRow,
} from './types';

export interface ClassSectionIdentity {
  id: string;
  branchId: string;
  gradeLevel: string;
  section: string;
}

/** Detect duplicate subject codes while allowing an update to retain its own code. */
export function hasDuplicateSubjectCode(
  subjects: Array<{ id: string; code: string }>,
  candidate: { id?: string; code: string },
): boolean {
  const code = candidate.code.trim().toLocaleUpperCase();
  if (!code) return false;
  return subjects.some((subject) => subject.id !== candidate.id
    && subject.code.trim().toLocaleUpperCase() === code);
}

/** Prevent duplicate section labels within the same branch and grade. */
export function hasDuplicateClassSection(
  classes: ClassSectionIdentity[],
  candidate: Omit<ClassSectionIdentity, 'id'> & { id?: string },
): boolean {
  const normalize = (value: string) => value.trim().toLocaleLowerCase();
  const branchId = normalize(candidate.branchId);
  const gradeLevel = normalize(candidate.gradeLevel);
  const section = normalize(candidate.section);
  if (!branchId || !gradeLevel || !section) return false;
  return classes.some((item) => item.id !== candidate.id
    && normalize(item.branchId) === branchId
    && normalize(item.gradeLevel) === gradeLevel
    && normalize(item.section) === section);
}

export interface LetterGradeResult {
  total: number;
  letter: string;
  points: number;
  labelEn: string;
  labelAr: string;
}

export function calculateLetterGrade(totalScore: number): LetterGradeResult {
  const clamped = Math.max(0, Math.min(100, Math.round(totalScore * 100) / 100));
  if (clamped >= 95) return { total: clamped, letter: 'A+', points: 4.0, labelEn: 'Exceptional', labelAr: 'ممتاز مرتفع' };
  if (clamped >= 90) return { total: clamped, letter: 'A', points: 3.75, labelEn: 'Excellent', labelAr: 'ممتاز' };
  if (clamped >= 85) return { total: clamped, letter: 'B+', points: 3.5, labelEn: 'Very Good+', labelAr: 'جيد جداً مرتفع' };
  if (clamped >= 80) return { total: clamped, letter: 'B', points: 3.0, labelEn: 'Very Good', labelAr: 'جيد جداً' };
  if (clamped >= 75) return { total: clamped, letter: 'C+', points: 2.5, labelEn: 'Good+', labelAr: 'جيد مرتفع' };
  if (clamped >= 70) return { total: clamped, letter: 'C', points: 2.0, labelEn: 'Good', labelAr: 'جيد' };
  if (clamped >= 60) return { total: clamped, letter: 'D', points: 1.0, labelEn: 'Pass', labelAr: 'مقبول' };
  return { total: clamped, letter: 'F', points: 0.0, labelEn: 'Fail', labelAr: 'راسب' };
}

export function calculateGradeTotal(record: Pick<GradeRecord, 'midterm' | 'coursework' | 'finalExam'>): number {
  return Math.max(0, Math.min(100, Number((record.midterm + record.coursework + record.finalExam).toFixed(1))));
}

export function calculateWeightedGpa(records: GradeRecord[]): number {
  if (records.length === 0) return 0;
  let totalPoints = 0;
  let totalCredits = 0;
  for (const r of records) {
    const credits = Math.max(0, r.creditHours);
    if (credits === 0) continue;
    const total = calculateGradeTotal(r);
    const { points } = calculateLetterGrade(total);
    totalPoints += points * credits;
    totalCredits += credits;
  }
  if (totalCredits === 0) return 0;
  return Math.round((totalPoints / totalCredits) * 100) / 100;
}

export function calculateInvoiceNetAmount(invoice: Pick<Invoice, 'amount' | 'discount'>): number {
  return Math.max(0, Math.round((invoice.amount - invoice.discount) * 100) / 100);
}

export function calculateInvoiceBalance(invoice: Pick<Invoice, 'amount' | 'discount' | 'paidAmount'>): number {
  const net = calculateInvoiceNetAmount(invoice);
  return Math.max(0, Math.round((net - invoice.paidAmount) * 100) / 100);
}

export function computeInvoiceStatus(
  amount: number,
  discount: number,
  paidAmount: number,
  dueDateIso: string,
  todayIso: string
): InvoiceStatus {
  const net = Math.max(0, amount - discount);
  if (net === 0 || paidAmount >= net) return 'paid';
  if (paidAmount > 0) return 'partial';
  if (dueDateIso < todayIso) return 'overdue';
  return 'unpaid';
}

export function validateDoubleEntryBalance(entries: JournalEntry[]): {
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const total = entries.reduce((sum, e) => sum + (Number.isFinite(e.amount) && e.amount > 0 ? e.amount : 0), 0);
  const rounded = Math.round(total * 100) / 100;
  return {
    totalDebit: rounded,
    totalCredit: rounded,
    isBalanced: entries.every((e) => e.debitAccount.trim() !== '' && e.creditAccount.trim() !== '' && e.debitAccount !== e.creditAccount && e.amount > 0),
  };
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  rate: number;
}

export function calculateAttendanceSummary(records: AttendanceRecord[]): AttendanceSummary {
  const total = records.length;
  if (total === 0) {
    return { total: 0, present: 0, absent: 0, late: 0, excused: 0, rate: 0 };
  }
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  for (const r of records) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'late') late += 1;
    else if (r.status === 'excused') excused += 1;
  }
  const rate = Math.round(((present + late) / total) * 1000) / 10;
  return { total, present, absent, late, excused, rate };
}

export function calculateNetSalary(member: Pick<StaffMember, 'baseSalary' | 'allowances' | 'deductions' | 'absenceDays'>): {
  gross: number;
  absencePenalty: number;
  totalDeductions: number;
  net: number;
} {
  const gross = Math.max(0, member.baseSalary) + Math.max(0, member.allowances);
  const dailyRate = member.baseSalary / 30;
  const absencePenalty = Math.round(dailyRate * Math.max(0, member.absenceDays) * 100) / 100;
  const totalDeductions = Math.round((Math.max(0, member.deductions) + absencePenalty) * 100) / 100;
  const net = Math.max(0, Math.round((gross - totalDeductions) * 100) / 100);
  return { gross, absencePenalty, totalDeductions, net };
}

export function filterByBranch<T extends { branchId: string }>(items: T[], branchId: string): T[] {
  if (!branchId || branchId === 'all') return items;
  return items.filter((item) => item.branchId === branchId || item.branchId === 'all');
}

export function computeExecutiveKpis(params: {
  students: Student[];
  admissions: Admission[];
  invoices: Invoice[];
  staff: StaffMember[];
  branchId: string;
}) {
  const students = filterByBranch(params.students, params.branchId);
  const activeStudents = students.filter((s) => s.status === 'active');
  const admissions = filterByBranch(params.admissions, params.branchId);
  const openAdmissions = admissions.filter((a) => !['enrolled', 'rejected'].includes(a.stage));
  const invoices = filterByBranch(params.invoices, params.branchId);
  const staff = filterByBranch(params.staff, params.branchId);

  const totalBilled = invoices.reduce((sum, inv) => sum + calculateInvoiceNetAmount(inv), 0);
  const totalCollected = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const totalOutstanding = Math.max(0, Math.round((totalBilled - totalCollected) * 100) / 100);
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0;

  const avgAttendance =
    activeStudents.length > 0
      ? Math.round((activeStudents.reduce((sum, s) => sum + s.attendanceRate, 0) / activeStudents.length) * 10) / 10
      : 0;

  const avgGpa =
    activeStudents.length > 0
      ? Math.round((activeStudents.reduce((sum, s) => sum + s.gpa, 0) / activeStudents.length) * 100) / 100
      : 0;

  return {
    totalStudents: students.length,
    activeStudents: activeStudents.length,
    openAdmissions: openAdmissions.length,
    totalBilled: Math.round(totalBilled * 100) / 100,
    totalCollected: Math.round(totalCollected * 100) / 100,
    totalOutstanding,
    collectionRate,
    avgAttendance,
    avgGpa,
    staffCount: staff.length,
  };
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmedFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(trimmedFormula)) {
    return `"${trimmedFormula.replaceAll('"', '""')}"`;
  }
  return trimmedFormula;
}

export function buildCsvExport(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCodeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

export function formatCurrency(amount: number, currency: string, language: Language): string {
  const locale = language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString('en-US')} ${currency}`;
  }
}

export function formatNumber(value: number, language: Language, fractionDigits = 0): string {
  const locale = language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export interface TimetableConflictResult {
  hasConflict: boolean;
  reasons: Array<'room' | 'teacher' | 'class'>;
  conflictingSlot?: TimetableSlot;
}

export function detectTimetableConflict(
  slots: TimetableSlot[],
  candidate: Omit<TimetableSlot, 'id'> & { id?: string },
  excludeId?: string
): TimetableConflictResult {
  const reasons = new Set<'room' | 'teacher' | 'class'>();
  let conflictingSlot: TimetableSlot | undefined;
  const candRoom = candidate.room.trim().toLowerCase();
  const candTeacher = candidate.teacherEn.trim().toLowerCase();
  const candClass = candidate.classLabel.trim().toLowerCase();

  for (const slot of slots) {
    if (excludeId && slot.id === excludeId) continue;
    if (slot.branchId !== candidate.branchId) continue;
    if (slot.day !== candidate.day || slot.period !== candidate.period) continue;

    if (candRoom && slot.room.trim().toLowerCase() === candRoom) {
      reasons.add('room');
      conflictingSlot = conflictingSlot ?? slot;
    }
    if (candTeacher && slot.teacherEn.trim().toLowerCase() === candTeacher) {
      reasons.add('teacher');
      conflictingSlot = conflictingSlot ?? slot;
    }
    if (candClass && slot.classLabel.trim().toLowerCase() === candClass) {
      reasons.add('class');
      conflictingSlot = conflictingSlot ?? slot;
    }
  }

  return {
    hasConflict: reasons.size > 0,
    reasons: Array.from(reasons),
    conflictingSlot,
  };
}

export function getNextGradeLevel(gradeLevel: string): string {
  const normalized = gradeLevel.trim();
  if (/^KG\s*1$/i.test(normalized)) return 'KG 2';
  if (/^KG\s*2$/i.test(normalized)) return 'Grade 1';
  const match = normalized.match(/^Grade\s*(\d+)$/i);
  if (match) {
    const num = Number(match[1]);
    if (num >= 12) return 'graduated';
    return `Grade ${num + 1}`;
  }
  return 'Grade 1';
}

export const NAV_SECTION_PERMISSION: Record<NavSectionId, PermissionModuleKey | null> = {
  dashboard: null,
  organization: 'settings',
  admissions: 'students',
  students: 'students',
  sis_guardians: 'students',
  sis_behavior: 'students',
  sis_health: 'students',
  sis_documents: 'students',
  sis_transfers: 'students',
  academics: 'academics',
  attendance: 'academics',
  exams: 'academics',
  finance: 'finance',
  hr: 'hr',
  operations: 'operations',
  communication: null,
  expansion: 'operations',
  exp_transport: 'operations',
  exp_cover: 'operations',
  exp_receipts: null,
  exp_curriculum: 'academics',
  exp_connectors: 'operations',
  core_identity: 'settings',
  core_platform: 'settings',
  core_config: 'settings',
  core_workflows: 'settings',
  core_studio: 'settings',
  core_observability: 'settings',
  portals: null,
  reports: null,
  object_page: null,
  analytics_grades: 'academics',
  settings: 'settings',
};

export function hasModulePermission(
  matrix: RolePermissionMatrixItem[],
  role: SystemRole,
  permissionKey: PermissionModuleKey
): boolean {
  if (role === 'super_admin') return true;
  const entry = matrix.find((item) => item.role === role);
  if (!entry) return false;
  return Boolean(entry.permissions[permissionKey]);
}

export function canAccessSection(
  matrix: RolePermissionMatrixItem[],
  role: SystemRole,
  section: NavSectionId
): boolean {
  if (role === 'super_admin') return true;
  const requiredKey = NAV_SECTION_PERMISSION[section];
  if (!requiredKey) return true;
  return hasModulePermission(matrix, role, requiredKey);
}

export function generateSystemAlerts(params: {
  students: Student[];
  invoices: Invoice[];
  inventory: InventoryItem[];
  leaves: LeaveRequest[];
  tickets: MaintenanceTicket[];
  branchId: string;
}): SystemAlert[] {
  const alerts: SystemAlert[] = [];
  const invoices = filterByBranch(params.invoices, params.branchId);
  const students = filterByBranch(params.students, params.branchId);
  const inventory = filterByBranch(params.inventory, params.branchId);
  const leaves = filterByBranch(params.leaves, params.branchId);
  const tickets = filterByBranch(params.tickets, params.branchId);

  for (const inv of invoices) {
    const bal = calculateInvoiceBalance(inv);
    if (inv.status === 'overdue' && bal > 0) {
      alerts.push({
        id: `alt-inv-${inv.id}`,
        severity: 'danger',
        category: 'overdue_fee',
        section: 'finance',
        branchId: inv.branchId,
        titleEn: `Overdue fee: ${inv.studentNameEn}`,
        titleAr: `رسوم متأخرة: ${inv.studentNameAr}`,
        metaEn: `${inv.invoiceNo} · Due ${inv.dueDate} · ${Math.round(bal).toLocaleString()} SAR`,
        metaAr: `${inv.invoiceNo} · استحقاق ${inv.dueDate} · ${Math.round(bal).toLocaleString()} ر.س.`,
      });
    }
  }

  for (const stu of students) {
    if (stu.status === 'active' && stu.attendanceRate < 90) {
      alerts.push({
        id: `alt-att-${stu.id}`,
        severity: stu.attendanceRate < 80 ? 'danger' : 'warning',
        category: 'low_attendance',
        section: 'attendance',
        branchId: stu.branchId,
        titleEn: `Low attendance: ${stu.nameEn}`,
        titleAr: `انخفاض الحضور: ${stu.nameAr}`,
        metaEn: `${stu.studentNo} · ${stu.attendanceRate}% attendance rate`,
        metaAr: `${stu.studentNo} · نسبة الحضور ${stu.attendanceRate}%`,
      });
    }
  }

  for (const item of inventory) {
    if (item.quantity < item.reorderLevel) {
      alerts.push({
        id: `alt-stk-${item.id}`,
        severity: 'warning',
        category: 'low_stock',
        section: 'operations',
        branchId: item.branchId,
        titleEn: `Low stock: ${item.nameEn}`,
        titleAr: `مخزون منخفض: ${item.nameAr}`,
        metaEn: `${item.quantity} remaining (min ${item.reorderLevel})`,
        metaAr: `المتبقي ${item.quantity} (الحد الأدنى ${item.reorderLevel})`,
      });
    }
  }

  for (const lv of leaves) {
    if (lv.status === 'pending') {
      alerts.push({
        id: `alt-lv-${lv.id}`,
        severity: 'info',
        category: 'pending_leave',
        section: 'hr',
        branchId: lv.branchId,
        titleEn: `Pending leave: ${lv.staffNameEn}`,
        titleAr: `طلب إجازة معلق: ${lv.staffNameAr}`,
        metaEn: `${lv.days} days from ${lv.startDate}`,
        metaAr: `${lv.days} أيام اعتباراً من ${lv.startDate}`,
      });
    }
  }

  for (const tk of tickets) {
    if (tk.status !== 'resolved' && tk.priority === 'high') {
      alerts.push({
        id: `alt-tk-${tk.id}`,
        severity: 'danger',
        category: 'maintenance',
        section: 'operations',
        branchId: tk.branchId,
        titleEn: `Urgent maintenance: ${tk.titleEn}`,
        titleAr: `بلاغ صيانة عاجل: ${tk.titleAr}`,
        metaEn: `${tk.ticketNo} · ${tk.location}`,
        metaAr: `${tk.ticketNo} · ${tk.location}`,
      });
    }
  }

  return alerts;
}

export const REQUIRED_ADMISSION_DOC_CATEGORIES: ReadonlyArray<AdmissionDocumentCategory> = [
  'birth_certificate',
  'national_id',
  'transcript',
  'immunization',
];

export const ALLOWED_UPLOAD_MIME_TYPES: ReadonlyArray<string> = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const ALLOWED_UPLOAD_EXTENSIONS: ReadonlyArray<string> = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

export const MAX_ADMISSION_FILE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_ADMISSION_TRANSITIONS: Record<AdmissionStage, ReadonlyArray<AdmissionStage>> = {
  inquiry: ['assessment', 'rejected'],
  assessment: ['interview', 'inquiry', 'rejected'],
  interview: ['approved', 'assessment', 'rejected'],
  approved: ['enrolled', 'rejected'],
  enrolled: [],
  rejected: ['inquiry'],
};

export function validateAdmissionTransition(
  fromStage: AdmissionStage,
  toStage: AdmissionStage
): { allowed: boolean; reason?: string } {
  if (fromStage === toStage) {
    return { allowed: false, reason: 'Application is already in the selected stage.' };
  }
  const allowedTargets = ALLOWED_ADMISSION_TRANSITIONS[fromStage] || [];
  if (!allowedTargets.includes(toStage)) {
    return {
      allowed: false,
      reason: `Cannot transition application from "${fromStage}" to "${toStage}".`,
    };
  }
  return { allowed: true };
}

export function sanitizeUploadFileName(rawName: string): string {
  const base = rawName.replace(/\\/g, '/').split('/').pop() || 'document';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^A-Za-z0-9._\-\u0600-\u06FF ]/g, '_')
    .replace(/^\.+/, '')
    .replace(/\s+/g, '_')
    .trim();
  return (cleaned || 'document.pdf').slice(0, 120);
}

export function validateUploadFile(file: { name: string; type: string; size: number }): {
  valid: boolean;
  sanitizedName: string;
  error?: 'empty' | 'too_large' | 'invalid_type' | 'invalid_extension';
} {
  const sanitizedName = sanitizeUploadFileName(file.name);
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, sanitizedName, error: 'empty' };
  }
  if (file.size > MAX_ADMISSION_FILE_BYTES) {
    return { valid: false, sanitizedName, error: 'too_large' };
  }
  const normalizedMime = (file.type || '').toLowerCase().trim();
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(normalizedMime)) {
    return { valid: false, sanitizedName, error: 'invalid_type' };
  }
  const lowerName = sanitizedName.toLowerCase();
  const hasAllowedExt = ALLOWED_UPLOAD_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    return { valid: false, sanitizedName, error: 'invalid_extension' };
  }
  return { valid: true, sanitizedName };
}

export function isSafePreviewDataUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:application/pdf;base64,') ||
    url.startsWith('data:image/jpeg;base64,') ||
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/webp;base64,')
  );
}

export interface AdmissionChecklistResult {
  requiredTotal: number;
  uploadedRequiredCount: number;
  verifiedRequiredCount: number;
  pendingDocCount: number;
  rejectedDocCount: number;
  missingCategories: AdmissionDocumentCategory[];
  hasPrimaryGuardian: boolean;
  linkedGuardiansCount: number;
  hasAssessmentScore: boolean;
  hasInterviewDate: boolean;
  completionPercent: number;
  readyForApproval: boolean;
  readyForEnrollment: boolean;
}

export function computeAdmissionChecklist(admission: Admission): AdmissionChecklistResult {
  const docs = admission.documents ?? [];
  const guardians = admission.linkedGuardians ?? [];
  const uploadedCategories = new Set(docs.filter((d) => d.status !== 'rejected').map((d) => d.category));
  const verifiedCategories = new Set(docs.filter((d) => d.status === 'verified').map((d) => d.category));

  const missingCategories = REQUIRED_ADMISSION_DOC_CATEGORIES.filter((cat) => !uploadedCategories.has(cat));
  const uploadedRequiredCount = REQUIRED_ADMISSION_DOC_CATEGORIES.length - missingCategories.length;
  const verifiedRequiredCount = REQUIRED_ADMISSION_DOC_CATEGORIES.filter((cat) => verifiedCategories.has(cat)).length;
  const pendingDocCount = docs.filter((d) => d.status === 'pending').length;
  const rejectedDocCount = docs.filter((d) => d.status === 'rejected').length;

  const hasPrimaryGuardian = guardians.some((g) => g.isPrimary);
  const hasAssessmentScore = admission.assessmentScore !== null && Number.isFinite(admission.assessmentScore);
  const hasInterviewDate = Boolean(admission.interviewDate && admission.interviewDate.trim().length > 0);

  // Weight: 4 required docs verified (40%), primary guardian (25%), assessment score (20%), interview date (15%)
  const docsScore = (verifiedRequiredCount / REQUIRED_ADMISSION_DOC_CATEGORIES.length) * 40;
  const guardianScore = hasPrimaryGuardian ? 25 : guardians.length > 0 ? 12 : 0;
  const assessmentPts = hasAssessmentScore ? 20 : 0;
  const interviewPts = hasInterviewDate ? 15 : 0;
  const completionPercent = Math.round(docsScore + guardianScore + assessmentPts + interviewPts);

  const readyForApproval =
    verifiedRequiredCount === REQUIRED_ADMISSION_DOC_CATEGORIES.length &&
    hasPrimaryGuardian &&
    hasAssessmentScore &&
    (admission.assessmentScore ?? 0) >= 60;

  const readyForEnrollment = admission.stage === 'approved' && hasPrimaryGuardian;

  return {
    requiredTotal: REQUIRED_ADMISSION_DOC_CATEGORIES.length,
    uploadedRequiredCount,
    verifiedRequiredCount,
    pendingDocCount,
    rejectedDocCount,
    missingCategories,
    hasPrimaryGuardian,
    linkedGuardiansCount: guardians.length,
    hasAssessmentScore,
    hasInterviewDate,
    completionPercent,
    readyForApproval,
    readyForEnrollment,
  };
}

export interface WizardDocumentDraftItem {
  category: AdmissionDocumentCategory;
  preVerified: boolean;
  validationError?: string;
}

export interface WizardDocumentPreVerificationSummary {
  requiredTotal: number;
  uploadedRequiredCount: number;
  preVerifiedRequiredCount: number;
  pendingCount: number;
  errorCount: number;
  missingCategories: AdmissionDocumentCategory[];
  readinessPercent: number;
  allRequiredUploaded: boolean;
  allRequiredPreVerified: boolean;
}

export function evaluateWizardDocumentPreVerification(
  docs: WizardDocumentDraftItem[]
): WizardDocumentPreVerificationSummary {
  const validDocs = docs.filter((d) => !d.validationError);
  const errorCount = docs.filter((d) => Boolean(d.validationError)).length;
  const uploadedCategories = new Set(validDocs.map((d) => d.category));
  const preVerifiedCategories = new Set(validDocs.filter((d) => d.preVerified).map((d) => d.category));

  const missingCategories = REQUIRED_ADMISSION_DOC_CATEGORIES.filter((cat) => !uploadedCategories.has(cat));
  const requiredTotal = REQUIRED_ADMISSION_DOC_CATEGORIES.length;
  const uploadedRequiredCount = requiredTotal - missingCategories.length;
  const preVerifiedRequiredCount = REQUIRED_ADMISSION_DOC_CATEGORIES.filter((cat) => preVerifiedCategories.has(cat)).length;
  const pendingCount = validDocs.filter((d) => !d.preVerified).length;

  // Each required doc grants 50% credit when uploaded and 100% when pre-verified
  const weighted = uploadedRequiredCount * 0.5 + preVerifiedRequiredCount * 0.5;
  const readinessPercent = Math.round((weighted / requiredTotal) * 100);

  return {
    requiredTotal,
    uploadedRequiredCount,
    preVerifiedRequiredCount,
    pendingCount,
    errorCount,
    missingCategories,
    readinessPercent,
    allRequiredUploaded: uploadedRequiredCount === requiredTotal,
    allRequiredPreVerified: preVerifiedRequiredCount === requiredTotal,
  };
}

export type AdmissionWizardStepNumber = 1 | 2 | 3 | 4;

export interface AdmissionWizardDraftInput {
  nameAr: string;
  nameEn: string;
  branchId: string;
  targetGrade: string;
  assessmentScore: string;
  guardianMode: 'existing' | 'new';
  linkedGuardiansCount: number;
  newGuardian: {
    fullNameAr: string;
    fullNameEn: string;
    phone: string;
    email?: string;
  };
  documents: WizardDocumentDraftItem[];
}

export type AdmissionWizardErrorKey =
  | 'required'
  | 'invalid_score'
  | 'guardian_required'
  | 'invalid_phone'
  | 'invalid_email'
  | 'doc_errors';

export function validateAdmissionWizardStep(
  step: AdmissionWizardStepNumber,
  draft: AdmissionWizardDraftInput
): { valid: boolean; errors: Record<string, AdmissionWizardErrorKey> } {
  const errors: Record<string, AdmissionWizardErrorKey> = {};

  const checkStep1 = () => {
    if (!draft.nameAr.trim()) errors.nameAr = 'required';
    if (!draft.nameEn.trim()) errors.nameEn = 'required';
    if (!draft.branchId.trim()) errors.branchId = 'required';
    if (!draft.targetGrade.trim()) errors.targetGrade = 'required';
    if (draft.assessmentScore.trim() !== '') {
      const score = Number(draft.assessmentScore);
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        errors.assessmentScore = 'invalid_score';
      }
    }
  };

  const checkStep2 = () => {
    if (draft.guardianMode === 'existing') {
      if (draft.linkedGuardiansCount <= 0) {
        errors.guardian = 'guardian_required';
      }
    } else {
      if (!draft.newGuardian.fullNameAr.trim()) errors.guardianNameAr = 'required';
      if (!draft.newGuardian.fullNameEn.trim()) errors.guardianNameEn = 'required';
      const digits = draft.newGuardian.phone.replace(/\D/g, '');
      if (!draft.newGuardian.phone.trim()) {
        errors.guardianPhone = 'required';
      } else if (digits.length < 7) {
        errors.guardianPhone = 'invalid_phone';
      }
      const email = (draft.newGuardian.email || '').trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.guardianEmail = 'invalid_email';
      }
    }
  };

  const checkStep3 = () => {
    if (draft.documents.some((d) => Boolean(d.validationError))) {
      errors.documents = 'doc_errors';
    }
  };

  if (step === 1) checkStep1();
  else if (step === 2) checkStep2();
  else if (step === 3) checkStep3();
  else {
    checkStep1();
    checkStep2();
    checkStep3();
  }

  return { valid: Object.keys(errors).length === 0, errors };
}


export function linkGuardianToList(existing: LinkedGuardian[], link: LinkedGuardian): LinkedGuardian[] {
  const withoutTarget = existing.filter((item) => item.guardianId !== link.guardianId);
  const shouldBePrimary = link.isPrimary || withoutTarget.length === 0;
  const normalizedExisting = shouldBePrimary
    ? withoutTarget.map((item) => ({ ...item, isPrimary: false }))
    : withoutTarget;
  return [...normalizedExisting, { ...link, isPrimary: shouldBePrimary }];
}

export function unlinkGuardianFromList(existing: LinkedGuardian[], guardianId: string): LinkedGuardian[] {
  const remaining = existing.filter((item) => item.guardianId !== guardianId);
  if (remaining.length > 0 && !remaining.some((item) => item.isPrimary)) {
    return remaining.map((item, idx) => (idx === 0 ? { ...item, isPrimary: true } : item));
  }
  return remaining;
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '').slice(-9);
}

export function findMatchingGuardians(guardians: Guardian[], query: string): Guardian[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return guardians;
  const digits = trimmed.replace(/\D/g, '');
  return guardians.filter((g) => {
    if (g.fullNameEn.toLowerCase().includes(trimmed)) return true;
    if (g.fullNameAr.toLowerCase().includes(trimmed)) return true;
    if (g.email.toLowerCase().includes(trimmed)) return true;
    if (g.nationalId.toLowerCase().includes(trimmed)) return true;
    if (digits.length >= 3 && g.phone.replace(/\D/g, '').includes(digits)) return true;
    return false;
  });
}

export function detectPotentialSiblingLinks(
  guardians: Guardian[],
  phone: string,
  email?: string,
  excludeGuardianIds: string[] = []
): Guardian[] {
  const phoneKey = normalizePhoneDigits(phone);
  const emailKey = (email || '').trim().toLowerCase();
  const excluded = new Set(excludeGuardianIds);
  return guardians.filter((g) => {
    if (excluded.has(g.id)) return false;
    const gPhoneKey = normalizePhoneDigits(g.phone);
    if (phoneKey.length >= 7 && gPhoneKey === phoneKey) return true;
    if (emailKey && g.email.trim().toLowerCase() === emailKey) return true;
    return false;
  });
}

function addMonthsIso(dateIso: string, months: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  return dt.toISOString().slice(0, 10);
}

export function allocatePaymentToInstallments(
  installments: InvoiceInstallment[],
  totalPaid: number,
  todayIso: string
): InvoiceInstallment[] {
  let remaining = Math.max(0, Math.round(totalPaid * 100) / 100);
  return installments.map((inst) => {
    const applied = Math.min(inst.amount, remaining);
    remaining = Math.max(0, Math.round((remaining - applied) * 100) / 100);
    const status = computeInvoiceStatus(inst.amount, 0, applied, inst.dueDate, todayIso);
    return {
      ...inst,
      paidAmount: Math.round(applied * 100) / 100,
      status,
    };
  });
}

export function buildInstallmentSchedule(
  netAmount: number,
  installmentsCount: number,
  firstDueDateIso: string,
  paidAmount = 0,
  todayIso = new Date().toISOString().slice(0, 10),
  idPrefix = 'inst'
): InvoiceInstallment[] {
  const count = Math.max(1, Math.min(12, Math.floor(installmentsCount || 1)));
  const cleanNet = Math.max(0, Math.round(netAmount * 100) / 100);
  const base = Math.floor((cleanNet / count) * 100) / 100;
  const rawList: InvoiceInstallment[] = [];
  let allocated = 0;

  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    const amount = isLast ? Math.round((cleanNet - allocated) * 100) / 100 : base;
    allocated = Math.round((allocated + amount) * 100) / 100;
    const dueDate = addMonthsIso(firstDueDateIso, i * 2);
    rawList.push({
      id: `${idPrefix}-${i + 1}`,
      sequence: i + 1,
      labelEn: count === 1 ? 'Full Payment' : `Installment ${i + 1} of ${count}`,
      labelAr: count === 1 ? 'دفعة كاملة' : `القسط ${i + 1} من ${count}`,
      dueDate,
      amount,
      paidAmount: 0,
      status: computeInvoiceStatus(amount, 0, 0, dueDate, todayIso),
    });
  }

  return allocatePaymentToInstallments(rawList, paidAmount, todayIso);
}

export function hasExistingEnrolledSibling(
  students: Student[],
  linkedGuardians: LinkedGuardian[] = [],
  excludeStudentId?: string,
  guardianPhone?: string
): boolean {
  const guardianIds = new Set(linkedGuardians.map((g) => g.guardianId));
  const phoneKey = guardianPhone ? normalizePhoneDigits(guardianPhone) : '';
  return students.some((stu) => {
    if (excludeStudentId && stu.id === excludeStudentId) return false;
    if (stu.status !== 'active') return false;
    if ((stu.linkedGuardians ?? []).some((lg) => guardianIds.has(lg.guardianId))) return true;
    if (phoneKey.length >= 7 && normalizePhoneDigits(stu.guardianPhone) === phoneKey) return true;
    return false;
  });
}

export function matchFeePlansForEnrollment(
  plans: FeePlan[],
  branchId: string,
  gradeLevel: string
): FeePlan[] {
  const normGrade = gradeLevel.trim().toLowerCase();
  const branchMatches = plans.filter(
    (p) => p.active && p.autoGenerateOnEnroll && (p.branchId === branchId || p.branchId === 'all')
  );
  const gradeSpecific = branchMatches.filter((p) => p.gradeLevel.trim().toLowerCase() === normGrade);
  if (gradeSpecific.length > 0) return gradeSpecific;
  return branchMatches.filter((p) => p.gradeLevel.trim().toLowerCase() === 'all grades');
}

function resolveAccountCodeFromLabel(label: string, accounts: AccountItem[]): string | null {
  const trimmed = label.trim();
  const leadingCode = trimmed.match(/^(\d{4})\b/)?.[1];
  if (leadingCode && accounts.some((a) => a.code === leadingCode)) return leadingCode;
  const lower = trimmed.toLowerCase();
  if (lower.includes('bank') || lower.includes('cash')) return '1010';
  if (lower.includes('ar') || lower.includes('receiv')) return '1210';
  if (lower.includes('defer')) return '2110';
  if (lower.includes('salar')) return '5010';
  if (lower.includes('facilit') || lower.includes('utilit')) return '5040';
  if (lower.includes('transport')) return '4020';
  if (lower.includes('tuition') || lower.includes('rev')) return '4010';
  return null;
}

export function computeTrialBalance(
  accounts: AccountItem[],
  journal: JournalEntry[],
  branchId = 'all'
): {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
} {
  const scopedJournal = filterByBranch(journal, branchId);
  const useOpening = !branchId || branchId === 'all';
  const rowsByCode = new Map<string, TrialBalanceRow>();

  for (const acc of accounts) {
    const isDebitNormal = acc.type === 'asset' || acc.type === 'expense';
    const opening = useOpening ? Math.max(0, acc.balance) : 0;
    rowsByCode.set(acc.code, {
      code: acc.code,
      nameEn: acc.nameEn,
      nameAr: acc.nameAr,
      type: acc.type,
      debit: isDebitNormal ? opening : 0,
      credit: isDebitNormal ? 0 : opening,
      closingDebit: 0,
      closingCredit: 0,
    });
  }

  for (const entry of scopedJournal) {
    if (!Number.isFinite(entry.amount) || entry.amount <= 0) continue;
    const debitCode = resolveAccountCodeFromLabel(entry.debitAccount, accounts);
    const creditCode = resolveAccountCodeFromLabel(entry.creditAccount, accounts);
    if (debitCode) {
      const row = rowsByCode.get(debitCode);
      if (row) row.debit = Math.round((row.debit + entry.amount) * 100) / 100;
    }
    if (creditCode) {
      const row = rowsByCode.get(creditCode);
      if (row) row.credit = Math.round((row.credit + entry.amount) * 100) / 100;
    }
  }

  let totalDebit = 0;
  let totalCredit = 0;
  const rows = Array.from(rowsByCode.values()).map((row) => {
    const net = Math.round((row.debit - row.credit) * 100) / 100;
    const closingDebit = net > 0 ? net : 0;
    const closingCredit = net < 0 ? Math.abs(net) : 0;
    totalDebit = Math.round((totalDebit + closingDebit) * 100) / 100;
    totalCredit = Math.round((totalCredit + closingCredit) * 100) / 100;
    return { ...row, closingDebit, closingCredit };
  });

  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) < 0.01,
  };
}

export function computeIncomeStatement(trialBalanceRows: TrialBalanceRow[]): IncomeStatementReport {
  const revenues = trialBalanceRows
    .filter((r) => r.type === 'revenue')
    .map((r) => ({
      code: r.code,
      nameEn: r.nameEn,
      nameAr: r.nameAr,
      amount: Math.max(0, Math.round((r.credit - r.debit) * 100) / 100),
    }));
  const expenses = trialBalanceRows
    .filter((r) => r.type === 'expense')
    .map((r) => ({
      code: r.code,
      nameEn: r.nameEn,
      nameAr: r.nameAr,
      amount: Math.max(0, Math.round((r.debit - r.credit) * 100) / 100),
    }));

  const totalRevenue = Math.round(revenues.reduce((s, r) => s + r.amount, 0) * 100) / 100;
  const totalExpense = Math.round(expenses.reduce((s, r) => s + r.amount, 0) * 100) / 100;
  return {
    revenues,
    expenses,
    totalRevenue,
    totalExpense,
    netSurplus: Math.round((totalRevenue - totalExpense) * 100) / 100,
  };
}

export function computeFeeAgingReport(
  invoices: Invoice[],
  todayIso: string,
  branchId = 'all'
): FeeAgingSummary {
  const scoped = filterByBranch(invoices, branchId);
  const summary: FeeAgingSummary = {
    current: 0,
    days_1_30: 0,
    days_31_60: 0,
    days_60_plus: 0,
    totalReceivable: 0,
    rows: [],
  };

  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  for (const inv of scoped) {
    const balance = calculateInvoiceBalance(inv);
    if (balance <= 0) continue;
    const dueMs = Date.parse(`${inv.dueDate}T00:00:00Z`);
    const daysOverdue = Number.isFinite(todayMs) && Number.isFinite(dueMs)
      ? Math.max(0, Math.floor((todayMs - dueMs) / 86_400_000))
      : 0;
    const bucket: FeeAgingBucketKey =
      daysOverdue <= 0
        ? 'current'
        : daysOverdue <= 30
          ? 'days_1_30'
          : daysOverdue <= 60
            ? 'days_31_60'
            : 'days_60_plus';

    summary[bucket] = Math.round((summary[bucket] + balance) * 100) / 100;
    summary.totalReceivable = Math.round((summary.totalReceivable + balance) * 100) / 100;
    summary.rows.push({
      invoiceId: inv.id,
      invoiceNo: inv.invoiceNo,
      studentId: inv.studentId,
      studentNameEn: inv.studentNameEn,
      studentNameAr: inv.studentNameAr,
      branchId: inv.branchId,
      dueDate: inv.dueDate,
      daysOverdue,
      bucket,
      balance,
    });
  }

  summary.rows.sort((a, b) => b.daysOverdue - a.daysOverdue);
  return summary;
}
