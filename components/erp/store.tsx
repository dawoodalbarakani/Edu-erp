'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  INITIAL_ACCOUNTS, INITIAL_ADMISSIONS, INITIAL_ANNOUNCEMENTS, INITIAL_ATTENDANCE, INITIAL_AUDIT,
  INITIAL_BRANCHES, INITIAL_CLASSES, INITIAL_DOCUMENTS, INITIAL_EXAM_SCHEDULE, INITIAL_GRADES,
  INITIAL_INVENTORY, INITIAL_INVOICES, INITIAL_JOURNAL, INITIAL_LEAVES, INITIAL_LIBRARY,
  INITIAL_ORGANIZATION, INITIAL_POS, INITIAL_ROLE_MATRIX, INITIAL_STAFF, INITIAL_STUDENTS,
  INITIAL_SUBJECTS, INITIAL_THEME_SETTINGS, INITIAL_TICKETS, INITIAL_TIMETABLE, INITIAL_TRANSPORT,
} from '@/lib/erp/seed-data';
import {
  calculateGradeTotal, calculateNetSalary, canAccessSection, computeInvoiceStatus,
  detectTimetableConflict, generateSystemAlerts, getNextGradeLevel, hasModulePermission,
  sanitizeCodeId,
} from '@/lib/erp/domain';
import { getDictionary } from '@/lib/erp/i18n';
import type {
  AccountItem, Admission, AdmissionStage, Announcement, AttendanceRecord, AttendanceStatus,
  AuditEntry, Branch, ClassSection, DocumentItem, ExamScheduleItem, GradeRecord, InventoryItem,
  Invoice, JournalEntry, Language, LeaveRequest, LibraryBook, MaintenanceTicket, NavSectionId,
  OrganizationProfile, PermissionModuleKey, PurchaseOrder, RolePermissionMatrixItem, StaffMember,
  Student, SubjectItem, SystemAlert, SystemRole, ThemeSettings, TimetableSlot, TransportRoute,
} from '@/lib/erp/types';

const PREFS_STORAGE_KEY = 'manara_erp_prefs_v1';
const DATA_STORAGE_KEY = 'manara_erp_data_v1';

interface ErpContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: ReturnType<typeof getDictionary>;
  theme: ThemeSettings;
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  activeSection: NavSectionId;
  setActiveSection: (section: NavSectionId) => void;
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  activeRole: SystemRole;
  setActiveRole: (role: SystemRole) => void;
  canAccess: (section: NavSectionId) => boolean;
  hasPermission: (key: PermissionModuleKey) => boolean;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  exportDataJson: () => void;
  resetDemoData: () => void;
  organization: OrganizationProfile;
  branches: Branch[];
  students: Student[];
  admissions: Admission[];
  classes: ClassSection[];
  subjects: SubjectItem[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  examSchedule: ExamScheduleItem[];
  invoices: Invoice[];
  accounts: AccountItem[];
  journal: JournalEntry[];
  staff: StaffMember[];
  leaves: LeaveRequest[];
  library: LibraryBook[];
  transport: TransportRoute[];
  inventory: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
  tickets: MaintenanceTicket[];
  announcements: Announcement[];
  documents: DocumentItem[];
  auditLogs: AuditEntry[];
  roleMatrix: RolePermissionMatrixItem[];
  alerts: SystemAlert[];
  readAlertIds: string[];
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;
  // Organization & Branches
  updateOrganization: (patch: Partial<Omit<OrganizationProfile, 'id'>>) => Promise<void>;
  addBranch: (input: Omit<Branch, 'id'>) => Promise<void>;
  updateBranch: (id: string, patch: Partial<Omit<Branch, 'id'>>) => Promise<void>;
  deleteBranch: (id: string) => Promise<void>;
  // Students
  addStudent: (input: Omit<Student, 'id' | 'studentNo' | 'enrolledDate' | 'gpa' | 'attendanceRate'>) => Promise<void>;
  updateStudent: (id: string, patch: Partial<Omit<Student, 'id' | 'studentNo'>>) => Promise<void>;
  transferStudent: (id: string, targetBranchId: string, section: string) => Promise<void>;
  promoteStudent: (id: string) => Promise<void>;
  promoteActiveStudentsInBranch: (branchId: string) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  // Admissions
  addAdmission: (input: Omit<Admission, 'id' | 'applicantNo' | 'submittedDate' | 'stage'>) => Promise<void>;
  updateAdmission: (id: string, patch: Partial<Omit<Admission, 'id' | 'applicantNo'>>) => Promise<void>;
  advanceAdmissionStage: (id: string, nextStage: AdmissionStage) => Promise<void>;
  convertAdmissionToStudent: (id: string) => Promise<void>;
  deleteAdmission: (id: string) => Promise<void>;
  // Academics & Timetable
  addClassSection: (input: Omit<ClassSection, 'id'>) => Promise<void>;
  updateClassSection: (id: string, patch: Partial<Omit<ClassSection, 'id'>>) => Promise<void>;
  deleteClassSection: (id: string) => Promise<void>;
  addSubject: (input: Omit<SubjectItem, 'id'>) => Promise<void>;
  updateSubject: (id: string, patch: Partial<Omit<SubjectItem, 'id'>>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;
  addTimetableSlot: (input: Omit<TimetableSlot, 'id'>) => Promise<{ ok: boolean; reasons?: Array<'room' | 'teacher' | 'class'> }>;
  updateTimetableSlot: (id: string, patch: Omit<TimetableSlot, 'id'>) => Promise<{ ok: boolean; reasons?: Array<'room' | 'teacher' | 'class'> }>;
  deleteTimetableSlot: (id: string) => Promise<void>;
  // Attendance
  updateAttendanceStatus: (studentId: string, status: AttendanceStatus, dateIso: string) => void;
  markAllAttendancePresent: (branchId: string, dateIso: string) => void;
  saveAttendanceDate: (branchId: string, dateIso: string) => Promise<void>;
  // Exams & Grades
  updateGradeScore: (gradeId: string, field: 'midterm' | 'coursework' | 'finalExam', value: number) => void;
  addExamSchedule: (input: Omit<ExamScheduleItem, 'id'>) => Promise<void>;
  updateExamSchedule: (id: string, patch: Partial<Omit<ExamScheduleItem, 'id'>>) => Promise<void>;
  deleteExamSchedule: (id: string) => Promise<void>;
  // Finance & Accounting
  addInvoice: (input: { studentId: string; category: Invoice['category']; amount: number; discount: number; dueDate: string }) => Promise<void>;
  updateInvoice: (id: string, patch: Partial<Pick<Invoice, 'category' | 'amount' | 'discount' | 'dueDate'>>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  recordInvoicePayment: (invoiceId: string, amount: number) => Promise<void>;
  addManualJournalEntry: (input: { branchId: string; reference: string; descriptionEn: string; descriptionAr: string; debitAccount: string; creditAccount: string; amount: number; entryDate: string }) => Promise<boolean>;
  // HR & Payroll
  addStaffMember: (input: Omit<StaffMember, 'id' | 'employeeNo'>) => Promise<void>;
  updateStaffMember: (id: string, patch: Partial<Omit<StaffMember, 'id' | 'employeeNo'>>) => Promise<void>;
  deleteStaffMember: (id: string) => Promise<void>;
  addLeaveRequest: (input: Omit<LeaveRequest, 'id' | 'status'>) => Promise<void>;
  updateLeaveStatus: (leaveId: string, status: LeaveRequest['status']) => Promise<void>;
  deleteLeaveRequest: (leaveId: string) => Promise<void>;
  approvePayrollRun: () => Promise<void>;
  // Operations
  addLibraryBook: (input: Omit<LibraryBook, 'id'>) => Promise<void>;
  updateLibraryBook: (id: string, patch: Partial<Omit<LibraryBook, 'id'>>) => Promise<void>;
  deleteLibraryBook: (id: string) => Promise<void>;
  toggleBookBorrow: (bookId: string, delta: number) => Promise<void>;
  addTransportRoute: (input: Omit<TransportRoute, 'id'>) => Promise<void>;
  updateTransportRoute: (id: string, patch: Partial<Omit<TransportRoute, 'id'>>) => Promise<void>;
  deleteTransportRoute: (id: string) => Promise<void>;
  addInventoryItem: (input: Omit<InventoryItem, 'id'>) => Promise<void>;
  updateInventoryItem: (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  addPurchaseOrder: (input: Omit<PurchaseOrder, 'id' | 'poNo'>) => Promise<void>;
  updatePurchaseOrder: (id: string, patch: Partial<Omit<PurchaseOrder, 'id' | 'poNo'>>) => Promise<void>;
  approvePurchaseOrder: (poId: string) => Promise<void>;
  deletePurchaseOrder: (id: string) => Promise<void>;
  addTicket: (input: Omit<MaintenanceTicket, 'id' | 'ticketNo'>) => Promise<void>;
  updateTicket: (id: string, patch: Partial<Omit<MaintenanceTicket, 'id' | 'ticketNo'>>) => Promise<void>;
  resolveTicket: (ticketId: string) => Promise<void>;
  deleteTicket: (id: string) => Promise<void>;
  // Communication & Docs
  addAnnouncement: (input: Omit<Announcement, 'id' | 'publishedDate'>) => Promise<void>;
  updateAnnouncement: (id: string, patch: Partial<Omit<Announcement, 'id'>>) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  addDocument: (input: Omit<DocumentItem, 'id' | 'updatedDate'>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  // RBAC
  toggleRolePermission: (role: SystemRole, permissionKey: string) => Promise<void>;
}

const ErpContext = React.createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>('ar');
  const [theme, setTheme] = React.useState<ThemeSettings>(INITIAL_THEME_SETTINGS);
  const [activeSection, setActiveSection] = React.useState<NavSectionId>('dashboard');
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all');
  const [activeRole, setActiveRoleState] = React.useState<SystemRole>('super_admin');
  const [readAlertIds, setReadAlertIds] = React.useState<string[]>([]);
  const [commandOpen, setCommandOpen] = React.useState<boolean>(false);
  const [dataHydrated, setDataHydrated] = React.useState<boolean>(false);

  const [organization, setOrganization] = React.useState<OrganizationProfile>(INITIAL_ORGANIZATION);
  const [branches, setBranches] = React.useState<Branch[]>(INITIAL_BRANCHES);
  const [students, setStudents] = React.useState<Student[]>(INITIAL_STUDENTS);
  const [admissions, setAdmissions] = React.useState<Admission[]>(INITIAL_ADMISSIONS);
  const [classes, setClasses] = React.useState<ClassSection[]>(INITIAL_CLASSES);
  const [subjects, setSubjects] = React.useState<SubjectItem[]>(INITIAL_SUBJECTS);
  const [timetable, setTimetable] = React.useState<TimetableSlot[]>(INITIAL_TIMETABLE);
  const [attendance, setAttendance] = React.useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [grades, setGrades] = React.useState<GradeRecord[]>(INITIAL_GRADES);
  const [examSchedule, setExamSchedule] = React.useState<ExamScheduleItem[]>(INITIAL_EXAM_SCHEDULE);
  const [invoices, setInvoices] = React.useState<Invoice[]>(INITIAL_INVOICES);
  const [accounts] = React.useState<AccountItem[]>(INITIAL_ACCOUNTS);
  const [journal, setJournal] = React.useState<JournalEntry[]>(INITIAL_JOURNAL);
  const [staff, setStaff] = React.useState<StaffMember[]>(INITIAL_STAFF);
  const [leaves, setLeaves] = React.useState<LeaveRequest[]>(INITIAL_LEAVES);
  const [library, setLibrary] = React.useState<LibraryBook[]>(INITIAL_LIBRARY);
  const [transport, setTransport] = React.useState<TransportRoute[]>(INITIAL_TRANSPORT);
  const [inventory, setInventory] = React.useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [purchaseOrders, setPurchaseOrders] = React.useState<PurchaseOrder[]>(INITIAL_POS);
  const [tickets, setTickets] = React.useState<MaintenanceTicket[]>(INITIAL_TICKETS);
  const [announcements, setAnnouncements] = React.useState<Announcement[]>(INITIAL_ANNOUNCEMENTS);
  const [documents, setDocuments] = React.useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [auditLogs, setAuditLogs] = React.useState<AuditEntry[]>(INITIAL_AUDIT);
  const [roleMatrix, setRoleMatrix] = React.useState<RolePermissionMatrixItem[]>(INITIAL_ROLE_MATRIX);
  const t = React.useMemo(() => getDictionary(language), [language]);

  // Hydrate persisted UI prefs safely after mount
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { language?: Language; theme?: Partial<ThemeSettings>; readAlertIds?: string[]; activeRole?: SystemRole };
        if (parsed.language === 'ar' || parsed.language === 'en') setLanguageState(parsed.language);
        if (parsed.theme) setTheme((prev) => ({ ...prev, ...parsed.theme }));
        if (Array.isArray(parsed.readAlertIds)) setReadAlertIds(parsed.readAlertIds);
        if (parsed.activeRole) setActiveRoleState(parsed.activeRole);
      } catch {
        // ignore invalid stored prefs
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('data-theme-preset', theme.preset);
    root.setAttribute('data-radius', theme.radius);
    const prefersDark = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', theme.mode === 'dark' || (theme.mode === 'system' && prefersDark));
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ language, theme, readAlertIds, activeRole }));
    } catch {
      // ignore quota error
    }
  }, [activeRole, language, readAlertIds, theme]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Hydrate ERP dataset safely after mount (zero SSR mismatch)
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(DATA_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (parsed.organization && typeof parsed.organization === 'object') setOrganization(parsed.organization as OrganizationProfile);
          if (Array.isArray(parsed.branches)) setBranches(parsed.branches as Branch[]);
          if (Array.isArray(parsed.students)) setStudents(parsed.students as Student[]);
          if (Array.isArray(parsed.admissions)) setAdmissions(parsed.admissions as Admission[]);
          if (Array.isArray(parsed.classes)) setClasses(parsed.classes as ClassSection[]);
          if (Array.isArray(parsed.subjects)) setSubjects(parsed.subjects as SubjectItem[]);
          if (Array.isArray(parsed.timetable)) setTimetable(parsed.timetable as TimetableSlot[]);
          if (Array.isArray(parsed.attendance)) setAttendance(parsed.attendance as AttendanceRecord[]);
          if (Array.isArray(parsed.grades)) setGrades(parsed.grades as GradeRecord[]);
          if (Array.isArray(parsed.examSchedule)) setExamSchedule(parsed.examSchedule as ExamScheduleItem[]);
          if (Array.isArray(parsed.invoices)) setInvoices(parsed.invoices as Invoice[]);
          if (Array.isArray(parsed.journal)) setJournal(parsed.journal as JournalEntry[]);
          if (Array.isArray(parsed.staff)) setStaff(parsed.staff as StaffMember[]);
          if (Array.isArray(parsed.leaves)) setLeaves(parsed.leaves as LeaveRequest[]);
          if (Array.isArray(parsed.library)) setLibrary(parsed.library as LibraryBook[]);
          if (Array.isArray(parsed.transport)) setTransport(parsed.transport as TransportRoute[]);
          if (Array.isArray(parsed.inventory)) setInventory(parsed.inventory as InventoryItem[]);
          if (Array.isArray(parsed.purchaseOrders)) setPurchaseOrders(parsed.purchaseOrders as PurchaseOrder[]);
          if (Array.isArray(parsed.tickets)) setTickets(parsed.tickets as MaintenanceTicket[]);
          if (Array.isArray(parsed.announcements)) setAnnouncements(parsed.announcements as Announcement[]);
          if (Array.isArray(parsed.documents)) setDocuments(parsed.documents as DocumentItem[]);
          if (Array.isArray(parsed.auditLogs)) setAuditLogs(parsed.auditLogs as AuditEntry[]);
          if (Array.isArray(parsed.roleMatrix)) setRoleMatrix(parsed.roleMatrix as RolePermissionMatrixItem[]);
        }
      } catch {
        // ignore invalid stored dataset
      } finally {
        setDataHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if (!dataHydrated) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify({
          organization, branches, students, admissions, classes, subjects, timetable, attendance,
          grades, examSchedule, invoices, journal, staff, leaves, library, transport,
          inventory, purchaseOrders, tickets, announcements, documents, auditLogs, roleMatrix,
        }));
      } catch {
        // ignore quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    admissions, announcements, attendance, auditLogs, branches, classes, dataHydrated, documents,
    examSchedule, grades, inventory, invoices, journal, leaves, library, organization,
    purchaseOrders, roleMatrix, staff, students, subjects, tickets, timetable, transport,
  ]);

  const persistCreate = React.useCallback(async (_colName: string, _id: string, _data: Record<string, unknown>) => {
    void _colName; void _id; void _data;
  }, []);

  const persistUpdate = React.useCallback(async (_colName: string, _id: string, _patch: Record<string, unknown>) => {
    void _colName; void _id; void _patch;
  }, []);

  const persistDelete = React.useCallback(async (_colName: string, _id: string) => {
    void _colName; void _id;
  }, []);

  const appendAudit = React.useCallback(
    async (action: string, moduleName: string, entityId: string, branchId: string, summary: string, summaryAr?: string) => {
      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      const id = `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setAuditLogs((prev) => [{
        id, timestamp: stamp,
        actorName: language === 'ar' ? 'المدير التنفيذي' : 'Executive Admin',
        action, module: moduleName, entityId, branchId, summary, summaryAr: summaryAr ?? summary,
      }, ...prev].slice(0, 80));
    },
    [language]
  );

  const setLanguage = React.useCallback((lang: Language) => setLanguageState(lang), []);
  const setActiveRole = React.useCallback((role: SystemRole) => setActiveRoleState(role), []);
  const canAccess = React.useCallback((section: NavSectionId) => canAccessSection(roleMatrix, activeRole, section), [activeRole, roleMatrix]);
  const hasPermission = React.useCallback((key: PermissionModuleKey) => hasModulePermission(roleMatrix, activeRole, key), [activeRole, roleMatrix]);

  const alerts = React.useMemo(() => generateSystemAlerts({
    students, invoices, inventory, leaves, tickets, branchId: selectedBranchId,
  }), [inventory, invoices, leaves, selectedBranchId, students, tickets]);

  const markAlertRead = React.useCallback((id: string) => {
    setReadAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id].slice(-200)));
  }, []);
  const markAllAlertsRead = React.useCallback(() => {
    setReadAlertIds((prev) => Array.from(new Set([...prev, ...alerts.map((a) => a.id)])).slice(-200));
  }, [alerts]);

  const updateTheme = React.useCallback((patch: Partial<ThemeSettings>) => {
    setTheme((prev) => ({ ...prev, ...patch }));
    if (patch.orgNameEn || patch.orgNameAr) {
      setOrganization((prev) => ({ ...prev, nameEn: patch.orgNameEn ?? prev.nameEn, nameAr: patch.orgNameAr ?? prev.nameAr }));
    }
  }, []);

  const exportDataJson = React.useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      organization, branches, students, admissions, classes, subjects, timetable, attendance,
      grades, examSchedule, invoices, accounts, journal, staff, leaves, library, transport,
      inventory, purchaseOrders, tickets, announcements, documents, auditLogs, roleMatrix,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manara-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(language === 'ar' ? 'تم تصدير نسخة البيانات الاحتياطية بنجاح' : 'ERP data backup exported');
  }, [
    accounts, admissions, announcements, attendance, auditLogs, branches, classes, documents,
    examSchedule, grades, inventory, invoices, journal, language, leaves, library, organization,
    purchaseOrders, roleMatrix, staff, students, subjects, tickets, timetable, transport,
  ]);

  const resetDemoData = React.useCallback(() => {
    setOrganization(INITIAL_ORGANIZATION);
    setBranches(INITIAL_BRANCHES);
    setStudents(INITIAL_STUDENTS);
    setAdmissions(INITIAL_ADMISSIONS);
    setClasses(INITIAL_CLASSES);
    setSubjects(INITIAL_SUBJECTS);
    setTimetable(INITIAL_TIMETABLE);
    setAttendance(INITIAL_ATTENDANCE);
    setGrades(INITIAL_GRADES);
    setExamSchedule(INITIAL_EXAM_SCHEDULE);
    setInvoices(INITIAL_INVOICES);
    setJournal(INITIAL_JOURNAL);
    setStaff(INITIAL_STAFF);
    setLeaves(INITIAL_LEAVES);
    setLibrary(INITIAL_LIBRARY);
    setTransport(INITIAL_TRANSPORT);
    setInventory(INITIAL_INVENTORY);
    setPurchaseOrders(INITIAL_POS);
    setTickets(INITIAL_TICKETS);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setDocuments(INITIAL_DOCUMENTS);
    setAuditLogs(INITIAL_AUDIT);
    setRoleMatrix(INITIAL_ROLE_MATRIX);
    setReadAlertIds([]);
    try {
      window.localStorage.removeItem(DATA_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    toast.success(language === 'ar' ? 'تمت استعادة البيانات الافتراضية' : 'Default ERP data restored');
  }, [language]);

  // --- Organization & Branches ---
  const updateOrganization = React.useCallback(async (patch: Partial<Omit<OrganizationProfile, 'id'>>) => {
    setOrganization((prev) => ({ ...prev, ...patch }));
    if (patch.nameEn || patch.nameAr) {
      setTheme((prev) => ({ ...prev, orgNameEn: patch.nameEn ?? prev.orgNameEn, orgNameAr: patch.nameAr ?? prev.orgNameAr }));
    }
    await persistUpdate('organizations', organization.id, patch);
    await appendAudit('UPDATE_ORG', 'Organization', organization.id, 'all', 'Updated institution profile.', 'تحديث بيانات المؤسسة التعليمية.');
    toast.success(language === 'ar' ? 'تم تحديث بيانات المؤسسة' : 'Organization updated');
  }, [appendAudit, language, organization.id, persistUpdate]);

  const addBranch = React.useCallback(async (input: Omit<Branch, 'id'>) => {
    const id = `br-${sanitizeCodeId(input.code).toLowerCase() || Date.now()}`;
    const record: Branch = { ...input, id };
    setBranches((prev) => [...prev, record]);
    await persistCreate('branches', id, {
      nameEn: record.nameEn, nameAr: record.nameAr, code: sanitizeCodeId(record.code) || 'BR', city: record.cityEn, cityAr: record.cityAr,
      principalEn: record.principalEn, principalAr: record.principalAr, phone: record.phone, stagesEn: record.stagesEn, stagesAr: record.stagesAr,
      capacity: record.capacity, currency: record.currency, defaultLanguage: record.defaultLanguage, status: record.status,
    });
    await appendAudit('CREATE_BRANCH', 'Organization', record.code, record.id, `Added branch ${record.nameEn}.`, `إضافة فرع جديد: ${record.nameAr}.`);
    toast.success(language === 'ar' ? 'تمت إضافة الفرع بنجاح' : 'Branch added successfully');
  }, [appendAudit, language, persistCreate]);

  const updateBranch = React.useCallback(async (id: string, patch: Partial<Omit<Branch, 'id'>>) => {
    setBranches((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    const payload: Record<string, unknown> = { ...patch };
    if (patch.cityEn) { payload.city = patch.cityEn; delete payload.cityEn; }
    await persistUpdate('branches', id, payload);
    await appendAudit('UPDATE_BRANCH', 'Organization', id, id, 'Updated branch details.', 'تحديث بيانات الفرع.');
    toast.success(language === 'ar' ? 'تم تحديث الفرع' : 'Branch updated');
  }, [appendAudit, language, persistUpdate]);

  const deleteBranch = React.useCallback(async (id: string) => {
    setBranches((prev) => prev.filter((b) => b.id !== id));
    await persistDelete('branches', id);
    await appendAudit('DELETE_BRANCH', 'Organization', id, id, 'Removed branch.', 'حذف فرع من النظام.');
    toast.success(language === 'ar' ? 'تم حذف الفرع' : 'Branch removed');
  }, [appendAudit, language, persistDelete]);

  // --- Students ---
  const addStudent = React.useCallback(async (input: Omit<Student, 'id' | 'studentNo' | 'enrolledDate' | 'gpa' | 'attendanceRate'>) => {
    const id = `stu-${Date.now()}`;
    const studentNo = `MNR-26-${1001 + students.length}`;
    const newStudent: Student = { ...input, id, studentNo, enrolledDate: new Date().toISOString().slice(0, 10), gpa: 3.5, attendanceRate: 100 };
    setStudents((prev) => [newStudent, ...prev]);
    await persistCreate('students', id, {
      studentNo, nameEn: newStudent.nameEn, nameAr: newStudent.nameAr, branchId: newStudent.branchId,
      gradeLevel: newStudent.gradeLevel, section: newStudent.section, guardianName: newStudent.guardianNameEn, guardianNameAr: newStudent.guardianNameAr,
      guardianPhone: newStudent.guardianPhone, guardianEmail: newStudent.guardianEmail, gender: newStudent.gender, dob: newStudent.dob,
      enrolledDate: newStudent.enrolledDate, status: newStudent.status, gpa: newStudent.gpa, attendanceRate: newStudent.attendanceRate,
    });
    await appendAudit('CREATE_STUDENT', 'Students', studentNo, newStudent.branchId, `Enrolled ${newStudent.nameEn} (${studentNo}).`, `تسجيل الطالب ${newStudent.nameAr} (${studentNo}).`);
    toast.success(language === 'ar' ? 'تم تسجيل الطالب بنجاح' : 'Student enrolled successfully');
  }, [appendAudit, language, persistCreate, students.length]);

  const updateStudent = React.useCallback(async (id: string, patch: Partial<Omit<Student, 'id' | 'studentNo'>>) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    const payload: Record<string, unknown> = { ...patch };
    if (patch.guardianNameEn) { payload.guardianName = patch.guardianNameEn; delete payload.guardianNameEn; }
    await persistUpdate('students', id, payload);
    await appendAudit('UPDATE_STUDENT', 'Students', id, patch.branchId || 'all', 'Updated student record.', 'تحديث بيانات ملف الطالب.');
    toast.success(language === 'ar' ? 'تم تحديث بيانات الطالب' : 'Student record updated');
  }, [appendAudit, language, persistUpdate]);

  const transferStudent = React.useCallback(async (id: string, targetBranchId: string, section: string) => {
    const target = students.find((s) => s.id === id);
    if (!target) return;
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, branchId: targetBranchId, section, status: 'active' } : s)));
    await persistUpdate('students', id, { branchId: targetBranchId, section, status: 'active' });
    await appendAudit('TRANSFER_STUDENT', 'Students', target.studentNo, targetBranchId,
      `Transferred ${target.nameEn} to ${targetBranchId} (${section}).`,
      `نقل الطالب ${target.nameAr} إلى الفرع الجديد (${section}).`
    );
    toast.success(language === 'ar' ? 'تم نقل الطالب بين الفروع بنجاح' : 'Student transferred successfully');
  }, [appendAudit, language, persistUpdate, students]);

  const promoteStudent = React.useCallback(async (id: string) => {
    const target = students.find((s) => s.id === id);
    if (!target) return;
    const next = getNextGradeLevel(target.gradeLevel);
    const patch = next === 'graduated'
      ? { status: 'graduated' as const }
      : { gradeLevel: next, section: `${next.replace(/\D/g, '') || '1'}-A` };
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    await persistUpdate('students', id, patch);
    await appendAudit('PROMOTE_STUDENT', 'Students', target.studentNo, target.branchId,
      next === 'graduated' ? `Graduated ${target.nameEn}.` : `Promoted ${target.nameEn} to ${next}.`,
      next === 'graduated' ? `تخريج الطالب ${target.nameAr}.` : `ترفيع الطالب ${target.nameAr} إلى ${next}.`
    );
    toast.success(language === 'ar' ? (next === 'graduated' ? 'تم تخريج الطالب بنجاح' : `تم ترفيع الطالب إلى ${next}`) : (next === 'graduated' ? 'Student graduated' : `Promoted to ${next}`));
  }, [appendAudit, language, persistUpdate, students]);

  const promoteActiveStudentsInBranch = React.useCallback(async (branchId: string) => {
    const scoped = students.filter((s) => s.status === 'active' && (branchId === 'all' || s.branchId === branchId));
    if (scoped.length === 0) return;
    setStudents((prev) => prev.map((s) => {
      if (s.status !== 'active' || (branchId !== 'all' && s.branchId !== branchId)) return s;
      const next = getNextGradeLevel(s.gradeLevel);
      return next === 'graduated' ? { ...s, status: 'graduated' } : { ...s, gradeLevel: next, section: `${next.replace(/\D/g, '') || '1'}-A` };
    }));
    await Promise.all(scoped.map((s) => {
      const next = getNextGradeLevel(s.gradeLevel);
      return persistUpdate('students', s.id, next === 'graduated' ? { status: 'graduated' } : { gradeLevel: next, section: `${next.replace(/\D/g, '') || '1'}-A` });
    }));
    await appendAudit('BULK_PROMOTE', 'Students', branchId, branchId, `Promoted ${scoped.length} active students.`, `ترفيع ${scoped.length} طالب منتظم.`);
    toast.success(language === 'ar' ? `تم ترفيع ${scoped.length} طلاب بنجاح` : `Promoted ${scoped.length} students`);
  }, [appendAudit, language, persistUpdate, students]);

  const deleteStudent = React.useCallback(async (id: string) => {
    const target = students.find((s) => s.id === id);
    setStudents((prev) => prev.filter((s) => s.id !== id));
    await persistDelete('students', id);
    if (target) await appendAudit('DELETE_STUDENT', 'Students', target.studentNo, target.branchId, `Deleted student ${target.nameEn}.`, `حذف ملف الطالب ${target.nameAr}.`);
    toast.success(language === 'ar' ? 'تم حذف سجل الطالب' : 'Student record deleted');
  }, [appendAudit, language, persistDelete, students]);

  // --- Admissions ---
  const addAdmission = React.useCallback(async (input: Omit<Admission, 'id' | 'applicantNo' | 'submittedDate' | 'stage'>) => {
    const id = `adm-${Date.now()}`;
    const applicantNo = `ADM-27-${String(45 + admissions.length).padStart(3, '0')}`;
    const record: Admission = { ...input, id, applicantNo, submittedDate: new Date().toISOString().slice(0, 10), stage: 'inquiry' };
    setAdmissions((prev) => [record, ...prev]);
    await persistCreate('admissions', id, {
      applicantNo, nameEn: record.nameEn, nameAr: record.nameAr, branchId: record.branchId,
      targetGrade: record.targetGrade, guardianName: record.guardianNameEn, guardianNameAr: record.guardianNameAr,
      guardianPhone: record.guardianPhone, submittedDate: record.submittedDate, assessmentScore: record.assessmentScore,
      notes: record.notes, stage: record.stage,
    });
    await appendAudit('CREATE_ADMISSION', 'Admissions', applicantNo, record.branchId, `Created admission for ${record.nameEn}.`, `إنشاء طلب قبول جديد للمتقدم ${record.nameAr}.`);
    toast.success(language === 'ar' ? 'تم إنشاء طلب القبول' : 'Application submitted');
  }, [admissions.length, appendAudit, language, persistCreate]);

  const updateAdmission = React.useCallback(async (id: string, patch: Partial<Omit<Admission, 'id' | 'applicantNo'>>) => {
    setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    const payload: Record<string, unknown> = { ...patch };
    if (patch.guardianNameEn) { payload.guardianName = patch.guardianNameEn; delete payload.guardianNameEn; }
    await persistUpdate('admissions', id, payload);
    await appendAudit('UPDATE_ADMISSION', 'Admissions', id, patch.branchId || 'all', 'Updated admission record.', 'تحديث بيانات طلب القبول.');
    toast.success(language === 'ar' ? 'تم تحديث طلب القبول' : 'Application updated');
  }, [appendAudit, language, persistUpdate]);

  const advanceAdmissionStage = React.useCallback(async (id: string, nextStage: AdmissionStage) => {
    const target = admissions.find((a) => a.id === id);
    if (!target) return;
    setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, stage: nextStage } : a)));
    await persistUpdate('admissions', id, { stage: nextStage });
    await appendAudit('ADVANCE_ADMISSION', 'Admissions', target.applicantNo, target.branchId, `Moved ${target.nameEn} to ${nextStage}.`, `ترقية حالة طلب ${target.nameAr} إلى ${nextStage}.`);
    toast.success(language === 'ar' ? 'تم تحديث مرحلة القبول' : 'Application stage updated');
  }, [admissions, appendAudit, language, persistUpdate]);

  const convertAdmissionToStudent = React.useCallback(async (id: string) => {
    const target = admissions.find((a) => a.id === id);
    if (!target) return;
    await advanceAdmissionStage(id, 'enrolled');
    await addStudent({
      nameEn: target.nameEn, nameAr: target.nameAr, branchId: target.branchId, gradeLevel: target.targetGrade,
      section: `${target.targetGrade.replace(/\D/g, '') || '1'}-A`, guardianNameEn: target.guardianNameEn,
      guardianNameAr: target.guardianNameAr, guardianPhone: target.guardianPhone, guardianEmail: 'guardian@manara.edu.sa',
      gender: 'male', dob: '2012-05-01', status: 'active',
    });
  }, [addStudent, admissions, advanceAdmissionStage]);

  const deleteAdmission = React.useCallback(async (id: string) => {
    setAdmissions((prev) => prev.filter((a) => a.id !== id));
    await persistDelete('admissions', id);
    toast.success(language === 'ar' ? 'تم حذف طلب القبول' : 'Application deleted');
  }, [language, persistDelete]);

  // --- Academics & Timetable ---
  const addClassSection = React.useCallback(async (input: Omit<ClassSection, 'id'>) => {
    const id = `cls-${Date.now()}`;
    const record: ClassSection = { ...input, id };
    setClasses((prev) => [...prev, record]);
    await persistCreate('classes', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة الشعبة الدراسية' : 'Class section created');
  }, [language, persistCreate]);

  const updateClassSection = React.useCallback(async (id: string, patch: Partial<Omit<ClassSection, 'id'>>) => {
    setClasses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    await persistUpdate('classes', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث بيانات الشعبة' : 'Class section updated');
  }, [language, persistUpdate]);

  const deleteClassSection = React.useCallback(async (id: string) => {
    setClasses((prev) => prev.filter((c) => c.id !== id));
    await persistDelete('classes', id);
    toast.success(language === 'ar' ? 'تم حذف الشعبة' : 'Class section deleted');
  }, [language, persistDelete]);

  const addSubject = React.useCallback(async (input: Omit<SubjectItem, 'id'>) => {
    const id = `sub-${Date.now()}`;
    const record: SubjectItem = { ...input, id };
    setSubjects((prev) => [...prev, record]);
    await persistCreate('subjects', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة المقرر الدراسي' : 'Subject added');
  }, [language, persistCreate]);

  const updateSubject = React.useCallback(async (id: string, patch: Partial<Omit<SubjectItem, 'id'>>) => {
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    await persistUpdate('subjects', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث المقرر' : 'Subject updated');
  }, [language, persistUpdate]);

  const deleteSubject = React.useCallback(async (id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    await persistDelete('subjects', id);
    toast.success(language === 'ar' ? 'تم حذف المقرر' : 'Subject deleted');
  }, [language, persistDelete]);

  const addTimetableSlot = React.useCallback(async (input: Omit<TimetableSlot, 'id'>) => {
    const conflict = detectTimetableConflict(timetable, input);
    if (conflict.hasConflict) {
      toast.error(language === 'ar' ? `تعارض في الجدول: ${conflict.reasons.join(', ')}` : `Schedule conflict detected: ${conflict.reasons.join(', ')}`);
      return { ok: false, reasons: conflict.reasons };
    }
    const id = `tt-${Date.now()}`;
    const record: TimetableSlot = { ...input, id };
    setTimetable((prev) => [...prev, record]);
    await persistCreate('timetable', id, { ...record });
    await appendAudit('ADD_TIMETABLE', 'Academics', id, input.branchId, `Scheduled ${input.subjectEn} (${input.day} P${input.period}).`, `إضافة حصة ${input.subjectAr} (${input.day} - حصة ${input.period}).`);
    toast.success(language === 'ar' ? 'تمت جدولة الحصة بدون تعارض' : 'Class slot scheduled');
    return { ok: true };
  }, [appendAudit, language, persistCreate, timetable]);

  const updateTimetableSlot = React.useCallback(async (id: string, patch: Omit<TimetableSlot, 'id'>) => {
    const conflict = detectTimetableConflict(timetable, patch, id);
    if (conflict.hasConflict) {
      toast.error(language === 'ar' ? `تعارض في الجدول: ${conflict.reasons.join(', ')}` : `Schedule conflict detected: ${conflict.reasons.join(', ')}`);
      return { ok: false, reasons: conflict.reasons };
    }
    setTimetable((prev) => prev.map((s) => (s.id === id ? { ...patch, id } : s)));
    await persistUpdate('timetable', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث الحصة بنجاح' : 'Schedule slot updated');
    return { ok: true };
  }, [language, persistUpdate, timetable]);

  const deleteTimetableSlot = React.useCallback(async (id: string) => {
    setTimetable((prev) => prev.filter((s) => s.id !== id));
    await persistDelete('timetable', id);
    toast.success(language === 'ar' ? 'تم حذف الحصة من الجدول' : 'Schedule slot removed');
  }, [language, persistDelete]);

  // --- Attendance ---
  const updateAttendanceStatus = React.useCallback((studentId: string, status: AttendanceStatus, dateIso: string) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return;
    setAttendance((prev) => {
      const idx = prev.findIndex((r) => r.studentId === studentId && r.date === dateIso);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], status };
        return next;
      }
      return [...prev, { id: `att-${studentId}-${dateIso}`, studentId, branchId: student.branchId, classLabel: student.section, date: dateIso, status }];
    });
  }, [students]);

  const markAllAttendancePresent = React.useCallback((branchId: string, dateIso: string) => {
    const scoped = students.filter((s) => s.status === 'active' && (branchId === 'all' || s.branchId === branchId));
    setAttendance((prev) => {
      const next = [...prev];
      for (const s of scoped) {
        const idx = next.findIndex((r) => r.studentId === s.id && r.date === dateIso);
        if (idx >= 0) next[idx] = { ...next[idx], status: 'present' };
        else next.push({ id: `att-${s.id}-${dateIso}`, studentId: s.id, branchId: s.branchId, classLabel: s.section, date: dateIso, status: 'present' });
      }
      return next;
    });
    toast.success(language === 'ar' ? 'تم تحضير جميع الطلاب' : 'All students marked present');
  }, [language, students]);

  const saveAttendanceDate = React.useCallback(async (branchId: string, dateIso: string) => {
    const scoped = students.filter((s) => s.status === 'active' && (branchId === 'all' || s.branchId === branchId));
    const map = new Map(attendance.filter((r) => r.date === dateIso).map((r) => [r.studentId, r]));
    await Promise.all(scoped.map((s) => {
      const rec = map.get(s.id) || { id: `att-${s.id}-${dateIso}`, studentId: s.id, branchId: s.branchId, classLabel: s.section, date: dateIso, status: 'present' as AttendanceStatus };
      return persistCreate('attendance', rec.id, { ...rec });
    }));
    await appendAudit('SAVE_ATTENDANCE', 'Attendance', dateIso, branchId, `Saved attendance register for ${dateIso}.`, `حفظ كشف الحضور والغياب لتاريخ ${dateIso}.`);
    toast.success(t.attendance.saveSuccess);
  }, [appendAudit, attendance, persistCreate, students, t.attendance.saveSuccess]);

  // --- Exams & Grades ---
  const updateGradeScore = React.useCallback((gradeId: string, field: 'midterm' | 'coursework' | 'finalExam', value: number) => {
    const maxByField = field === 'midterm' ? 30 : field === 'coursework' ? 20 : 50;
    const clamped = Math.max(0, Math.min(maxByField, Number.isFinite(value) ? value : 0));
    setGrades((prev) => prev.map((g) => {
      if (g.id !== gradeId) return g;
      const updated = { ...g, [field]: clamped };
      void calculateGradeTotal(updated);
      return updated;
    }));
    void persistUpdate('grades', gradeId, { [field]: clamped });
  }, [persistUpdate]);

  const addExamSchedule = React.useCallback(async (input: Omit<ExamScheduleItem, 'id'>) => {
    const id = `ex-${Date.now()}`;
    const record: ExamScheduleItem = { ...input, id };
    setExamSchedule((prev) => [record, ...prev]);
    await persistCreate('examSchedule', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة موعد الاختبار' : 'Exam scheduled');
  }, [language, persistCreate]);

  const updateExamSchedule = React.useCallback(async (id: string, patch: Partial<Omit<ExamScheduleItem, 'id'>>) => {
    setExamSchedule((prev) => prev.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));
    await persistUpdate('examSchedule', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث جدول الاختبار' : 'Exam schedule updated');
  }, [language, persistUpdate]);

  const deleteExamSchedule = React.useCallback(async (id: string) => {
    setExamSchedule((prev) => prev.filter((ex) => ex.id !== id));
    await persistDelete('examSchedule', id);
    toast.success(language === 'ar' ? 'تم حذف الاختبار' : 'Exam deleted');
  }, [language, persistDelete]);

  // --- Finance & Accounting ---
  const addInvoice = React.useCallback(async (input: { studentId: string; category: Invoice['category']; amount: number; discount: number; dueDate: string }) => {
    const student = students.find((s) => s.id === input.studentId);
    if (!student) return;
    const id = `inv-${Date.now()}`;
    const invoiceNo = `INV-2026-${888 + invoices.length}`;
    const todayIso = new Date().toISOString().slice(0, 10);
    const status = computeInvoiceStatus(input.amount, input.discount, 0, input.dueDate, todayIso);
    const record: Invoice = { id, invoiceNo, studentId: student.id, studentNameEn: student.nameEn, studentNameAr: student.nameAr, branchId: student.branchId, category: input.category, amount: input.amount, discount: input.discount, paidAmount: 0, dueDate: input.dueDate, status, term: 'Term 2' };
    setInvoices((prev) => [record, ...prev]);
    await persistCreate('invoices', id, {
      invoiceNo, studentId: record.studentId, studentNameEn: record.studentNameEn, studentNameAr: record.studentNameAr,
      branchId: record.branchId, category: record.category, amount: record.amount, discount: record.discount,
      paidAmount: 0, dueDate: record.dueDate, term: record.term, status: record.status,
    });
    await appendAudit('CREATE_INVOICE', 'Finance', invoiceNo, record.branchId, `Issued ${invoiceNo} (${record.amount} SAR).`, `إصدار فاتورة ${invoiceNo} بمبلغ ${record.amount} ر.س.`);
    toast.success(language === 'ar' ? 'تم إصدار الفاتورة بنجاح' : 'Invoice issued');
  }, [appendAudit, invoices.length, language, persistCreate, students]);

  const updateInvoice = React.useCallback(async (id: string, patch: Partial<Pick<Invoice, 'category' | 'amount' | 'discount' | 'dueDate'>>) => {
    const existing = invoices.find((i) => i.id === id);
    if (!existing) return;
    const amount = patch.amount ?? existing.amount;
    const discount = Math.min(amount, patch.discount ?? existing.discount);
    const dueDate = patch.dueDate ?? existing.dueDate;
    const status = computeInvoiceStatus(amount, discount, existing.paidAmount, dueDate, new Date().toISOString().slice(0, 10));
    const updated = { ...patch, amount, discount, dueDate, status };
    setInvoices((prev) => prev.map((i) => (i.id === id ? { ...i, ...updated } : i)));
    await persistUpdate('invoices', id, updated);
    await appendAudit('UPDATE_INVOICE', 'Finance', existing.invoiceNo, existing.branchId, `Updated ${existing.invoiceNo}.`, `تعديل الفاتورة ${existing.invoiceNo}.`);
    toast.success(language === 'ar' ? 'تم تحديث الفاتورة' : 'Invoice updated');
  }, [appendAudit, invoices, language, persistUpdate]);

  const deleteInvoice = React.useCallback(async (id: string) => {
    const existing = invoices.find((i) => i.id === id);
    setInvoices((prev) => prev.filter((i) => i.id !== id));
    await persistDelete('invoices', id);
    if (existing) await appendAudit('DELETE_INVOICE', 'Finance', existing.invoiceNo, existing.branchId, `Deleted ${existing.invoiceNo}.`, `حذف الفاتورة ${existing.invoiceNo}.`);
    toast.success(language === 'ar' ? 'تم حذف الفاتورة' : 'Invoice deleted');
  }, [appendAudit, invoices, language, persistDelete]);

  const recordInvoicePayment = React.useCallback(async (invoiceId: string, amount: number) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv || amount <= 0) return;
    const net = Math.max(0, inv.amount - inv.discount);
    const newPaid = Math.min(net, inv.paidAmount + amount);
    const applied = Math.max(0, newPaid - inv.paidAmount);
    if (applied <= 0) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextStatus = computeInvoiceStatus(inv.amount, inv.discount, newPaid, inv.dueDate, todayIso);
    setInvoices((prev) => prev.map((i) => (i.id === invoiceId ? { ...i, paidAmount: newPaid, status: nextStatus } : i)));
    const jeId = `je-${Date.now()}`;
    const entryNo = `JE-26-${405 + journal.length}`;
    const entry: JournalEntry = {
      id: jeId, entryNo, branchId: inv.branchId, reference: inv.invoiceNo,
      descriptionEn: `Fee payment — ${inv.studentNameEn}`, descriptionAr: `سداد رسوم — ${inv.studentNameAr}`,
      debitAccount: '1010 Bank', creditAccount: '1210 Tuition AR', amount: applied, entryDate: todayIso,
    };
    setJournal((prev) => [entry, ...prev]);
    await persistUpdate('invoices', invoiceId, { paidAmount: Math.min(newPaid, inv.amount), status: nextStatus });
    await appendAudit('POST_PAYMENT', 'Finance', inv.invoiceNo, inv.branchId, `Recorded ${applied} SAR payment on ${inv.invoiceNo}.`, `تسجيل دفعة بقيمة ${applied} ر.س على الفاتورة ${inv.invoiceNo}.`);
    toast.success(language === 'ar' ? 'تم تسجيل الدفعة وترحيل القيد' : 'Payment posted to ledger');
  }, [appendAudit, invoices, journal.length, language, persistUpdate]);

  const addManualJournalEntry = React.useCallback(async (input: {
    branchId: string; reference: string; descriptionEn: string; descriptionAr: string;
    debitAccount: string; creditAccount: string; amount: number; entryDate: string;
  }) => {
    if (!input.debitAccount || !input.creditAccount || input.debitAccount === input.creditAccount || !Number.isFinite(input.amount) || input.amount <= 0) {
      toast.error(language === 'ar' ? 'يرجى اختيار حسابي مدين ودائن مختلفين ومبلغ صحيح' : 'Choose distinct debit/credit accounts and a positive amount');
      return false;
    }
    const id = `je-${Date.now()}`;
    const entryNo = `JE-26-${405 + journal.length}`;
    const entry: JournalEntry = { id, entryNo, ...input };
    setJournal((prev) => [entry, ...prev]);
    await appendAudit('MANUAL_JOURNAL', 'Finance', entryNo, entry.branchId, `Posted ${entryNo} (${entry.amount} SAR).`, `ترحيل قيد يومية يدوي ${entryNo} بمبلغ ${entry.amount} ر.س.`);
    toast.success(language === 'ar' ? 'تم ترحيل القيد المحاسبي بنجاح' : 'Journal entry posted to general ledger');
    return true;
  }, [appendAudit, journal.length, language]);

  // --- HR & Payroll ---
  const addStaffMember = React.useCallback(async (input: Omit<StaffMember, 'id' | 'employeeNo'>) => {
    const id = `stf-${Date.now()}`;
    const employeeNo = `EMP-${101 + staff.length}`;
    const record: StaffMember = { ...input, id, employeeNo };
    setStaff((prev) => [record, ...prev]);
    await persistCreate('staff', id, { ...record });
    await appendAudit('CREATE_STAFF', 'HR', employeeNo, record.branchId, `Onboarded ${record.nameEn}.`, `تعيين الموظف ${record.nameAr}.`);
    toast.success(language === 'ar' ? 'تمت إضافة الموظف بنجاح' : 'Staff member onboarded');
  }, [appendAudit, language, persistCreate, staff.length]);

  const updateStaffMember = React.useCallback(async (id: string, patch: Partial<Omit<StaffMember, 'id' | 'employeeNo'>>) => {
    setStaff((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    await persistUpdate('staff', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث بيانات الموظف' : 'Staff profile updated');
  }, [language, persistUpdate]);

  const deleteStaffMember = React.useCallback(async (id: string) => {
    setStaff((prev) => prev.filter((m) => m.id !== id));
    await persistDelete('staff', id);
    toast.success(language === 'ar' ? 'تم حذف سجل الموظف' : 'Staff record deleted');
  }, [language, persistDelete]);

  const addLeaveRequest = React.useCallback(async (input: Omit<LeaveRequest, 'id' | 'status'>) => {
    const id = `lv-${Date.now()}`;
    const record: LeaveRequest = { ...input, id, status: 'pending' };
    setLeaves((prev) => [record, ...prev]);
    await persistCreate('leaves', id, { ...record });
    await appendAudit('CREATE_LEAVE', 'HR', id, record.branchId, `Submitted leave request for ${record.staffNameEn}.`, `تقديم طلب إجازة للموظف ${record.staffNameAr}.`);
    toast.success(language === 'ar' ? 'تم إرسال طلب الإجازة بنجاح' : 'Leave request submitted');
  }, [appendAudit, language, persistCreate]);

  const updateLeaveStatus = React.useCallback(async (leaveId: string, status: LeaveRequest['status']) => {
    const target = leaves.find((l) => l.id === leaveId);
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
    await persistUpdate('leaves', leaveId, { status });
    if (target) {
      await appendAudit(status === 'approved' ? 'APPROVE_LEAVE' : 'REJECT_LEAVE', 'HR', target.id, target.branchId,
        `${status === 'approved' ? 'Approved' : 'Rejected'} leave for ${target.staffNameEn}.`,
        `${status === 'approved' ? 'اعتماد' : 'رفض'} طلب إجازة للموظف ${target.staffNameAr}.`
      );
    }
    toast.success(language === 'ar' ? 'تم تحديث حالة طلب الإجازة' : 'Leave request updated');
  }, [appendAudit, language, leaves, persistUpdate]);

  const deleteLeaveRequest = React.useCallback(async (leaveId: string) => {
    setLeaves((prev) => prev.filter((l) => l.id !== leaveId));
    await persistDelete('leaves', leaveId);
    toast.success(language === 'ar' ? 'تم حذف طلب الإجازة' : 'Leave request deleted');
  }, [language, persistDelete]);

  const approvePayrollRun = React.useCallback(async () => {
    const total = staff.filter((m) => m.status !== 'inactive').reduce((sum, m) => sum + calculateNetSalary(m).net, 0);
    if (total > 0) {
      await addManualJournalEntry({
        branchId: selectedBranchId === 'all' ? 'br-riyadh' : selectedBranchId,
        reference: `PAY-${new Date().toISOString().slice(0, 7)}`,
        descriptionEn: 'Monthly faculty & staff payroll run',
        descriptionAr: 'مسير رواتب الكادر التعليمي والإداري الشهري',
        debitAccount: '5010 Salaries Exp',
        creditAccount: '1010 Bank',
        amount: Math.round(total),
        entryDate: new Date().toISOString().slice(0, 10),
      });
    }
    await appendAudit('APPROVE_PAYROLL', 'HR', `PAY-${new Date().toISOString().slice(0, 7)}`, 'all', `Approved monthly payroll run (${Math.round(total)} SAR).`, `اعتماد مسير رواتب الشهر الحالي (${Math.round(total)} ر.س.).`);
  }, [addManualJournalEntry, appendAudit, selectedBranchId, staff]);

  // --- Operations ---
  const addLibraryBook = React.useCallback(async (input: Omit<LibraryBook, 'id'>) => {
    const id = `bk-${Date.now()}`;
    const record: LibraryBook = { ...input, id };
    setLibrary((prev) => [record, ...prev]);
    await persistCreate('library', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة الكتاب للمكتبة' : 'Book added to catalog');
  }, [language, persistCreate]);

  const updateLibraryBook = React.useCallback(async (id: string, patch: Partial<Omit<LibraryBook, 'id'>>) => {
    setLibrary((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    await persistUpdate('library', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث بيانات الكتاب' : 'Book updated');
  }, [language, persistUpdate]);

  const deleteLibraryBook = React.useCallback(async (id: string) => {
    setLibrary((prev) => prev.filter((b) => b.id !== id));
    await persistDelete('library', id);
    toast.success(language === 'ar' ? 'تم حذف الكتاب' : 'Book removed');
  }, [language, persistDelete]);

  const toggleBookBorrow = React.useCallback(async (bookId: string, delta: number) => {
    const target = library.find((b) => b.id === bookId);
    if (!target) return;
    const copiesAvailable = Math.max(0, Math.min(target.copiesTotal, target.copiesAvailable + delta));
    setLibrary((prev) => prev.map((b) => (b.id === bookId ? { ...b, copiesAvailable } : b)));
    await persistUpdate('library', bookId, { copiesAvailable });
    toast.success(language === 'ar' ? 'تم تحديث رصيد النسخ بالمكتبة' : 'Library copy count updated');
  }, [language, library, persistUpdate]);

  const addTransportRoute = React.useCallback(async (input: Omit<TransportRoute, 'id'>) => {
    const id = `tr-${Date.now()}`;
    const record: TransportRoute = { ...input, id };
    setTransport((prev) => [record, ...prev]);
    await persistCreate('transport', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة مسار النقل' : 'Transport route added');
  }, [language, persistCreate]);

  const updateTransportRoute = React.useCallback(async (id: string, patch: Partial<Omit<TransportRoute, 'id'>>) => {
    setTransport((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    await persistUpdate('transport', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث مسار النقل' : 'Transport route updated');
  }, [language, persistUpdate]);

  const deleteTransportRoute = React.useCallback(async (id: string) => {
    setTransport((prev) => prev.filter((r) => r.id !== id));
    await persistDelete('transport', id);
    toast.success(language === 'ar' ? 'تم حذف مسار النقل' : 'Transport route deleted');
  }, [language, persistDelete]);

  const addInventoryItem = React.useCallback(async (input: Omit<InventoryItem, 'id'>) => {
    const id = `invt-${Date.now()}`;
    const record: InventoryItem = { ...input, id };
    setInventory((prev) => [record, ...prev]);
    await persistCreate('inventory', id, { ...record });
    toast.success(language === 'ar' ? 'تمت إضافة الصنف للمخزون' : 'Inventory item added');
  }, [language, persistCreate]);

  const updateInventoryItem = React.useCallback(async (id: string, patch: Partial<Omit<InventoryItem, 'id'>>) => {
    setInventory((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    await persistUpdate('inventory', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث بيانات المخزون' : 'Inventory item updated');
  }, [language, persistUpdate]);

  const deleteInventoryItem = React.useCallback(async (id: string) => {
    setInventory((prev) => prev.filter((item) => item.id !== id));
    await persistDelete('inventory', id);
    toast.success(language === 'ar' ? 'تم حذف الصنف' : 'Inventory item deleted');
  }, [language, persistDelete]);

  const addPurchaseOrder = React.useCallback(async (input: Omit<PurchaseOrder, 'id' | 'poNo'>) => {
    const id = `po-${Date.now()}`;
    const poNo = `PO-26-${121 + purchaseOrders.length}`;
    const record: PurchaseOrder = { ...input, id, poNo };
    setPurchaseOrders((prev) => [record, ...prev]);
    await persistCreate('purchaseOrders', id, { ...record });
    await appendAudit('CREATE_PO', 'Procurement', poNo, record.branchId, `Created ${poNo} (${record.amount} SAR).`, `إنشاء أمر شراء ${poNo} بقيمة ${record.amount} ر.س.`);
    toast.success(language === 'ar' ? 'تم إنشاء أمر الشراء بنجاح' : 'Purchase order created');
  }, [appendAudit, language, persistCreate, purchaseOrders.length]);

  const updatePurchaseOrder = React.useCallback(async (id: string, patch: Partial<Omit<PurchaseOrder, 'id' | 'poNo'>>) => {
    setPurchaseOrders((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    await persistUpdate('purchaseOrders', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث أمر الشراء' : 'Purchase order updated');
  }, [language, persistUpdate]);

  const approvePurchaseOrder = React.useCallback(async (poId: string) => {
    const target = purchaseOrders.find((p) => p.id === poId);
    setPurchaseOrders((prev) => prev.map((p) => (p.id === poId ? { ...p, status: 'approved' } : p)));
    await persistUpdate('purchaseOrders', poId, { status: 'approved' });
    if (target) await appendAudit('APPROVE_PO', 'Procurement', target.poNo, target.branchId, `Approved ${target.poNo}.`, `اعتماد أمر الشراء ${target.poNo}.`);
    toast.success(language === 'ar' ? 'تم اعتماد أمر الشراء' : 'Purchase order approved');
  }, [appendAudit, language, persistUpdate, purchaseOrders]);

  const deletePurchaseOrder = React.useCallback(async (id: string) => {
    setPurchaseOrders((prev) => prev.filter((p) => p.id !== id));
    await persistDelete('purchaseOrders', id);
    toast.success(language === 'ar' ? 'تم حذف أمر الشراء' : 'Purchase order deleted');
  }, [language, persistDelete]);

  const addTicket = React.useCallback(async (input: Omit<MaintenanceTicket, 'id' | 'ticketNo'>) => {
    const id = `tk-${Date.now()}`;
    const ticketNo = `MNT-${207 + tickets.length}`;
    const record: MaintenanceTicket = { ...input, id, ticketNo };
    setTickets((prev) => [record, ...prev]);
    await persistCreate('tickets', id, { ...record });
    await appendAudit('CREATE_TICKET', 'Facilities', ticketNo, record.branchId, `Opened ${ticketNo}: ${record.titleEn}.`, `فتح بلاغ صيانة ${ticketNo}: ${record.titleAr}.`);
    toast.success(language === 'ar' ? 'تم تسجيل بلاغ الصيانة' : 'Maintenance ticket logged');
  }, [appendAudit, language, persistCreate, tickets.length]);

  const updateTicket = React.useCallback(async (id: string, patch: Partial<Omit<MaintenanceTicket, 'id' | 'ticketNo'>>) => {
    setTickets((prev) => prev.map((tk) => (tk.id === id ? { ...tk, ...patch } : tk)));
    await persistUpdate('tickets', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث بلاغ الصيانة' : 'Ticket updated');
  }, [language, persistUpdate]);

  const resolveTicket = React.useCallback(async (ticketId: string) => {
    setTickets((prev) => prev.map((tk) => (tk.id === ticketId ? { ...tk, status: 'resolved' } : tk)));
    await persistUpdate('tickets', ticketId, { status: 'resolved' });
    toast.success(language === 'ar' ? 'تم إغلاق بلاغ الصيانة' : 'Maintenance ticket resolved');
  }, [language, persistUpdate]);

  const deleteTicket = React.useCallback(async (id: string) => {
    setTickets((prev) => prev.filter((tk) => tk.id !== id));
    await persistDelete('tickets', id);
    toast.success(language === 'ar' ? 'تم حذف البلاغ' : 'Ticket deleted');
  }, [language, persistDelete]);

  // --- Communication & Docs ---
  const addAnnouncement = React.useCallback(async (input: Omit<Announcement, 'id' | 'publishedDate'>) => {
    const id = `ann-${Date.now()}`;
    const record: Announcement = { ...input, id, publishedDate: new Date().toISOString().slice(0, 10) };
    setAnnouncements((prev) => [record, ...prev]);
    await persistCreate('announcements', id, { ...record });
    await appendAudit('PUBLISH_NOTICE', 'Communication', record.id, record.branchId, `Published notice: ${record.titleEn}`, `نشر تعميم: ${record.titleAr}`);
    toast.success(language === 'ar' ? 'تم نشر التعميم بنجاح' : 'Announcement published');
  }, [appendAudit, language, persistCreate]);

  const updateAnnouncement = React.useCallback(async (id: string, patch: Partial<Omit<Announcement, 'id'>>) => {
    setAnnouncements((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    await persistUpdate('announcements', id, { ...patch });
    toast.success(language === 'ar' ? 'تم تحديث التعميم' : 'Announcement updated');
  }, [language, persistUpdate]);

  const deleteAnnouncement = React.useCallback(async (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    await persistDelete('announcements', id);
    toast.success(language === 'ar' ? 'تم حذف التعميم' : 'Announcement deleted');
  }, [language, persistDelete]);

  const addDocument = React.useCallback(async (input: Omit<DocumentItem, 'id' | 'updatedDate'>) => {
    const id = `doc-${Date.now()}`;
    const record: DocumentItem = { ...input, id, updatedDate: new Date().toISOString().slice(0, 10) };
    setDocuments((prev) => [record, ...prev]);
    await persistCreate('documents', id, { ...record });
    toast.success(language === 'ar' ? 'تم تسجيل الوثيقة بنجاح' : 'Document registered');
  }, [language, persistCreate]);

  const deleteDocument = React.useCallback(async (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    await persistDelete('documents', id);
    toast.success(language === 'ar' ? 'تم حذف الوثيقة' : 'Document removed');
  }, [language, persistDelete]);

  // --- RBAC ---
  const toggleRolePermission = React.useCallback(async (role: SystemRole, permissionKey: string) => {
    const existingItem = roleMatrix.find((item) => item.role === role);
    if (!existingItem) return;
    const nextItem: RolePermissionMatrixItem = {
      ...existingItem,
      permissions: { ...existingItem.permissions, [permissionKey]: !existingItem.permissions[permissionKey] },
    };
    setRoleMatrix((prev) => prev.map((item) => (item.role === role ? nextItem : item)));
    await persistCreate('roleMatrix', `rm-${role}`, { ...nextItem });
  }, [persistCreate, roleMatrix]);

  const value = React.useMemo<ErpContextValue>(() => ({
    language, setLanguage, t, theme, updateTheme, activeSection, setActiveSection, selectedBranchId, setSelectedBranchId,
    activeRole, setActiveRole, canAccess, hasPermission,
    commandOpen, setCommandOpen, exportDataJson, resetDemoData,
    organization, branches, students, admissions, classes, subjects, timetable, attendance, grades, examSchedule,
    invoices, accounts, journal, staff, leaves, library, transport, inventory, purchaseOrders, tickets, announcements,
    documents, auditLogs, roleMatrix, alerts, readAlertIds, markAlertRead, markAllAlertsRead,
    updateOrganization, addBranch, updateBranch, deleteBranch,
    addStudent, updateStudent, transferStudent, promoteStudent, promoteActiveStudentsInBranch, deleteStudent,
    addAdmission, updateAdmission, advanceAdmissionStage, convertAdmissionToStudent, deleteAdmission,
    addClassSection, updateClassSection, deleteClassSection, addSubject, updateSubject, deleteSubject,
    addTimetableSlot, updateTimetableSlot, deleteTimetableSlot,
    updateAttendanceStatus, markAllAttendancePresent, saveAttendanceDate,
    updateGradeScore, addExamSchedule, updateExamSchedule, deleteExamSchedule,
    addInvoice, updateInvoice, deleteInvoice, recordInvoicePayment, addManualJournalEntry,
    addStaffMember, updateStaffMember, deleteStaffMember, addLeaveRequest, updateLeaveStatus, deleteLeaveRequest, approvePayrollRun,
    addLibraryBook, updateLibraryBook, deleteLibraryBook, toggleBookBorrow,
    addTransportRoute, updateTransportRoute, deleteTransportRoute,
    addInventoryItem, updateInventoryItem, deleteInventoryItem,
    addPurchaseOrder, updatePurchaseOrder, approvePurchaseOrder, deletePurchaseOrder,
    addTicket, updateTicket, resolveTicket, deleteTicket,
    addAnnouncement, updateAnnouncement, deleteAnnouncement, addDocument, deleteDocument,
    toggleRolePermission,
  }), [
    language, setLanguage, t, theme, updateTheme, activeSection, selectedBranchId, activeRole, setActiveRole, canAccess, hasPermission,
    commandOpen, exportDataJson, resetDemoData,
    organization, branches, students, admissions, classes, subjects, timetable, attendance, grades, examSchedule,
    invoices, accounts, journal, staff, leaves, library, transport, inventory, purchaseOrders, tickets, announcements,
    documents, auditLogs, roleMatrix, alerts, readAlertIds, markAlertRead, markAllAlertsRead,
    updateOrganization, addBranch, updateBranch, deleteBranch,
    addStudent, updateStudent, transferStudent, promoteStudent, promoteActiveStudentsInBranch, deleteStudent,
    addAdmission, updateAdmission, advanceAdmissionStage, convertAdmissionToStudent, deleteAdmission,
    addClassSection, updateClassSection, deleteClassSection, addSubject, updateSubject, deleteSubject,
    addTimetableSlot, updateTimetableSlot, deleteTimetableSlot,
    updateAttendanceStatus, markAllAttendancePresent, saveAttendanceDate,
    updateGradeScore, addExamSchedule, updateExamSchedule, deleteExamSchedule,
    addInvoice, updateInvoice, deleteInvoice, recordInvoicePayment, addManualJournalEntry,
    addStaffMember, updateStaffMember, deleteStaffMember, addLeaveRequest, updateLeaveStatus, deleteLeaveRequest, approvePayrollRun,
    addLibraryBook, updateLibraryBook, deleteLibraryBook, toggleBookBorrow,
    addTransportRoute, updateTransportRoute, deleteTransportRoute,
    addInventoryItem, updateInventoryItem, deleteInventoryItem,
    addPurchaseOrder, updatePurchaseOrder, approvePurchaseOrder, deletePurchaseOrder,
    addTicket, updateTicket, resolveTicket, deleteTicket,
    addAnnouncement, updateAnnouncement, deleteAnnouncement, addDocument, deleteDocument,
    toggleRolePermission,
  ]);

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpContextValue {
  const ctx = React.useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
