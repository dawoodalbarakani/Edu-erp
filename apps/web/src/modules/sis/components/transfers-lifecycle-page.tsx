'use client';

import * as React from 'react';
import {
  ArrowRightLeft,
  ArrowUpCircle,
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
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
import { filterByBranch, formatNumber } from '@manara/domain';
import {
  validateTransferRequest,
  type LeavingCertificatePayload,
  type PickupVerificationResult,
  type PromotionEvaluationItem,
  type StudentTransferRecord,
} from '@manara/sis';
import { DataTable, type DataColumn } from '@/components/erp/data-table';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { useSis } from '../hooks/use-sis-store';
import { SisSubnav } from './sis-subnav';
import { LeavingCertificateDialog } from './student-printables';

export function TransfersLifecyclePage() {
  const {
    language,
    t,
    branches,
    students,
    selectedBranchId,
    transferStudent,
    promoteStudent,
    openStudent360,
  } = useErp();
  const {
    transfers,
    recordTransfer,
    evaluatePromotions,
    getLeavingCertificate,
    verifyPickup,
  } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const scopedStudents = React.useMemo(
    () => filterByBranch(students, selectedBranchId),
    [selectedBranchId, students]
  );
  const studentMap = React.useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const branchMap = React.useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const branchName = React.useCallback(
    (id: string) => {
      const b = branchMap.get(id);
      return b ? (language === 'ar' ? b.nameAr : b.nameEn) : id;
    },
    [branchMap, language]
  );

  const scopedTransfers = React.useMemo(() => {
    if (selectedBranchId === 'all') return transfers;
    return transfers.filter(
      (tr) => tr.fromBranchId === selectedBranchId || tr.toBranchId === selectedBranchId
    );
  }, [selectedBranchId, transfers]);

  // Transfer Dialog State
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [transferError, setTransferError] = React.useState<string | null>(null);
  const [transferForm, setTransferForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    toBranchId: branches[1]?.id || branches[0]?.id || 'br-jeddah',
    toSection: '10-B',
    reason: '',
    transferDate: new Date().toISOString().slice(0, 10),
  });

  // Promotion Readiness State
  const [gradeFilter, setGradeFilter] = React.useState<string>('all');
  const [minGpa, setMinGpa] = React.useState<number>(2.0);
  const [minAttendance, setMinAttendance] = React.useState<number>(85);

  const availableGrades = React.useMemo(
    () => Array.from(new Set(scopedStudents.map((s) => s.gradeLevel))).sort(),
    [scopedStudents]
  );

  const promotionSummary = React.useMemo(
    () =>
      evaluatePromotions({
        branchId: selectedBranchId,
        gradeFilter,
        minGpa,
        minAttendanceRate: minAttendance,
      }),
    [evaluatePromotions, gradeFilter, minAttendance, minGpa, selectedBranchId]
  );

  // Pickup Gate Verifier State
  const [pickupStudentId, setPickupStudentId] = React.useState(scopedStudents[0]?.id || students[0]?.id || '');
  const [pickupIdentifier, setPickupIdentifier] = React.useState('');
  const [pickupResult, setPickupResult] = React.useState<PickupVerificationResult | null>(null);

  // Leaving Certificate Dialog State
  const [certificatePreview, setCertificatePreview] = React.useState<LeavingCertificatePayload | null>(null);

  const handleOpenNewTransfer = () => {
    const first = scopedStudents[0] || students[0];
    const altBranch = branches.find((b) => b.id !== first?.branchId)?.id || first?.branchId || 'br-riyadh';
    setTransferError(null);
    setTransferForm({
      studentId: first?.id || '',
      toBranchId: altBranch,
      toSection: first?.section || '10-A',
      reason: '',
      transferDate: new Date().toISOString().slice(0, 10),
    });
    setTransferOpen(true);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = studentMap.get(transferForm.studentId);
    if (!stu) return;
    const validation = validateTransferRequest({
      student: stu,
      toBranchId: transferForm.toBranchId,
      toSection: transferForm.toSection,
      reason: transferForm.reason,
    });
    if (!validation.valid) {
      setTransferError(language === 'ar' ? validation.errorAr || 'بيانات النقل غير مكتملة.' : validation.errorEn || 'Invalid transfer.');
      return;
    }
    setTransferError(null);
    const targetName = branchName(transferForm.toBranchId);
    confirmOperation({
      title: language === 'ar' ? 'تأكيد نقل الطالب وتحديث القيد' : 'Confirm Official Student Transfer',
      description:
        language === 'ar'
          ? `نقل الطالب "${stu.nameAr}" إلى فرع "${targetName}" (شعبة ${transferForm.toSection.trim()})؟`
          : `Transfer "${stu.nameEn}" to "${targetName}" (section ${transferForm.toSection.trim()})?`,
      confirmLabel: language === 'ar' ? 'تأكيد النقل' : 'Confirm Transfer',
      destructive: false,
      onConfirm: async () => {
        await transferStudent(stu.id, transferForm.toBranchId, transferForm.toSection.trim());
        await recordTransfer({
          studentId: stu.id,
          toBranchId: transferForm.toBranchId,
          toSection: transferForm.toSection.trim(),
          reason: transferForm.reason.trim(),
          transferDate: transferForm.transferDate,
        });
        setTransferOpen(false);
      },
    });
  };

  const handleVerifyPickup = (e: React.FormEvent) => {
    e.preventDefault();
    const result = verifyPickup(pickupStudentId, pickupIdentifier);
    setPickupResult(result);
  };

  const transferColumns: DataColumn<StudentTransferRecord>[] = React.useMemo(
    () => [
      {
        id: 'date',
        header: language === 'ar' ? 'تاريخ النقل' : 'Transfer Date',
        accessor: (r) => r.transferDate,
        sortable: true,
        cell: (r) => (
          <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">
            {r.transferDate}
          </span>
        ),
      },
      {
        id: 'student',
        header: t.students.name,
        accessor: (r) => {
          const s = studentMap.get(r.studentId);
          return s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId;
        },
        sortable: true,
        cell: (r) => {
          const s = studentMap.get(r.studentId);
          return (
            <div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openStudent360(r.studentId);
                }}
                className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
              >
                {s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId}
              </button>
              <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
                {s?.studentNo || r.studentId}
              </div>
            </div>
          );
        },
      },
      {
        id: 'from',
        header: language === 'ar' ? 'من فرع / شعبة' : 'From Branch / Section',
        accessor: (r) => branchName(r.fromBranchId),
        cell: (r) => (
          <div className="text-xs">
            <div className="text-foreground">{branchName(r.fromBranchId)}</div>
            <div dir="ltr" className="text-[11px] text-muted-foreground font-mono text-start">
              {r.fromSection || '—'}
            </div>
          </div>
        ),
      },
      {
        id: 'to',
        header: language === 'ar' ? 'إلى فرع / شعبة' : 'To Branch / Section',
        accessor: (r) => branchName(r.toBranchId),
        cell: (r) => (
          <div className="text-xs">
            <div className="font-medium text-primary">{branchName(r.toBranchId)}</div>
            <div dir="ltr" className="text-[11px] text-muted-foreground font-mono text-start">
              {r.toSection || '—'}
            </div>
          </div>
        ),
      },
      {
        id: 'reason',
        header: language === 'ar' ? 'سبب النقل' : 'Reason',
        accessor: (r) => r.reason,
        cell: (r) => <span className="text-xs text-muted-foreground">{r.reason || '—'}</span>,
      },
      {
        id: 'approvedBy',
        header: language === 'ar' ? 'الجهة المعتمدة' : 'Approved By',
        accessor: (r) => r.approvedBy,
        cell: (r) => <span className="text-xs text-foreground">{r.approvedBy}</span>,
      },
      {
        id: 'actions',
        header: t.actions,
        align: 'end',
        cell: (r) => (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={(e) => {
              e.stopPropagation();
              openStudent360(r.studentId);
            }}
            aria-label={t.students.viewProfile}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
        ),
      },
    ],
    [branchName, language, openStudent360, studentMap, t]
  );

  type PromoRow = PromotionEvaluationItem & { id: string };
  const promotionRows: PromoRow[] = React.useMemo(
    () => promotionSummary.items.map((item) => ({ ...item, id: item.student.id })),
    [promotionSummary.items]
  );

  const promotionColumns: DataColumn<PromoRow>[] = React.useMemo(
    () => [
      {
        id: 'student',
        header: t.students.name,
        accessor: (r) => (language === 'ar' ? r.student.nameAr : r.student.nameEn),
        sortable: true,
        cell: (r) => (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openStudent360(r.student.id);
              }}
              className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
            >
              {language === 'ar' ? r.student.nameAr : r.student.nameEn}
            </button>
            <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
              {r.student.studentNo}
            </div>
          </div>
        ),
      },
      {
        id: 'grades',
        header: language === 'ar' ? 'الصف الحالي → التالي' : 'Current → Target Grade',
        accessor: (r) => r.currentGrade,
        cell: (r) => (
          <span dir="ltr" className="text-xs font-mono whitespace-nowrap">
            {r.currentGrade} → {r.nextGrade}
          </span>
        ),
      },
      {
        id: 'gpa',
        header: t.students.gpa,
        accessor: (r) => r.gpa,
        align: 'end',
        sortable: true,
        cell: (r) => <span className="tabular-nums font-medium">{formatNumber(r.gpa, language, 2)}</span>,
      },
      {
        id: 'attendance',
        header: t.students.attendance,
        accessor: (r) => r.attendanceRate,
        align: 'end',
        sortable: true,
        cell: (r) => (
          <span className={r.attendanceRate < minAttendance ? 'tabular-nums text-[var(--danger)] font-semibold' : 'tabular-nums'}>
            {formatNumber(r.attendanceRate, language, 1)}%
          </span>
        ),
      },
      {
        id: 'decision',
        header: language === 'ar' ? 'حالة الجاهزية' : 'Readiness Decision',
        accessor: (r) => r.decision,
        cell: (r) => (
          <StatusText
            tone={
              r.decision === 'promote'
                ? 'success'
                : r.decision === 'graduate'
                  ? 'primary'
                  : r.decision === 'blocked'
                    ? 'danger'
                    : 'warning'
            }
            label={
              r.decision === 'promote'
                ? (language === 'ar' ? 'مؤهل للترفيع' : 'Promote')
                : r.decision === 'graduate'
                  ? (language === 'ar' ? 'مؤهل للتخرج' : 'Graduate')
                  : r.decision === 'blocked'
                    ? (language === 'ar' ? 'معلق بقيد' : 'Blocked')
                    : (language === 'ar' ? 'إعادة / دعم' : 'Hold Back')
            }
          />
        ),
      },
      {
        id: 'reasons',
        header: language === 'ar' ? 'ملاحظات التقييم' : 'Evaluation Notes',
        accessor: (r) => (language === 'ar' ? r.reasonsAr.join(' · ') : r.reasonsEn.join(' · ')),
        cell: (r) => (
          <span className="text-xs text-muted-foreground">
            {language === 'ar' ? r.reasonsAr.join(' · ') : r.reasonsEn.join(' · ')}
          </span>
        ),
      },
      {
        id: 'actions',
        header: t.actions,
        align: 'end',
        cell: (r) => (
          <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              size="sm"
              variant="outline"
              disabled={r.decision === 'blocked' || r.decision === 'hold_back'}
              onClick={() =>
                confirmOperation({
                  title:
                    r.decision === 'graduate'
                      ? (language === 'ar' ? 'تأكيد تخريج الطالب' : 'Confirm Student Graduation')
                      : (language === 'ar' ? 'تأكيد ترفيع الطالب' : 'Confirm Student Promotion'),
                  description:
                    language === 'ar'
                      ? `ترقية "${r.student.nameAr}" من ${r.currentGrade} إلى ${r.nextGrade}؟`
                      : `Advance "${r.student.nameEn}" from ${r.currentGrade} to ${r.nextGrade}?`,
                  confirmLabel: r.decision === 'graduate' ? (language === 'ar' ? 'اعتماد التخرج' : 'Graduate') : (language === 'ar' ? 'اعتماد الترفيع' : 'Promote'),
                  destructive: false,
                  onConfirm: async () => {
                    await promoteStudent(r.student.id);
                  },
                })
              }
            >
              {r.decision === 'graduate' ? <Award className="h-3.5 w-3.5" /> : <ArrowUpCircle className="h-3.5 w-3.5" />}
              <span>{r.decision === 'graduate' ? (language === 'ar' ? 'تخريج' : 'Graduate') : (language === 'ar' ? 'ترفيع' : 'Promote')}</span>
            </Button>
          </div>
        ),
      },
    ],
    [confirmOperation, language, minAttendance, openStudent360, promoteStudent, t]
  );

  return (
    <div className="space-y-5">
      <SisSubnav />
      <PageHeader
        title={language === 'ar' ? 'التنقلات، الترفيع، التصريح بالاستلام وشهادات المغادرة' : 'Transfers, Cohort Promotions, Pickup Gate & Leaving Certificates'}
        subtitle={
          language === 'ar'
            ? 'إدارة انتقالات الطلاب بين الفروع والشعب، تقييم أهلية الترفيع والتخرج، والتحقق الآمن من مخولي الاستلام.'
            : 'Manage official branch/section transfers, evaluate annual promotion readiness, verify pickup authorization, and issue leaving certificates.'
        }
        actions={
          <Button onClick={handleOpenNewTransfer}>
            <Plus className="h-4 w-4" />
            <span>{language === 'ar' ? 'تسجيل نقل جديد' : 'New Transfer'}</span>
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          label={language === 'ar' ? 'سجلات النقل' : 'Transfer Records'}
          value={formatNumber(scopedTransfers.length, language)}
          icon={ArrowRightLeft}
        />
        <KpiTile
          label={language === 'ar' ? 'مؤهلون للترفيع' : 'Ready to Promote'}
          value={formatNumber(promotionSummary.promoteCount + promotionSummary.graduateCount, language)}
          icon={ArrowUpCircle}
          tone="success"
        />
        <KpiTile
          label={language === 'ar' ? 'قيد المراجعة / دعم' : 'Hold Back'}
          value={formatNumber(promotionSummary.holdBackCount, language)}
          icon={ShieldAlert}
          tone="warning"
        />
        <KpiTile
          label={language === 'ar' ? 'موقوفون بسبب قيود' : 'Blocked by Holds'}
          value={formatNumber(promotionSummary.blockedCount, language)}
          icon={XCircle}
          tone="danger"
        />
      </div>

      <Tabs defaultValue="transfers" className="space-y-4">
        <TabsList>
          <TabsTrigger value="transfers">
            <ArrowRightLeft className="h-3.5 w-3.5 me-1.5" />
            {language === 'ar' ? 'سجل التنقلات' : 'Branch Transfers'}
          </TabsTrigger>
          <TabsTrigger value="promotions">
            <ArrowUpCircle className="h-3.5 w-3.5 me-1.5" />
            {language === 'ar' ? 'جاهزية الترفيع والتخرج' : 'Promotion Readiness'}
          </TabsTrigger>
          <TabsTrigger value="pickup">
            <ShieldCheck className="h-3.5 w-3.5 me-1.5" />
            {language === 'ar' ? 'بوابة الاستلام والشهادات' : 'Pickup Gate & Certificates'}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transfers" className="space-y-4">
          <DataTable
            data={scopedTransfers}
            columns={transferColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو سبب النقل...' : 'Search student name or transfer reason...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${s?.studentNo || ''} ${r.reason} ${r.approvedBy}`;
            }}
            exportFilename="manara-sis-transfers"
          />
        </TabsContent>

        <TabsContent value="promotions" className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3.5">
            <div className="w-44">
              <Label className="text-xs">{language === 'ar' ? 'الصف الدراسي' : 'Grade Level'}</Label>
              <NativeSelect value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="h-8 text-xs">
                <option value="all">{t.filterAll}</option>
                {availableGrades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="w-32">
              <Label className="text-xs">{language === 'ar' ? 'الحد الأدنى للمعدل' : 'Min GPA'}</Label>
              <Input
                dir="ltr"
                type="number"
                step="0.1"
                min="0"
                max="4"
                value={minGpa}
                onChange={(e) => setMinGpa(Number(e.target.value) || 0)}
                className="h-8 text-xs tabular-nums"
              />
            </div>
            <div className="w-36">
              <Label className="text-xs">{language === 'ar' ? 'الحد الأدنى للحضور %' : 'Min Attendance %'}</Label>
              <Input
                dir="ltr"
                type="number"
                step="1"
                min="0"
                max="100"
                value={minAttendance}
                onChange={(e) => setMinAttendance(Number(e.target.value) || 0)}
                className="h-8 text-xs tabular-nums"
              />
            </div>
          </div>

          <DataTable
            data={promotionRows}
            columns={promotionColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو الرقم الطلابي...' : 'Search student name or student ID...'}
            searchAccessor={(r) => `${r.student.nameAr} ${r.student.nameEn} ${r.student.studentNo} ${r.currentGrade}`}
            exportFilename="manara-sis-promotions"
          />
        </TabsContent>

        <TabsContent value="pickup" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCheck className="h-4 w-4 text-primary" />
                  <span>{language === 'ar' ? 'التحقق من تخويل الاستلام اليومي' : 'Campus Pickup Authorization Verifier'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleVerifyPickup} className="space-y-3">
                  <div>
                    <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
                    <NativeSelect
                      value={pickupStudentId}
                      onChange={(e) => {
                        setPickupStudentId(e.target.value);
                        setPickupResult(null);
                      }}
                    >
                      {scopedStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{language === 'ar' ? 'رقم الجوال أو الهوية الوطنية أو معرّف ولي الأمر' : 'Guardian Phone, National ID, or ID'}</Label>
                    <Input
                      dir="ltr"
                      value={pickupIdentifier}
                      onChange={(e) => setPickupIdentifier(e.target.value)}
                      placeholder="+966 50 412 8831"
                    />
                  </div>
                  <Button type="submit" className="w-full sm:w-auto">
                    <ShieldCheck className="h-4 w-4" />
                    <span>{language === 'ar' ? 'تحقق الآن' : 'Verify Authorization'}</span>
                  </Button>
                </form>

                {pickupResult ? (
                  <div
                    role="status"
                    className={
                      pickupResult.authorized
                        ? 'rounded-lg border border-[var(--success)]/40 bg-[var(--success)]/10 p-3.5 text-xs space-y-1'
                        : 'rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-xs space-y-1'
                    }
                  >
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      {pickupResult.authorized ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive shrink-0" />
                      )}
                      <span>
                        {pickupResult.authorized
                          ? (language === 'ar' ? 'مصرّح بالاستلام' : 'Pickup Authorized')
                          : (language === 'ar' ? 'غير مصرّح بالاستلام' : 'Pickup Denied')}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      {language === 'ar' ? pickupResult.reasonAr : pickupResult.reasonEn}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  <span>{language === 'ar' ? 'إصدار شهادات المغادرة والنقل' : 'Official Leaving & Transfer Certificates'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border max-h-80 overflow-y-auto">
                {scopedStudents.map((stu) => (
                  <div key={stu.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground truncate">
                        {language === 'ar' ? stu.nameAr : stu.nameEn}
                      </div>
                      <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
                        {stu.studentNo} · {stu.gradeLevel}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setCertificatePreview(getLeavingCertificate(stu.id))}
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      <span>{language === 'ar' ? 'شهادة مغادرة' : 'Leaving Cert'}</span>
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent
          title={language === 'ar' ? 'تسجيل نقل طالب بين الفروع أو الشعب' : 'Record Student Branch / Section Transfer'}
        >
          <form onSubmit={handleTransferSubmit} className="space-y-4">
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect
                value={transferForm.studentId}
                onChange={(e) => setTransferForm({ ...transferForm, studentId: e.target.value })}
              >
                {scopedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo} · {s.section})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>{language === 'ar' ? 'الفرع الوجهة' : 'Destination Branch'}</Label>
                <NativeSelect
                  value={transferForm.toBranchId}
                  onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {language === 'ar' ? b.nameAr : b.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label>{language === 'ar' ? 'الشعبة الجديدة' : 'Target Section'}</Label>
                <Input
                  dir="ltr"
                  value={transferForm.toSection}
                  onChange={(e) => setTransferForm({ ...transferForm, toSection: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <Label>{language === 'ar' ? 'تاريخ النقل' : 'Effective Date'}</Label>
              <Input
                dir="ltr"
                type="date"
                value={transferForm.transferDate}
                onChange={(e) => setTransferForm({ ...transferForm, transferDate: e.target.value })}
              />
            </div>
            <div>
              <Label>{language === 'ar' ? 'سبب النقل' : 'Transfer Reason'}</Label>
              <Textarea
                value={transferForm.reason}
                onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                placeholder={
                  language === 'ar'
                    ? 'انتقال الأسرة، طلب ولي الأمر، إعادة توزيع الشعب...'
                    : 'Family relocation, guardian request, section balancing...'
                }
                required
              />
            </div>

            {transferError ? (
              <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{transferError}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setTransferOpen(false)}>
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button type="submit">
                {language === 'ar' ? 'اعتماد النقل' : 'Submit Transfer'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <LeavingCertificateDialog
        open={Boolean(certificatePreview)}
        onOpenChange={(open) => {
          if (!open) setCertificatePreview(null);
        }}
        certificate={certificatePreview}
      />
    </div>
  );
}
