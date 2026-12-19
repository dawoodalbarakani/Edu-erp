import type {
  AttendanceRecord,
  GradeRecord,
  Invoice,
  InvoiceStatus,
  JournalEntry,
  Language,
  StaffMember,
  Student,
  Admission,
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
