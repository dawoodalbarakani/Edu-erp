'use client';

import * as React from 'react';
import {
  Banknote,
  BookOpen,
  Bus,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Megaphone,
  Plus,
  Receipt,
  Users,
} from 'lucide-react';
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
import type { AttendanceStatus, Invoice, LeaveRequest, PaymentReceipt } from '@/lib/erp/types';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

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

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const defaultTab = activeRole === 'parent' ? 'parent' : activeRole === 'student' ? 'student' : 'teacher';
  const [portalTab, setPortalTab] = React.useState<string>(defaultTab);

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

  const parentReceipts = React.useMemo(() => {
    const childIds = new Set(parentChildren.map((c) => c.id));
    return paymentReceipts.filter((r) => childIds.has(r.studentId));
  }, [parentChildren, paymentReceipts]);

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
                  <CardHeader className="flex-row items-center justify-between gap-2">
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
                          <div className="inline-flex items-center gap-1">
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
                  <div className="w-64">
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

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-5">
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>{isAr ? 'ملف الأبناء وطلبات القبول' : 'Children & Admissions'}</CardTitle>
                    {parentChildren.length > 1 ? (
                      <NativeSelect
                        className="h-8 w-44 text-xs"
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
                  <CardHeader>
                    <CardTitle className="inline-flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'الرسوم الدراسية والأقساط وسندات السداد' : 'Tuition Invoices, Installments & Receipts'}</span>
                    </CardTitle>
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
                      <div className="px-5 py-3 bg-muted/25 space-y-1.5">
                        <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                          <Receipt className="h-3.5 w-3.5" />
                          <span>{isAr ? 'سندات القبض الأخيرة' : 'Recent Payment Receipts'}</span>
                        </div>
                        {parentReceipts.slice(0, 4).map((rcp) => (
                          <div key={rcp.id} className="flex items-center justify-between text-xs">
                            <span dir="ltr" className="font-mono">{rcp.receiptNo} · {rcp.paidAt}</span>
                            <span className="tabular-nums font-semibold text-[var(--success)]">
                              {formatCurrency(rcp.amount, organization.currency, language)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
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
                  <div className="w-64">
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
                <KpiTile label={t.academics.tabTimetable} value={`${formatNumber(studentTimetable.length, language)} ${isAr ? 'حصة' : 'slots'}`} icon={Calendar} />
                <KpiTile label={t.operations.tabTransport} value={activeStudent.busRoute || (isAr ? 'غير مسجل' : 'N/A')} icon={Bus} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle className="inline-flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'درجاتي الحالية' : 'Current Term Grades'}</span>
                    </CardTitle>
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
                              <div className="text-[11px] text-muted-foreground tabular-nums">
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
                  </CardContent>
                </Card>

                <Card className="lg:col-span-3">
                  <CardHeader>
                    <CardTitle className="inline-flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-primary" />
                      <span>{t.communication.tabAnnouncements}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0 divide-y divide-border">
                    {announcements
                      .filter((a) => a.audience === 'all' || a.audience === 'students')
                      .map((a) => (
                        <div key={a.id} className="px-5 py-3 space-y-1">
                          <div className="text-sm font-medium">{isAr ? a.titleAr : a.titleEn}</div>
                          <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">{a.publishedDate}</div>
                        </div>
                      ))}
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
    </div>
  );
}
