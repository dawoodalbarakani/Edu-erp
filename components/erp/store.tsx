'use client';

import * as React from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { toast } from 'sonner';
import { auth, db, googleProvider } from '@/lib/firebase';
import { OperationType, handleFirestoreError } from '@/lib/firestore-errors';
import {
  INITIAL_ACCOUNTS, INITIAL_ADMISSIONS, INITIAL_ANNOUNCEMENTS, INITIAL_ATTENDANCE, INITIAL_AUDIT,
  INITIAL_BRANCHES, INITIAL_CLASSES, INITIAL_DOCUMENTS, INITIAL_EXAM_SCHEDULE, INITIAL_GRADES,
  INITIAL_INVENTORY, INITIAL_INVOICES, INITIAL_JOURNAL, INITIAL_LEAVES, INITIAL_LIBRARY,
  INITIAL_ORGANIZATION, INITIAL_POS, INITIAL_ROLE_MATRIX, INITIAL_STAFF, INITIAL_STUDENTS,
  INITIAL_SUBJECTS, INITIAL_THEME_SETTINGS, INITIAL_TICKETS, INITIAL_TIMETABLE, INITIAL_TRANSPORT,
} from '@/lib/erp/seed-data';
import { calculateGradeTotal, computeInvoiceStatus, sanitizeCodeId } from '@/lib/erp/domain';
import { getDictionary } from '@/lib/erp/i18n';
import type {
  AccountItem, Admission, AdmissionStage, Announcement, AttendanceRecord, AttendanceStatus,
  AuditEntry, Branch, ClassSection, DocumentItem, ExamScheduleItem, GradeRecord, InventoryItem,
  Invoice, JournalEntry, Language, LeaveRequest, LibraryBook, MaintenanceTicket, NavSectionId,
  OrganizationProfile, PurchaseOrder, RolePermissionMatrixItem, StaffMember, Student, SubjectItem,
  SystemRole, ThemeSettings, TimetableSlot, TransportRoute,
} from '@/lib/erp/types';

const PREFS_STORAGE_KEY = 'manara_erp_prefs_v1';

interface NotificationItem {
  id: string;
  titleAr: string;
  titleEn: string;
  timeAr: string;
  timeEn: string;
  read: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  { id: 'ntf-1', titleAr: 'طلب قبول معتمد للطالب راكان الشمراني (الرياض)', titleEn: 'Admission approved for Rakan Al-Shamrani (Riyadh)', timeAr: 'منذ ١٥ دقيقة', timeEn: '15 min ago', read: false },
  { id: 'ntf-2', titleAr: 'فاتورة متأخرة السداد: INV-2026-884 (فرع جدة)', titleEn: 'Overdue invoice flagged: INV-2026-884 (Jeddah)', timeAr: 'منذ ساعتين', timeEn: '2 hours ago', read: false },
  { id: 'ntf-3', titleAr: 'طلب إجازة بانتظار الاعتماد — أ. أحمد البيشي', titleEn: 'Pending leave approval — Ahmad Al-Bishi', timeAr: 'اليوم', timeEn: 'Today', read: true },
];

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
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  user: User | null;
  authReady: boolean;
  cloudSynced: boolean;
  isSyncing: boolean;
  signInGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  syncSeedToCloud: () => Promise<void>;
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
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
  addStudent: (input: Omit<Student, 'id' | 'studentNo' | 'enrolledDate' | 'gpa' | 'attendanceRate'>) => Promise<void>;
  addAdmission: (input: Omit<Admission, 'id' | 'applicantNo' | 'submittedDate' | 'stage'>) => Promise<void>;
  advanceAdmissionStage: (id: string, nextStage: AdmissionStage) => Promise<void>;
  convertAdmissionToStudent: (id: string) => Promise<void>;
  addBranch: (input: Omit<Branch, 'id'>) => Promise<void>;
  updateAttendanceStatus: (studentId: string, status: AttendanceStatus, dateIso: string) => void;
  markAllAttendancePresent: (branchId: string, dateIso: string) => void;
  updateGradeScore: (gradeId: string, field: 'midterm' | 'coursework' | 'finalExam', value: number) => void;
  addInvoice: (input: { studentId: string; category: Invoice['category']; amount: number; discount: number; dueDate: string }) => Promise<void>;
  recordInvoicePayment: (invoiceId: string, amount: number) => Promise<void>;
  updateLeaveStatus: (leaveId: string, status: LeaveRequest['status']) => void;
  approvePayrollRun: () => void;
  toggleBookBorrow: (bookId: string, delta: number) => void;
  approvePurchaseOrder: (poId: string) => void;
  resolveTicket: (ticketId: string) => void;
  addAnnouncement: (input: Omit<Announcement, 'id' | 'publishedDate'>) => void;
  toggleRolePermission: (role: SystemRole, permissionKey: string) => void;
}

const ErpContext = React.createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>('ar');
  const [theme, setTheme] = React.useState<ThemeSettings>(INITIAL_THEME_SETTINGS);
  const [activeSection, setActiveSection] = React.useState<NavSectionId>('dashboard');
  const [selectedBranchId, setSelectedBranchId] = React.useState<string>('all');
  const [commandOpen, setCommandOpen] = React.useState<boolean>(false);
  const [user, setUser] = React.useState<User | null>(null);
  const [authReady, setAuthReady] = React.useState<boolean>(false);
  const [cloudSynced, setCloudSynced] = React.useState<boolean>(false);
  const [isSyncing, setIsSyncing] = React.useState<boolean>(false);

  const [organization, setOrganization] = React.useState<OrganizationProfile>(INITIAL_ORGANIZATION);
  const [branches, setBranches] = React.useState<Branch[]>(INITIAL_BRANCHES);
  const [students, setStudents] = React.useState<Student[]>(INITIAL_STUDENTS);
  const [admissions, setAdmissions] = React.useState<Admission[]>(INITIAL_ADMISSIONS);
  const [classes] = React.useState<ClassSection[]>(INITIAL_CLASSES);
  const [subjects] = React.useState<SubjectItem[]>(INITIAL_SUBJECTS);
  const [timetable] = React.useState<TimetableSlot[]>(INITIAL_TIMETABLE);
  const [attendance, setAttendance] = React.useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [grades, setGrades] = React.useState<GradeRecord[]>(INITIAL_GRADES);
  const [examSchedule] = React.useState<ExamScheduleItem[]>(INITIAL_EXAM_SCHEDULE);
  const [invoices, setInvoices] = React.useState<Invoice[]>(INITIAL_INVOICES);
  const [accounts] = React.useState<AccountItem[]>(INITIAL_ACCOUNTS);
  const [journal, setJournal] = React.useState<JournalEntry[]>(INITIAL_JOURNAL);
  const [staff] = React.useState<StaffMember[]>(INITIAL_STAFF);
  const [leaves, setLeaves] = React.useState<LeaveRequest[]>(INITIAL_LEAVES);
  const [library, setLibrary] = React.useState<LibraryBook[]>(INITIAL_LIBRARY);
  const [transport] = React.useState<TransportRoute[]>(INITIAL_TRANSPORT);
  const [inventory] = React.useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [purchaseOrders, setPurchaseOrders] = React.useState<PurchaseOrder[]>(INITIAL_POS);
  const [tickets, setTickets] = React.useState<MaintenanceTicket[]>(INITIAL_TICKETS);
  const [announcements, setAnnouncements] = React.useState<Announcement[]>(INITIAL_ANNOUNCEMENTS);
  const [documents] = React.useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [auditLogs, setAuditLogs] = React.useState<AuditEntry[]>(INITIAL_AUDIT);
  const [roleMatrix, setRoleMatrix] = React.useState<RolePermissionMatrixItem[]>(INITIAL_ROLE_MATRIX);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { language?: Language; theme?: Partial<ThemeSettings> };
        if (parsed.language === 'ar' || parsed.language === 'en') setLanguageState(parsed.language);
        if (parsed.theme) setTheme((prev) => ({ ...prev, ...parsed.theme }));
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
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ language, theme }));
    } catch {
      // ignore quota error
    }
  }, [language, theme]);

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

  const appendAudit = React.useCallback(
    async (action: string, moduleName: string, entityId: string, branchId: string, summary: string, summaryAr?: string) => {
      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      const id = `aud-${Date.now()}`;
      setAuditLogs((prev) => [{
        id, timestamp: stamp,
        actorName: user?.displayName || (language === 'ar' ? 'المدير التنفيذي' : 'Executive Admin'),
        action, module: moduleName, entityId, branchId, summary, summaryAr: summaryAr ?? summary,
      }, ...prev].slice(0, 60));
      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'auditLogs', id), {
            actorId: user.uid,
            actorName: (user.displayName || user.email || 'Admin').slice(0, 120),
            action: action.slice(0, 120),
            module: moduleName.slice(0, 60),
            entityId: entityId.slice(0, 128),
            summary: summary.slice(0, 300),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('Audit log cloud write skipped:', err);
        }
      }
    },
    [language, user]
  );

  const loadCloudData = React.useCallback(async (signedInUser: User) => {
    if (!signedInUser.emailVerified) return;
    setIsSyncing(true);
    try {
      const [branchSnap, studentSnap, admSnap, invSnap, jeSnap] = await Promise.all([
        getDocs(query(collection(db, 'branches'), where('ownerId', '==', signedInUser.uid), limit(50))),
        getDocs(query(collection(db, 'students'), where('ownerId', '==', signedInUser.uid), limit(50))),
        getDocs(query(collection(db, 'admissions'), where('ownerId', '==', signedInUser.uid), limit(50))),
        getDocs(query(collection(db, 'invoices'), where('ownerId', '==', signedInUser.uid), limit(50))),
        getDocs(query(collection(db, 'journalEntries'), where('ownerId', '==', signedInUser.uid), limit(50))),
      ]);
      if (!branchSnap.empty) {
        setBranches((prev) => {
          const map = new Map(prev.map((b) => [b.id, b]));
          for (const d of branchSnap.docs) {
            const data = d.data();
            const ex = map.get(d.id);
            map.set(d.id, {
              id: d.id, code: String(data.code || 'BR'), nameEn: String(data.nameEn || ''), nameAr: String(data.nameAr || ''),
              cityEn: String(data.city || ''), cityAr: String(data.city || ''),
              principalEn: ex?.principalEn || 'Branch Principal', principalAr: ex?.principalAr || 'مدير الفرع',
              capacity: Number(data.capacity || 500), currency: String(data.currency || 'SAR'),
              defaultLanguage: data.defaultLanguage === 'en' ? 'en' : 'ar',
              status: data.status === 'inactive' ? 'inactive' : 'active',
              phone: ex?.phone || '+966 11 490 2200', stagesEn: ex?.stagesEn || 'KG – Grade 12', stagesAr: ex?.stagesAr || 'رياض الأطفال – الصف ١٢',
            });
          }
          return Array.from(map.values());
        });
        setCloudSynced(true);
      }
      if (!studentSnap.empty) {
        setStudents((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          for (const d of studentSnap.docs) {
            const data = d.data();
            const ex = map.get(d.id);
            map.set(d.id, {
              id: d.id, studentNo: String(data.studentNo || d.id), nameEn: String(data.nameEn || ''), nameAr: String(data.nameAr || ''),
              branchId: String(data.branchId || 'br-riyadh'), gradeLevel: String(data.gradeLevel || 'Grade 10'), section: String(data.section || '10-A'),
              guardianNameEn: String(data.guardianName || ex?.guardianNameEn || ''), guardianNameAr: String(data.guardianName || ex?.guardianNameAr || ''),
              guardianPhone: ex?.guardianPhone || '+966 50 000 0000', guardianEmail: ex?.guardianEmail || 'guardian@manara.edu.sa',
              gender: ex?.gender || 'male', dob: ex?.dob || '2011-01-01', enrolledDate: ex?.enrolledDate || new Date().toISOString().slice(0, 10),
              status: (['active', 'inactive', 'graduated', 'transferred'].includes(data.status) ? data.status : 'active') as Student['status'],
              gpa: Number(data.gpa ?? ex?.gpa ?? 3.5), attendanceRate: Number(data.attendanceRate ?? ex?.attendanceRate ?? 96),
            });
          }
          return Array.from(map.values());
        });
        setCloudSynced(true);
      }
      if (!admSnap.empty) {
        setAdmissions((prev) => {
          const map = new Map(prev.map((a) => [a.id, a]));
          for (const d of admSnap.docs) {
            const data = d.data();
            const ex = map.get(d.id);
            map.set(d.id, {
              id: d.id, applicantNo: String(data.applicantNo || d.id), nameEn: String(data.nameEn || ''), nameAr: String(data.nameAr || ''),
              branchId: String(data.branchId || 'br-riyadh'), targetGrade: String(data.targetGrade || 'Grade 10'),
              guardianNameEn: String(data.guardianName || ex?.guardianNameEn || ''), guardianNameAr: String(data.guardianName || ex?.guardianNameAr || ''),
              guardianPhone: ex?.guardianPhone || '+966 50 000 0000', submittedDate: ex?.submittedDate || new Date().toISOString().slice(0, 10),
              assessmentScore: ex?.assessmentScore ?? null,
              stage: (['inquiry', 'assessment', 'interview', 'approved', 'enrolled', 'rejected'].includes(data.stage) ? data.stage : 'inquiry') as AdmissionStage,
              notes: ex?.notes || '',
            });
          }
          return Array.from(map.values());
        });
      }
      if (!invSnap.empty) {
        setInvoices((prev) => {
          const map = new Map(prev.map((i) => [i.id, i]));
          for (const d of invSnap.docs) {
            const data = d.data();
            const ex = map.get(d.id);
            map.set(d.id, {
              id: d.id, invoiceNo: String(data.invoiceNo || d.id), studentId: String(data.studentId || ''),
              studentNameEn: String(data.studentNameEn || ''), studentNameAr: String(data.studentNameAr || ''),
              branchId: String(data.branchId || 'br-riyadh'),
              category: (['tuition', 'transport', 'books', 'activity', 'registration'].includes(data.category) ? data.category : 'tuition') as Invoice['category'],
              amount: Number(data.amount || 0), discount: ex?.discount ?? 0, paidAmount: Number(data.paidAmount || 0),
              dueDate: String(data.dueDate || '2026-12-30'),
              status: (['unpaid', 'partial', 'paid', 'overdue'].includes(data.status) ? data.status : 'unpaid') as Invoice['status'],
              term: ex?.term || 'Term 2',
            });
          }
          return Array.from(map.values());
        });
      }
      if (!jeSnap.empty) {
        setJournal((prev) => {
          const map = new Map(prev.map((j) => [j.id, j]));
          for (const d of jeSnap.docs) {
            const data = d.data();
            map.set(d.id, {
              id: d.id, entryNo: String(data.entryNo || d.id), branchId: String(data.branchId || 'br-riyadh'),
              reference: String(data.reference || ''), descriptionEn: String(data.descriptionEn || ''),
              descriptionAr: String(data.descriptionAr || ''), debitAccount: String(data.debitAccount || ''),
              creditAccount: String(data.creditAccount || ''), amount: Number(data.amount || 0), entryDate: String(data.entryDate || ''),
            });
          }
          return Array.from(map.values());
        });
      }
    } catch (err) {
      console.error('Cloud load note:', err);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
      if (current) void loadCloudData(current);
      else setCloudSynced(false);
    });
    return () => unsubscribe();
  }, [loadCloudData]);

  const setLanguage = React.useCallback((lang: Language) => setLanguageState(lang), []);

  const updateTheme = React.useCallback((patch: Partial<ThemeSettings>) => {
    setTheme((prev) => ({ ...prev, ...patch }));
    if (patch.orgNameEn || patch.orgNameAr) {
      setOrganization((prev) => ({ ...prev, nameEn: patch.orgNameEn ?? prev.nameEn, nameAr: patch.orgNameAr ?? prev.nameAr }));
    }
  }, []);

  const signInGoogle = React.useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified) {
        const userRef = doc(db, 'users', cred.user.uid);
        const isBootstrap = cred.user.email === 'momkeninc@gmail.com';
        try {
          await setDoc(userRef, {
            uid: cred.user.uid, displayName: (cred.user.displayName || cred.user.email || 'User').slice(0, 120),
            email: (cred.user.email || '').slice(0, 180), role: isBootstrap ? 'super_admin' : 'parent',
            preferredLanguage: language, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          });
        } catch {
          await updateDoc(userRef, {
            displayName: (cred.user.displayName || cred.user.email || 'User').slice(0, 120),
            preferredLanguage: language, updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      }
      toast.success(language === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully');
    } catch (err) {
      console.error('Sign-in failed:', err);
      toast.error(language === 'ar' ? 'تعذر تسجيل الدخول، يرجى المحاولة مجدداً' : 'Sign-in cancelled or failed');
    }
  }, [language]);

  const signOutGoogle = React.useCallback(async () => {
    await signOut(auth);
    setCloudSynced(false);
    toast.success(language === 'ar' ? 'تم تسجيل الخروج' : 'Signed out');
  }, [language]);

  const syncSeedToCloud = React.useCallback(async () => {
    if (!user || !user.emailVerified) {
      toast.error(language === 'ar' ? 'يرجى تسجيل الدخول بحساب Google موثق أولاً' : 'Please sign in with a verified Google account first');
      return;
    }
    setIsSyncing(true);
    try {
      await setDoc(doc(db, 'organizations', organization.id), {
        nameEn: organization.nameEn, nameAr: organization.nameAr, code: sanitizeCodeId(organization.code) || 'MANARA-EDU',
        defaultLanguage: organization.defaultLanguage, defaultTheme: theme.preset, currency: organization.currency,
        ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      for (const b of branches) {
        await setDoc(doc(db, 'branches', b.id), {
          nameEn: b.nameEn, nameAr: b.nameAr, code: sanitizeCodeId(b.code) || 'BR', city: b.cityEn,
          capacity: b.capacity, currency: b.currency, defaultLanguage: b.defaultLanguage, status: b.status,
          ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      for (const s of students) {
        await setDoc(doc(db, 'students', s.id), {
          studentNo: sanitizeCodeId(s.studentNo) || s.id, nameEn: s.nameEn, nameAr: s.nameAr, branchId: s.branchId,
          gradeLevel: s.gradeLevel, section: s.section, guardianName: s.guardianNameEn, status: s.status,
          gpa: s.gpa, attendanceRate: s.attendanceRate, ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      for (const a of admissions) {
        await setDoc(doc(db, 'admissions', a.id), {
          applicantNo: sanitizeCodeId(a.applicantNo) || a.id, nameEn: a.nameEn, nameAr: a.nameAr, branchId: a.branchId,
          targetGrade: a.targetGrade, guardianName: a.guardianNameEn, stage: a.stage,
          ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      for (const inv of invoices) {
        await setDoc(doc(db, 'invoices', inv.id), {
          invoiceNo: sanitizeCodeId(inv.invoiceNo) || inv.id, studentId: inv.studentId, studentNameEn: inv.studentNameEn,
          studentNameAr: inv.studentNameAr, branchId: inv.branchId, category: inv.category, amount: inv.amount,
          paidAmount: Math.min(inv.paidAmount, inv.amount), dueDate: inv.dueDate, status: inv.status,
          ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      }
      setCloudSynced(true);
      await appendAudit('SYNC_CLOUD', 'System', organization.id, 'all',
        `Synchronized ${branches.length} branches, ${students.length} students, and ${invoices.length} invoices.`,
        `تمت مزامنة ${branches.length} فروع و${students.length} طلاب و${invoices.length} فواتير مع السحابة.`
      );
      toast.success(language === 'ar' ? 'تمت مزامنة بيانات المؤسسة مع السحابة بنجاح' : 'Organization data synced to Firestore');
    } catch (err) {
      toast.error(language === 'ar' ? 'حدث خطأ أثناء المزامنة مع السحابة' : 'Cloud sync encountered a permissions error');
      handleFirestoreError(err, OperationType.WRITE, 'organizations/sync');
    } finally {
      setIsSyncing(false);
    }
  }, [admissions, appendAudit, branches, invoices, language, organization, students, theme.preset, user]);

  const markAllNotificationsRead = React.useCallback(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))), []);

  const addStudent = React.useCallback(async (input: Omit<Student, 'id' | 'studentNo' | 'enrolledDate' | 'gpa' | 'attendanceRate'>) => {
    const id = `stu-${Date.now()}`;
    const studentNo = `MNR-26-${1001 + students.length}`;
    const newStudent: Student = { ...input, id, studentNo, enrolledDate: new Date().toISOString().slice(0, 10), gpa: 3.5, attendanceRate: 100 };
    setStudents((prev) => [newStudent, ...prev]);
    if (user && user.emailVerified) {
      await setDoc(doc(db, 'students', id), {
        studentNo, nameEn: newStudent.nameEn, nameAr: newStudent.nameAr, branchId: newStudent.branchId,
        gradeLevel: newStudent.gradeLevel, section: newStudent.section, guardianName: newStudent.guardianNameEn,
        status: newStudent.status, gpa: newStudent.gpa, attendanceRate: newStudent.attendanceRate,
        ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      }).catch((err) => console.error('Student cloud save skipped:', err));
    }
    await appendAudit('CREATE_STUDENT', 'Students', studentNo, newStudent.branchId, `Enrolled ${newStudent.nameEn} (${studentNo}).`, `تسجيل الطالب ${newStudent.nameAr} (${studentNo}).`);
    toast.success(language === 'ar' ? 'تم تسجيل الطالب بنجاح' : 'Student enrolled successfully');
  }, [appendAudit, language, students.length, user]);

  const addAdmission = React.useCallback(async (input: Omit<Admission, 'id' | 'applicantNo' | 'submittedDate' | 'stage'>) => {
    const id = `adm-${Date.now()}`;
    const applicantNo = `ADM-27-${String(45 + admissions.length).padStart(3, '0')}`;
    const record: Admission = { ...input, id, applicantNo, submittedDate: new Date().toISOString().slice(0, 10), stage: 'inquiry' };
    setAdmissions((prev) => [record, ...prev]);
    if (user && user.emailVerified) {
      await setDoc(doc(db, 'admissions', id), {
        applicantNo, nameEn: record.nameEn, nameAr: record.nameAr, branchId: record.branchId,
        targetGrade: record.targetGrade, guardianName: record.guardianNameEn, stage: record.stage,
        ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      }).catch((err) => console.error('Admission save skipped:', err));
    }
    await appendAudit('CREATE_ADMISSION', 'Admissions', applicantNo, record.branchId, `Created admission for ${record.nameEn}.`, `إنشاء طلب قبول جديد للمتقدم ${record.nameAr}.`);
    toast.success(language === 'ar' ? 'تم إنشاء طلب القبول' : 'Application submitted');
  }, [admissions.length, appendAudit, language, user]);

  const advanceAdmissionStage = React.useCallback(async (id: string, nextStage: AdmissionStage) => {
    const target = admissions.find((a) => a.id === id);
    if (!target) return;
    setAdmissions((prev) => prev.map((a) => (a.id === id ? { ...a, stage: nextStage } : a)));
    if (user && user.emailVerified) {
      await updateDoc(doc(db, 'admissions', id), { stage: nextStage, updatedAt: serverTimestamp() }).catch(() => undefined);
    }
    await appendAudit('ADVANCE_ADMISSION', 'Admissions', target.applicantNo, target.branchId, `Moved ${target.nameEn} to ${nextStage}.`, `ترقية حالة طلب ${target.nameAr} إلى ${nextStage}.`);
    toast.success(language === 'ar' ? 'تم تحديث مرحلة القبول' : 'Application stage updated');
  }, [admissions, appendAudit, language, user]);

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

  const addBranch = React.useCallback(async (input: Omit<Branch, 'id'>) => {
    const id = `br-${sanitizeCodeId(input.code).toLowerCase() || Date.now()}`;
    const record: Branch = { ...input, id };
    setBranches((prev) => [...prev, record]);
    if (user && user.emailVerified) {
      await setDoc(doc(db, 'branches', id), {
        nameEn: record.nameEn, nameAr: record.nameAr, code: sanitizeCodeId(record.code) || 'BR', city: record.cityEn,
        capacity: record.capacity, currency: record.currency, defaultLanguage: record.defaultLanguage, status: record.status,
        ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    await appendAudit('CREATE_BRANCH', 'Organization', record.code, record.id, `Added branch ${record.nameEn}.`, `إضافة فرع جديد: ${record.nameAr}.`);
    toast.success(language === 'ar' ? 'تمت إضافة الفرع بنجاح' : 'Branch added successfully');
  }, [appendAudit, language, user]);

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

  const updateGradeScore = React.useCallback((gradeId: string, field: 'midterm' | 'coursework' | 'finalExam', value: number) => {
    const maxByField = field === 'midterm' ? 30 : field === 'coursework' ? 20 : 50;
    const clamped = Math.max(0, Math.min(maxByField, Number.isFinite(value) ? value : 0));
    setGrades((prev) => prev.map((g) => {
      if (g.id !== gradeId) return g;
      const updated = { ...g, [field]: clamped };
      void calculateGradeTotal(updated);
      return updated;
    }));
  }, []);

  const addInvoice = React.useCallback(async (input: { studentId: string; category: Invoice['category']; amount: number; discount: number; dueDate: string }) => {
    const student = students.find((s) => s.id === input.studentId);
    if (!student) return;
    const id = `inv-${Date.now()}`;
    const invoiceNo = `INV-2026-${888 + invoices.length}`;
    const todayIso = new Date().toISOString().slice(0, 10);
    const status = computeInvoiceStatus(input.amount, input.discount, 0, input.dueDate, todayIso);
    const record: Invoice = { id, invoiceNo, studentId: student.id, studentNameEn: student.nameEn, studentNameAr: student.nameAr, branchId: student.branchId, category: input.category, amount: input.amount, discount: input.discount, paidAmount: 0, dueDate: input.dueDate, status, term: 'Term 2' };
    setInvoices((prev) => [record, ...prev]);
    if (user && user.emailVerified) {
      await setDoc(doc(db, 'invoices', id), {
        invoiceNo, studentId: record.studentId, studentNameEn: record.studentNameEn, studentNameAr: record.studentNameAr,
        branchId: record.branchId, category: record.category, amount: record.amount, paidAmount: 0, dueDate: record.dueDate, status: record.status,
        ownerId: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    await appendAudit('CREATE_INVOICE', 'Finance', invoiceNo, record.branchId, `Issued ${invoiceNo} (${record.amount} SAR).`, `إصدار فاتورة ${invoiceNo} بمبلغ ${record.amount} ر.س.`);
    toast.success(language === 'ar' ? 'تم إصدار الفاتورة بنجاح' : 'Invoice issued');
  }, [appendAudit, invoices.length, language, students, user]);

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
    if (user && user.emailVerified) {
      await updateDoc(doc(db, 'invoices', invoiceId), { paidAmount: Math.min(newPaid, inv.amount), status: nextStatus, updatedAt: serverTimestamp() }).catch(() => undefined);
      await setDoc(doc(db, 'journalEntries', jeId), {
        entryNo, branchId: entry.branchId, reference: entry.reference, descriptionEn: entry.descriptionEn,
        descriptionAr: entry.descriptionAr, debitAccount: entry.debitAccount, creditAccount: entry.creditAccount,
        amount: entry.amount, entryDate: entry.entryDate, ownerId: user.uid, createdAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    await appendAudit('POST_PAYMENT', 'Finance', inv.invoiceNo, inv.branchId, `Recorded ${applied} SAR payment on ${inv.invoiceNo}.`, `تسجيل دفعة بقيمة ${applied} ر.س على الفاتورة ${inv.invoiceNo}.`);
    toast.success(language === 'ar' ? 'تم تسجيل الدفعة وترحيل القيد' : 'Payment posted to ledger');
  }, [appendAudit, invoices, journal.length, language, user]);

  const updateLeaveStatus = React.useCallback((leaveId: string, status: LeaveRequest['status']) => {
    const target = leaves.find((l) => l.id === leaveId);
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
    if (target) {
      void appendAudit(status === 'approved' ? 'APPROVE_LEAVE' : 'REJECT_LEAVE', 'HR', target.id, target.branchId,
        `${status === 'approved' ? 'Approved' : 'Rejected'} leave for ${target.staffNameEn}.`,
        `${status === 'approved' ? 'اعتماد' : 'رفض'} طلب إجازة للموظف ${target.staffNameAr}.`
      );
    }
    toast.success(language === 'ar' ? 'تم تحديث حالة طلب الإجازة' : 'Leave request updated');
  }, [appendAudit, language, leaves]);

  const approvePayrollRun = React.useCallback(() => {
    void appendAudit('APPROVE_PAYROLL', 'HR', 'PAY-2026-12', 'all', `Approved monthly payroll run.`, `اعتماد مسير رواتب الشهر الحالي.`);
    toast.success(language === 'ar' ? 'تم اعتماد مسير الرواتب وترحيل القيد' : 'Payroll run approved');
  }, [appendAudit, language]);

  const toggleBookBorrow = React.useCallback((bookId: string, delta: number) => {
    setLibrary((prev) => prev.map((b) => (b.id === bookId ? { ...b, copiesAvailable: Math.max(0, Math.min(b.copiesTotal, b.copiesAvailable + delta)) } : b)));
    toast.success(language === 'ar' ? 'تم تحديث رصيد النسخ بالمكتبة' : 'Library copy count updated');
  }, [language]);

  const approvePurchaseOrder = React.useCallback((poId: string) => {
    const target = purchaseOrders.find((p) => p.id === poId);
    setPurchaseOrders((prev) => prev.map((p) => (p.id === poId ? { ...p, status: 'approved' } : p)));
    if (target) void appendAudit('APPROVE_PO', 'Procurement', target.poNo, target.branchId, `Approved ${target.poNo}.`, `اعتماد أمر الشراء ${target.poNo}.`);
    toast.success(language === 'ar' ? 'تم اعتماد أمر الشراء' : 'Purchase order approved');
  }, [appendAudit, language, purchaseOrders]);

  const resolveTicket = React.useCallback((ticketId: string) => {
    setTickets((prev) => prev.map((tk) => (tk.id === ticketId ? { ...tk, status: 'resolved' } : tk)));
    toast.success(language === 'ar' ? 'تم إغلاق بلاغ الصيانة' : 'Maintenance ticket resolved');
  }, [language]);

  const addAnnouncement = React.useCallback((input: Omit<Announcement, 'id' | 'publishedDate'>) => {
    const record: Announcement = { ...input, id: `ann-${Date.now()}`, publishedDate: new Date().toISOString().slice(0, 10) };
    setAnnouncements((prev) => [record, ...prev]);
    void appendAudit('PUBLISH_NOTICE', 'Communication', record.id, record.branchId, `Published notice: ${record.titleEn}`, `نشر تعميم: ${record.titleAr}`);
    toast.success(language === 'ar' ? 'تم نشر التعميم بنجاح' : 'Announcement published');
  }, [appendAudit, language]);

  const toggleRolePermission = React.useCallback((role: SystemRole, permissionKey: string) => {
    setRoleMatrix((prev) => prev.map((item) => item.role === role ? { ...item, permissions: { ...item.permissions, [permissionKey]: !item.permissions[permissionKey] } } : item));
  }, []);

  const t = React.useMemo(() => getDictionary(language), [language]);

  const value = React.useMemo<ErpContextValue>(() => ({
    language, setLanguage, t, theme, updateTheme, activeSection, setActiveSection, selectedBranchId, setSelectedBranchId,
    commandOpen, setCommandOpen, user, authReady, cloudSynced, isSyncing, signInGoogle, signOutGoogle, syncSeedToCloud,
    organization, branches, students, admissions, classes, subjects, timetable, attendance, grades, examSchedule,
    invoices, accounts, journal, staff, leaves, library, transport, inventory, purchaseOrders, tickets, announcements,
    documents, auditLogs, roleMatrix, notifications, markAllNotificationsRead, addStudent, addAdmission,
    advanceAdmissionStage, convertAdmissionToStudent, addBranch, updateAttendanceStatus, markAllAttendancePresent,
    updateGradeScore, addInvoice, recordInvoicePayment, updateLeaveStatus, approvePayrollRun, toggleBookBorrow,
    approvePurchaseOrder, resolveTicket, addAnnouncement, toggleRolePermission,
  }), [
    language, setLanguage, t, theme, updateTheme, activeSection, selectedBranchId, commandOpen, user, authReady, cloudSynced, isSyncing,
    signInGoogle, signOutGoogle, syncSeedToCloud, organization, branches, students, admissions, classes, subjects, timetable,
    attendance, grades, examSchedule, invoices, accounts, journal, staff, leaves, library, transport, inventory, purchaseOrders,
    tickets, announcements, documents, auditLogs, roleMatrix, notifications, markAllNotificationsRead, addStudent, addAdmission,
    advanceAdmissionStage, convertAdmissionToStudent, addBranch, updateAttendanceStatus, markAllAttendancePresent,
    updateGradeScore, addInvoice, recordInvoicePayment, updateLeaveStatus, approvePayrollRun, toggleBookBorrow,
    approvePurchaseOrder, resolveTicket, addAnnouncement, toggleRolePermission,
  ]);

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpContextValue {
  const ctx = React.useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
