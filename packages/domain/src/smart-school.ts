// Smart School (221-page Manual) Pure Domain Models, Business Rules & Seed Data
// Integrated natively on top of Manara School ERP powered by Momken Platform.

export interface AcademicDepartment {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  branchId: string;
  headNameAr: string;
  headNameEn: string;
  active: boolean;
}

export interface SchoolBuilding {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  branchId: string;
  floorsCount: number;
}

export interface SubjectCategory {
  id: string;
  nameAr: string;
  nameEn: string;
}

export interface YearworkCriterion {
  id: string;
  sortOrder: number;
  alias: string;
  nameAr: string;
  nameEn: string;
  defaultScore: number;
  isActive: boolean;
}

export interface KgEvaluationCriterion {
  id: string;
  sortOrder: number;
  alias: string;
  nameAr: string;
  nameEn: string;
}

export interface SubjectGradeWeight {
  id: string;
  termName: string;
  gradeLevel: string;
  subjectCode: string;
  subjectAr: string;
  subjectEn: string;
  optional: boolean;
  activityOnly: boolean;
  addToTotal: boolean;
  addToCertificate: boolean;
  weeklyHours: number;
  periodPassScore: number;
  periodExamScore: number;
  periodCourseworkScore: number;
  termPassScore: number;
  termExamScore: number;
  termCourseworkScore: number;
}

export interface PeriodCoverageEntry {
  id: string;
  branchId: string;
  date: string;
  day: 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu';
  period: number;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  subjectEn: string;
  absentTeacherAr: string;
  absentTeacherEn: string;
  substituteTeacherAr: string;
  substituteTeacherEn: string;
  notified: boolean;
}

export interface TeacherReplacementLog {
  id: string;
  date: string;
  fromTeacherAr: string;
  fromTeacherEn: string;
  toTeacherAr: string;
  toTeacherEn: string;
  transferredClasses: number;
  transferredSlots: number;
  transferredAssignments: number;
  transferredExams: number;
}

export interface RequiredLookupItem {
  id: string;
  kind: 'attachment_type' | 'id_type';
  nameAr: string;
  nameEn: string;
  required: boolean;
}

// ---------- Phase 2: Control Room & Promotions ----------

export interface AcademicMonth {
  id: string;
  termName: string;
  nameAr: string;
  nameEn: string;
  fromDate: string;
  toDate: string;
}

export interface ExamCommittee {
  id: string;
  termName: string;
  committeeNo: number;
  mode: 'auto' | 'manual';
  maxCapacity: number;
  gradeLevels: string[];
  studentIds: string[];
  room: string;
}

export interface SeatingAssignment {
  id: string;
  studentId: string;
  studentNo: string;
  studentNameAr: string;
  studentNameEn: string;
  gradeLevel: string;
  section: string;
  committeeNo: number;
  seatNo: string;
  isMinisterial: boolean;
  secretCode?: string;
}

export interface CommitteeInvigilator {
  id: string;
  committeeNo: number;
  examTitle: string;
  subjectAr: string;
  subjectEn: string;
  invigilatorAr: string;
  invigilatorEn: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface CommitteeAttendanceRow {
  id: string;
  committeeNo: number;
  examTitle: string;
  date: string;
  studentId: string;
  seatNo: string;
  studentNameAr: string;
  studentNameEn: string;
  status: 'present' | 'absent' | 'late' | 'excused' | 'early_leave';
}

export interface UnregisteredExamStudent {
  id: string;
  studentId: string;
  studentNameAr: string;
  studentNameEn: string;
  gradeLevel: string;
  termName: string;
  reason: string;
  decision: 'approved' | 'rejected' | 'pending';
  notes: string;
}

export interface GradeAuditEntry {
  id: string;
  timestamp: string;
  actorName: string;
  examTitle: string;
  studentId: string;
  studentNameAr: string;
  subjectAr: string;
  previousScore: number;
  newScore: number;
}

export interface PromotionBatchRecord {
  id: string;
  date: string;
  type: 'promote' | 'graduate';
  fromGrade: string;
  toGrade: string;
  studentCount: number;
  passedOnly: boolean;
}

export interface ControlExamMeta {
  id: string;
  examId: string;
  monthId?: string;
  gradesLocked: boolean;
  published: boolean;
  secretEnabled: boolean;
  notificationsSent: boolean;
}

// ---------- Phase 3: LMS & Supervision ----------

export interface LessonResource {
  id: string;
  kind: 'lesson' | 'reference';
  gradeLevel: string;
  section: string;
  subjectAr: string;
  subjectEn: string;
  titleAr: string;
  titleEn: string;
  description: string;
  publishDate: string;
  videoUrl?: string;
  attachmentName?: string;
  viewsCount: number;
}

export interface StudyMemo {
  id: string;
  titleAr: string;
  titleEn: string;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  date: string;
  fileName: string;
  viewsCount: number;
}

export interface HomeworkAssignment {
  id: string;
  titleAr: string;
  titleEn: string;
  description: string;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  mode: 'online' | 'offline';
  publishDate: string;
  dueDate: string;
  gradingDate: string;
  answerRevealDate: string;
  submittedStudentIds: string[];
  verifiedStudentIds: string[];
}

export interface StudentTask {
  id: string;
  titleAr: string;
  titleEn: string;
  details: string;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  publishDate: string;
  dueDate: string;
  submissionsCount: number;
}

export type QuestionKind = 'single_choice' | 'multi_choice' | 'text_value' | 'direct_manual';

export interface OnlineExamQuestion {
  id: string;
  typeLabel: string;
  kind: QuestionKind;
  promptAr: string;
  promptEn: string;
  marks: number;
  options?: string[];
  correctOptions?: string[];
  acceptedTextValues?: string[];
}

export interface OnlineExam {
  id: string;
  titleAr: string;
  titleEn: string;
  examType: 'coursework' | 'monthly' | 'final';
  gradeLevel: string;
  section: string;
  subjectAr: string;
  startDate: string;
  endDate: string;
  durationMinutes: number;
  passScore: number;
  totalScore: number;
  showResultAfterSubmit: boolean;
  questions: OnlineExamQuestion[];
  attemptsCount: number;
  lastScore?: number;
}

export interface ManualQuiz {
  id: string;
  titleAr: string;
  titleEn: string;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  date: string;
  passScore: number;
  totalScore: number;
  scoresEntered: boolean;
}

export interface TeacherLessonPrep {
  id: string;
  teacherAr: string;
  teacherEn: string;
  gradeLevel: string;
  section: string;
  subjectAr: string;
  titleAr: string;
  summary: string;
  date: string;
}

export interface SupervisorEvaluation {
  id: string;
  supervisorNameAr: string;
  supervisorNameEn: string;
  teacherNameAr: string;
  teacherNameEn: string;
  date: string;
  titleAr: string;
  description: string;
  rating: 'excellent' | 'very_good' | 'good' | 'needs_support';
}

export interface VirtualClassroomSession {
  id: string;
  provider: 'zoom' | 'bigbluebutton';
  titleAr: string;
  subjectAr: string;
  gradeLevel: string;
  section: string;
  scheduledAt: string;
  joinUrl: string;
}

// ---------- Phase 4: General Ledger, Vouchers, Tax & Closing ----------

export interface GlSetupConfig {
  coaDepth: number;
  decimalPlaces: number;
  taxId: string;
  cardClearingAccount: string;
  salesReturnsAccount: string;
  admissionFeeAccount: string;
  taxBeforeDiscount: boolean;
  costCenterMandatory: boolean;
}

export interface CurrencyRate {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  symbol: string;
  subUnit: string;
  isLocal: boolean;
  rate: number;
  minRate: number;
  maxRate: number;
  active: boolean;
}

export interface AccountGroup {
  id: string;
  nameAr: string;
  nameEn: string;
  accountCodes: string[];
}

export interface VoucherType {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  category: 'payment' | 'receipt' | 'journal';
  isDefault: boolean;
  hasTransactions: boolean;
}

export interface OpeningBalanceEntry {
  id: string;
  accountCode: string;
  accountNameAr: string;
  currency: string;
  fxRate: number;
  localDebit: number;
  localCredit: number;
  foreignDebit: number;
  foreignCredit: number;
}

export interface VoucherLine {
  id: string;
  accountCode: string;
  accountNameAr: string;
  costCenter: string;
  amount: number;
  description: string;
}

export interface VoucherRecord {
  id: string;
  voucherNo: string;
  recordKind: 'request' | 'voucher';
  direction: 'payment' | 'receipt';
  method: 'cash' | 'bank' | 'general';
  bankChannel?: 'transfer' | 'cheque' | 'deposit' | 'card';
  treasuryAccount: string;
  partyName: string;
  currency: string;
  fxRate: number;
  amount: number;
  costCenter: string;
  reference: string;
  description: string;
  date: string;
  status: 'draft' | 'approved' | 'posted';
  sourceRequestNo?: string;
  lines: VoucherLine[];
}

export interface TaxDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  authorityNameAr: string;
  liabilityAccount: string;
  defaultRatePct: number;
  exempt: boolean;
}

export interface FeeGroupAndType {
  id: string;
  groupNameAr: string;
  typeNameAr: string;
  code: string;
  revenueAccount: string;
  installmentAllowed: boolean;
  defaultAmount: number;
  taxId?: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  kind: 'percent' | 'fixed';
  value: number;
  active: boolean;
}

export interface SalesReturnRecord {
  id: string;
  returnNo: string;
  invoiceNo: string;
  studentNameAr: string;
  description: string;
  amount: number;
  date: string;
}

export interface BankDepositNotice {
  id: string;
  noticeNo: string;
  studentNameAr: string;
  gradeLevel: string;
  bankName: string;
  amount: number;
  date: string;
  validUntil: string;
}

export interface FiscalClosingRecord {
  id: string;
  periodLabel: string;
  scope: 'monthly' | 'annual';
  closingAccountCode: string;
  byCurrency: boolean;
  netProfitOrLoss: number;
  closedAt: string;
}

// ---------- Phase 5: Portal CMS, Housing, Advanced Library & Reporting ----------

export interface SchoolNewsItem {
  id: string;
  titleAr: string;
  titleEn: string;
  audience: 'all' | 'students' | 'teachers' | 'parents';
  date: string;
  active: boolean;
  viewsCount: number;
}

export interface SchoolEventItem {
  id: string;
  titleAr: string;
  titleEn: string;
  locationAr: string;
  locationEn: string;
  audience: 'all' | 'students' | 'teachers' | 'parents';
  date: string;
  active: boolean;
  viewsCount: number;
}

export interface MediaAlbum {
  id: string;
  titleAr: string;
  titleEn: string;
  description: string;
  itemsCount: number;
  type: 'photo' | 'video' | 'youtube';
}

export interface OpinionPollOption {
  id: string;
  labelAr: string;
  labelEn: string;
  votes: number;
}

export interface OpinionPoll {
  id: string;
  titleAr: string;
  titleEn: string;
  audience: 'all' | 'students' | 'teachers' | 'parents';
  active: boolean;
  options: OpinionPollOption[];
  comments: string[];
  hasVoted?: boolean;
}

export interface StaticCmsPage {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  active: boolean;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  date: string;
}

export interface StudentDormitory {
  id: string;
  nameAr: string;
  nameEn: string;
  type: 'boys' | 'girls' | 'mixed';
  address: string;
  supervisorAr: string;
  capacity: number;
  residentNames: string[];
}

export interface LibrarySubscription {
  id: string;
  memberNo: string;
  memberNameAr: string;
  memberNameEn: string;
  role: 'student' | 'teacher' | 'staff';
  active: boolean;
}

export interface LibraryBorrowRecord {
  id: string;
  borrowCode: string;
  bookId: string;
  bookTitleAr: string;
  memberNo: string;
  memberNameAr: string;
  borrowDate: string;
  dueDate: string;
  returnedDate?: string;
}

export interface ReportHeaderConfig {
  rightLines: string[];
  leftLines: string[];
  signaturesTitle: string;
  signatures: Array<{ roleAr: string; signerAr: string }>;
}

export interface NotificationChannelRule {
  eventKey: string;
  labelAr: string;
  labelEn: string;
  sms: boolean;
  email: boolean;
  push: boolean;
  leadDays: number;
}

// =========================================================================
// Pure Business Rules & Calculations (Unit-tested via node:test)
// =========================================================================

export function generateExamCommittees(
  students: Array<{ id: string; gradeLevel: string }>,
  maxCapacity: number,
  startCommitteeNo = 1
): ExamCommittee[] {
  const cap = Math.max(1, Math.floor(maxCapacity));
  if (students.length === 0) return [];
  const committees: ExamCommittee[] = [];
  for (let i = 0; i < students.length; i += cap) {
    const chunk = students.slice(i, i + cap);
    const num = startCommitteeNo + committees.length;
    const grades = Array.from(new Set(chunk.map((s) => s.gradeLevel)));
    committees.push({
      id: `cmt-${num}`,
      termName: 'Term 1',
      committeeNo: num,
      mode: 'auto',
      maxCapacity: cap,
      gradeLevels: grades,
      studentIds: chunk.map((s) => s.id),
      room: `Exam Hall ${num}`,
    });
  }
  return committees;
}

export function generateSeatingAssignments(
  students: Array<{ id: string; studentNo: string; nameAr: string; nameEn: string; gradeLevel: string; section: string }>,
  committees: ExamCommittee[],
  mode: 'auto' | 'manual',
  startNo = 10001,
  isMinisterial = false
): SeatingAssignment[] {
  const committeeByStudent = new Map<string, number>();
  for (const c of committees) {
    for (const sid of c.studentIds) committeeByStudent.set(sid, c.committeeNo);
  }
  return students.map((s, idx) => ({
    id: `seat-${s.id}`,
    studentId: s.id,
    studentNo: s.studentNo,
    studentNameAr: s.nameAr,
    studentNameEn: s.nameEn,
    gradeLevel: s.gradeLevel,
    section: s.section,
    committeeNo: committeeByStudent.get(s.id) ?? 1,
    seatNo: mode === 'auto' ? s.studentNo : String(startNo + idx),
    isMinisterial,
  }));
}

export function generateSecretCodes(
  assignments: SeatingAssignment[],
  prefix = 'S',
  startNumber = 4001
): SeatingAssignment[] {
  // Deterministic blind offset permutation so secret code order differs from seating order
  const count = assignments.length;
  return assignments.map((item, idx) => {
    const scrambled = count > 1 ? (idx * 7 + 3) % count : 0;
    const code = `${prefix}${String(startNumber + scrambled * 13).padStart(5, '0')}`;
    return { ...item, secretCode: code };
  });
}

export function validateHomeworkDates(dates: {
  publishDate: string;
  dueDate: string;
  gradingDate: string;
  answerRevealDate: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (dates.publishDate > dates.dueDate) {
    errors.push('publish_after_due');
  }
  if (dates.gradingDate < dates.dueDate) {
    errors.push('grading_before_due');
  }
  if (dates.answerRevealDate < dates.dueDate) {
    errors.push('answer_before_due');
  }
  return { valid: errors.length === 0, errors };
}

export function gradeOnlineExamAttempt(
  questions: OnlineExamQuestion[],
  answers: Record<string, string | string[]>
): { autoScore: number; manualPendingMarks: number; totalPossible: number; passedAutoOnly: number } {
  let autoScore = 0;
  let manualPendingMarks = 0;
  let totalPossible = 0;

  for (const q of questions) {
    totalPossible += q.marks;
    const ans = answers[q.id];
    if (q.kind === 'direct_manual') {
      manualPendingMarks += q.marks;
      continue;
    }
    if (q.kind === 'single_choice') {
      if (typeof ans === 'string' && q.correctOptions?.includes(ans)) {
        autoScore += q.marks;
      }
    } else if (q.kind === 'multi_choice') {
      const selected = Array.isArray(ans) ? [...ans].sort() : [];
      const expected = [...(q.correctOptions ?? [])].sort();
      if (selected.length === expected.length && selected.every((v, i) => v === expected[i])) {
        autoScore += q.marks;
      }
    } else if (q.kind === 'text_value') {
      const val = typeof ans === 'string' ? ans.trim().toLowerCase() : '';
      if (val && (q.acceptedTextValues ?? []).some((t) => t.trim().toLowerCase() === val)) {
        autoScore += q.marks;
      }
    }
  }

  return { autoScore, manualPendingMarks, totalPossible, passedAutoOnly: autoScore };
}

export function calculateInvoiceTaxAndDiscount(params: {
  subtotal: number;
  discounts: Array<{ kind: 'percent' | 'fixed'; value: number }>;
  taxRatePct: number;
  taxBeforeDiscount: boolean;
}): { subtotal: number; discountTotal: number; taxableBase: number; taxAmount: number; netTotal: number } {
  const subtotal = Math.max(0, params.subtotal);
  let discountTotal = 0;
  for (const d of params.discounts) {
    if (d.kind === 'percent') discountTotal += subtotal * (Math.max(0, Math.min(100, d.value)) / 100);
    else discountTotal += Math.max(0, d.value);
  }
  discountTotal = Math.min(subtotal, Math.round(discountTotal * 100) / 100);
  const taxableBase = params.taxBeforeDiscount ? subtotal : Math.max(0, subtotal - discountTotal);
  const taxAmount = Math.round(taxableBase * (Math.max(0, params.taxRatePct) / 100) * 100) / 100;
  const netTotal = Math.round((subtotal - discountTotal + taxAmount) * 100) / 100;
  return { subtotal, discountTotal, taxableBase, taxAmount, netTotal };
}

export function validateBalancedVoucher(headerAmount: number, lines: Array<{ amount: number }>): {
  balanced: boolean;
  linesTotal: number;
  difference: number;
} {
  const linesTotal = Math.round(lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0) * 100) / 100;
  const target = Math.round((Number(headerAmount) || 0) * 100) / 100;
  const difference = Math.round((target - linesTotal) * 100) / 100;
  return { balanced: target > 0 && lines.length > 0 && Math.abs(difference) < 0.01, linesTotal, difference };
}

export function validateCurrencyRateBounds(rate: number, minRate: number, maxRate: number): boolean {
  if (rate <= 0 || minRate <= 0 || maxRate <= 0) return false;
  if (minRate > maxRate) return false;
  return rate >= minRate && rate <= maxRate;
}

export function canDeleteLibraryBook(bookId: string, borrows: LibraryBorrowRecord[]): boolean {
  return !borrows.some((b) => b.bookId === bookId && !b.returnedDate);
}

export function activateSinglePoll(polls: OpinionPoll[], targetPollId: string): OpinionPoll[] {
  return polls.map((p) => ({ ...p, active: p.id === targetPollId }));
}

export function findAvailableSubstitutes(
  teachers: Array<{ nameAr: string; nameEn: string }>,
  timetable: Array<{ day: string; period: number; teacherEn: string }>,
  day: string,
  period: number
): Array<{ nameAr: string; nameEn: string }> {
  const busy = new Set(
    timetable.filter((s) => s.day === day && s.period === period).map((s) => s.teacherEn.toLowerCase())
  );
  return teachers.filter((t) => !busy.has(t.nameEn.toLowerCase()));
}

export function computeTaxReturnSummary(params: {
  invoices: Array<{ amount: number; discount: number }>;
  salesReturns: Array<{ amount: number }>;
  vatRatePct: number;
}): {
  grossSales: number;
  returnsTotal: number;
  netTaxableSales: number;
  outputVat: number;
  exemptSales: number;
  netVatPayable: number;
} {
  const grossSales = params.invoices.reduce((sum, i) => sum + Math.max(0, i.amount - i.discount), 0);
  const returnsTotal = params.salesReturns.reduce((sum, r) => sum + Math.max(0, r.amount), 0);
  const netTaxableSales = Math.max(0, grossSales - returnsTotal);
  const outputVat = Math.round(netTaxableSales * (params.vatRatePct / 100) * 100) / 100;
  return {
    grossSales: Math.round(grossSales * 100) / 100,
    returnsTotal: Math.round(returnsTotal * 100) / 100,
    netTaxableSales: Math.round(netTaxableSales * 100) / 100,
    outputVat,
    exemptSales: 0,
    netVatPayable: outputVat,
  };
}

export function computeBalanceSheetSummary(
  accounts: Array<{ code: string; nameAr: string; nameEn: string; type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'; balance: number }>
): {
  assets: typeof accounts;
  liabilities: typeof accounts;
  equity: typeof accounts;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  currentPeriodSurplus: number;
  balanced: boolean;
} {
  const assets = accounts.filter((a) => a.type === 'asset');
  const liabilities = accounts.filter((a) => a.type === 'liability');
  const equity = accounts.filter((a) => a.type === 'equity');
  const totalAssets = assets.reduce((s, a) => s + a.balance, 0);
  const totalLiabilities = liabilities.reduce((s, a) => s + a.balance, 0);
  const baseEquity = equity.reduce((s, a) => s + a.balance, 0);
  const rev = accounts.filter((a) => a.type === 'revenue').reduce((s, a) => s + a.balance, 0);
  const exp = accounts.filter((a) => a.type === 'expense').reduce((s, a) => s + a.balance, 0);
  const currentPeriodSurplus = rev - exp;
  const totalEquity = baseEquity + currentPeriodSurplus;
  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquity,
    currentPeriodSurplus,
    balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 1,
  };
}

export function computeEnrollmentStatsByGrade(
  students: Array<{ gradeLevel: string; gender: 'male' | 'female'; status: string }>
): Array<{ gradeLevel: string; male: number; female: number; total: number }> {
  const map = new Map<string, { male: number; female: number }>();
  for (const s of students) {
    if (s.status !== 'active') continue;
    const entry = map.get(s.gradeLevel) ?? { male: 0, female: 0 };
    if (s.gender === 'male') entry.male += 1;
    else entry.female += 1;
    map.set(s.gradeLevel, entry);
  }
  return Array.from(map.entries())
    .map(([gradeLevel, counts]) => ({
      gradeLevel,
      male: counts.male,
      female: counts.female,
      total: counts.male + counts.female,
    }))
    .sort((a, b) => a.gradeLevel.localeCompare(b.gradeLevel));
}

// =========================================================================
// Deterministic Seed Data (Western digits 0-9, bilingual AR/EN)
// =========================================================================

export interface SmartSchoolState {
  departments: AcademicDepartment[];
  buildings: SchoolBuilding[];
  subjectCategories: SubjectCategory[];
  yearworkCriteria: YearworkCriterion[];
  kgCriteria: KgEvaluationCriterion[];
  subjectWeights: SubjectGradeWeight[];
  periodCoverages: PeriodCoverageEntry[];
  replacementLogs: TeacherReplacementLog[];
  requiredLookups: RequiredLookupItem[];

  academicMonths: AcademicMonth[];
  committees: ExamCommittee[];
  seatingAssignments: SeatingAssignment[];
  invigilators: CommitteeInvigilator[];
  committeeAttendance: CommitteeAttendanceRow[];
  unregisteredStudents: UnregisteredExamStudent[];
  gradeAuditLogs: GradeAuditEntry[];
  promotionLogs: PromotionBatchRecord[];
  controlExamMeta: ControlExamMeta[];

  lessons: LessonResource[];
  memos: StudyMemo[];
  homeworks: HomeworkAssignment[];
  tasks: StudentTask[];
  onlineExams: OnlineExam[];
  manualQuizzes: ManualQuiz[];
  teacherPreps: TeacherLessonPrep[];
  supervisorEvaluations: SupervisorEvaluation[];
  virtualSessions: VirtualClassroomSession[];

  glSetup: GlSetupConfig;
  currencies: CurrencyRate[];
  accountGroups: AccountGroup[];
  voucherTypes: VoucherType[];
  openingBalances: OpeningBalanceEntry[];
  vouchers: VoucherRecord[];
  taxes: TaxDefinition[];
  feeGroups: FeeGroupAndType[];
  discountCodes: DiscountCode[];
  salesReturns: SalesReturnRecord[];
  bankNotices: BankDepositNotice[];
  closingRecords: FiscalClosingRecord[];

  news: SchoolNewsItem[];
  events: SchoolEventItem[];
  mediaAlbums: MediaAlbum[];
  polls: OpinionPoll[];
  schoolTermsAr: string;
  staticPages: StaticCmsPage[];
  contactInquiries: ContactInquiry[];
  dormitories: StudentDormitory[];
  librarySubscriptions: LibrarySubscription[];
  libraryBorrows: LibraryBorrowRecord[];
  reportHeader: ReportHeaderConfig;
  notificationRules: NotificationChannelRule[];
}

export const INITIAL_SMART_SCHOOL_STATE: SmartSchoolState = {
  departments: [
    { id: 'dept-ar', code: 'AR', nameAr: 'القسم العربي (الوطني)', nameEn: 'National Arabic Track', branchId: 'br-riyadh', headNameAr: 'أ. خالد العتيبي', headNameEn: 'Mr. Khalid Al-Otaibi', active: true },
    { id: 'dept-en', code: 'EN', nameAr: 'القسم الدولي (الإنجليزي)', nameEn: 'International English Track', branchId: 'br-riyadh', headNameAr: 'د. نادية الحربي', headNameEn: 'Dr. Nadia Al-Harbi', active: true },
    { id: 'dept-fr', code: 'FR', nameAr: 'مسار اللغات (الفرنسي)', nameEn: 'French Language Track', branchId: 'br-jeddah', headNameAr: 'أ. سامي الدوسري', headNameEn: 'Mr. Sami Al-Dosari', active: true },
  ],
  buildings: [
    { id: 'bld-1', nameAr: 'المبنى الرئيسي - الطابق الأول', nameEn: 'Main Building - Floor 1', description: 'الإدارة وقاعات المرحلة الابتدائية', branchId: 'br-riyadh', floorsCount: 2 },
    { id: 'bld-2', nameAr: 'مبنى المعامل والعلوم', nameEn: 'Science & Labs Wing', description: 'معامل الفيزياء والكيمياء والحاسب وقاعات الاختبار', branchId: 'br-riyadh', floorsCount: 3 },
    { id: 'bld-3', nameAr: 'مبنى المرحلة الثانوية', nameEn: 'High School Building', description: 'فصول الصفوف 10-12 ومقر الكنترول', branchId: 'br-jeddah', floorsCount: 2 },
  ],
  subjectCategories: [
    { id: 'scat-sci', nameAr: 'المواد العلمية', nameEn: 'Science Subjects' },
    { id: 'scat-hum', nameAr: 'المواد الأدبية واللغات', nameEn: 'Humanities & Languages' },
    { id: 'scat-act', nameAr: 'الأنشطة والمهارات', nameEn: 'Activities & Skills' },
  ],
  yearworkCriteria: [
    { id: 'yw-1', sortOrder: 1, alias: 'attendance', nameAr: 'المواظبة', nameEn: 'Attendance', defaultScore: 10, isActive: true },
    { id: 'yw-2', sortOrder: 2, alias: 'homework', nameAr: 'الواجبات المنزلية', nameEn: 'Homework', defaultScore: 15, isActive: true },
    { id: 'yw-3', sortOrder: 3, alias: 'behavior', nameAr: 'السلوك والانضباط', nameEn: 'Behavior', defaultScore: 10, isActive: true },
    { id: 'yw-4', sortOrder: 4, alias: 'quizzes', nameAr: 'الاختبارات القصيرة', nameEn: 'Quizzes', defaultScore: 15, isActive: true },
  ],
  kgCriteria: [
    { id: 'kg-1', sortOrder: 1, alias: 'cleanliness', nameAr: 'النظافة الشخصية والنظام', nameEn: 'Cleanliness & Order' },
    { id: 'kg-2', sortOrder: 2, alias: 'listening', nameAr: 'الاستماع الجيد للشرح', nameEn: 'Active Listening' },
    { id: 'kg-3', sortOrder: 3, alias: 'interaction', nameAr: 'التفاعل والتواصل مع الزملاء', nameEn: 'Peer Interaction' },
  ],
  subjectWeights: [
    { id: 'sw-1', termName: 'Term 1', gradeLevel: 'Grade 10', subjectCode: 'MATH-101', subjectAr: 'الرياضيات', subjectEn: 'Mathematics', optional: false, activityOnly: false, addToTotal: true, addToCertificate: true, weeklyHours: 5, periodPassScore: 25, periodExamScore: 50, periodCourseworkScore: 50, termPassScore: 50, termExamScore: 50, termCourseworkScore: 50 },
    { id: 'sw-2', termName: 'Term 1', gradeLevel: 'Grade 10', subjectCode: 'ARAB-101', subjectAr: 'اللغة العربية', subjectEn: 'Arabic Language', optional: false, activityOnly: false, addToTotal: true, addToCertificate: true, weeklyHours: 4, periodPassScore: 25, periodExamScore: 50, periodCourseworkScore: 50, termPassScore: 50, termExamScore: 50, termCourseworkScore: 50 },
    { id: 'sw-3', termName: 'Term 1', gradeLevel: 'Grade 10', subjectCode: 'ART-101', subjectAr: 'التربية الفنية', subjectEn: 'Visual Arts', optional: true, activityOnly: true, addToTotal: false, addToCertificate: true, weeklyHours: 2, periodPassScore: 10, periodExamScore: 0, periodCourseworkScore: 20, termPassScore: 10, termExamScore: 0, termCourseworkScore: 20 },
  ],
  periodCoverages: [
    { id: 'cov-1', branchId: 'br-riyadh', date: '2026-12-20', day: 'Sun', period: 3, gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'الرياضيات', subjectEn: 'Mathematics', absentTeacherAr: 'د. هدى الفارسي', absentTeacherEn: 'Dr. Huda Al-Farsi', substituteTeacherAr: 'أ. عمر السالم', substituteTeacherEn: 'Mr. Omar Al-Salem', notified: true },
  ],
  replacementLogs: [],
  requiredLookups: [
    { id: 'lk-1', kind: 'attachment_type', nameAr: 'شهادة الميلاد', nameEn: 'Birth Certificate', required: true },
    { id: 'lk-2', kind: 'attachment_type', nameAr: 'الشهادة الطبية والتطعيمات', nameEn: 'Medical & Immunization Record', required: true },
    { id: 'lk-3', kind: 'id_type', nameAr: 'رقم الهوية / الإقامة', nameEn: 'National ID / Iqama', required: true },
    { id: 'lk-4', kind: 'id_type', nameAr: 'جواز السفر', nameEn: 'Passport', required: false },
  ],

  academicMonths: [
    { id: 'mon-1', termName: 'Term 1', nameAr: 'سبتمبر 2026', nameEn: 'September 2026', fromDate: '2026-09-01', toDate: '2026-09-30' },
    { id: 'mon-2', termName: 'Term 1', nameAr: 'أكتوبر 2026', nameEn: 'October 2026', fromDate: '2026-10-01', toDate: '2026-10-31' },
    { id: 'mon-3', termName: 'Term 1', nameAr: 'نوفمبر 2026', nameEn: 'November 2026', fromDate: '2026-11-01', toDate: '2026-11-30' },
  ],
  committees: [
    { id: 'cmt-1', termName: 'Term 1', committeeNo: 1, mode: 'auto', maxCapacity: 15, gradeLevels: ['Grade 10', 'Grade 11'], studentIds: ['stu-001', 'stu-002', 'stu-003'], room: 'Main Hall A' },
  ],
  seatingAssignments: [
    { id: 'seat-stu-001', studentId: 'stu-001', studentNo: 'STU-2026-001', studentNameAr: 'ليان العتيبي', studentNameEn: 'Layan Al-Otaibi', gradeLevel: 'Grade 10', section: '10-A', committeeNo: 1, seatNo: '10001', isMinisterial: false, secretCode: 'S04040' },
    { id: 'seat-stu-002', studentId: 'stu-002', studentNo: 'STU-2026-002', studentNameAr: 'عمر القحطاني', studentNameEn: 'Omar Al-Qahtani', gradeLevel: 'Grade 10', section: '10-A', committeeNo: 1, seatNo: '10002', isMinisterial: false, secretCode: 'S04027' },
    { id: 'seat-stu-003', studentId: 'stu-003', studentNo: 'STU-2026-003', studentNameAr: 'سارة الشمري', studentNameEn: 'Sarah Al-Shammari', gradeLevel: 'Grade 11', section: '11-A', committeeNo: 1, seatNo: '10003', isMinisterial: false, secretCode: 'S04014' },
  ],
  invigilators: [
    { id: 'inv-1', committeeNo: 1, examTitle: 'اختبار نهاية الفصل الأول', subjectAr: 'الرياضيات', subjectEn: 'Mathematics', invigilatorAr: 'أ. فيصل الدوسري', invigilatorEn: 'Mr. Faisal Al-Dosari', date: '2027-01-18', startTime: '08:00', endTime: '10:00' },
  ],
  committeeAttendance: [
    { id: 'ca-1', committeeNo: 1, examTitle: 'اختبار نهاية الفصل الأول', date: '2027-01-18', studentId: 'stu-001', seatNo: '10001', studentNameAr: 'ليان العتيبي', studentNameEn: 'Layan Al-Otaibi', status: 'present' },
    { id: 'ca-2', committeeNo: 1, examTitle: 'اختبار نهاية الفصل الأول', date: '2027-01-18', studentId: 'stu-002', seatNo: '10002', studentNameAr: 'عمر القحطاني', studentNameEn: 'Omar Al-Qahtani', status: 'present' },
  ],
  unregisteredStudents: [
    { id: 'unreg-1', studentId: 'stu-004', studentNameAr: 'يوسف الحربي', studentNameEn: 'Yousef Al-Harbi', gradeLevel: 'Grade 9', termName: 'Term 1', reason: 'ظرف صحي موثّق', decision: 'approved', notes: 'تمت الموافقة على دخول الدور الثاني' },
  ],
  gradeAuditLogs: [
    { id: 'ga-1', timestamp: '2026-12-18 10:15', actorName: 'د. هدى الفارسي', examTitle: 'نصف الفصل - رياضيات', studentId: 'stu-001', studentNameAr: 'ليان العتيبي', subjectAr: 'الرياضيات', previousScore: 26, newScore: 28 },
  ],
  promotionLogs: [],
  controlExamMeta: [],

  lessons: [
    { id: 'les-1', kind: 'lesson', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'اللغة العربية', subjectEn: 'Arabic', titleAr: 'المفعول المطلق وأنواعه', titleEn: 'Cognate Accusative', description: 'شرح تفصيلي مع أمثلة تطبيقية وتدريبات صفية.', publishDate: '2026-12-10', videoUrl: 'https://www.youtube.com/watch?v=example', viewsCount: 28 },
    { id: 'ref-1', kind: 'reference', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'الرياضيات', subjectEn: 'Mathematics', titleAr: 'ملخص الدوال التربيعية', titleEn: 'Quadratic Functions Guide', description: 'مرجع شامل للرسوم البيانية وحل المعادلات.', publishDate: '2026-12-12', attachmentName: 'quadratics-guide.pdf', viewsCount: 34 },
  ],
  memos: [
    { id: 'memo-1', titleAr: 'مذكرة المراجعة النهائية للنحو', titleEn: 'Final Grammar Review Memo', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'اللغة العربية', date: '2026-12-15', fileName: 'arabic-memo-t1.pdf', viewsCount: 21 },
  ],
  homeworks: [
    { id: 'hw-1', titleAr: 'واجب المعادلات التربيعية', titleEn: 'Quadratic Equations Homework', description: 'حل التمارين من 1 إلى 10 وإرفاق الحل قبل موعد التسليم.', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'الرياضيات', mode: 'online', publishDate: '2026-12-15', dueDate: '2026-12-22', gradingDate: '2026-12-24', answerRevealDate: '2026-12-25', submittedStudentIds: ['stu-001'], verifiedStudentIds: ['stu-001'] },
  ],
  tasks: [
    { id: 'tsk-1', titleAr: 'مشروع الطاقة المتجددة', titleEn: 'Renewable Energy Research', details: 'إعداد عرض تقديمي من 6 شرائح حول الطاقة الشمسية في المملكة.', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'الفيزياء', publishDate: '2026-12-08', dueDate: '2026-12-28', submissionsCount: 14 },
  ],
  onlineExams: [
    {
      id: 'oex-1',
      titleAr: 'اختبار أعمال السنة - الرياضيات',
      titleEn: 'Coursework Online Exam - Math',
      examType: 'coursework',
      gradeLevel: 'Grade 10',
      section: '10-A',
      subjectAr: 'الرياضيات',
      startDate: '2026-12-19',
      endDate: '2026-12-30',
      durationMinutes: 20,
      passScore: 12,
      totalScore: 20,
      showResultAfterSubmit: true,
      attemptsCount: 18,
      questions: [
        { id: 'q-1', typeLabel: 'اختيار من متعدد', kind: 'single_choice', promptAr: 'ما قيمة 2x + 4 عندما تكون x = 3؟', promptEn: 'What is 2x + 4 when x = 3?', marks: 10, options: ['8', '10', '12', '14'], correctOptions: ['10'] },
        { id: 'q-2', typeLabel: 'اختيار متعدد', kind: 'multi_choice', promptAr: 'اختر الأعداد الأولية من القائمة التالية:', promptEn: 'Select all prime numbers:', marks: 10, options: ['2', '4', '7', '9'], correctOptions: ['2', '7'] },
      ],
    },
  ],
  manualQuizzes: [
    { id: 'mq-1', titleAr: 'اختبار شفوي سريع - القراءة', titleEn: 'Oral Reading Quiz', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'اللغة العربية', date: '2026-12-14', passScore: 5, totalScore: 10, scoresEntered: true },
  ],
  teacherPreps: [
    { id: 'prep-1', teacherAr: 'د. هدى الفارسي', teacherEn: 'Dr. Huda Al-Farsi', gradeLevel: 'Grade 10', section: '10-A', subjectAr: 'الرياضيات', titleAr: 'تحضير درس المتباينات الخطية', summary: 'الأهداف التعليمية والأنشطة الصفية والتقويم الختامي.', date: '2026-12-19' },
  ],
  supervisorEvaluations: [
    { id: 'sup-1', supervisorNameAr: 'د. عبدالله السديري', supervisorNameEn: 'Dr. Abdullah Al-Sudairi', teacherNameAr: 'د. هدى الفارسي', teacherNameEn: 'Dr. Huda Al-Farsi', date: '2026-12-16', titleAr: 'زيارة إشرافية وزارية للفصل الأول', description: 'مستوى إعداد الدروس وتفاعل الطلاب ممتاز مع توصية بتوسيع التعلم التعاوني.', rating: 'excellent' },
  ],
  virtualSessions: [
    { id: 'vs-1', provider: 'zoom', titleAr: 'مراجعة تفاعلية لاختبار الرياضيات', subjectAr: 'الرياضيات', gradeLevel: 'Grade 10', section: '10-A', scheduledAt: '2026-12-21 17:00', joinUrl: 'https://zoom.example.edu/session-101' },
    { id: 'vs-2', provider: 'bigbluebutton', titleAr: 'حلقة نقاش اللغة الإنجليزية', subjectAr: 'اللغة الإنجليزية', gradeLevel: 'Grade 11', section: '11-A', scheduledAt: '2026-12-22 16:00', joinUrl: 'https://bbb.example.edu/room-eng' },
  ],

  glSetup: {
    coaDepth: 5,
    decimalPlaces: 2,
    taxId: '300456789100003',
    cardClearingAccount: '1120-CARD',
    salesReturnsAccount: '4900-RET',
    admissionFeeAccount: '4100-ADM',
    taxBeforeDiscount: false,
    costCenterMandatory: true,
  },
  currencies: [
    { id: 'cur-sar', code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', symbol: 'SAR', subUnit: 'هللة', isLocal: true, rate: 1, minRate: 1, maxRate: 1, active: true },
    { id: 'cur-usd', code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', symbol: 'USD', subUnit: 'سنت', isLocal: false, rate: 3.75, minRate: 3.70, maxRate: 3.80, active: true },
    { id: 'cur-eur', code: 'EUR', nameAr: 'يورو', nameEn: 'Euro', symbol: 'EUR', subUnit: 'سنت', isLocal: false, rate: 4.05, minRate: 3.90, maxRate: 4.25, active: true },
  ],
  accountGroups: [
    { id: 'ag-1', nameAr: 'مجموعة حسابات الطلاب', nameEn: 'Student Receivables Group', accountCodes: ['1200'] },
    { id: 'ag-2', nameAr: 'مجموعة النقدية والبنوك', nameEn: 'Cash & Banks Group', accountCodes: ['1100', '1110'] },
  ],
  voucherTypes: [
    { id: 'vt-1', code: 'RCV', nameAr: 'سند قبض رسوم', nameEn: 'Tuition Receipt Voucher', category: 'receipt', isDefault: true, hasTransactions: true },
    { id: 'vt-2', code: 'PAY', nameAr: 'سند صرف مصروفات', nameEn: 'Operating Payment Voucher', category: 'payment', isDefault: true, hasTransactions: true },
    { id: 'vt-3', code: 'JRN', nameAr: 'قيد يومية عام', nameEn: 'General Journal Entry', category: 'journal', isDefault: true, hasTransactions: true },
  ],
  openingBalances: [
    { id: 'ob-1', accountCode: '1100', accountNameAr: 'النقدية والبنوك', currency: 'SAR', fxRate: 1, localDebit: 250000, localCredit: 0, foreignDebit: 0, foreignCredit: 0 },
    { id: 'ob-2', accountCode: '3000', accountNameAr: 'رأس المال والأرصدة المدورة', currency: 'SAR', fxRate: 1, localDebit: 0, localCredit: 250000, foreignDebit: 0, foreignCredit: 0 },
  ],
  vouchers: [
    {
      id: 'vch-1',
      voucherNo: 'PVR-2026-001',
      recordKind: 'request',
      direction: 'payment',
      method: 'bank',
      bankChannel: 'transfer',
      treasuryAccount: '1110',
      partyName: 'شركة صيانة الحافلات الحديثة',
      currency: 'SAR',
      fxRate: 1,
      amount: 4500,
      costCenter: 'CC-TRANSPORT',
      reference: 'MNT-44',
      description: 'طلب صرف صيانة دورية للحافلات المدرسية',
      date: '2026-12-17',
      status: 'approved',
      lines: [{ id: 'vl-1', accountCode: '5200', accountNameAr: 'مصروفات التشغيل والصيانة', costCenter: 'CC-TRANSPORT', amount: 4500, description: 'صيانة الحافلة رقم 3' }],
    },
    {
      id: 'vch-2',
      voucherNo: 'RCV-2026-014',
      recordKind: 'voucher',
      direction: 'receipt',
      method: 'bank',
      bankChannel: 'deposit',
      treasuryAccount: '1100',
      partyName: 'ولي أمر الطالب عمر القحطاني',
      currency: 'SAR',
      fxRate: 1,
      amount: 6000,
      costCenter: 'CC-RIYADH-HS',
      reference: 'INV-2026-002',
      description: 'تحصيل قسط الرسوم الدراسية للفصل الأول',
      date: '2026-12-18',
      status: 'posted',
      lines: [{ id: 'vl-2', accountCode: '1200', accountNameAr: 'الذمم المدينة للطلاب', costCenter: 'CC-RIYADH-HS', amount: 6000, description: 'سداد قسط' }],
    },
  ],
  taxes: [
    { id: 'tax-vat', nameAr: 'ضريبة القيمة المضافة 15%', nameEn: 'VAT 15%', authorityNameAr: 'هيئة الزكاة والضريبة والجمارك', liabilityAccount: '2200', defaultRatePct: 15, exempt: false },
    { id: 'tax-exp', nameAr: 'معفي من الضريبة (مواطنون)', nameEn: 'VAT Exempt', authorityNameAr: 'هيئة الزكاة والضريبة والجمارك', liabilityAccount: '2200', defaultRatePct: 0, exempt: true },
  ],
  feeGroups: [
    { id: 'fg-1', groupNameAr: 'الرسوم الدراسية', typeNameAr: 'رسوم المرحلة الثانوية', code: 'TUIT-HS', revenueAccount: '4000', installmentAllowed: true, defaultAmount: 24000, taxId: 'tax-vat' },
    { id: 'fg-2', groupNameAr: 'النقل المدرسي', typeNameAr: 'اشتراك ذهاب وإياب', code: 'TRN-RT', revenueAccount: '4100', installmentAllowed: true, defaultAmount: 3600, taxId: 'tax-vat' },
    { id: 'fg-3', groupNameAr: 'الكتب والزي', typeNameAr: 'حقيبة الكتب والزي الموحد', code: 'BK-UNI', revenueAccount: '4200', installmentAllowed: false, defaultAmount: 1850, taxId: 'tax-vat' },
  ],
  discountCodes: [
    { id: 'dc-1', code: 'SIB10', nameAr: 'خصم الأخوة 10%', nameEn: 'Sibling Discount 10%', kind: 'percent', value: 10, active: true },
    { id: 'dc-2', code: 'TOP15', nameAr: 'خصم المتفوقين 15%', nameEn: 'Merit Scholarship 15%', kind: 'percent', value: 15, active: true },
    { id: 'dc-3', code: 'STAFF500', nameAr: 'خصم أبناء العاملين', nameEn: 'Staff Dependent Flat', kind: 'fixed', value: 500, active: true },
  ],
  salesReturns: [
    { id: 'sr-1', returnNo: 'SR-2026-001', invoiceNo: 'INV-2026-003', studentNameAr: 'سارة الشمري', description: 'استرجاع رسوم زي مدرسي غير مستلم', amount: 450, date: '2026-12-16' },
  ],
  bankNotices: [
    { id: 'bn-1', noticeNo: 'BN-2026-009', studentNameAr: 'ليان العتيبي', gradeLevel: 'Grade 10', bankName: 'البنك الأهلي السعودي', amount: 12000, date: '2026-12-19', validUntil: '2026-12-26' },
  ],
  closingRecords: [],

  news: [
    { id: 'nw-1', titleAr: 'افتتاح معمل الروبوتات والذكاء الاصطناعي بالفرع الرئيسي', titleEn: 'Opening of Robotics Lab at Main Campus', audience: 'all', date: '2026-12-16', active: true, viewsCount: 142 },
    { id: 'nw-2', titleAr: 'تكريم الطلاب المتفوقين في أولمبياد الرياضيات', titleEn: 'Honoring Math Olympiad Winners', audience: 'students', date: '2026-12-12', active: true, viewsCount: 98 },
  ],
  events: [
    { id: 'ev-1', titleAr: 'الملتقى المفتوح لأولياء الأمور', titleEn: 'Open House for Parents', locationAr: 'المسرح المدرسي', locationEn: 'School Auditorium', audience: 'parents', date: '2026-12-24', active: true, viewsCount: 84 },
    { id: 'ev-2', titleAr: 'اليوم العلمي والتجارب المخبرية', titleEn: 'Annual Science Fair', locationAr: 'مبنى المعامل', locationEn: 'Science Wing', audience: 'all', date: '2027-01-10', active: true, viewsCount: 65 },
  ],
  mediaAlbums: [
    { id: 'alb-1', titleAr: 'طابور الصباح والأنشطة الوطنية', titleEn: 'Morning Assembly & National Day', description: 'توثيق فعاليات الفصل الدراسي الأول', itemsCount: 24, type: 'photo' },
    { id: 'alb-2', titleAr: 'جولة تعريفية في المعامل', titleEn: 'Science Labs Virtual Tour', description: 'فيديو تعريفي لأولياء الأمور الجدد', itemsCount: 3, type: 'youtube' },
  ],
  polls: [
    {
      id: 'poll-1',
      titleAr: 'تقييم خدمات النقل المدرسي والتطبيق الذكي',
      titleEn: 'Rate Campus Transport & Portal Experience',
      audience: 'parents',
      active: true,
      options: [
        { id: 'opt-1', labelAr: 'ممتاز', labelEn: 'Excellent', votes: 38 },
        { id: 'opt-2', labelAr: 'جيد جداً', labelEn: 'Very Good', votes: 21 },
        { id: 'opt-3', labelAr: 'يحتاج تحسين', labelEn: 'Needs Improvement', votes: 6 },
      ],
      comments: ['خدمة المتابعة ممتازة ودقيقة في المواعيد.'],
    },
    {
      id: 'poll-2',
      titleAr: 'تفضيل موعد رحلة الأنشطة الشتوية',
      titleEn: 'Preferred Date for Winter Activity Trip',
      audience: 'students',
      active: false,
      options: [
        { id: 'opt-a', labelAr: 'الأسبوع الأول من يناير', labelEn: 'First Week of January', votes: 12 },
        { id: 'opt-b', labelAr: 'الأسبوع الثاني من يناير', labelEn: 'Second Week of January', votes: 9 },
      ],
      comments: [],
    },
  ],
  schoolTermsAr: '1. الالتزام بمواعيد الحضور الرسمي والزي المدرسي المعتمد.\n2. يُشترط تقديم تقرير طبي معتمد لقبول الأعذار المرضية.\n3. تُسدد الأقساط الدراسية وفق الجدول المعتمد في العقد المالي.\n4. يُمنع الإخلال باللوائح السلوكية أو استخدام وسائل الغش في الاختبارات.',
  staticPages: [
    { id: 'pg-1', titleAr: 'معايير المعلم المثالي', titleEn: 'Distinguished Teacher Standards', bodyAr: 'الالتزام بالتحضير الإلكتروني، التفاعل الإيجابي مع الطلاب، وجودة التقييم التربوي.', active: true },
  ],
  contactInquiries: [
    { id: 'inq-1', name: 'سعد المطيري', email: 'saad.m@example.com', phone: '0501234567', subject: 'استفسار حول التسجيل للفصل الثاني', message: 'أرغب في معرفة مواعيد اختبارات القبول للصف العاشر.', date: '2026-12-18' },
  ],
  dormitories: [
    { id: 'dorm-1', nameAr: 'سكن الطلاب - الجناح الشمالي', nameEn: 'Boys Residence - North Wing', type: 'boys', address: 'طريق الملك فهد - الرياض', supervisorAr: 'أ. ماجد الحارثي', capacity: 40, residentNames: ['عمر القحطاني', 'خالد المنصور'] },
    { id: 'dorm-2', nameAr: 'سكن الطالبات - المبنى الغربي', nameEn: 'Girls Residence - West Wing', type: 'girls', address: 'حي الياسمين - الرياض', supervisorAr: 'أ. منيرة العلي', capacity: 32, residentNames: ['ليان العتيبي'] },
  ],
  librarySubscriptions: [
    { id: 'lsub-1', memberNo: 'LIB-301', memberNameAr: 'ليان العتيبي', memberNameEn: 'Layan Al-Otaibi', role: 'student', active: true },
    { id: 'lsub-2', memberNo: 'LIB-302', memberNameAr: 'د. هدى الفارسي', memberNameEn: 'Dr. Huda Al-Farsi', role: 'teacher', active: true },
  ],
  libraryBorrows: [
    { id: 'brw-1', borrowCode: 'BRW-101', bookId: 'bk-1', bookTitleAr: 'مقدمة في الخوارزميات والرياضيات', memberNo: 'LIB-301', memberNameAr: 'ليان العتيبي', borrowDate: '2026-12-10', dueDate: '2026-12-24' },
  ],
  reportHeader: {
    rightLines: [
      'المملكة العربية السعودية',
      'وزارة التعليم',
      'الإدارة العامة للتعليم بمنطقة الرياض',
      'مجموعة مدارس منارة الأهلية والعالمية',
      '',
      '',
    ],
    leftLines: [
      'Kingdom of Saudi Arabia',
      'Ministry of Education',
      'Riyadh Education Directorate',
      'Manara School ERP · Momken Platform',
      '',
      '',
    ],
    signaturesTitle: 'التوقيعات الرسمية المعتمدة',
    signatures: [
      { roleAr: 'مدير المدرسة / الفرع', signerAr: 'د. طارق المنصور' },
      { roleAr: 'مسؤول الكنترول', signerAr: 'أ. خالد العتيبي' },
      { roleAr: 'المدير المالي', signerAr: 'أ. ريم الشهري' },
    ],
  },
  notificationRules: [
    { eventKey: 'invoice_due', labelAr: 'استحقاق الفواتير', labelEn: 'Invoice Due Reminder', sms: true, email: true, push: true, leadDays: 5 },
    { eventKey: 'student_absence', labelAr: 'غياب الطالب اليومي', labelEn: 'Daily Student Absence', sms: true, email: false, push: true, leadDays: 0 },
    { eventKey: 'exam_schedule', labelAr: 'نشر جدول الاختبارات', labelEn: 'Exam Schedule Published', sms: false, email: true, push: true, leadDays: 7 },
    { eventKey: 'exam_results', labelAr: 'إعلان النتائج والشهادات', labelEn: 'Exam Results Released', sms: true, email: true, push: true, leadDays: 0 },
  ],
};
