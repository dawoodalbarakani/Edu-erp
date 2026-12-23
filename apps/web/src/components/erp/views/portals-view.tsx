'use client';

import * as React from 'react';
import {
  Banknote,
  BookCheck,
  BookOpen,
  Bus,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Plus,
  Receipt,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  buildPortalInvoicesCsv,
  buildPortalTranscriptCsv,
  computeStudentPortalSummary,
  createInitialPortalState,
  type ExpansionTrip,
  type PortalExcuseRequest,
  type PortalExcuseType,
  type PortalWorkspaceState,
} from '@manara/domain';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  KpiTile,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import {
  calculateGradeTotal,
  calculateInvoiceBalance,
  calculateLetterGrade,
  calculateWeightedGpa,
  filterByBranch,
  formatCurrency,
  formatNumber,
  normalizePhoneDigits,
} from '@/lib/erp/domain';
import type { Announcement, AttendanceStatus, Invoice, LeaveRequest, PaymentReceipt } from '@/lib/erp/types';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import { useAuth } from '@/modules/auth/auth-provider';
import {
  PORTAL_WORKSPACE_STORAGE_KEY,
  expansionApiSync,
  readExpansionTripsFromSandbox,
  recordPortalSideEffectsInSandbox,
} from '@/modules/expansion/expansion-api-sync';
import { toast } from 'sonner';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import {
  PortalAnnouncementsCard,
  PortalExcusesCard,
  PortalLiveBusCard,
} from './portal-live-panels';

function loadInitialPortalState(): PortalWorkspaceState {
  const fallback = createInitialPortalState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PORTAL_WORKSPACE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PortalWorkspaceState>;
    if (!parsed || !Array.isArray(parsed.excuses) || !Array.isArray(parsed.homework)) {
      return fallback;
    }
    return {
      excuses: parsed.excuses,
      homework: parsed.homework,
      acknowledgedAnnouncementIds:
        parsed.acknowledgedAnnouncementIds && typeof parsed.acknowledgedAnnouncementIds === 'object'
          ? parsed.acknowledgedAnnouncementIds
          : fallback.acknowledgedAnnouncementIds,
    };
  } catch {
    return fallback;
  }
}

export function PortalsView() {
  const {
    language,
    t,
    organization,
    branches,
    staff,
    guardians,
    students,
    admissions,
    classes,
    timetable,
    attendance,
    grades,
    examSchedule,
    invoices,
    paymentReceipts,
    leaves,
    announcements,
    selectedBranchId,
    activeRole,
    updateAttendanceStatus,
    saveAttendanceDate,
    updateGradeScore,
    addLeaveRequest,
    recordInvoicePayment,
  } = useErp();

  const { isAuthenticated } = useAuth();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const defaultTab = activeRole === 'parent' ? 'parent' : activeRole === 'student' ? 'student' : 'teacher';
  const [portalTab, setPortalTab] = React.useState<string>(defaultTab);
  const canReviewExcuses = activeRole !== 'parent' && activeRole !== 'student';

  // Portal workflow & transport live state (API-synced with sandbox fallback)
  const [portalState, setPortalState] = React.useState<PortalWorkspaceState>(() => loadInitialPortalState());
  const [liveTrips, setLiveTrips] = React.useState<ExpansionTrip[]>(() => readExpansionTripsFromSandbox());

  React.useEffect(() => {
    try {
      window.localStorage.setItem(PORTAL_WORKSPACE_STORAGE_KEY, JSON.stringify(portalState));
    } catch {
      // ignore storage quota errors
    }
  }, [portalState]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    void expansionApiSync.fetchPortalWorkspace().then((res) => {
      if (cancelled || !res.ok || !res.data) return;
      setPortalState(res.data);
    });
    void expansionApiSync.fetchTrips().then((res) => {
      if (cancelled || !res.ok || !Array.isArray(res.data) || res.data.length === 0) return;
      setLiveTrips(
        res.data.map((row) => ({
          id: row.id,
          routeCode: row.routeCode,
          routeNameEn: row.routeNameEn,
          routeNameAr: row.routeNameAr,
          vehiclePlate: row.vehiclePlate,
          driverNameEn: row.driverNameEn,
          driverNameAr: row.driverNameAr,
          branchId: row.branchId,
          direction: row.direction,
          serviceDate: row.serviceDate,
          status: row.status,
          currentStopSeq: row.currentStopSeq,
          currentLat: row.currentLat,
          currentLng: row.currentLng,
          speedKph: row.speedKph,
          startedAt: row.startedAt,
          endedAt: row.endedAt,
          stops: row.stops,
          boarding: (row.boardings ?? []).map((b) => ({
            studentId: b.studentId,
            studentNameEn: b.studentNameEn,
            studentNameAr: b.studentNameAr,
            stopSeq: b.stopSeq,
            status: b.status,
            updatedAt: b.updatedAt ?? null,
          })),
          lastUpdatedAt: row.updatedAt || new Date().toISOString(),
        }))
      );
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Scoped entities
  const scopedStaff = React.useMemo(() => filterByBranch(staff, selectedBranchId), [selectedBranchId, staff]);
  const scopedStudents = React.useMemo(
    () => filterByBranch(students, selectedBranchId).filter((s) => s.status === 'active'),
    [selectedBranchId, students]
  );

  // Selected IDs with safe fallback derivations
  const [selectedTeacherId, setSelectedTeacherId] = React.useState<string>('stf-1');
  const activeTeacher = scopedStaff.find((m) => m.id === selectedTeacherId) || scopedStaff[0] || staff[0];

  const [selectedGuardianId, setSelectedGuardianId] = React.useState<string>('grd-001');
  const activeGuardian = guardians.find((g) => g.id === selectedGuardianId) || guardians[0];

  const [selectedChildId, setSelectedChildId] = React.useState<string>('');

  const [selectedStudentId, setSelectedStudentId] = React.useState<string>('stu-001');
  const activeStudent = scopedStudents.find((s) => s.id === selectedStudentId) || scopedStudents[0] || students[0];

  // Teacher interactive state
  const [teacherAttDate, setTeacherAttDate] = React.useState<string>('2026-12-18');
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const [leaveForm, setLeaveForm] = React.useState({
    type: 'annual' as LeaveRequest['type'],
    startDate: '2027-01-05',
    endDate: '2027-01-07',
    days: '3',
    reason: '',
  });

  // Parent payment modal state
  const [payInv, setPayInv] = React.useState<Invoice | null>(null);
  const [payAmt, setPayAmt] = React.useState('');
  const [payMethod, setPayMethod] = React.useState<PaymentReceipt['method']>('mada');

  // Excuse submission modal state (shared by Parent & Student portals)
  const [excuseOpen, setExcuseOpen] = React.useState(false);
  const [excuseForm, setExcuseForm] = React.useState<{
    studentId: string;
    type: PortalExcuseType;
    targetDate: string;
    pickupTime: string;
    reason: string;
  }>({
    studentId: 'stu-001',
    type: 'early_pickup',
    targetDate: '2026-12-23',
    pickupTime: '12:30',
    reason: '',
  });

  const branchName = React.useCallback(
    (branchId: string) => {
      const b = branches.find((item) => item.id === branchId);
      return b ? (isAr ? b.nameAr : b.nameEn) : branchId;
    },
    [branches, isAr]
  );

  // --- Teacher Computed Data ---
  const teacherSlots = React.useMemo(() => {
    if (!activeTeacher) return [];
    const nameEn = activeTeacher.nameEn.trim().toLowerCase();
    const nameAr = activeTeacher.nameAr.trim();
    const matched = timetable.filter(
      (slot) => slot.teacherEn.trim().toLowerCase() === nameEn || slot.teacherAr.trim() === nameAr
    );
    return matched.length > 0
      ? matched
      : timetable.filter((slot) => slot.branchId === activeTeacher.branchId);
  }, [activeTeacher, timetable]);

  const teacherSections = React.useMemo(() => {
    if (!activeTeacher) return [];
    const secSet = new Set(teacherSlots.map((s) => s.classLabel));
    const matchedClasses = classes.filter(
      (c) =>
        c.branchId === activeTeacher.branchId &&
        (secSet.has(c.section) || c.homeroomTeacherEn.trim().toLowerCase() === activeTeacher.nameEn.trim().toLowerCase())
    );
    return matchedClasses.length > 0
      ? matchedClasses
      : classes.filter((c) => c.branchId === activeTeacher.branchId);
  }, [activeTeacher, classes, teacherSlots]);

  const teacherStudents = React.useMemo(() => {
    if (!activeTeacher) return [];
    const secLabels = new Set(teacherSections.map((c) => c.section));
    const inSections = students.filter(
      (s) => s.status === 'active' && s.branchId === activeTeacher.branchId && secLabels.has(s.section)
    );
    return inSections.length > 0
      ? inSections
      : students.filter((s) => s.status === 'active' && s.branchId === activeTeacher.branchId);
  }, [activeTeacher, students, teacherSections]);

  const teacherGradeRows = React.useMemo(() => {
    const ids = new Set(teacherStudents.map((s) => s.id));
    return grades.filter((g) => ids.has(g.studentId));
  }, [grades, teacherStudents]);

  const teacherLeaves = React.useMemo(
    () => (activeTeacher ? leaves.filter((l) => l.staffId === activeTeacher.id) : []),
    [activeTeacher, leaves]
  );

  // --- Parent Computed Data ---
  const parentChildren = React.useMemo(() => {
    if (!activeGuardian) return [];
    const phoneKey = normalizePhoneDigits(activeGuardian.phone);
    const linked = students.filter(
      (s) =>
        (s.linkedGuardians ?? []).some((lg) => lg.guardianId === activeGuardian.id) ||
        (phoneKey.length >= 7 && normalizePhoneDigits(s.guardianPhone) === phoneKey)
    );
    return linked.length > 0 ? linked : students.slice(0, 1);
  }, [activeGuardian, students]);

  const activeChild = parentChildren.find((c) => c.id === selectedChildId) || parentChildren[0];
  const parentAdmissions = React.useMemo(() => {
    if (!activeGuardian) return [];
    const phoneKey = normalizePhoneDigits(activeGuardian.phone);
    return admissions.filter(
      (a) =>
        (a.linkedGuardians ?? []).some((lg) => lg.guardianId === activeGuardian.id) ||
        (phoneKey.length >= 7 && normalizePhoneDigits(a.guardianPhone) === phoneKey)
    );
  }, [activeGuardian, admissions]);

  const parentInvoices = React.useMemo(() => {
    const childIds = new Set(parentChildren.map((c) => c.id));
    return invoices.filter((inv) => childIds.has(inv.studentId));
  }, [invoices, parentChildren]);

  const parentTotalBalance = React.useMemo(
    () => parentInvoices.reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0),
    [parentInvoices]
  );

  const parentReceipts = React.useMemo(() => {
    const childIds = new Set(parentChildren.map((c) => c.id));
    return paymentReceipts.filter((r) => childIds.has(r.studentId));
  }, [parentChildren, paymentReceipts]);

  const parentExcuses = React.useMemo(() => {
    const childIds = new Set(parentChildren.map((c) => c.id));
    return portalState.excuses.filter(
      (exc) => childIds.has(exc.studentId) || exc.guardianId === activeGuardian?.id
    );
  }, [activeGuardian?.id, parentChildren, portalState.excuses]);

  const parentAnnouncements = React.useMemo(
    () => announcements.filter((a) => a.audience === 'all' || a.audience === 'parents'),
    [announcements]
  );

  const activeChildGrades = React.useMemo(
    () => (activeChild ? grades.filter((g) => g.studentId === activeChild.id) : []),
    [activeChild, grades]
  );
  const activeChildGpa = calculateWeightedGpa(activeChildGrades);

  // --- Student Computed Data ---
  const studentGrades = React.useMemo(
    () => (activeStudent ? grades.filter((g) => g.studentId === activeStudent.id) : []),
    [activeStudent, grades]
  );
  const studentGpa = calculateWeightedGpa(studentGrades);
  const studentInvoices = React.useMemo(
    () => (activeStudent ? invoices.filter((i) => i.studentId === activeStudent.id) : []),
    [activeStudent, invoices]
  );
  const studentTimetable = React.useMemo(() => {
    if (!activeStudent) return [];
    const exact = timetable.filter(
      (slot) => slot.branchId === activeStudent.branchId && slot.classLabel === activeStudent.section
    );
    return exact.length > 0 ? exact : timetable.filter((slot) => slot.branchId === activeStudent.branchId);
  }, [activeStudent, timetable]);

  const studentHomework = React.useMemo(
    () => (activeStudent ? portalState.homework.filter((hw) => hw.studentId === activeStudent.id) : []),
    [activeStudent, portalState.homework]
  );

  const studentExcuses = React.useMemo(
    () => (activeStudent ? portalState.excuses.filter((exc) => exc.studentId === activeStudent.id) : []),
    [activeStudent, portalState.excuses]
  );

  const studentExams = React.useMemo(() => {
    if (!activeStudent) return [];
    const matched = examSchedule.filter(
      (ex) => ex.branchId === activeStudent.branchId && ex.gradeLevel === activeStudent.gradeLevel
    );
    return matched.length > 0
      ? matched
      : examSchedule.filter((ex) => ex.branchId === activeStudent.branchId);
  }, [activeStudent, examSchedule]);

  const studentAnnouncements = React.useMemo(
    () => announcements.filter((a) => a.audience === 'all' || a.audience === 'students'),
    [announcements]
  );

  const studentSummary = React.useMemo(
    () =>
      activeStudent
        ? computeStudentPortalSummary(activeStudent.id, portalState)
        : { pendingHomework: 0, submittedHomework: 0, pendingExcuses: 0, approvedExcuses: 0 },
    [activeStudent, portalState]
  );

  // --- Shared Export Builders ---
  const exportTranscript = React.useCallback(
    (studentObj: typeof activeStudent, list: typeof studentGrades, format: 'csv' | 'pdf') => {
      if (!studentObj) return;
      const rows = list.map((g) => {
        const total = calculateGradeTotal(g);
        const letter = calculateLetterGrade(total).letter;
        return {
          studentNo: studentObj.studentNo,
          studentName: isAr ? studentObj.nameAr : studentObj.nameEn,
          subjectCode: g.subjectCode,
          subjectName: isAr ? g.subjectAr : g.subjectEn,
          term: g.term,
          midterm: g.midterm,
          coursework: g.coursework,
          finalExam: g.finalExam,
          total,
          letter,
        };
      });
      if (format === 'csv') {
        downloadUtf8Csv(
          `transcript-${studentObj.studentNo}-${new Date().toISOString().slice(0, 10)}.csv`,
          buildPortalTranscriptCsv(rows, language)
        );
        toast.success(isAr ? 'تم تصدير السجل الأكاديمي (CSV).' : 'Exported academic transcript to CSV.');
        return;
      }
      const gpa = calculateWeightedGpa(list) || studentObj.gpa;
      exportStructuredTablePdf({
        filename: `transcript-${studentObj.studentNo}-${new Date().toISOString().slice(0, 10)}.pdf`,
        language,
        orientation: isAr ? 'portrait' : 'landscape',
        titleAr: `السجل الأكاديمي الرسمي — ${studentObj.nameAr}`,
        titleEn: `Official Academic Transcript — ${studentObj.nameEn}`,
        subtitleAr: `${studentObj.studentNo} · ${studentObj.gradeLevel} (${studentObj.section}) · ${organization.currentTermAr}`,
        subtitleEn: `${studentObj.studentNo} | ${studentObj.gradeLevel} (${studentObj.section}) | ${organization.currentTermEn}`,
        kpis: [
          { labelAr: 'المعدل التراكمي', labelEn: 'Weighted GPA', value: gpa.toFixed(2) },
          { labelAr: 'نسبة الحضور', labelEn: 'Attendance Rate', value: `${studentObj.attendanceRate.toFixed(1)}%` },
          { labelAr: 'عدد المقررات', labelEn: 'Courses', value: String(rows.length) },
        ],
        columns: [
          { labelAr: 'الرمز', labelEn: 'Code', widthWeight: 14 },
          { labelAr: 'المقرر', labelEn: 'Subject', widthWeight: 32 },
          { labelAr: 'منتصف', labelEn: 'Midterm', widthWeight: 12, align: 'end' },
          { labelAr: 'أعمال', labelEn: 'Coursework', widthWeight: 12, align: 'end' },
          { labelAr: 'النهائي', labelEn: 'Final', widthWeight: 12, align: 'end' },
          { labelAr: 'المجموع', labelEn: 'Total', widthWeight: 10, align: 'end' },
          { labelAr: 'التقدير', labelEn: 'Grade', widthWeight: 8, align: 'end' },
        ],
        rows: rows.map((r) => [
          r.subjectCode,
          r.subjectName,
          String(r.midterm),
          String(r.coursework),
          String(r.finalExam),
          r.total.toFixed(1),
          r.letter,
        ]),
      });
      toast.success(isAr ? 'تم تنزيل السجل الأكاديمي (PDF).' : 'Downloaded academic transcript PDF.');
    },
    [isAr, language, organization.currentTermAr, organization.currentTermEn]
  );

  const exportParentInvoices = React.useCallback(
    (format: 'csv' | 'pdf') => {
      if (!activeGuardian) return;
      const rows = parentInvoices.map((inv) => ({
        invoiceNo: inv.invoiceNo,
        studentName: isAr ? inv.studentNameAr : inv.studentNameEn,
        category: t.finance.categories[inv.category],
        dueDate: inv.dueDate,
        total: Math.max(0, inv.amount - inv.discount),
        paid: inv.paidAmount,
        balance: calculateInvoiceBalance(inv),
        status: t.finance.statuses[inv.status],
      }));
      if (format === 'csv') {
        downloadUtf8Csv(
          `guardian-tuition-statement-${activeGuardian.id}.csv`,
          buildPortalInvoicesCsv(rows, language)
        );
        toast.success(isAr ? 'تم تصدير كشف الرسوم (CSV).' : 'Exported tuition statement to CSV.');
        return;
      }
      exportStructuredTablePdf({
        filename: `guardian-tuition-statement-${activeGuardian.id}.pdf`,
        language,
        orientation: isAr ? 'portrait' : 'landscape',
        titleAr: `كشف حساب الرسوم الدراسية — ${activeGuardian.fullNameAr}`,
        titleEn: `Tuition & Fee Statement — ${activeGuardian.fullNameEn}`,
        subtitleAr: `${organization.nameAr} · العملة: ${organization.currency}`,
        subtitleEn: `${organization.nameEn} | Currency: ${organization.currency}`,
        kpis: [
          { labelAr: 'عدد الفواتير', labelEn: 'Invoices', value: String(rows.length) },
          { labelAr: 'الرصيد المتبقي', labelEn: 'Outstanding Balance', value: `${parentTotalBalance.toLocaleString()} ${organization.currency}` },
          { labelAr: 'سندات السداد', labelEn: 'Receipts', value: String(parentReceipts.length) },
        ],
        columns: [
          { labelAr: 'رقم الفاتورة', labelEn: 'Invoice No', widthWeight: 18 },
          { labelAr: 'الطالب', labelEn: 'Student', widthWeight: 22 },
          { labelAr: 'البند', labelEn: 'Category', widthWeight: 16 },
          { labelAr: 'الاستحقاق', labelEn: 'Due Date', widthWeight: 14 },
          { labelAr: 'المتبقي', labelEn: 'Balance', widthWeight: 15, align: 'end' },
          { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 15 },
        ],
        rows: rows.map((r) => [
          r.invoiceNo,
          r.studentName,
          r.category,
          r.dueDate,
          `${r.balance.toLocaleString()} ${organization.currency}`,
          r.status,
        ]),
      });
      toast.success(isAr ? 'تم تنزيل كشف الرسوم (PDF).' : 'Downloaded tuition statement PDF.');
    },
    [activeGuardian, isAr, language, organization.currency, organization.nameAr, organization.nameEn, parentInvoices, parentReceipts.length, parentTotalBalance, t.finance.categories, t.finance.statuses]
  );

  // --- Workflow Action Handlers ---
  const openExcuseModal = (studentId: string) => {
    setExcuseForm({
      studentId,
      type: 'early_pickup',
      targetDate: '2026-12-23',
      pickupTime: '12:30',
      reason: '',
    });
    setExcuseOpen(true);
  };

  const handleSubmitExcuse = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === excuseForm.studentId);
    if (!stu || excuseForm.reason.trim().length < 3) return;
    const payload = {
      studentId: stu.id,
      studentNameEn: stu.nameEn,
      studentNameAr: stu.nameAr,
      guardianId: activeGuardian?.id ?? null,
      guardianNameEn: activeGuardian?.fullNameEn ?? stu.guardianNameEn,
      guardianNameAr: activeGuardian?.fullNameAr ?? stu.guardianNameAr,
      type: excuseForm.type,
      targetDate: excuseForm.targetDate,
      pickupTime: excuseForm.type === 'early_pickup' ? excuseForm.pickupTime || '12:30' : null,
      reason: excuseForm.reason.trim(),
    };

    const apiRes = isAuthenticated ? await expansionApiSync.submitPortalExcuse(payload) : { ok: false as const };
    const createdExcuse: PortalExcuseRequest = apiRes.ok
      ? apiRes.data.excuse
      : {
          id: `exc-${Date.now().toString(36)}`,
          ...payload,
          status: 'pending',
          reviewerNote: null,
          submittedAt: new Date().toISOString(),
          reviewedAt: null,
        };

    setPortalState((prev) => ({
      ...prev,
      excuses: [createdExcuse, ...prev.excuses],
    }));

    recordPortalSideEffectsInSandbox({
      whatsapp: {
        templateCode: 'attendance_excuse_submitted',
        recipientLabel: activeGuardian?.phone || stu.guardianPhone,
        bodyPreview: isAr
          ? `تم استلام طلب عذر/انصراف للطالب ${stu.nameAr} بتاريخ ${payload.targetDate}.`
          : `Excuse (${payload.type}) submitted for ${stu.nameEn} on ${payload.targetDate}.`,
      },
      webhook: {
        eventType: 'portal.excuse_submitted',
        summary: `${stu.nameEn} · ${payload.type} (${payload.targetDate})`,
        data: { excuseId: createdExcuse.id, studentId: stu.id, type: payload.type, targetDate: payload.targetDate },
        existingDelivery: apiRes.ok ? apiRes.data.webhookDelivery : undefined,
      },
    });

    setExcuseOpen(false);
    toast.success(
      isAr
        ? 'تم إرسال الطلب وإشعار الإدارة وواتساب ولي الأمر.'
        : 'Excuse submitted with WhatsApp alert and ERP webhook logged.'
    );
  };

  const handleReviewExcuse = async (id: string, decision: 'approved' | 'rejected') => {
    const reviewerNote =
      decision === 'approved'
        ? isAr ? 'تمت الموافقة عبر بوابة الإدارة المدرسية' : 'Approved via School Portal desk'
        : isAr ? 'تعذر اعتماد الطلب — يرجى مراجعة شؤون الطلاب' : 'Declined — contact Student Affairs';

    const apiRes = isAuthenticated
      ? await expansionApiSync.reviewPortalExcuse(id, { decision, reviewerNote })
      : { ok: false as const };

    const target = portalState.excuses.find((item) => item.id === id);
    setPortalState((prev) => ({
      ...prev,
      excuses: prev.excuses.map((item) =>
        item.id === id
          ? apiRes.ok
            ? apiRes.data.excuse
            : { ...item, status: decision, reviewerNote, reviewedAt: new Date().toISOString() }
          : item
      ),
    }));

    if (target) {
      recordPortalSideEffectsInSandbox({
        whatsapp: {
          templateCode: 'attendance_excuse_reviewed',
          recipientLabel: target.guardianNameEn || target.studentNameEn,
          bodyPreview: isAr
            ? `تحديث حالة طلب ${target.studentNameAr}: ${decision === 'approved' ? 'معتمد' : 'مرفوض'}.`
            : `Excuse request ${decision} for ${target.studentNameEn} (${target.targetDate}).`,
        },
        webhook: {
          eventType: 'portal.excuse_reviewed',
          summary: `Excuse ${decision} for ${target.studentNameEn} (${target.targetDate})`,
          data: { excuseId: id, status: decision, studentId: target.studentId },
          existingDelivery: apiRes.ok ? apiRes.data.webhookDelivery : undefined,
        },
      });
    }

    toast.success(
      decision === 'approved'
        ? isAr ? 'تم اعتماد الطلب وإرسال إشعار واتساب لولي الأمر.' : 'Excuse approved and parent notified via WhatsApp.'
        : isAr ? 'تم رفض الطلب وإخطار ولي الأمر.' : 'Excuse declined and notification sent.'
    );
  };

  const handleToggleHomework = async (hwId: string) => {
    const apiRes = isAuthenticated ? await expansionApiSync.togglePortalHomework(hwId) : { ok: false as const };
    let nextLabel: 'submitted' | 'pending' = 'submitted';
    setPortalState((prev) => ({
      ...prev,
      homework: prev.homework.map((hw) => {
        if (hw.id !== hwId || hw.status === 'graded') return hw;
        if (apiRes.ok) {
          nextLabel = apiRes.data.status === 'pending' ? 'pending' : 'submitted';
          return apiRes.data;
        }
        const nextStatus = hw.status === 'pending' ? 'submitted' : 'pending';
        nextLabel = nextStatus;
        return {
          ...hw,
          status: nextStatus,
          completedAt: nextStatus === 'submitted' ? new Date().toISOString() : null,
        };
      }),
    }));
    toast.success(
      nextLabel === 'submitted'
        ? isAr ? 'تم تسليم الواجب بنجاح.' : 'Assignment marked as submitted.'
        : isAr ? 'تمت إعادة فتح الواجب.' : 'Assignment reopened as pending.'
    );
  };

  const handleAcknowledgeAnnouncement = async (ann: Announcement) => {
    const apiRes = isAuthenticated
      ? await expansionApiSync.acknowledgePortalAnnouncement(ann.id)
      : { ok: false as const };
    const ackIso = apiRes.ok ? apiRes.data.acknowledgedAt : new Date().toISOString();

    setPortalState((prev) => ({
      ...prev,
      acknowledgedAnnouncementIds: {
        ...prev.acknowledgedAnnouncementIds,
        [ann.id]: ackIso,
      },
    }));

    recordPortalSideEffectsInSandbox({
      whatsapp: {
        templateCode: 'announcement_acknowledged',
        recipientLabel: portalTab === 'parent' ? (activeGuardian?.fullNameEn ?? 'Parent') : (activeStudent?.nameEn ?? 'Student'),
        bodyPreview: isAr
          ? `تم تأكيد قراءة التعميم: ${ann.titleAr}`
          : `Portal notice acknowledged: ${ann.titleEn}`,
      },
      webhook: {
        eventType: 'announcement.reminder',
        summary: `Portal acknowledgment logged for ${ann.id} (${ann.titleEn})`,
        data: { announcementId: ann.id, acknowledgedAt: ackIso, portalRole: portalTab },
        existingDelivery: apiRes.ok ? apiRes.data.webhookDelivery : undefined,
      },
    });

    toast.success(
      isAr ? 'تم تسجيل إقرار القراءة وتحديث السجل.' : 'Read acknowledgment recorded and synced.'
    );
  };

  const handleSendBusAlert = (trip: ExpansionTrip | null, message: string, recipientPhone: string) => {
    recordPortalSideEffectsInSandbox({
      whatsapp: {
        templateCode: 'bus_guardian_alert',
        recipientLabel: `${trip?.routeCode ?? 'TRANSPORT'} · ${recipientPhone}`,
        bodyPreview: message,
      },
      webhook: {
        eventType: 'transport.boarding',
        summary: `${trip?.routeCode ?? 'Bus'} Portal Dispatch: ${message}`,
        data: { routeCode: trip?.routeCode ?? null, message },
      },
    });
    toast.success(
      isAr ? 'تم إرسال تنبيه الحافلة عبر بوابة واتساب.' : 'Bus alert dispatched via WhatsApp gateway.'
    );
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeacher || !leaveForm.reason.trim()) return;
    const teacher = activeTeacher;
    const days = Math.max(1, Number(leaveForm.days) || 1);
    const payload = { ...leaveForm, days, reason: leaveForm.reason.trim() };
    confirmOperation({
      title: isAr ? 'تأكيد إرسال طلب الإجازة' : 'Confirm Leave Request',
      description: isAr ? `إرسال طلب إجازة لمدة ${formatNumber(days, language)} أيام لـ "${teacher.nameAr}"؟` : `Submit a ${days}-day leave request for "${teacher.nameEn}"?`,
      confirmLabel: isAr ? 'إرسال الطلب' : 'Submit Request',
      destructive: false,
      onConfirm: async () => {
        await addLeaveRequest({
          staffId: teacher.id,
          staffNameEn: teacher.nameEn,
          staffNameAr: teacher.nameAr,
          branchId: teacher.branchId,
          type: payload.type,
          startDate: payload.startDate,
          endDate: payload.endDate,
          days: payload.days,
          reason: payload.reason,
        });
        setLeaveForm((prev) => ({ ...prev, reason: '' }));
        setLeaveOpen(false);
      },
    });
  };

  const handleParentPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInv) return;
    const amt = Number(payAmt);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const targetInv = payInv;
    confirmOperation({
      title: isAr ? 'تأكيد سداد الرسوم' : 'Confirm Tuition Payment',
      description: isAr
        ? `تنفيذ سداد بقيمة ${formatCurrency(amt, organization.currency, language)} للفاتورة ${targetInv.invoiceNo}؟`
        : `Pay ${formatCurrency(amt, organization.currency, language)} towards invoice ${targetInv.invoiceNo}?`,
      confirmLabel: isAr ? 'تأكيد السداد' : 'Confirm Payment',
      destructive: false,
      onConfirm: async () => {
        await recordInvoicePayment(targetInv.id, amt, { method: payMethod, reference: `PORTAL-${Date.now().toString().slice(-4)}` });
        const paymentPayload = {
          invoiceNo: targetInv.invoiceNo,
          studentNameEn: targetInv.studentNameEn,
          amount: amt,
          currency: organization.currency,
          method: payMethod,
          guardianPhone: activeGuardian?.phone,
        };
        const apiRes = isAuthenticated
          ? await expansionApiSync.recordPortalPaymentEvent(paymentPayload)
          : { ok: false as const };
        recordPortalSideEffectsInSandbox({
          whatsapp: {
            templateCode: 'tuition_payment_receipt',
            recipientLabel: activeGuardian?.phone || targetInv.studentNameEn,
            bodyPreview: isAr
              ? `سند قبض إلكتروني: تم استلام ${amt} ${organization.currency} للفاتورة ${targetInv.invoiceNo}.`
              : `Payment receipt: ${amt} ${organization.currency} received for ${targetInv.invoiceNo} (${payMethod}).`,
          },
          webhook: {
            eventType: 'finance.invoice_posted',
            summary: `${targetInv.invoiceNo} · ${amt} ${organization.currency} Portal Payment (${payMethod})`,
            data: paymentPayload,
            existingDelivery: apiRes.ok ? apiRes.data.webhookDelivery : undefined,
          },
        });
        setPayInv(null);
        setPayAmt('');
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.portals.title} subtitle={t.portals.subtitle} />

      <Tabs value={portalTab} onValueChange={setPortalTab}>
        <TabsList>
          <TabsTrigger value="teacher">{t.portals.teacher}</TabsTrigger>
          <TabsTrigger value="parent">{t.portals.parent}</TabsTrigger>
          <TabsTrigger value="student">{t.portals.student}</TabsTrigger>
        </TabsList>

        {/* ===================== TEACHER PORTAL ===================== */}
        <TabsContent value="teacher" className="space-y-5">
          {activeTeacher ? (
            <>
              <Card>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src="/images/avatar-principal.jpg"
                      alt={activeTeacher.nameEn}
                      className="h-13 w-13 rounded-full object-cover border border-border shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-foreground truncate">
                        {isAr ? activeTeacher.nameAr : activeTeacher.nameEn}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        <span dir="ltr" className="font-mono">{activeTeacher.employeeNo}</span> ·{' '}
                        {isAr ? activeTeacher.roleTitleAr : activeTeacher.roleTitleEn} ·{' '}
                        {isAr ? activeTeacher.departmentAr : activeTeacher.departmentEn} ·{' '}
                        {branchName(activeTeacher.branchId)}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="w-56">
                      <NativeSelect
                        aria-label={isAr ? 'اختر حساب المعلم' : 'Select Teacher Profile'}
                        value={activeTeacher.id}
                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                      >
                        {scopedStaff.map((m) => (
                          <option key={m.id} value={m.id}>
                            {isAr ? m.nameAr : m.nameEn} ({m.employeeNo})
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    <Button variant="outline" onClick={() => setLeaveOpen(true)}>
                      <Plus className="h-4 w-4" />
                      <span>{isAr ? 'طلب إجازة' : 'Request Leave'}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-6">
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle className="inline-flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'جدول الحصص الأسبوعي' : 'Assigned Weekly Classes'}</span>
                    </CardTitle>
                    <span className="text-xs text-muted-foreground tabular-nums">{teacherSlots.length} {isAr ? 'حصة' : 'slots'}</span>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {teacherSlots.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">{t.noData}</div>
                    ) : (
                      teacherSlots.map((slot) => (
                        <div key={slot.id} className="flex items-center justify-between px-5 py-3 text-sm">
                          <div>
                            <div className="font-medium">{isAr ? slot.subjectAr : slot.subjectEn}</div>
                            <div dir="ltr" className="text-xs text-muted-foreground text-start">
                              {slot.day} · {slot.classLabel} · {slot.room}
                            </div>
                          </div>
                          <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">{slot.timeRange}</span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-6">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle className="inline-flex items-center gap-2">
                      <ClipboardCheck className="h-4 w-4 text-[var(--success)]" />
                      <span>{isAr ? 'رصد الحضور السريع' : 'Quick Class Attendance'}</span>
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <Input
                        dir="ltr"
                        type="date"
                        value={teacherAttDate}
                        onChange={(e) => setTeacherAttDate(e.target.value)}
                        className="h-8 w-36 text-xs"
                      />
                      <Button
                        size="sm"
                        onClick={() =>
                          confirmOperation({
                            title: isAr ? 'تأكيد حفظ الحضور' : 'Confirm Attendance Save',
                            description: isAr
                              ? `حفظ كشف حضور الفصل ليوم ${teacherAttDate}؟`
                              : `Save class attendance for ${teacherAttDate}?`,
                            confirmLabel: t.save,
                            destructive: false,
                            onConfirm: async () => {
                              await saveAttendanceDate(activeTeacher.branchId, teacherAttDate);
                            },
                          })
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{t.save}</span>
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border max-h-80 overflow-y-auto">
                    {teacherStudents.map((stu) => {
                      const rec = attendance.find((a) => a.studentId === stu.id && a.date === teacherAttDate);
                      const status = rec?.status || 'present';
                      const statuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
                      return (
                        <div key={stu.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-sm">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{isAr ? stu.nameAr : stu.nameEn}</div>
                            <div dir="ltr" className="text-[11px] text-muted-foreground text-start">{stu.studentNo} · {stu.section}</div>
                          </div>
                          <div className="inline-flex flex-wrap items-center gap-1">
                            {statuses.map((st) => (
                              <Button
                                key={st}
                                size="sm"
                                variant={status === st ? 'default' : 'outline'}
                                className="h-7 px-2 text-[11px]"
                                onClick={() => updateAttendanceStatus(stu.id, st, teacherAttDate)}
                              >
                                {t.attendance[st]}
                              </Button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-8 overflow-hidden">
                  <CardHeader>
                    <CardTitle className="inline-flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'رصد الدرجات المباشر للطلاب' : 'Quick Student Gradebook'}</span>
                    </CardTitle>
                  </CardHeader>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse min-w-[600px]">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                          <th className="px-4 py-2 text-start font-medium">{t.students.name}</th>
                          <th className="px-4 py-2 text-start font-medium">{isAr ? 'المقرر' : 'Subject'}</th>
                          <th className="px-3 py-2 text-center font-medium">{t.exams.midterm}</th>
                          <th className="px-3 py-2 text-center font-medium">{t.exams.coursework}</th>
                          <th className="px-3 py-2 text-center font-medium">{t.exams.finalExam}</th>
                          <th className="px-4 py-2 text-end font-medium">{t.exams.totalScore}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {teacherGradeRows.slice(0, 6).map((g) => {
                          const stu = students.find((s) => s.id === g.studentId);
                          const total = calculateGradeTotal(g);
                          const letter = calculateLetterGrade(total);
                          return (
                            <tr key={g.id}>
                              <td className="px-4 py-2.5 font-medium">{stu ? (isAr ? stu.nameAr : stu.nameEn) : g.studentId}</td>
                              <td className="px-4 py-2.5 text-xs text-muted-foreground">{isAr ? g.subjectAr : g.subjectEn}</td>
                              <td className="px-3 py-2 text-center">
                                <Input
                                  dir="ltr"
                                  type="number"
                                  min={0}
                                  max={30}
                                  value={g.midterm}
                                  onChange={(e) => updateGradeScore(g.id, 'midterm', Number(e.target.value))}
                                  className="h-7 w-16 mx-auto text-center tabular-nums"
                                />
                              </td>
                              <td className="px-3 py-2 text-center">
                                <Input
                                  dir="ltr"
                                  type="number"
                                  min={0}
                                  max={20}
                                  value={g.coursework}
                                  onChange={(e) => updateGradeScore(g.id, 'coursework', Number(e.target.value))}
                                  className="h-7 w-16 mx-auto text-center tabular-nums"
                                />
                              </td>
                              <td className="px-3 py-2 text-center">
                                <Input
                                  dir="ltr"
                                  type="number"
                                  min={0}
                                  max={50}
                                  value={g.finalExam}
                                  onChange={(e) => updateGradeScore(g.id, 'finalExam', Number(e.target.value))}
                                  className="h-7 w-16 mx-auto text-center tabular-nums"
                                />
                              </td>
                              <td className="px-4 py-2.5 text-end font-semibold tabular-nums">
                                {formatNumber(total, language, 1)} ({letter.letter})
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>{isAr ? 'طلبات الإجازة الخاصة بي' : 'My Leave Requests'}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {teacherLeaves.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">{t.noData}</div>
                    ) : (
                      teacherLeaves.map((lv) => (
                        <div key={lv.id} className="px-5 py-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold uppercase">{lv.type}</span>
                            <StatusText
                              tone={lv.status === 'approved' ? 'success' : lv.status === 'rejected' ? 'danger' : 'warning'}
                              label={lv.status}
                            />
                          </div>
                          <div dir="ltr" className="text-muted-foreground tabular-nums text-start">
                            {lv.startDate} → {lv.endDate} ({lv.days}d)
                          </div>
                          <div className="text-foreground">{lv.reason}</div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </TabsContent>

        {/* ===================== PARENT PORTAL ===================== */}
        <TabsContent value="parent" className="space-y-5">
          {activeGuardian ? (
            <>
              <Card>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-primary shrink-0" />
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {isAr ? activeGuardian.fullNameAr : activeGuardian.fullNameEn}
                      </div>
                      <div dir="ltr" className="text-xs text-muted-foreground tabular-nums text-start">
                        {activeGuardian.phone} · {activeGuardian.email} · {parentChildren.length} {isAr ? 'أبناء مسجلون' : 'enrolled child(ren)'}
                      </div>
                    </div>
                  </div>
                  <div className="w-full sm:w-72">
                    <NativeSelect
                      aria-label={isAr ? 'اختر ولي الأمر' : 'Select Guardian Account'}
                      value={activeGuardian.id}
                      onChange={(e) => {
                        setSelectedGuardianId(e.target.value);
                        setSelectedChildId('');
                      }}
                    >
                      {guardians.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr ? g.fullNameAr : g.fullNameEn}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiTile
                  label={isAr ? 'الأبناء المسجلون' : 'Enrolled Children'}
                  value={formatNumber(parentChildren.length, language)}
                  icon={Users}
                />
                <KpiTile
                  label={isAr ? 'الرصيد المستحق' : 'Outstanding Tuition'}
                  value={formatCurrency(parentTotalBalance, organization.currency, language)}
                  icon={Banknote}
                  tone={parentTotalBalance > 0 ? 'warning' : 'success'}
                />
                <KpiTile
                  label={isAr ? 'طلبات الأعذار' : 'Excuse Requests'}
                  value={`${formatNumber(parentExcuses.filter((e) => e.status === 'pending').length, language)} ${isAr ? 'معلق' : 'pending'}`}
                  icon={Clock}
                />
                <KpiTile
                  label={isAr ? 'تأكيد التعميمات' : 'Notices Acknowledged'}
                  value={`${formatNumber(parentAnnouncements.filter((a) => Boolean(portalState.acknowledgedAnnouncementIds[a.id])).length, language)}/${formatNumber(parentAnnouncements.length, language)}`}
                  icon={CheckCircle2}
                  tone="success"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <Card className="lg:col-span-5">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle>{isAr ? 'ملف الأبناء وطلبات القبول' : 'Children & Academics'}</CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
                      {parentChildren.length > 1 ? (
                        <NativeSelect
                          aria-label={isAr ? 'اختر الابن' : 'Select Child'}
                          className="h-8 w-40 text-xs"
                          value={activeChild?.id || ''}
                          onChange={(e) => setSelectedChildId(e.target.value)}
                        >
                          {parentChildren.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {isAr ? ch.nameAr : ch.nameEn}
                            </option>
                          ))}
                        </NativeSelect>
                      ) : null}
                      {activeChild && activeChildGrades.length > 0 ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => exportTranscript(activeChild, activeChildGrades, 'csv')}
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span>CSV</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => exportTranscript(activeChild, activeChildGrades, 'pdf')}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>PDF</span>
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    {activeChild ? (
                      <>
                        <div>
                          <div className="font-semibold text-base">{isAr ? activeChild.nameAr : activeChild.nameEn}</div>
                          <div dir="ltr" className="text-xs text-muted-foreground text-start">
                            {activeChild.studentNo} · {activeChild.gradeLevel} · {activeChild.section} · {branchName(activeChild.branchId)}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="rounded-md border border-border p-3">
                            <div className="text-xs text-muted-foreground">{t.students.gpa}</div>
                            <div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(activeChildGpa || activeChild.gpa, language, 2)}</div>
                          </div>
                          <div className="rounded-md border border-border p-3">
                            <div className="text-xs text-muted-foreground">{t.students.attendance}</div>
                            <div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(activeChild.attendanceRate, language, 1)}%</div>
                          </div>
                        </div>
                        {activeChildGrades.length > 0 ? (
                          <div className="rounded-md border border-border divide-y divide-border text-xs">
                            {activeChildGrades.map((g) => (
                              <div key={g.id} className="flex items-center justify-between px-3 py-2">
                                <span>{isAr ? g.subjectAr : g.subjectEn}</span>
                                <span className="font-semibold tabular-nums">{formatNumber(calculateGradeTotal(g), language, 1)} / 100</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </>
                    ) : null}

                    {parentAdmissions.length > 0 ? (
                      <div className="space-y-1.5 pt-2 border-t border-border">
                        <div className="text-xs font-semibold text-muted-foreground">
                          {isAr ? 'طلبات القبول المرتبطة' : 'Linked Admission Applications'}
                        </div>
                        {parentAdmissions.map((adm) => (
                          <div key={adm.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs">
                            <div>
                              <div className="font-medium">{isAr ? adm.nameAr : adm.nameEn}</div>
                              <div dir="ltr" className="text-muted-foreground font-mono text-start">{adm.applicantNo} · {adm.targetGrade}</div>
                            </div>
                            <StatusText tone={adm.stage === 'enrolled' || adm.stage === 'approved' ? 'success' : 'warning'} label={t.admissions.stages[adm.stage]} />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-7">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle className="inline-flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'الرسوم الدراسية والأقساط وسندات السداد' : 'Tuition Invoices, Installments & Receipts'}</span>
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={parentInvoices.length === 0}
                        onClick={() => exportParentInvoices('csv')}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={parentInvoices.length === 0}
                        onClick={() => exportParentInvoices('pdf')}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>PDF</span>
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {parentInvoices.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">{t.noData}</div>
                    ) : (
                      parentInvoices.map((inv) => {
                        const bal = calculateInvoiceBalance(inv);
                        return (
                          <div key={inv.id} className="px-5 py-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <div>
                                <div className="font-medium">
                                  {isAr ? inv.studentNameAr : inv.studentNameEn} — {t.finance.categories[inv.category]}
                                </div>
                                <div dir="ltr" className="font-mono text-xs text-muted-foreground text-start">
                                  {inv.invoiceNo} · {t.finance.dueDate}: {inv.dueDate}
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="text-end">
                                  <div className="tabular-nums font-semibold">{formatCurrency(bal, organization.currency, language)}</div>
                                  <StatusText tone={inv.status === 'paid' ? 'success' : inv.status === 'overdue' ? 'danger' : 'warning'} label={t.finance.statuses[inv.status]} />
                                </div>
                                {bal > 0 ? (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setPayInv(inv);
                                      setPayAmt(String(bal));
                                      setPayMethod('mada');
                                    }}
                                  >
                                    {isAr ? 'سداد الآن' : 'Pay Now'}
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                            {(inv.installments ?? []).length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                {(inv.installments ?? []).map((inst) => (
                                  <div key={inst.id} className="flex items-center justify-between gap-3 rounded border border-border px-3 py-2 text-xs">
                                    <div className="min-w-0">
                                      <div className="font-medium truncate">{isAr ? inst.labelAr : inst.labelEn}</div>
                                      <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap text-start">{inst.dueDate}</div>
                                    </div>
                                    <span className="tabular-nums font-medium whitespace-nowrap shrink-0">
                                      {formatCurrency(inst.paidAmount, organization.currency, language)} / {formatCurrency(inst.amount, organization.currency, language)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        );
                      })
                    )}

                    {parentReceipts.length > 0 ? (
                      <div className="px-5 py-3 bg-muted/25 space-y-2">
                        <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                          <Receipt className="h-3.5 w-3.5" />
                          <span>{isAr ? 'سندات القبض الأخيرة' : 'Recent Payment Receipts'}</span>
                        </div>
                        {parentReceipts.slice(0, 4).map((rcp) => (
                          <div key={rcp.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span dir="ltr" className="font-mono">{rcp.receiptNo} · {rcp.paidAt} · {rcp.invoiceNo}</span>
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums font-semibold text-[var(--success)]">
                                {formatCurrency(rcp.amount, organization.currency, language)}
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-[11px]"
                                onClick={() => {
                                  exportStructuredTablePdf({
                                    filename: `receipt-${rcp.receiptNo}.pdf`,
                                    language,
                                    orientation: 'portrait',
                                    titleAr: `سند قبض رقم ${rcp.receiptNo}`,
                                    titleEn: `Official Receipt — ${rcp.receiptNo}`,
                                    subtitleAr: `${isAr ? rcp.studentNameAr : rcp.studentNameEn} · ${rcp.invoiceNo}`,
                                    subtitleEn: `${rcp.studentNameEn} | Invoice ${rcp.invoiceNo}`,
                                    columns: [
                                      { labelAr: 'رقم السند', labelEn: 'Receipt No', widthWeight: 22 },
                                      { labelAr: 'الطالب', labelEn: 'Student', widthWeight: 28 },
                                      { labelAr: 'المرجع', labelEn: 'Reference', widthWeight: 24 },
                                      { labelAr: 'المبلغ', labelEn: 'Amount', widthWeight: 26, align: 'end' },
                                    ],
                                    rows: [[
                                      rcp.receiptNo,
                                      isAr ? rcp.studentNameAr : rcp.studentNameEn,
                                      `${rcp.method} · ${rcp.reference}`,
                                      `${rcp.amount.toLocaleString()} ${organization.currency}`,
                                    ]],
                                  });
                                  toast.success(isAr ? 'تم تنزيل إيصال السداد (PDF).' : 'Downloaded payment receipt PDF.');
                                }}
                              >
                                <Download className="h-3 w-3" />
                                <span>PDF</span>
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              {/* Live Bus Tracking + Attendance Excuses + Interactive School Notices */}
              {activeChild ? (
                <PortalLiveBusCard
                  language={language}
                  studentName={isAr ? activeChild.nameAr : activeChild.nameEn}
                  busRoute={activeChild.busRoute}
                  trips={liveTrips}
                  onSendBusAlert={(trip, note) =>
                    handleSendBusAlert(trip, note, activeGuardian.phone)
                  }
                />
              ) : null}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7">
                  <PortalExcusesCard
                    language={language}
                    titleAr="أعذار الغياب وطلبات الانصراف المبكر"
                    titleEn="Attendance Excuses & Early Pickup Requests"
                    excuses={parentExcuses}
                    canReview={canReviewExcuses}
                    onOpenSubmit={() => openExcuseModal(activeChild?.id || parentChildren[0]?.id || 'stu-001')}
                    onReview={(id, decision) => void handleReviewExcuse(id, decision)}
                  />
                </div>
                <div className="lg:col-span-5">
                  <PortalAnnouncementsCard
                    language={language}
                    title={isAr ? 'التعميمات المدرسية وتأكيد القراءة' : 'School Notices & Read Confirmation'}
                    announcements={parentAnnouncements}
                    acknowledgedMap={portalState.acknowledgedAnnouncementIds}
                    onAcknowledge={(ann) => void handleAcknowledgeAnnouncement(ann)}
                  />
                </div>
              </div>
            </>
          ) : null}
        </TabsContent>

        {/* ===================== STUDENT PORTAL ===================== */}
        <TabsContent value="student" className="space-y-5">
          {activeStudent ? (
            <>
              <Card>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <GraduationCap className="h-5 w-5 text-primary shrink-0" />
                    <div>
                      <div className="text-base font-semibold text-foreground">
                        {isAr ? activeStudent.nameAr : activeStudent.nameEn}
                      </div>
                      <div dir="ltr" className="text-xs text-muted-foreground tabular-nums text-start">
                        {activeStudent.studentNo} · {activeStudent.gradeLevel} ({activeStudent.section}) · {branchName(activeStudent.branchId)}
                      </div>
                    </div>
                  </div>
                  <div className="w-full sm:w-72">
                    <NativeSelect
                      aria-label={isAr ? 'اختر ملف الطالب' : 'Select Student Profile'}
                      value={activeStudent.id}
                      onChange={(e) => setSelectedStudentId(e.target.value)}
                    >
                      {scopedStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isAr ? s.nameAr : s.nameEn} ({s.studentNo})
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiTile label={t.exams.gpaLabel} value={formatNumber(studentGpa || activeStudent.gpa, language, 2)} icon={GraduationCap} tone="success" />
                <KpiTile label={t.students.attendance} value={`${formatNumber(activeStudent.attendanceRate, language, 1)}%`} icon={ClipboardCheck} />
                <KpiTile
                  label={isAr ? 'الواجبات المعلقة' : 'Pending Homework'}
                  value={`${formatNumber(studentSummary.pendingHomework, language)} ${isAr ? 'متبقي' : 'due'}`}
                  icon={BookCheck}
                  tone={studentSummary.pendingHomework > 0 ? 'warning' : 'success'}
                />
                <KpiTile label={t.operations.tabTransport} value={activeStudent.busRoute || (isAr ? 'غير مسجل' : 'N/A')} icon={Bus} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <Card className="lg:col-span-5">
                  <CardHeader>
                    <CardTitle>{isAr ? 'جدولي الأسبوعي' : 'My Weekly Timetable'}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {studentTimetable.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">{t.noData}</div>
                    ) : (
                      studentTimetable.map((slot) => (
                        <div key={slot.id} className="flex items-center justify-between px-5 py-3 text-sm">
                          <div>
                            <div className="font-medium">{isAr ? slot.subjectAr : slot.subjectEn}</div>
                            <div dir="ltr" className="text-xs text-muted-foreground text-start">
                              {slot.day} · P{slot.period} · {slot.room}
                            </div>
                          </div>
                          <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">{slot.timeRange}</span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-7">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle className="inline-flex items-center gap-2">
                      <BookCheck className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'الواجبات المنزلية والاختبارات القادمة' : 'Homework & Upcoming Exams'}</span>
                    </CardTitle>
                    <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">
                      {studentSummary.submittedHomework}/{studentHomework.length} {isAr ? 'مكتمل' : 'done'}
                    </span>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {studentHomework.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">
                        {isAr ? 'لا توجد واجبات مسجلة لهذا الطالب حالياً.' : 'No active homework tasks assigned right now.'}
                      </div>
                    ) : (
                      studentHomework.map((hw) => (
                        <div key={hw.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-sm font-medium text-foreground">
                              {isAr ? hw.titleAr : hw.titleEn}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                              <span>{isAr ? hw.subjectAr : hw.subjectEn}</span>
                              <span>·</span>
                              <span dir="ltr" className="font-mono tabular-nums">{hw.dueDate}</span>
                              {hw.scoreLabel ? (
                                <span dir="ltr" className="font-mono font-semibold text-[var(--success)]">
                                  {hw.scoreLabel}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <StatusText
                              tone={hw.status === 'graded' ? 'success' : hw.status === 'submitted' ? 'primary' : 'warning'}
                              label={
                                hw.status === 'graded'
                                  ? isAr ? 'مُقيّم' : 'Graded'
                                  : hw.status === 'submitted'
                                    ? isAr ? 'تم التسليم' : 'Submitted'
                                    : isAr ? 'قيد التنفيذ' : 'Pending'
                              }
                            />
                            {hw.status !== 'graded' ? (
                              <Button
                                type="button"
                                size="sm"
                                variant={hw.status === 'pending' ? 'default' : 'outline'}
                                onClick={() => void handleToggleHomework(hw.id)}
                              >
                                {hw.status === 'pending' ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>{isAr ? 'تحديد كمُسلّم' : 'Mark Submitted'}</span>
                                  </>
                                ) : (
                                  <>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>{isAr ? 'إعادة فتح' : 'Reopen'}</span>
                                  </>
                                )}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}

                    {studentExams.length > 0 ? (
                      <div className="px-5 py-3 bg-muted/25 space-y-2">
                        <div className="text-xs font-semibold text-muted-foreground">
                          {isAr ? 'جدول الاختبارات المجدولة' : 'Upcoming Exam Schedule'}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {studentExams.slice(0, 4).map((ex) => (
                            <div key={ex.id} className="rounded border border-border bg-card px-3 py-2 text-xs">
                              <div className="font-medium text-foreground">{isAr ? ex.subjectAr : ex.subjectEn}</div>
                              <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
                                {ex.date} · {ex.time} · {ex.room}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <Card className="lg:col-span-6">
                  <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                    <CardTitle className="inline-flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'درجاتي الحالية والسجل الأكاديمي' : 'Current Term Grades & Transcript'}</span>
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={studentGrades.length === 0}
                        onClick={() => exportTranscript(activeStudent, studentGrades, 'csv')}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>CSV</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={studentGrades.length === 0}
                        onClick={() => exportTranscript(activeStudent, studentGrades, 'pdf')}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>PDF</span>
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {studentGrades.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground">{t.noData}</div>
                    ) : (
                      studentGrades.map((g) => {
                        const total = calculateGradeTotal(g);
                        const letter = calculateLetterGrade(total);
                        return (
                          <div key={g.id} className="flex items-center justify-between px-5 py-3 text-sm">
                            <div>
                              <div className="font-medium">{isAr ? g.subjectAr : g.subjectEn}</div>
                              <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">
                                {g.midterm} + {g.coursework} + {g.finalExam}
                              </div>
                            </div>
                            <span className="font-semibold tabular-nums">
                              {formatNumber(total, language, 1)} ({letter.letter})
                            </span>
                          </div>
                        );
                      })
                    )}
                    {studentInvoices.length > 0 ? (
                      <div className="px-5 py-3 bg-muted/25 text-xs space-y-1">
                        <div className="font-semibold text-muted-foreground">{t.finance.tabInvoices}</div>
                        {studentInvoices.map((inv) => (
                          <div key={inv.id} className="flex items-center justify-between">
                            <span dir="ltr" className="font-mono">{inv.invoiceNo}</span>
                            <StatusText tone={inv.status === 'paid' ? 'success' : 'warning'} label={t.finance.statuses[inv.status]} />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <div className="lg:col-span-6 space-y-5">
                  <PortalLiveBusCard
                    language={language}
                    studentName={isAr ? activeStudent.nameAr : activeStudent.nameEn}
                    busRoute={activeStudent.busRoute}
                    trips={liveTrips}
                    onSendBusAlert={(trip, note) =>
                      handleSendBusAlert(trip, note, activeStudent.guardianPhone)
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7">
                  <PortalExcusesCard
                    language={language}
                    titleAr="طلبات الأعذار والاستئذان"
                    titleEn="My Attendance Excuses & Early Pickup"
                    excuses={studentExcuses}
                    canReview={canReviewExcuses}
                    onOpenSubmit={() => openExcuseModal(activeStudent.id)}
                    onReview={(id, decision) => void handleReviewExcuse(id, decision)}
                  />
                </div>
                <div className="lg:col-span-5">
                  <PortalAnnouncementsCard
                    language={language}
                    title={t.communication.tabAnnouncements}
                    announcements={studentAnnouncements}
                    acknowledgedMap={portalState.acknowledgedAnnouncementIds}
                    onAcknowledge={(ann) => void handleAcknowledgeAnnouncement(ann)}
                  />
                </div>
              </div>
            </>
          ) : null}
        </TabsContent>
      </Tabs>

      {/* Teacher Leave Request Dialog */}
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent title={isAr ? 'تقديم طلب إجازة جديد' : 'Submit Leave Request'} description={activeTeacher ? (isAr ? activeTeacher.nameAr : activeTeacher.nameEn) : ''}>
          <form onSubmit={(e) => void handleLeaveSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{isAr ? 'نوع الإجازة' : 'Leave Type'}</Label>
                <NativeSelect value={leaveForm.type} onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value as LeaveRequest['type'] })}>
                  <option value="annual">{isAr ? 'سنوية' : 'Annual'}</option>
                  <option value="sick">{isAr ? 'مرضية' : 'Sick'}</option>
                  <option value="emergency">{isAr ? 'طارئة' : 'Emergency'}</option>
                  <option value="academic">{isAr ? 'أكاديمية' : 'Academic'}</option>
                </NativeSelect>
              </div>
              <div>
                <Label>{isAr ? 'عدد الأيام' : 'Days'}</Label>
                <Input dir="ltr" type="number" min={1} max={30} value={leaveForm.days} onChange={(e) => setLeaveForm({ ...leaveForm, days: e.target.value })} required />
              </div>
              <div>
                <Label>{isAr ? 'تاريخ البداية' : 'Start Date'}</Label>
                <Input dir="ltr" type="date" value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} required />
              </div>
              <div>
                <Label>{isAr ? 'تاريخ النهاية' : 'End Date'}</Label>
                <Input dir="ltr" type="date" value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} required />
              </div>
              <div className="sm:col-span-2">
                <Label>{isAr ? 'السبب / الملاحظات' : 'Reason'}</Label>
                <Textarea value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} required />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setLeaveOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{isAr ? 'إرسال الطلب' : 'Submit Request'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Parent Online Payment Dialog */}
      <Dialog open={Boolean(payInv)} onOpenChange={(o) => !o && setPayInv(null)}>
        <DialogContent title={isAr ? 'سداد رسوم عبر بوابة ولي الأمر' : 'Parent Portal Tuition Payment'} description={payInv?.invoiceNo}>
          <form onSubmit={(e) => void handleParentPay(e)} className="space-y-4">
            <div>
              <Label>{t.amount} ({organization.currency})</Label>
              <Input
                dir="ltr"
                type="number"
                min={1}
                max={payInv ? calculateInvoiceBalance(payInv) : undefined}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>{isAr ? 'وسيلة الدفع' : 'Payment Channel'}</Label>
              <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentReceipt['method'])}>
                <option value="mada">{isAr ? 'بطاقة مدى (Mada)' : 'Mada Debit'}</option>
                <option value="bank_transfer">{isAr ? 'سداد / تحويل بنكي' : 'SADAD / Bank Transfer'}</option>
                <option value="card">{isAr ? 'بطاقة ائتمانية' : 'Credit Card'}</option>
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPayInv(null)}>{t.cancel}</Button>
              <Button type="submit">{isAr ? 'تأكيد السداد وإصدار الإيصال' : 'Confirm Payment & Issue Receipt'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Attendance Excuse / Early Dismissal Submission Dialog */}
      <Dialog open={excuseOpen} onOpenChange={setExcuseOpen}>
        <DialogContent
          title={isAr ? 'تقديم عذر غياب أو طلب انصراف مبكر' : 'Submit Attendance Excuse or Early Pickup'}
          description={isAr ? 'يرسل تنبيهاً فورياً للإدارة ويوثق الطلب في سجل الحضور.' : 'Notifies school affairs via WhatsApp gateway and logs an ERP webhook event.'}
        >
          <form onSubmit={(e) => void handleSubmitExcuse(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="exc-student">{isAr ? 'الطالب' : 'Student'}</Label>
                <NativeSelect
                  id="exc-student"
                  value={excuseForm.studentId}
                  onChange={(e) => setExcuseForm({ ...excuseForm, studentId: e.target.value })}
                >
                  {(portalTab === 'parent' ? parentChildren : activeStudent ? [activeStudent] : students).map((s) => (
                    <option key={s.id} value={s.id}>
                      {isAr ? s.nameAr : s.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="exc-type">{isAr ? 'نوع الطلب' : 'Request Type'}</Label>
                <NativeSelect
                  id="exc-type"
                  value={excuseForm.type}
                  onChange={(e) => setExcuseForm({ ...excuseForm, type: e.target.value as PortalExcuseType })}
                >
                  <option value="early_pickup">{isAr ? 'انصراف مبكر' : 'Early Pickup'}</option>
                  <option value="medical">{isAr ? 'عذر طبي' : 'Medical Excuse'}</option>
                  <option value="family_emergency">{isAr ? 'ظرف عائلي طارئ' : 'Family Emergency'}</option>
                  <option value="official_event">{isAr ? 'مشاركة رسمية' : 'Official Event'}</option>
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="exc-date">{isAr ? 'التاريخ المستهدف' : 'Target Date'}</Label>
                <Input
                  id="exc-date"
                  dir="ltr"
                  type="date"
                  value={excuseForm.targetDate}
                  onChange={(e) => setExcuseForm({ ...excuseForm, targetDate: e.target.value })}
                  required
                />
              </div>
              {excuseForm.type === 'early_pickup' ? (
                <div>
                  <Label htmlFor="exc-time">{isAr ? 'وقت الخروج المتوقع' : 'Pickup Time'}</Label>
                  <Input
                    id="exc-time"
                    dir="ltr"
                    type="time"
                    value={excuseForm.pickupTime}
                    onChange={(e) => setExcuseForm({ ...excuseForm, pickupTime: e.target.value })}
                    required
                  />
                </div>
              ) : null}
              <div className="sm:col-span-2">
                <Label htmlFor="exc-reason">{isAr ? 'السبب / الملاحظات' : 'Reason & Details'}</Label>
                <Textarea
                  id="exc-reason"
                  value={excuseForm.reason}
                  onChange={(e) => setExcuseForm({ ...excuseForm, reason: e.target.value })}
                  placeholder={isAr ? 'أدخل تفاصيل الموعد الطبي أو العذر...' : 'Enter clinic appointment or excuse details...'}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setExcuseOpen(false)}>{t.cancel}</Button>
              <Button type="submit" disabled={excuseForm.reason.trim().length < 3}>
                {isAr ? 'إرسال الطلب الآن' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
