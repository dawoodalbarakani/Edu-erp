import type {
  AttendanceRecord,
  GradeRecord,
  InventoryItem,
  Invoice,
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
  SystemAlert,
  SystemRole,
  TimetableSlot,
} from './types';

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
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString()} ${currency}`;
  }
}

export function formatNumber(value: number, language: Language, fractionDigits = 0): string {
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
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
  academics: 'academics',
  attendance: 'academics',
  exams: 'academics',
  finance: 'finance',
  hr: 'hr',
  operations: 'operations',
  communication: null,
  portals: null,
  reports: null,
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
