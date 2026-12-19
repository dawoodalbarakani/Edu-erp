'use client';

import * as React from 'react';
import {
  INITIAL_SMART_SCHOOL_STATE,
  activateSinglePoll,
  canDeleteLibraryBook,
  generateExamCommittees,
  generateSeatingAssignments,
  generateSecretCodes,
  gradeOnlineExamAttempt,
  validateBalancedVoucher,
  validateCurrencyRateBounds,
  validateHomeworkDates,
  type AcademicDepartment,
  type BankDepositNotice,
  type CommitteeAttendanceRow,
  type CommitteeInvigilator,
  type CurrencyRate,
  type DiscountCode,
  type FeeGroupAndType,
  type GlSetupConfig,
  type HomeworkAssignment,
  type KgEvaluationCriterion,
  type LessonResource,
  type LibraryBorrowRecord,
  type LibrarySubscription,
  type ManualQuiz,
  type MediaAlbum,
  type NotificationChannelRule,
  type OnlineExam,
  type OpeningBalanceEntry,
  type PeriodCoverageEntry,
  type ReportHeaderConfig,
  type RequiredLookupItem,
  type SalesReturnRecord,
  type SchoolBuilding,
  type SchoolEventItem,
  type SchoolNewsItem,
  type SmartSchoolState,
  type StaticCmsPage,
  type StudentDormitory,
  type StudentTask,
  type StudyMemo,
  type SubjectCategory,
  type SubjectGradeWeight,
  type SupervisorEvaluation,
  type TaxDefinition,
  type TeacherLessonPrep,
  type UnregisteredExamStudent,
  type VirtualClassroomSession,
  type VoucherRecord,
  type YearworkCriterion,
} from '@manara/domain';

const STORAGE_KEY = 'manara_smart_school_v1';

function loadInitialState(): SmartSchoolState {
  if (typeof window === 'undefined') return INITIAL_SMART_SCHOOL_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_SMART_SCHOOL_STATE;
    const parsed = JSON.parse(raw) as Partial<SmartSchoolState>;
    return { ...INITIAL_SMART_SCHOOL_STATE, ...parsed };
  } catch {
    return INITIAL_SMART_SCHOOL_STATE;
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface SmartSchoolContextValue {
  state: SmartSchoolState;

  // Phase 1: Academics Advanced
  addDepartment: (dept: Omit<AcademicDepartment, 'id'>) => void;
  toggleDepartment: (id: string) => void;
  deleteDepartment: (id: string) => void;
  addBuilding: (bld: Omit<SchoolBuilding, 'id'>) => void;
  deleteBuilding: (id: string) => void;
  addSubjectCategory: (cat: Omit<SubjectCategory, 'id'>) => void;
  addYearworkCriterion: (c: Omit<YearworkCriterion, 'id'>) => void;
  toggleYearworkCriterion: (id: string) => void;
  addKgCriterion: (c: Omit<KgEvaluationCriterion, 'id'>) => void;
  addSubjectWeight: (w: Omit<SubjectGradeWeight, 'id'>) => void;
  addPeriodCoverage: (entry: Omit<PeriodCoverageEntry, 'id'>) => void;
  executeTeacherReplacement: (params: {
    fromTeacherAr: string;
    fromTeacherEn: string;
    toTeacherAr: string;
    toTeacherEn: string;
    classesCount: number;
    slotsCount: number;
  }) => void;
  addRequiredLookup: (item: Omit<RequiredLookupItem, 'id'>) => void;

  // Phase 2: Control Room & Promotions
  addAcademicMonth: (month: { termName: string; nameAr: string; nameEn: string; fromDate: string; toDate: string }) => void;
  autoGenerateCommittees: (students: Array<{ id: string; gradeLevel: string }>, maxCapacity: number) => void;
  generateSeatingAndSecrets: (
    students: Array<{ id: string; studentNo: string; nameAr: string; nameEn: string; gradeLevel: string; section: string }>,
    mode: 'auto' | 'manual',
    startNo: number,
    isMinisterial: boolean,
    withSecrets: boolean
  ) => void;
  addInvigilator: (inv: Omit<CommitteeInvigilator, 'id'>) => void;
  setCommitteeAttendanceStatus: (id: string, status: CommitteeAttendanceRow['status']) => void;
  addUnregisteredStudent: (row: Omit<UnregisteredExamStudent, 'id'>) => void;
  updateUnregisteredDecision: (id: string, decision: UnregisteredExamStudent['decision']) => void;
  logPromotionBatch: (batch: { type: 'promote' | 'graduate'; fromGrade: string; toGrade: string; studentCount: number; passedOnly: boolean }) => void;
  logGradeAudit: (entry: { actorName: string; examTitle: string; studentId: string; studentNameAr: string; subjectAr: string; previousScore: number; newScore: number }) => void;

  // Phase 3: LMS & E-Learning
  addLesson: (item: Omit<LessonResource, 'id' | 'viewsCount'>) => void;
  incrementLessonView: (id: string) => void;
  addMemo: (item: Omit<StudyMemo, 'id' | 'viewsCount'>) => void;
  addHomework: (item: Omit<HomeworkAssignment, 'id' | 'submittedStudentIds' | 'verifiedStudentIds'>) => ActionResult;
  toggleHomeworkVerification: (homeworkId: string, studentId: string) => void;
  addTask: (item: Omit<StudentTask, 'id' | 'submissionsCount'>) => void;
  addOnlineExam: (exam: Omit<OnlineExam, 'id' | 'attemptsCount'>) => void;
  submitOnlineExamAttempt: (examId: string, answers: Record<string, string | string[]>) => { autoScore: number; manualPendingMarks: number; totalPossible: number };
  addManualQuiz: (quiz: Omit<ManualQuiz, 'id'>) => void;
  addTeacherPrep: (prep: Omit<TeacherLessonPrep, 'id'>) => void;
  addSupervisorEvaluation: (ev: Omit<SupervisorEvaluation, 'id'>) => void;
  addVirtualSession: (vs: Omit<VirtualClassroomSession, 'id'>) => void;

  // Phase 4: GL Setup, Vouchers, Tax & Closing
  updateGlSetup: (patch: Partial<GlSetupConfig>) => void;
  addCurrency: (cur: Omit<CurrencyRate, 'id'>) => ActionResult;
  toggleCurrencyActive: (id: string) => void;
  addAccountGroup: (nameAr: string, nameEn: string, accountCodes: string[]) => void;
  addOpeningBalance: (entry: Omit<OpeningBalanceEntry, 'id'>) => void;
  addVoucher: (v: Omit<VoucherRecord, 'id' | 'voucherNo' | 'status'>) => ActionResult;
  approveVoucher: (id: string) => void;
  postVoucher: (id: string) => ActionResult;
  addTaxDefinition: (tax: Omit<TaxDefinition, 'id'>) => void;
  addFeeGroup: (fg: Omit<FeeGroupAndType, 'id'>) => void;
  addDiscountCode: (dc: Omit<DiscountCode, 'id'>) => void;
  toggleDiscountCode: (id: string) => void;
  addSalesReturn: (sr: Omit<SalesReturnRecord, 'id' | 'returnNo'>) => void;
  addBankNotice: (bn: Omit<BankDepositNotice, 'id' | 'noticeNo'>) => void;
  executeFiscalClosing: (params: { periodLabel: string; scope: 'monthly' | 'annual'; closingAccountCode: string; byCurrency: boolean; netProfitOrLoss: number }) => void;

  // Phase 5: Portal CMS, Housing, Library, Reports
  addNews: (item: Omit<SchoolNewsItem, 'id' | 'viewsCount'>) => void;
  toggleNewsActive: (id: string) => void;
  addEvent: (item: Omit<SchoolEventItem, 'id' | 'viewsCount'>) => void;
  toggleEventActive: (id: string) => void;
  addMediaAlbum: (item: Omit<MediaAlbum, 'id'>) => void;
  setActivePoll: (pollId: string) => void;
  voteInPoll: (pollId: string, optionId: string, comment?: string) => void;
  updateSchoolTerms: (termsAr: string) => void;
  addStaticPage: (pg: Omit<StaticCmsPage, 'id'>) => void;
  toggleStaticPage: (id: string) => void;
  addDormitory: (dorm: Omit<StudentDormitory, 'id'>) => void;
  addDormResident: (dormId: string, studentName: string) => void;
  addLibrarySubscription: (sub: Omit<LibrarySubscription, 'id'>) => void;
  addLibraryBorrow: (rec: Omit<LibraryBorrowRecord, 'id' | 'borrowCode'>) => void;
  returnLibraryBorrow: (borrowId: string) => void;
  checkBookDeletable: (bookId: string) => boolean;
  updateReportHeader: (config: ReportHeaderConfig) => void;
  updateNotificationRule: (eventKey: string, patch: Partial<Pick<NotificationChannelRule, 'sms' | 'email' | 'push' | 'leadDays'>>) => void;
}

const SmartSchoolContext = React.createContext<SmartSchoolContextValue | null>(null);

export function SmartSchoolProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<SmartSchoolState>(loadInitialState);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [state]);

  const value = React.useMemo<SmartSchoolContextValue>(() => ({
    state,

    // Phase 1
    addDepartment: (dept) => setState((s) => ({ ...s, departments: [...s.departments, { ...dept, id: makeId('dept') }] })),
    toggleDepartment: (id) => setState((s) => ({ ...s, departments: s.departments.map((d) => (d.id === id ? { ...d, active: !d.active } : d)) })),
    deleteDepartment: (id) => setState((s) => ({ ...s, departments: s.departments.filter((d) => d.id !== id) })),
    addBuilding: (bld) => setState((s) => ({ ...s, buildings: [...s.buildings, { ...bld, id: makeId('bld') }] })),
    deleteBuilding: (id) => setState((s) => ({ ...s, buildings: s.buildings.filter((b) => b.id !== id) })),
    addSubjectCategory: (cat) => setState((s) => ({ ...s, subjectCategories: [...s.subjectCategories, { ...cat, id: makeId('scat') }] })),
    addYearworkCriterion: (c) => setState((s) => ({ ...s, yearworkCriteria: [...s.yearworkCriteria, { ...c, id: makeId('yw') }] })),
    toggleYearworkCriterion: (id) => setState((s) => ({ ...s, yearworkCriteria: s.yearworkCriteria.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c)) })),
    addKgCriterion: (c) => setState((s) => ({ ...s, kgCriteria: [...s.kgCriteria, { ...c, id: makeId('kg') }] })),
    addSubjectWeight: (w) => setState((s) => ({ ...s, subjectWeights: [...s.subjectWeights, { ...w, id: makeId('sw') }] })),
    addPeriodCoverage: (entry) => setState((s) => ({ ...s, periodCoverages: [{ ...entry, id: makeId('cov') }, ...s.periodCoverages] })),
    executeTeacherReplacement: (params) =>
      setState((s) => ({
        ...s,
        replacementLogs: [
          {
            id: makeId('rep'),
            date: new Date().toISOString().slice(0, 10),
            fromTeacherAr: params.fromTeacherAr,
            fromTeacherEn: params.fromTeacherEn,
            toTeacherAr: params.toTeacherAr,
            toTeacherEn: params.toTeacherEn,
            transferredClasses: params.classesCount,
            transferredSlots: params.slotsCount,
            transferredAssignments: Math.max(1, s.homeworks.length),
            transferredExams: Math.max(1, s.onlineExams.length),
          },
          ...s.replacementLogs,
        ],
      })),
    addRequiredLookup: (item) => setState((s) => ({ ...s, requiredLookups: [...s.requiredLookups, { ...item, id: makeId('lk') }] })),

    // Phase 2
    addAcademicMonth: (month) => setState((s) => ({ ...s, academicMonths: [...s.academicMonths, { ...month, id: makeId('mon') }] })),
    autoGenerateCommittees: (students, maxCapacity) =>
      setState((s) => ({
        ...s,
        committees: generateExamCommittees(students, maxCapacity),
      })),
    generateSeatingAndSecrets: (students, mode, startNo, isMinisterial, withSecrets) =>
      setState((s) => {
        const base = generateSeatingAssignments(students, s.committees, mode, startNo, isMinisterial);
        return {
          ...s,
          seatingAssignments: withSecrets ? generateSecretCodes(base) : base,
        };
      }),
    addInvigilator: (inv) => setState((s) => ({ ...s, invigilators: [...s.invigilators, { ...inv, id: makeId('inv') }] })),
    setCommitteeAttendanceStatus: (id, status) =>
      setState((s) => ({
        ...s,
        committeeAttendance: s.committeeAttendance.map((r) => (r.id === id ? { ...r, status } : r)),
      })),
    addUnregisteredStudent: (row) => setState((s) => ({ ...s, unregisteredStudents: [...s.unregisteredStudents, { ...row, id: makeId('unreg') }] })),
    updateUnregisteredDecision: (id, decision) =>
      setState((s) => ({
        ...s,
        unregisteredStudents: s.unregisteredStudents.map((r) => (r.id === id ? { ...r, decision } : r)),
      })),
    logPromotionBatch: (batch) =>
      setState((s) => ({
        ...s,
        promotionLogs: [{ ...batch, id: makeId('prm'), date: new Date().toISOString().slice(0, 10) }, ...s.promotionLogs],
      })),
    logGradeAudit: (entry) =>
      setState((s) => ({
        ...s,
        gradeAuditLogs: [{ ...entry, id: makeId('ga'), timestamp: new Date().toISOString().slice(0, 16).replace('T', ' ') }, ...s.gradeAuditLogs],
      })),

    // Phase 3
    addLesson: (item) => setState((s) => ({ ...s, lessons: [{ ...item, id: makeId('les'), viewsCount: 0 }, ...s.lessons] })),
    incrementLessonView: (id) =>
      setState((s) => ({
        ...s,
        lessons: s.lessons.map((l) => (l.id === id ? { ...l, viewsCount: l.viewsCount + 1 } : l)),
      })),
    addMemo: (item) => setState((s) => ({ ...s, memos: [{ ...item, id: makeId('memo'), viewsCount: 0 }, ...s.memos] })),
    addHomework: (item) => {
      const check = validateHomeworkDates(item);
      if (!check.valid) return { ok: false, error: check.errors[0] };
      setState((s) => ({
        ...s,
        homeworks: [{ ...item, id: makeId('hw'), submittedStudentIds: [], verifiedStudentIds: [] }, ...s.homeworks],
      }));
      return { ok: true };
    },
    toggleHomeworkVerification: (homeworkId, studentId) =>
      setState((s) => ({
        ...s,
        homeworks: s.homeworks.map((hw) => {
          if (hw.id !== homeworkId) return hw;
          const exists = hw.verifiedStudentIds.includes(studentId);
          return {
            ...hw,
            submittedStudentIds: hw.submittedStudentIds.includes(studentId) ? hw.submittedStudentIds : [...hw.submittedStudentIds, studentId],
            verifiedStudentIds: exists ? hw.verifiedStudentIds.filter((id) => id !== studentId) : [...hw.verifiedStudentIds, studentId],
          };
        }),
      })),
    addTask: (item) => setState((s) => ({ ...s, tasks: [{ ...item, id: makeId('tsk'), submissionsCount: 0 }, ...s.tasks] })),
    addOnlineExam: (exam) => setState((s) => ({ ...s, onlineExams: [{ ...exam, id: makeId('oex'), attemptsCount: 0 }, ...s.onlineExams] })),
    submitOnlineExamAttempt: (examId, answers) => {
      const exam = state.onlineExams.find((e) => e.id === examId);
      if (!exam) return { autoScore: 0, manualPendingMarks: 0, totalPossible: 0 };
      const graded = gradeOnlineExamAttempt(exam.questions, answers);
      setState((s) => ({
        ...s,
        onlineExams: s.onlineExams.map((e) =>
          e.id === examId ? { ...e, attemptsCount: e.attemptsCount + 1, lastScore: graded.autoScore } : e
        ),
      }));
      return { autoScore: graded.autoScore, manualPendingMarks: graded.manualPendingMarks, totalPossible: graded.totalPossible };
    },
    addManualQuiz: (quiz) => setState((s) => ({ ...s, manualQuizzes: [{ ...quiz, id: makeId('mq') }, ...s.manualQuizzes] })),
    addTeacherPrep: (prep) => setState((s) => ({ ...s, teacherPreps: [{ ...prep, id: makeId('prep') }, ...s.teacherPreps] })),
    addSupervisorEvaluation: (ev) => setState((s) => ({ ...s, supervisorEvaluations: [{ ...ev, id: makeId('sup') }, ...s.supervisorEvaluations] })),
    addVirtualSession: (vs) => setState((s) => ({ ...s, virtualSessions: [{ ...vs, id: makeId('vs') }, ...s.virtualSessions] })),

    // Phase 4
    updateGlSetup: (patch) => setState((s) => ({ ...s, glSetup: { ...s.glSetup, ...patch } })),
    addCurrency: (cur) => {
      if (!validateCurrencyRateBounds(cur.rate, cur.minRate, cur.maxRate)) {
        return { ok: false, error: 'rate_out_of_bounds' };
      }
      setState((s) => ({
        ...s,
        currencies: [...s.currencies, { ...cur, id: makeId('cur'), code: cur.code.toUpperCase() }],
      }));
      return { ok: true };
    },
    toggleCurrencyActive: (id) =>
      setState((s) => ({
        ...s,
        currencies: s.currencies.map((c) => (c.id === id && !c.isLocal ? { ...c, active: !c.active } : c)),
      })),
    addAccountGroup: (nameAr, nameEn, accountCodes) =>
      setState((s) => ({
        ...s,
        accountGroups: [...s.accountGroups, { id: makeId('ag'), nameAr, nameEn, accountCodes }],
      })),
    addOpeningBalance: (entry) =>
      setState((s) => ({ ...s, openingBalances: [...s.openingBalances, { ...entry, id: makeId('ob') }] })),
    addVoucher: (v) => {
      const check = validateBalancedVoucher(v.amount, v.lines);
      if (!check.balanced) return { ok: false, error: 'unbalanced_voucher' };
      const prefix = v.recordKind === 'request'
        ? (v.direction === 'payment' ? 'PVR' : 'RVR')
        : (v.direction === 'payment' ? 'PAY' : 'RCV');
      const seq = String(state.vouchers.length + 1).padStart(3, '0');
      const next: VoucherRecord = {
        ...v,
        id: makeId('vch'),
        voucherNo: `${prefix}-2026-${seq}`,
        status: 'draft',
      };
      setState((s) => ({ ...s, vouchers: [next, ...s.vouchers] }));
      return { ok: true };
    },
    approveVoucher: (id) =>
      setState((s) => ({
        ...s,
        vouchers: s.vouchers.map((v) => (v.id === id && v.status === 'draft' ? { ...v, status: 'approved' } : v)),
      })),
    postVoucher: (id) => {
      const target = state.vouchers.find((v) => v.id === id);
      if (!target) return { ok: false, error: 'not_found' };
      const check = validateBalancedVoucher(target.amount, target.lines);
      if (!check.balanced) return { ok: false, error: 'unbalanced_voucher' };
      setState((s) => ({
        ...s,
        vouchers: s.vouchers.map((v) => (v.id === id ? { ...v, recordKind: 'voucher', status: 'posted' } : v)),
      }));
      return { ok: true };
    },
    addTaxDefinition: (tax) => setState((s) => ({ ...s, taxes: [...s.taxes, { ...tax, id: makeId('tax') }] })),
    addFeeGroup: (fg) => setState((s) => ({ ...s, feeGroups: [...s.feeGroups, { ...fg, id: makeId('fg') }] })),
    addDiscountCode: (dc) => setState((s) => ({ ...s, discountCodes: [...s.discountCodes, { ...dc, id: makeId('dc'), code: dc.code.toUpperCase() }] })),
    toggleDiscountCode: (id) =>
      setState((s) => ({ ...s, discountCodes: s.discountCodes.map((d) => (d.id === id ? { ...d, active: !d.active } : d)) })),
    addSalesReturn: (sr) =>
      setState((s) => ({
        ...s,
        salesReturns: [
          { ...sr, id: makeId('sr'), returnNo: `SR-2026-${String(s.salesReturns.length + 1).padStart(3, '0')}` },
          ...s.salesReturns,
        ],
      })),
    addBankNotice: (bn) =>
      setState((s) => ({
        ...s,
        bankNotices: [
          { ...bn, id: makeId('bn'), noticeNo: `BN-2026-${String(s.bankNotices.length + 10).padStart(3, '0')}` },
          ...s.bankNotices,
        ],
      })),
    executeFiscalClosing: (params) =>
      setState((s) => ({
        ...s,
        closingRecords: [
          { ...params, id: makeId('cls'), closedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') },
          ...s.closingRecords,
        ],
      })),

    // Phase 5
    addNews: (item) => setState((s) => ({ ...s, news: [{ ...item, id: makeId('nw'), viewsCount: 0 }, ...s.news] })),
    toggleNewsActive: (id) => setState((s) => ({ ...s, news: s.news.map((n) => (n.id === id ? { ...n, active: !n.active } : n)) })),
    addEvent: (item) => setState((s) => ({ ...s, events: [{ ...item, id: makeId('ev'), viewsCount: 0 }, ...s.events] })),
    toggleEventActive: (id) => setState((s) => ({ ...s, events: s.events.map((ev) => (ev.id === id ? { ...ev, active: !ev.active } : ev)) })),
    addMediaAlbum: (item) => setState((s) => ({ ...s, mediaAlbums: [{ ...item, id: makeId('alb') }, ...s.mediaAlbums] })),
    setActivePoll: (pollId) => setState((s) => ({ ...s, polls: activateSinglePoll(s.polls, pollId) })),
    voteInPoll: (pollId, optionId, comment) =>
      setState((s) => ({
        ...s,
        polls: s.polls.map((p) => {
          if (p.id !== pollId) return p;
          return {
            ...p,
            hasVoted: true,
            options: p.options.map((o) => (o.id === optionId ? { ...o, votes: o.votes + 1 } : o)),
            comments: comment?.trim() ? [...p.comments, comment.trim()] : p.comments,
          };
        }),
      })),
    updateSchoolTerms: (termsAr) => setState((s) => ({ ...s, schoolTermsAr: termsAr })),
    addStaticPage: (pg) => setState((s) => ({ ...s, staticPages: [...s.staticPages, { ...pg, id: makeId('pg') }] })),
    toggleStaticPage: (id) => setState((s) => ({ ...s, staticPages: s.staticPages.map((p) => (p.id === id ? { ...p, active: !p.active } : p)) })),
    addDormitory: (dorm) => setState((s) => ({ ...s, dormitories: [...s.dormitories, { ...dorm, id: makeId('dorm') }] })),
    addDormResident: (dormId, studentName) =>
      setState((s) => ({
        ...s,
        dormitories: s.dormitories.map((d) =>
          d.id === dormId && studentName.trim() && !d.residentNames.includes(studentName.trim())
            ? { ...d, residentNames: [...d.residentNames, studentName.trim()] }
            : d
        ),
      })),
    addLibrarySubscription: (sub) =>
      setState((s) => ({ ...s, librarySubscriptions: [...s.librarySubscriptions, { ...sub, id: makeId('lsub') }] })),
    addLibraryBorrow: (rec) =>
      setState((s) => ({
        ...s,
        libraryBorrows: [
          { ...rec, id: makeId('brw'), borrowCode: `BRW-${100 + s.libraryBorrows.length + 1}` },
          ...s.libraryBorrows,
        ],
      })),
    returnLibraryBorrow: (borrowId) =>
      setState((s) => ({
        ...s,
        libraryBorrows: s.libraryBorrows.map((b) =>
          b.id === borrowId ? { ...b, returnedDate: new Date().toISOString().slice(0, 10) } : b
        ),
      })),
    checkBookDeletable: (bookId) => canDeleteLibraryBook(bookId, state.libraryBorrows),
    updateReportHeader: (config) => setState((s) => ({ ...s, reportHeader: config })),
    updateNotificationRule: (eventKey, patch) =>
      setState((s) => ({
        ...s,
        notificationRules: s.notificationRules.map((r) => (r.eventKey === eventKey ? { ...r, ...patch } : r)),
      })),
  }), [state]);

  return <SmartSchoolContext.Provider value={value}>{children}</SmartSchoolContext.Provider>;
}

export function useSmartSchool(): SmartSchoolContextValue {
  const ctx = React.useContext(SmartSchoolContext);
  if (!ctx) throw new Error('useSmartSchool must be used within SmartSchoolProvider');
  return ctx;
}
