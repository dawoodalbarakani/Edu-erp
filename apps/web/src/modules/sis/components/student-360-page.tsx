'use client';

import * as React from 'react';
import {
  ArrowLeft, ArrowRight, ArrowRightLeft, ArrowUpCircle, Award, BadgeCheck, Camera,
  FileText, HeartPulse, IdCard, Pencil, Plus, ShieldAlert, ShieldCheck, Stethoscope, Trash2, Users,
} from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, Input, Label,
  NativeSelect, StatusText, Tabs, TabsContent, TabsList, TabsTrigger, Textarea,
} from '@/components/ui/primitives';
import {
  MessageStrip,
  ObjectNumber,
  ObjectPageFloorplan,
  ObjectPageRelatedRecords,
  ObjectTimeline,
  ObjectStatus,
  type ObjectTimelineEntry,
  type RelatedRecordItem,
} from '@manara/ui';
import {
  calculateAttendanceSummary, calculateInvoiceBalance, calculateLetterGrade,
  formatCurrency, formatNumber, getNextGradeLevel, validateUploadFile,
} from '@manara/domain';
import { canViewCounselorNotes, type StudentClearance } from '@manara/sis';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { StudentAvatar } from '@/components/erp/student-avatar';
import { StudentPhotoEditorDialog, StudentPhotoField } from '@/components/erp/student-photo-studio';
import { RELATIONSHIP_LABELS, DOC_CATEGORIES, DOC_CATEGORY_LABELS } from '@/components/erp/views/admissions/admission-labels';
import { useGenerateStudentIdCard, useSis } from '../hooks/use-sis-store';
import { LeavingCertificateDialog, OfficialTranscriptDialog, StudentIdCardDialog } from './student-printables';

export function Student360Page({
  studentId,
  onBack,
  onSelectStudent,
}: {
  studentId: string;
  onBack: () => void;
  onSelectStudent: (id: string) => void;
}) {
  const {
    language, t, organization, branches, guardians, attendance, activeRole,
    updateStudent, transferStudent, promoteStudent, linkGuardianToStudent, unlinkGuardianFromStudent, addGuardian,
  } = useErp();
  const {
    getStudent360, recordBehavior, updateBehaviorStatus, addCounselorNote, deleteCounselorNote,
    upsertHealthProfile, addVaccination, toggleVaccinationVerified, logClinicVisit,
    addStudentDocument, verifyStudentDocument, deleteStudentDocument, updateClearance, recordTransfer,
    getLeavingCertificate,
  } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const bundle = getStudent360(studentId);
  const idCardPayload = useGenerateStudentIdCard(studentId);

  const [idCardOpen, setIdCardOpen] = React.useState(false);
  const [transcriptOpen, setTranscriptOpen] = React.useState(false);
  const [leavingCertOpen, setLeavingCertOpen] = React.useState(false);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [behaviorOpen, setBehaviorOpen] = React.useState(false);
  const [counselorOpen, setCounselorOpen] = React.useState(false);
  const [healthOpen, setHealthOpen] = React.useState(false);
  const [clinicOpen, setClinicOpen] = React.useState(false);
  const [vacOpen, setVacOpen] = React.useState(false);
  const [docOpen, setDocOpen] = React.useState(false);
  const [linkGuardianOpen, setLinkGuardianOpen] = React.useState(false);
  const [photoEditorOpen, setPhotoEditorOpen] = React.useState(false);

  const [transferForm, setTransferForm] = React.useState({ branchId: '', section: '', reason: '' });
  const [editForm, setEditForm] = React.useState({
    nameAr: '', nameEn: '', gradeLevel: '', section: '', status: 'active' as 'active' | 'inactive' | 'graduated' | 'transferred', busRoute: '',
    photoUrl: undefined as string | undefined,
  });
  const [behForm, setBehForm] = React.useState({
    kind: 'merit' as 'merit' | 'incident',
    category: 'academic_excellence' as const,
    titleEn: '',
    titleAr: '',
    description: '',
    points: 10,
    severity: 'low' as 'low' | 'medium' | 'high',
    actionTaken: '',
    parentNotified: true,
  });
  const [cnsForm, setCnsForm] = React.useState({
    category: 'academic_guidance' as 'academic_guidance' | 'behavioral_plan' | 'wellbeing' | 'family_meeting',
    titleEn: '',
    titleAr: '',
    summary: '',
    followUpDate: '2027-01-10',
    confidential: true,
  });
  const [hlthForm, setHlthForm] = React.useState({
    bloodType: 'O+' as const,
    allergiesEn: '',
    allergiesAr: '',
    chronicConditionsEn: '',
    chronicConditionsAr: '',
    medications: '',
    emergencyProtocol: '',
    insuranceProvider: '',
    lastCheckupDate: new Date().toISOString().slice(0, 10),
  });
  const [clinicForm, setClinicForm] = React.useState({
    symptomsEn: '', symptomsAr: '', temperatureC: '36.8', actionTakenEn: '', actionTakenAr: '',
    guardianNotified: true, sentHome: false, nurseName: 'Nurse Amal Al-Harthi',
  });
  const [vacForm, setVacForm] = React.useState({
    vaccineNameEn: '', vaccineNameAr: '', doseNumber: 1, administeredDate: new Date().toISOString().slice(0, 10), verified: true,
  });
  const [docForm, setDocForm] = React.useState({
    category: 'transcript' as const, titleEn: '', titleAr: '', fileName: 'student-record.pdf', sizeBytes: 245000, restricted: false,
  });
  const [linkForm, setLinkForm] = React.useState({
    mode: 'existing' as 'existing' | 'new',
    guardianId: guardians[0]?.id || '',
    relationship: 'mother' as 'father' | 'mother' | 'legal_guardian' | 'sibling' | 'other',
    isPrimary: false,
    pickupAuthorized: true,
    fullNameEn: '',
    fullNameAr: '',
    phone: '',
    email: '',
    nationalId: '',
  });
  const [clearanceEdits, setClearanceEdits] = React.useState<{
    studentId: string;
    patch: Partial<{
      purpose: StudentClearance['purpose'];
      libraryCleared: boolean;
      financeCleared: boolean;
      facilitiesCleared: boolean;
      registrarCleared: boolean;
      notes: string;
    }>;
  } | null>(null);

  const clearanceDraft = React.useMemo(() => {
    const base = {
      purpose: (bundle?.clearance?.purpose || 'annual_promotion') as StudentClearance['purpose'],
      libraryCleared: Boolean(bundle?.clearance?.libraryCleared),
      financeCleared: Boolean(bundle?.clearanceReadiness.financeAutoCleared && (bundle?.clearance?.financeCleared ?? true)),
      facilitiesCleared: Boolean(bundle?.clearance?.facilitiesCleared),
      registrarCleared: Boolean(bundle?.clearance?.registrarCleared),
      notes: bundle?.clearance?.notes || '',
    };
    if (clearanceEdits?.studentId === studentId) {
      return { ...base, ...clearanceEdits.patch };
    }
    return base;
  }, [bundle, clearanceEdits, studentId]);

  const setClearanceDraft = React.useCallback((updater: (prev: typeof clearanceDraft) => typeof clearanceDraft) => {
    const next = updater(clearanceDraft);
    setClearanceEdits({ studentId, patch: next });
  }, [clearanceDraft, studentId]);

  const relatedRecords = React.useMemo<RelatedRecordItem[]>(() => [
    ...(bundle?.invoices ?? []).map((invoice) => ({
      id: `invoice:${invoice.id}`,
      title: invoice.invoiceNo,
      subtitle: language === 'ar' ? 'فاتورة رسوم دراسية' : 'Tuition invoice',
      reference: invoice.dueDate,
      status: {
        label: t.finance.statuses[invoice.status],
        tone: invoice.status === 'paid' ? 'success' as const : invoice.status === 'overdue' ? 'danger' as const : 'warning' as const,
      },
      metadata: [{
        label: t.finance.balance,
        value: formatCurrency(calculateInvoiceBalance(invoice), organization.currency, language),
        dir: 'ltr' as const,
      }],
    })),
    ...(bundle?.documents ?? []).map((document) => ({
      id: `document:${document.id}`,
      title: language === 'ar' ? document.titleAr : document.titleEn,
      subtitle: document.fileName,
      reference: document.uploadedAt,
      status: {
        label: document.status === 'verified'
          ? (language === 'ar' ? 'معتمد' : 'Verified')
          : document.status === 'rejected'
            ? (language === 'ar' ? 'مرفوض' : 'Rejected')
            : (language === 'ar' ? 'قيد المراجعة' : 'Pending review'),
        tone: document.status === 'verified' ? 'success' as const : document.status === 'rejected' ? 'danger' as const : 'warning' as const,
      },
    })),
  ], [bundle?.documents, bundle?.invoices, language, organization.currency, t.finance.balance, t.finance.statuses]);
  const canSeeCounselor = canViewCounselorNotes(activeRole);
  const activityEntries = React.useMemo<ObjectTimelineEntry[]>(() => {
    const entries: Array<ObjectTimelineEntry & { sortTime: number }> = [
      ...(bundle?.behaviorRecords ?? []).map((record) => ({
        id: `behavior:${record.id}`,
        timestamp: record.recordedDate,
        sortTime: new Date(record.recordedDate).getTime() || 0,
        actor: record.recordedBy,
        action: language === 'ar'
          ? (record.kind === 'merit' ? 'تسجيل تميز سلوكي' : 'تسجيل ملاحظة سلوكية') + ` · ${record.titleAr}`
          : (record.kind === 'merit' ? 'Merit recorded' : 'Behavior incident recorded') + ` · ${record.titleEn}`,
        note: language === 'ar' ? record.description : record.description,
        category: 'edit' as const,
        tone: record.kind === 'merit' ? 'success' as const : record.severity === 'high' ? 'danger' as const : 'warning' as const,
      })),
      ...(bundle?.documents ?? []).map((document) => ({
        id: `document:${document.id}`,
        timestamp: document.uploadedAt,
        sortTime: new Date(document.uploadedAt).getTime() || 0,
        actor: document.uploadedBy,
        action: language === 'ar' ? `رفع مستند · ${document.titleAr}` : `Document uploaded · ${document.titleEn}`,
        note: document.fileName,
        category: 'edit' as const,
        tone: document.status === 'verified' ? 'success' as const : document.status === 'rejected' ? 'danger' as const : 'warning' as const,
      })),
      ...(bundle?.transfers ?? []).map((transfer) => ({
        id: `transfer:${transfer.id}`,
        timestamp: transfer.transferDate,
        sortTime: new Date(transfer.transferDate).getTime() || 0,
        actor: transfer.approvedBy,
        action: language === 'ar' ? 'اعتماد نقل بين الفروع' : 'Branch transfer approved',
        note: `${transfer.fromBranchId} → ${transfer.toBranchId} · ${transfer.reason}`,
        category: 'approval' as const,
        tone: 'info' as const,
      })),
      ...(bundle?.clinicVisits ?? []).map((visit) => ({
        id: `clinic:${visit.id}`,
        timestamp: `${visit.visitDate} ${visit.visitTime}`,
        sortTime: new Date(`${visit.visitDate}T${visit.visitTime}`).getTime() || 0,
        actor: visit.nurseName,
        action: language === 'ar' ? visit.symptomsAr : visit.symptomsEn,
        note: language === 'ar' ? visit.actionTakenAr : visit.actionTakenEn,
        category: 'system' as const,
        tone: 'warning' as const,
      })),
      ...(canSeeCounselor ? (bundle?.counselorNotes ?? []).map((note) => ({
        id: `counselor:${note.id}`,
        timestamp: note.createdAt,
        sortTime: new Date(note.createdAt).getTime() || 0,
        actor: note.authorName,
        action: language === 'ar' ? note.titleAr : note.titleEn,
        note: note.summary,
        category: 'comment' as const,
        tone: 'neutral' as const,
      })) : []),
    ];
    return entries.sort((a, b) => b.sortTime - a.sortTime).map(({ sortTime: _sortTime, ...entry }) => entry);
  }, [bundle?.behaviorRecords, bundle?.clinicVisits, bundle?.counselorNotes, bundle?.documents, bundle?.transfers, canSeeCounselor, language]);
  if (!bundle) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">{language === 'ar' ? 'تعذر العثور على ملف الطالب المطلوب.' : 'Student record not found.'}</p>
          <Button variant="outline" onClick={onBack}>{language === 'ar' ? 'العودة لدليل الطلاب' : 'Back to Student Directory'}</Button>
        </CardContent>
      </Card>
    );
  }

  const { student } = bundle;
  const branch = branches.find((b) => b.id === student.branchId);
  const stuAttendance = attendance.filter((a) => a.studentId === student.id);
  const attSummary = calculateAttendanceSummary(stuAttendance);
  const outstandingBalance = bundle.invoices.reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0);
  const hasAllergyAlert = Boolean(
    bundle.healthProfile?.allergiesEn &&
    !/^(none|none reported|no)$/i.test(bundle.healthProfile.allergiesEn.trim())
  );

  const openEdit = () => {
    setEditForm({
      nameAr: student.nameAr,
      nameEn: student.nameEn,
      gradeLevel: student.gradeLevel,
      section: student.section,
      status: student.status,
      busRoute: student.busRoute || '',
      photoUrl: student.photoUrl,
    });
    setEditOpen(true);
  };

  const openTransfer = () => {
    setTransferForm({
      branchId: branches.find((b) => b.id !== student.branchId)?.id || student.branchId,
      section: student.section,
      reason: '',
    });
    setTransferOpen(true);
  };

  const openHealth = () => {
    setHlthForm({
      bloodType: (bundle.healthProfile?.bloodType || 'O+') as typeof hlthForm.bloodType,
      allergiesEn: bundle.healthProfile?.allergiesEn || '',
      allergiesAr: bundle.healthProfile?.allergiesAr || '',
      chronicConditionsEn: bundle.healthProfile?.chronicConditionsEn || '',
      chronicConditionsAr: bundle.healthProfile?.chronicConditionsAr || '',
      medications: bundle.healthProfile?.medications || '',
      emergencyProtocol: bundle.healthProfile?.emergencyProtocol || '',
      insuranceProvider: bundle.healthProfile?.insuranceProvider || '',
      lastCheckupDate: bundle.healthProfile?.lastCheckupDate || new Date().toISOString().slice(0, 10),
    });
    setHealthOpen(true);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateUploadFile(file);
    if (!check.valid) return;
    setDocForm((prev) => ({
      ...prev,
      fileName: check.sanitizedName,
      sizeBytes: file.size,
      titleEn: prev.titleEn || check.sanitizedName.replace(/\.[^.]+$/, ''),
      titleAr: prev.titleAr || check.sanitizedName.replace(/\.[^.]+$/, ''),
    }));
  };

  const studentDisplayName = language === 'ar' ? student.nameAr : student.nameEn;
  const branchDisplayName = branch ? (language === 'ar' ? branch.nameAr : branch.nameEn) : student.branchId;
  const subtitleParts = [
    student.studentNo,
    branchDisplayName,
    `${student.gradeLevel} (${student.section})`,
    student.busRoute ? `${language === 'ar' ? 'مسار النقل:' : 'Bus:'} ${student.busRoute}` : null,
  ].filter(Boolean);

  return (
    <ObjectPageFloorplan
      language={language}
      breadcrumbs={[
        { label: t.navGroups.sis },
        { label: t.students.title, onClick: onBack },
        { label: student.studentNo },
      ]}
      title={studentDisplayName}
      subtitle={subtitleParts.join(' · ')}
      status={
        <ObjectStatus
          inverted
          tone={student.status === 'active' ? 'success' : student.status === 'graduated' ? 'primary' : 'warning'}
          label={t.students[student.status]}
        />
      }
      avatar={
        <button
          type="button"
          onClick={() => setPhotoEditorOpen(true)}
          aria-label={language === 'ar' ? 'تحديث صورة الطالب' : 'Update student photo'}
          className="group relative shrink-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          <StudentAvatar
            name={studentDisplayName}
            photoUrl={student.photoUrl}
            size="xl"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 no-print"
          >
            <Camera className="h-4 w-4" />
          </span>
        </button>
      }
      actions={
        <>
          <Button variant="outline" size="sm" onClick={onBack}>
            {language === 'ar' ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{language === 'ar' ? 'العودة لدليل الطلاب' : 'Back to Directory'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIdCardOpen(true)}>
            <IdCard className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'بطاقة الطالب' : 'Student ID Card'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTranscriptOpen(true)}>
            <FileText className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'كشف الدرجات الرسمي' : 'Official Transcript'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setLeavingCertOpen(true)}>
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'شهادة المغادرة' : 'Leaving Certificate'}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={openTransfer}>
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'نقل فرع' : 'Transfer'}</span>
          </Button>
          {student.status === 'active' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => confirmOperation({
                title: language === 'ar' ? 'تأكيد ترفيع الطالب' : 'Confirm Student Promotion',
                description: language === 'ar'
                  ? `سيتم ترفيع الطالب "${student.nameAr}" إلى الصف ${getNextGradeLevel(student.gradeLevel)}.`
                  : `Promote "${student.nameEn}" to ${getNextGradeLevel(student.gradeLevel)}?`,
                confirmLabel: language === 'ar' ? 'تأكيد الترفيع' : 'Promote',
                destructive: false,
                onConfirm: () => promoteStudent(student.id),
              })}
            >
              <ArrowUpCircle className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? `ترفيع (${getNextGradeLevel(student.gradeLevel)})` : `Promote → ${getNextGradeLevel(student.gradeLevel)}`}</span>
            </Button>
          ) : null}
          <Button size="sm" onClick={openEdit}>
            <Pencil className="h-3.5 w-3.5" />
            <span>{t.edit}</span>
          </Button>
        </>
      }
      headerFacets={[
        {
          key: 'gpa',
          label: t.students.gpa,
          value: <ObjectNumber value={formatNumber(bundle.transcript.cumulativeGpa, language, 2)} size="lg" />,
        },
        {
          key: 'attendance',
          label: t.students.attendance,
          value: (
            <ObjectNumber
              value={`${formatNumber(student.attendanceRate, language, 1)}%`}
              size="lg"
              tone={student.attendanceRate >= 90 ? 'success' : 'warning'}
            />
          ),
        },
        {
          key: 'behavior',
          label: language === 'ar' ? 'نقاط السلوك' : 'Behavior Points',
          value: (
            <ObjectNumber
              value={bundle.behaviorSummary.netPoints >= 0 ? `+${bundle.behaviorSummary.netPoints}` : bundle.behaviorSummary.netPoints}
              size="lg"
              tone={bundle.behaviorSummary.netPoints >= 0 ? 'primary' : 'danger'}
            />
          ),
        },
        {
          key: 'balance',
          label: t.finance.balance,
          value: (
            <ObjectNumber
              value={formatCurrency(outstandingBalance, organization.currency, language)}
              size="lg"
              tone={outstandingBalance > 0 ? 'warning' : 'success'}
            />
          ),
        },
      ]}
      messageStrip={
        hasAllergyAlert ? (
          <MessageStrip
            tone="danger"
            title={language === 'ar' ? 'تنبيه طبي:' : 'Medical Alert:'}
          >
            {language === 'ar'
              ? bundle.healthProfile?.allergiesAr || bundle.healthProfile?.allergiesEn
              : bundle.healthProfile?.allergiesEn}
          </MessageStrip>
        ) : undefined
      }
    >

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{language === 'ar' ? 'الملف والأسرة' : 'Overview & Household'}</TabsTrigger>
          <TabsTrigger value="academics">{language === 'ar' ? 'الأكاديمي والدرجات' : 'Academics'}</TabsTrigger>
          <TabsTrigger value="attendance">{language === 'ar' ? 'الحضور' : 'Attendance'}</TabsTrigger>
          <TabsTrigger value="behavior">{language === 'ar' ? 'السلوك والإرشاد' : 'Behavior & Counseling'}</TabsTrigger>
          <TabsTrigger value="health">{language === 'ar' ? 'الصحة والعيادة' : 'Health & Clinic'}</TabsTrigger>
          <TabsTrigger value="documents">{language === 'ar' ? 'الوثائق وإخلاء الطرف' : 'Docs & Clearance'}</TabsTrigger>
          <TabsTrigger value="finance">{language === 'ar' ? 'السجل المالي' : 'Finance'}</TabsTrigger>
          <TabsTrigger value="activity">{language === 'ar' ? 'سجل النشاط' : 'Activity'}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle>{language === 'ar' ? 'البيانات الشخصية والأكاديمية' : 'Student Demographics & Enrollment'}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border text-sm">
                  <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{t.students.studentNo}</span><span dir="ltr" className="font-mono">{student.studentNo}</span></div>
                  <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{language === 'ar' ? 'تاريخ الميلاد' : 'Date of Birth'}</span><span dir="ltr" className="tabular-nums">{student.dob}</span></div>
                  <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{language === 'ar' ? 'تاريخ القيد' : 'Enrolled Date'}</span><span dir="ltr" className="tabular-nums">{student.enrolledDate}</span></div>
                  <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{language === 'ar' ? 'النوع' : 'Gender'}</span><span>{student.gender === 'female' ? (language === 'ar' ? 'أنثى' : 'Female') : (language === 'ar' ? 'ذكر' : 'Male')}</span></div>
                  {student.admissionApplicantNo ? (
                    <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{language === 'ar' ? 'مرجع القبول' : 'Admission Ref'}</span><span dir="ltr" className="font-mono">{student.admissionApplicantNo}</span></div>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>{language === 'ar' ? 'أولياء الأمور والإخوة بالمنشأة' : 'Linked Guardians & Siblings'}</CardTitle>
                <Button variant="outline" size="sm" onClick={() => setLinkGuardianOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'ربط ولي أمر' : 'Link Guardian'}</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="divide-y divide-border rounded-md border border-border text-xs">
                  {bundle.guardians.length === 0 ? (
                    <div className="p-3.5 text-muted-foreground">
                      {language === 'ar' ? student.guardianNameAr : student.guardianNameEn} · <span dir="ltr">{student.guardianPhone}</span>
                    </div>
                  ) : bundle.guardians.map(({ guardian, link }) => (
                    <div key={guardian.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">
                          {language === 'ar' ? guardian.fullNameAr : guardian.fullNameEn}{' '}
                          <span className="font-normal text-muted-foreground">
                            ({language === 'ar' ? RELATIONSHIP_LABELS[link.relationship].ar : RELATIONSHIP_LABELS[link.relationship].en})
                          </span>
                        </div>
                        <div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">{guardian.phone} · {guardian.email}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {link.isPrimary ? <StatusText tone="success" label={language === 'ar' ? 'رئيسي' : 'Primary'} /> : null}
                        {bundle.guardians.length > 1 ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => confirmOperation({
                              title: language === 'ar' ? 'تأكيد فك ارتباط ولي الأمر' : 'Confirm Unlink Guardian',
                              description: language === 'ar'
                                ? `هل تريد فك ارتباط "${guardian.fullNameAr}" بالطالب "${student.nameAr}"؟`
                                : `Unlink "${guardian.fullNameEn}" from "${student.nameEn}"?`,
                              confirmLabel: language === 'ar' ? 'فك الارتباط' : 'Unlink',
                              destructive: true,
                              onConfirm: () => unlinkGuardianFromStudent(student.id, guardian.id),
                            })}
                            aria-label="Unlink guardian"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="text-xs font-semibold text-foreground mb-2 inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    <span>{language === 'ar' ? `الإخوة المسجلون (${bundle.householdSiblings.length})` : `Household Siblings (${bundle.householdSiblings.length})`}</span>
                  </div>
                  {bundle.householdSiblings.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{language === 'ar' ? 'لا يوجد إخوة مرتبطون بهذه الأسرة.' : 'No siblings currently linked to this household.'}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {bundle.householdSiblings.map((sib) => (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => onSelectStudent(sib.id)}
                          className="w-full flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs hover:bg-muted/60 transition-colors cursor-pointer"
                        >
                          <span className="font-medium text-foreground">{language === 'ar' ? sib.nameAr : sib.nameEn}</span>
                          <span dir="ltr" className="text-muted-foreground font-mono">{sib.studentNo} · {sib.gradeLevel}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {bundle.transfers.length > 0 ? (
            <Card>
              <CardHeader><CardTitle>{language === 'ar' ? 'سجل التنقلات بين الفروع' : 'Branch Transfer History'}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border text-xs">
                  {bundle.transfers.map((trf) => (
                    <div key={trf.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                      <div>
                        <span className="font-medium text-foreground">{trf.fromBranchId} → {trf.toBranchId}</span>
                        <span className="text-muted-foreground"> · {trf.reason || (language === 'ar' ? 'نقل إداري' : 'Administrative transfer')}</span>
                      </div>
                      <span dir="ltr" className="tabular-nums text-muted-foreground">{trf.transferDate}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <ObjectPageRelatedRecords records={relatedRecords} language={language} />
        </TabsContent>

        <TabsContent value="academics">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>{language === 'ar' ? 'المقررات والدرجات المسجلة' : 'Course Grades & Academic Standing'}</CardTitle>
              <Button variant="outline" size="sm" onClick={() => setTranscriptOpen(true)}>
                <Award className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'معاينة وطباعة الشهادة' : 'Open Official Transcript'}</span>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {bundle.transcript.terms.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">{t.noData}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الفصل' : 'Term'}</th>
                      <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المادة' : 'Subject'}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'أعمال السنة' : 'Coursework'}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'النهائي' : 'Final'}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{t.exams.totalScore}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{t.exams.gradeLetter}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {bundle.transcript.terms.flatMap((tb) => tb.records).map((g) => (
                      <tr key={g.id}>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{g.term}</td>
                        <td className="px-4 py-2.5 font-medium">{language === 'ar' ? g.subjectAr : g.subjectEn}</td>
                        <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(g.midterm + g.coursework, language, 1)}</td>
                        <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(g.finalExam, language, 1)}</td>
                        <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{formatNumber(g.totalScore, language, 1)} / 100</td>
                        <td dir="ltr" className="px-4 py-2.5 text-end font-semibold">{calculateLetterGrade(g.totalScore).letter}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>
                {language === 'ar'
                  ? `ملخص الحضور (${attSummary.total} سجل · نسبة ${formatNumber(attSummary.rate || student.attendanceRate, language, 1)}%)`
                  : `Attendance Log (${attSummary.total} records · ${formatNumber(attSummary.rate || student.attendanceRate, language, 1)}%)`}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {stuAttendance.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">{t.noData}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-medium">{t.date}</th>
                      <th className="px-4 py-2.5 text-start font-medium">{t.academics.tabClasses}</th>
                      <th className="px-4 py-2.5 text-start font-medium">{t.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {stuAttendance.map((rec) => (
                      <tr key={rec.id}>
                        <td dir="ltr" className="px-4 py-2.5 tabular-nums text-start">{rec.date}</td>
                        <td dir="ltr" className="px-4 py-2.5 text-start">{rec.classLabel}</td>
                        <td className="px-4 py-2.5">
                          <StatusText
                            tone={rec.status === 'present' ? 'success' : rec.status === 'absent' ? 'danger' : 'warning'}
                            label={t.attendance[rec.status]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="behavior" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-muted-foreground">
              {language === 'ar'
                ? `نقاط التميز: ${bundle.behaviorSummary.meritsCount} · المخالفات: ${bundle.behaviorSummary.incidentsCount} · قيد المتابعة: ${bundle.behaviorSummary.unresolvedIncidents}`
                : `Merits: ${bundle.behaviorSummary.meritsCount} · Incidents: ${bundle.behaviorSummary.incidentsCount} · Open: ${bundle.behaviorSummary.unresolvedIncidents}`}
            </div>
            <div className="flex gap-2">
              {canSeeCounselor ? (
                <Button variant="outline" size="sm" onClick={() => setCounselorOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'ملاحظة مرشد طلابي' : 'Add Counselor Note'}</span>
                </Button>
              ) : null}
              <Button size="sm" onClick={() => setBehaviorOpen(true)}>
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'تسجيل سلوك / تميز' : 'Log Behavior Record'}</span>
              </Button>
            </div>
          </div>

          <Card>
            <CardHeader><CardTitle>{language === 'ar' ? 'سجل السلوك والمواظبة والتميز' : 'Behavior & Merit Register'}</CardTitle></CardHeader>
            <CardContent className="p-0">
              {bundle.behaviorRecords.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">{t.noData}</p>
              ) : (
                <div className="divide-y divide-border">
                  {bundle.behaviorRecords.map((rec) => (
                    <div key={rec.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 text-sm">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusText
                            tone={rec.kind === 'merit' ? 'success' : rec.severity === 'high' ? 'danger' : 'warning'}
                            label={rec.kind === 'merit' ? (language === 'ar' ? 'نقطة تميز' : 'Merit') : (language === 'ar' ? 'مخالفة سلوكية' : 'Incident')}
                          />
                          <span className="font-medium text-foreground">{language === 'ar' ? rec.titleAr : rec.titleEn}</span>
                          <span dir="ltr" className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {rec.points > 0 ? `+${rec.points}` : rec.points} pts
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">{rec.actionTaken || rec.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span dir="ltr" className="text-xs text-muted-foreground tabular-nums">{rec.recordedDate}</span>
                        {rec.kind === 'incident' && rec.status !== 'resolved' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => confirmOperation({
                              title: language === 'ar' ? 'تأكيد إغلاق الحالة السلوكية' : 'Confirm Resolve Incident',
                              description: language === 'ar'
                                ? `هل تريد إغلاق المخالفة "${rec.titleAr}" ووسمها كمعالجة؟`
                                : `Mark incident "${rec.titleEn}" as resolved?`,
                              confirmLabel: language === 'ar' ? 'إغلاق ومعالجة' : 'Mark Resolved',
                              destructive: false,
                              onConfirm: () => updateBehaviorStatus(rec.id, 'resolved'),
                            })}
                          >
                            {language === 'ar' ? 'إغلاق ومعالجة' : 'Mark Resolved'}
                          </Button>
                        ) : (
                          <StatusText tone="neutral" label={rec.status} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {canSeeCounselor ? (
            <Card>
              <CardHeader><CardTitle>{language === 'ar' ? 'ملاحظات المرشد الطلابي' : 'Counselor Guidance Notes'}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {bundle.counselorNotes.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">{t.noData}</p>
                ) : bundle.counselorNotes.map((note) => (
                  <div key={note.id} className="rounded-md border border-border p-3.5 text-sm space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{language === 'ar' ? note.titleAr : note.titleEn}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {note.confidential ? (language === 'ar' ? 'سري' : 'Confidential') : (language === 'ar' ? 'توجيه عام' : 'Advisory')} · <span dir="ltr">{note.createdAt}</span>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          aria-label={t.delete}
                          onClick={() =>
                            confirmOperation({
                              title: language === 'ar' ? 'تأكيد حذف الملاحظة الإرشادية' : 'Confirm Counselor Note Deletion',
                              description: language === 'ar'
                                ? `حذف الملاحظة "${note.titleAr}" نهائياً؟`
                                : `Delete counselor note "${note.titleEn}"?`,
                              confirmLabel: t.delete,
                              destructive: true,
                              onConfirm: () => deleteCounselorNote(note.id),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{note.summary}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="health" className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setVacOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'إضافة تطعيم' : 'Add Vaccination'}</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setClinicOpen(true)}>
              <Stethoscope className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'تسجيل زيارة عيادة' : 'Log Clinic Visit'}</span>
            </Button>
            <Button size="sm" onClick={openHealth}>
              <HeartPulse className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'تحديث الملف الطبي' : 'Update Health Profile'}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle>{language === 'ar' ? 'البيانات الطبية والطوارئ' : 'Medical Profile & Allergies'}</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border text-sm">
                  <div className="flex justify-between px-5 py-2.5"><span className="text-muted-foreground">{language === 'ar' ? 'فصيلة الدم' : 'Blood Type'}</span><span dir="ltr" className="font-mono font-semibold">{bundle.healthProfile?.bloodType || 'Unknown'}</span></div>
                  <div className="flex justify-between gap-4 px-5 py-2.5"><span className="text-muted-foreground shrink-0">{language === 'ar' ? 'الحساسية' : 'Allergies'}</span><span className="text-end font-medium">{language === 'ar' ? (bundle.healthProfile?.allergiesAr || 'لا توجد') : (bundle.healthProfile?.allergiesEn || 'None recorded')}</span></div>
                  <div className="flex justify-between gap-4 px-5 py-2.5"><span className="text-muted-foreground shrink-0">{language === 'ar' ? 'الحالات المزمنة' : 'Chronic Conditions'}</span><span className="text-end">{language === 'ar' ? (bundle.healthProfile?.chronicConditionsAr || 'لا يوجد') : (bundle.healthProfile?.chronicConditionsEn || 'None')}</span></div>
                  <div className="flex justify-between gap-4 px-5 py-2.5"><span className="text-muted-foreground shrink-0">{language === 'ar' ? 'التأمين الطبي' : 'Insurance'}</span><span className="text-end">{bundle.healthProfile?.insuranceProvider || '—'}</span></div>
                  <div className="px-5 py-2.5 space-y-1">
                    <div className="text-xs text-muted-foreground">{language === 'ar' ? 'بروتوكول الطوارئ والأدوية' : 'Medications & Emergency Protocol'}</div>
                    <div className="text-xs text-foreground">{bundle.healthProfile?.emergencyProtocol || bundle.healthProfile?.medications || '—'}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {language === 'ar'
                    ? `سجل التطعيمات (${bundle.vaccinationCompliance.compliancePercent}%)`
                    : `Immunization Compliance (${bundle.vaccinationCompliance.compliancePercent}%)`}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {bundle.vaccinations.length === 0 ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">{t.noData}</p>
                ) : (
                  <div className="divide-y divide-border text-xs">
                    {bundle.vaccinations.map((v) => (
                      <div key={v.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                        <div>
                          <div className="font-medium text-foreground">{language === 'ar' ? v.vaccineNameAr : v.vaccineNameEn}</div>
                          <div dir="ltr" className="text-muted-foreground tabular-nums">Dose #{v.doseNumber} · {v.administeredDate}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => confirmOperation({
                            title: language === 'ar' ? 'تأكيد تغيير حالة التطعيم' : 'Confirm Vaccination Toggle',
                            description: language === 'ar'
                              ? `هل تريد تغيير حالة اعتماد لقاح "${v.vaccineNameAr}"؟`
                              : `Toggle verification status for "${v.vaccineNameEn}"?`,
                            confirmLabel: t.save,
                            destructive: v.verified,
                            onConfirm: () => toggleVaccinationVerified(v.id),
                          })}
                          className="cursor-pointer"
                        >
                          <StatusText tone={v.verified ? 'success' : 'warning'} label={v.verified ? (language === 'ar' ? 'معتمد' : 'Verified') : (language === 'ar' ? 'بانتظار التحقق' : 'Pending')} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>{language === 'ar' ? 'زيارات العيادة المدرسية' : 'Campus Clinic Visit Log'}</CardTitle></CardHeader>
            <CardContent className="p-0">
              {bundle.clinicVisits.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">{t.noData}</p>
              ) : (
                <div className="divide-y divide-border text-xs">
                  {bundle.clinicVisits.map((cv) => (
                    <div key={cv.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3">
                      <div className="space-y-0.5">
                        <div className="font-medium text-foreground">
                          {language === 'ar' ? cv.symptomsAr : cv.symptomsEn}
                          {cv.temperatureC ? <span dir="ltr" className="ms-2 font-mono text-muted-foreground">({cv.temperatureC}°C)</span> : null}
                        </div>
                        <div className="text-muted-foreground">{language === 'ar' ? cv.actionTakenAr : cv.actionTakenEn} · {cv.nurseName}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span dir="ltr" className="tabular-nums text-muted-foreground">{cv.visitDate} {cv.visitTime}</span>
                        <StatusText tone={cv.sentHome ? 'warning' : 'success'} label={cv.sentHome ? (language === 'ar' ? 'إرجاع للمنزل' : 'Sent Home') : (language === 'ar' ? 'عاد للفصل' : 'Returned')} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>{language === 'ar' ? 'خزنة مستندات الطالب' : 'Student Document Vault'}</CardTitle>
                <Button size="sm" onClick={() => setDocOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'رفع مستند' : 'Add Document'}</span>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {bundle.documents.length === 0 ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">{t.noData}</p>
                ) : (
                  <div className="divide-y divide-border text-xs">
                    {bundle.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-2 px-4 py-3">
                        <div className="min-w-0">
                          <div className="font-medium text-foreground truncate">{language === 'ar' ? doc.titleAr : doc.titleEn}</div>
                          <div dir="ltr" className="text-muted-foreground truncate text-start">{doc.fileName} · {doc.uploadedAt}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusText
                            tone={doc.status === 'verified' ? 'success' : doc.status === 'rejected' ? 'danger' : 'warning'}
                            label={doc.status === 'verified' ? (language === 'ar' ? 'معتمد' : 'Verified') : doc.status === 'rejected' ? (language === 'ar' ? 'مرفوض' : 'Rejected') : (language === 'ar' ? 'قيد المراجعة' : 'Pending')}
                          />
                          {doc.status !== 'verified' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => confirmOperation({
                                title: language === 'ar' ? 'تأكيد اعتماد المستند' : 'Confirm Verify Document',
                                description: language === 'ar'
                                  ? `اعتماد المستند "${doc.titleAr}" بشكل رسمي؟`
                                  : `Verify document "${doc.titleEn}"?`,
                                confirmLabel: language === 'ar' ? 'اعتماد' : 'Verify',
                                destructive: false,
                                onConfirm: () => verifyStudentDocument(doc.id, 'verified'),
                              })}
                            >
                              <BadgeCheck className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => confirmOperation({
                              title: language === 'ar' ? 'تأكيد حذف المستند' : 'Confirm Delete Document',
                              description: language === 'ar'
                                ? `حذف المستند "${doc.titleAr}" نهائياً؟`
                                : `Permanently delete "${doc.titleEn}"?`,
                              confirmLabel: t.delete,
                              destructive: true,
                              onConfirm: () => deleteStudentDocument(doc.id),
                            })}
                            aria-label={t.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{language === 'ar' ? 'قائمة إخلاء الطرف والجاهزية' : 'Departmental Clearance Checklist'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <StatusText
                    tone={bundle.clearance?.status === 'cleared' ? 'success' : bundle.clearanceReadiness.readyForSignOff ? 'primary' : 'warning'}
                    label={
                      bundle.clearance?.status === 'cleared'
                        ? (language === 'ar' ? 'مخلى الطرف ومعتمد' : 'Cleared & Signed Off')
                        : bundle.clearanceReadiness.readyForSignOff
                          ? (language === 'ar' ? 'جاهز للاعتماد النهائي' : 'Ready for Sign-Off')
                          : (language === 'ar' ? 'توجد بنود معلقة' : 'Pending Blockers')
                    }
                  />
                  <NativeSelect
                    value={clearanceDraft.purpose}
                    onChange={(e) => setClearanceDraft((p) => ({ ...p, purpose: e.target.value as StudentClearance['purpose'] }))}
                    className="h-8 w-44 text-xs"
                  >
                    <option value="annual_promotion">{language === 'ar' ? 'ترفيع سنوي' : 'Annual Promotion'}</option>
                    <option value="branch_transfer">{language === 'ar' ? 'نقل فرع' : 'Branch Transfer'}</option>
                    <option value="graduation">{language === 'ar' ? 'تخرج' : 'Graduation'}</option>
                    <option value="withdrawal">{language === 'ar' ? 'انسحاب' : 'Withdrawal'}</option>
                  </NativeSelect>
                </div>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between rounded-md border border-border px-3 py-2 cursor-pointer">
                    <span>{language === 'ar' ? 'براءة ذمة المكتبة' : 'Library Books Cleared'}</span>
                    <input type="checkbox" checked={clearanceDraft.libraryCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, libraryCleared: e.target.checked }))} />
                  </label>
                  <label className="flex items-center justify-between rounded-md border border-border px-3 py-2 cursor-pointer">
                    <span>
                      {language === 'ar' ? 'المالية (الرصيد المستحق:' : 'Finance Cleared (Balance:'}{' '}
                      {formatCurrency(bundle.clearanceReadiness.outstandingFinanceBalance, organization.currency, language)})
                    </span>
                    <input
                      type="checkbox"
                      checked={clearanceDraft.financeCleared && bundle.clearanceReadiness.financeAutoCleared}
                      disabled={!bundle.clearanceReadiness.financeAutoCleared}
                      onChange={(e) => setClearanceDraft((p) => ({ ...p, financeCleared: e.target.checked }))}
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-md border border-border px-3 py-2 cursor-pointer">
                    <span>{language === 'ar' ? 'المرافق والخزائن' : 'Facilities & Lockers Cleared'}</span>
                    <input type="checkbox" checked={clearanceDraft.facilitiesCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, facilitiesCleared: e.target.checked }))} />
                  </label>
                  <label className="flex items-center justify-between rounded-md border border-border px-3 py-2 cursor-pointer">
                    <span>{language === 'ar' ? 'شؤون الطلاب والتسجيل' : 'Registrar Record Cleared'}</span>
                    <input type="checkbox" checked={clearanceDraft.registrarCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, registrarCleared: e.target.checked }))} />
                  </label>
                </div>

                {bundle.clearanceReadiness.blockingReasonsEn.length > 0 ? (
                  <div className="rounded-md border border-border bg-muted/40 p-3 text-xs space-y-1 text-[var(--danger)]">
                    {(language === 'ar' ? bundle.clearanceReadiness.blockingReasonsAr : bundle.clearanceReadiness.blockingReasonsEn).map((r, i) => (
                      <div key={i}>· {r}</div>
                    ))}
                  </div>
                ) : null}

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => confirmOperation({
                      title: language === 'ar' ? 'تأكيد حفظ مسودة إخلاء الطرف' : 'Confirm Save Clearance Draft',
                      description: language === 'ar'
                        ? `حفظ تحديثات إخلاء الطرف للطالب "${student.nameAr}"؟`
                        : `Save clearance updates for "${student.nameEn}"?`,
                      confirmLabel: t.save,
                      destructive: false,
                      onConfirm: () => updateClearance({ studentId: student.id, branchId: student.branchId, academicYear: organization.academicYear, ...clearanceDraft, signOff: false }),
                    })}
                  >
                    <span>{t.save}</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => confirmOperation({
                      title: language === 'ar' ? 'تأكيد اعتماد إخلاء الطرف النهائي' : 'Confirm Sign Off Clearance',
                      description: language === 'ar'
                        ? `اعتماد إخلاء الطرف النهائي للطالب "${student.nameAr}"؟`
                        : `Sign off final clearance for "${student.nameEn}"?`,
                      confirmLabel: language === 'ar' ? 'اعتماد إخلاء الطرف' : 'Sign Off Clearance',
                      destructive: false,
                      onConfirm: () => updateClearance({ studentId: student.id, branchId: student.branchId, academicYear: organization.academicYear, ...clearanceDraft, signOff: true }),
                    })}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>{language === 'ar' ? 'اعتماد إخلاء الطرف' : 'Sign Off Clearance'}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{language === 'ar' ? 'سجل النشاط والتغييرات' : 'Activity & Change History'}</CardTitle>
            </CardHeader>
            <CardContent>
              <ObjectTimeline
                entries={activityEntries}
                emptyLabel={language === 'ar' ? 'لا يوجد نشاط مسجل لهذا الملف حتى الآن.' : 'No activity has been recorded for this record yet.'}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="finance">
          <Card>
            <CardHeader><CardTitle>{language === 'ar' ? 'فواتير الرسوم والأقساط' : 'Student Tuition Ledger'}</CardTitle></CardHeader>
            <CardContent className="p-0">
              {bundle.invoices.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">{t.noData}</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-medium">{t.finance.invoiceNo}</th>
                      <th className="px-4 py-2.5 text-start font-medium">{t.finance.dueDate}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{t.amount}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{t.finance.paid}</th>
                      <th className="px-4 py-2.5 text-end font-medium">{t.finance.balance}</th>
                      <th className="px-4 py-2.5 text-start font-medium">{t.status}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {bundle.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-start">{inv.invoiceNo}</td>
                        <td dir="ltr" className="px-4 py-2.5 tabular-nums text-xs text-start">{inv.dueDate}</td>
                        <td className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(inv.amount - inv.discount, organization.currency, language)}</td>
                        <td className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(inv.paidAmount, organization.currency, language)}</td>
                        <td className="px-4 py-2.5 text-end font-semibold tabular-nums">{formatCurrency(calculateInvoiceBalance(inv), organization.currency, language)}</td>
                        <td className="px-4 py-2.5"><StatusText tone={inv.status === 'paid' ? 'success' : inv.status === 'overdue' ? 'danger' : 'warning'} label={t.finance.statuses[inv.status]} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <StudentIdCardDialog open={idCardOpen} onOpenChange={setIdCardOpen} payload={idCardPayload} />
      <OfficialTranscriptDialog open={transcriptOpen} onOpenChange={setTranscriptOpen} transcript={bundle.transcript} />
      <LeavingCertificateDialog
        open={leavingCertOpen}
        onOpenChange={setLeavingCertOpen}
        certificate={leavingCertOpen ? getLeavingCertificate(student.id) : null}
      />
      <StudentPhotoEditorDialog
        open={photoEditorOpen}
        onOpenChange={setPhotoEditorOpen}
        studentName={language === 'ar' ? student.nameAr : student.nameEn}
        gender={student.gender}
        currentPhotoUrl={student.photoUrl}
        language={language}
        onSave={async (nextPhotoUrl) => {
          await updateStudent(student.id, { photoUrl: nextPhotoUrl });
        }}
      />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent title={language === 'ar' ? 'تعديل ملف الطالب' : 'Edit Student Profile'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تعديل ملف الطالب' : 'Confirm Profile Update',
                description: language === 'ar'
                  ? `حفظ التعديلات على ملف الطالب "${editForm.nameAr || student.nameAr}"؟`
                  : `Save changes to "${editForm.nameEn || student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await updateStudent(student.id, editForm);
                  setEditOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <StudentPhotoField
              name={language === 'ar' ? editForm.nameAr || editForm.nameEn : editForm.nameEn || editForm.nameAr}
              gender={student.gender}
              photoUrl={editForm.photoUrl}
              language={language}
              onChange={(nextUrl) => setEditForm((p) => ({ ...p, photoUrl: nextUrl }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={editForm.nameAr} onChange={(e) => setEditForm((p) => ({ ...p, nameAr: e.target.value }))} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={editForm.nameEn} onChange={(e) => setEditForm((p) => ({ ...p, nameEn: e.target.value }))} required /></div>
              <div><Label>{t.students.grade}</Label><Input dir="ltr" value={editForm.gradeLevel} onChange={(e) => setEditForm((p) => ({ ...p, gradeLevel: e.target.value }))} required /></div>
              <div><Label>{t.students.section}</Label><Input dir="ltr" value={editForm.section} onChange={(e) => setEditForm((p) => ({ ...p, section: e.target.value }))} required /></div>
              <div>
                <Label>{t.status}</Label>
                <NativeSelect value={editForm.status} onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value as typeof editForm.status }))}>
                  <option value="active">{t.students.active}</option>
                  <option value="inactive">{t.students.inactive}</option>
                  <option value="graduated">{t.students.graduated}</option>
                  <option value="transferred">{t.students.transferred}</option>
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'مسار الحافلة' : 'Bus Route'}</Label><Input dir="ltr" value={editForm.busRoute} onChange={(e) => setEditForm((p) => ({ ...p, busRoute: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent title={language === 'ar' ? 'نقل الطالب إلى فرع آخر' : 'Transfer Student Branch'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد نقل الطالب بين الفروع' : 'Confirm Branch Transfer',
                description: language === 'ar'
                  ? `نقل الطالب "${student.nameAr}" إلى الفرع الجديد (شعبة ${transferForm.section || student.section})؟`
                  : `Transfer "${student.nameEn}" to target branch (section ${transferForm.section || student.section})?`,
                confirmLabel: language === 'ar' ? 'تأكيد النقل' : 'Confirm Transfer',
                destructive: false,
                onConfirm: async () => {
                  const targetSection = transferForm.section.trim() || student.section;
                  await transferStudent(student.id, transferForm.branchId, targetSection);
                  await recordTransfer({
                    studentId: student.id,
                    toBranchId: transferForm.branchId,
                    toSection: targetSection,
                    reason: transferForm.reason.trim() || 'Branch transfer',
                  });
                  setTransferOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الفرع المستهدف' : 'Target Branch'}</Label>
              <NativeSelect value={transferForm.branchId} onChange={(e) => setTransferForm((p) => ({ ...p, branchId: e.target.value }))}>
                {branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}
              </NativeSelect>
            </div>
            <div><Label>{language === 'ar' ? 'الشعبة الجديدة' : 'New Section'}</Label><Input dir="ltr" value={transferForm.section} onChange={(e) => setTransferForm((p) => ({ ...p, section: e.target.value }))} required /></div>
            <div><Label>{language === 'ar' ? 'سبب النقل' : 'Transfer Reason'}</Label><Input value={transferForm.reason} onChange={(e) => setTransferForm((p) => ({ ...p, reason: e.target.value }))} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTransferOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{language === 'ar' ? 'تأكيد النقل' : 'Confirm Transfer'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={behaviorOpen} onOpenChange={setBehaviorOpen}>
        <DialogContent title={language === 'ar' ? 'تسجيل سلوك أو تميز طلابي' : 'Record Student Behavior / Merit'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل السلوك / التميز' : 'Confirm Behavior Entry',
                description: language === 'ar'
                  ? `تسجيل "${behForm.titleAr || behForm.titleEn}" للطالب "${student.nameAr}"؟`
                  : `Record "${behForm.titleEn}" for "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: behForm.kind === 'incident' && behForm.severity === 'high',
                onConfirm: async () => {
                  await recordBehavior({
                    studentId: student.id,
                    branchId: student.branchId,
                    kind: behForm.kind,
                    category: behForm.category,
                    titleEn: behForm.titleEn,
                    titleAr: behForm.titleAr || behForm.titleEn,
                    description: behForm.description,
                    points: behForm.points,
                    severity: behForm.severity,
                    actionTaken: behForm.actionTaken,
                    parentNotified: behForm.parentNotified,
                    recordedBy: language === 'ar' ? 'الإدارة الأكاديمية' : 'Academic Staff',
                    recordedDate: new Date().toISOString().slice(0, 10),
                    status: behForm.kind === 'merit' ? 'resolved' : 'open',
                  });
                  setBehaviorOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{language === 'ar' ? 'النوع' : 'Record Kind'}</Label>
                <NativeSelect value={behForm.kind} onChange={(e) => setBehForm((p) => ({ ...p, kind: e.target.value as 'merit' | 'incident' }))}>
                  <option value="merit">{language === 'ar' ? 'تميز ومكافأة' : 'Merit / Commendation'}</option>
                  <option value="incident">{language === 'ar' ? 'مخالفة سلوكية' : 'Behavioral Incident'}</option>
                </NativeSelect>
              </div>
              <div>
                <Label>{language === 'ar' ? 'النقاط' : 'Points'}</Label>
                <Input type="number" min={1} max={50} value={behForm.points} onChange={(e) => setBehForm((p) => ({ ...p, points: Number(e.target.value) || 5 }))} />
              </div>
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={behForm.titleAr} onChange={(e) => setBehForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={behForm.titleEn} onChange={(e) => setBehForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
              <div>
                <Label>{language === 'ar' ? 'الخطورة' : 'Severity'}</Label>
                <NativeSelect value={behForm.severity} onChange={(e) => setBehForm((p) => ({ ...p, severity: e.target.value as 'low' | 'medium' | 'high' }))}>
                  <option value="low">{language === 'ar' ? 'منخفضة' : 'Low'}</option>
                  <option value="medium">{language === 'ar' ? 'متوسطة' : 'Medium'}</option>
                  <option value="high">{language === 'ar' ? 'عالية' : 'High'}</option>
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'الإجراء المتخذ' : 'Action Taken'}</Label><Input value={behForm.actionTaken} onChange={(e) => setBehForm((p) => ({ ...p, actionTaken: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBehaviorOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={counselorOpen} onOpenChange={setCounselorOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة ملاحظة إرشاد طلابي' : 'Add Counselor Guidance Note'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد إضافة ملاحظة الإرشاد' : 'Confirm Counselor Note',
                description: language === 'ar'
                  ? `حفظ ملاحظة الإرشاد "${cnsForm.titleAr || cnsForm.titleEn}" للطالب "${student.nameAr}"؟`
                  : `Save counselor note "${cnsForm.titleEn}" for "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addCounselorNote({
                    studentId: student.id,
                    branchId: student.branchId,
                    category: cnsForm.category,
                    titleEn: cnsForm.titleEn,
                    titleAr: cnsForm.titleAr || cnsForm.titleEn,
                    summary: cnsForm.summary,
                    followUpDate: cnsForm.followUpDate,
                    confidential: cnsForm.confidential,
                  });
                  setCounselorOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={cnsForm.titleAr} onChange={(e) => setCnsForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={cnsForm.titleEn} onChange={(e) => setCnsForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
            </div>
            <div><Label>{language === 'ar' ? 'ملخص الجلسة والخطة' : 'Session Summary & Action Plan'}</Label><Textarea value={cnsForm.summary} onChange={(e) => setCnsForm((p) => ({ ...p, summary: e.target.value }))} required /></div>
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input type="checkbox" checked={cnsForm.confidential} onChange={(e) => setCnsForm((p) => ({ ...p, confidential: e.target.checked }))} />
              <span>{language === 'ar' ? 'ملاحظة سرية (متاحة للإدارة والمرشد فقط)' : 'Confidential note (restricted to guidance & admin roles)'}</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCounselorOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={healthOpen} onOpenChange={setHealthOpen}>
        <DialogContent title={language === 'ar' ? 'تحديث الملف الطبي للطالب' : 'Update Student Health Profile'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تحديث الملف الطبي' : 'Confirm Health Profile Update',
                description: language === 'ar'
                  ? `حفظ بيانات الملف الطبي للطالب "${student.nameAr}"؟`
                  : `Save medical profile updates for "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await upsertHealthProfile({ studentId: student.id, branchId: student.branchId, ...hlthForm });
                  setHealthOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{language === 'ar' ? 'فصيلة الدم' : 'Blood Type'}</Label>
                <NativeSelect value={hlthForm.bloodType} onChange={(e) => setHlthForm((p) => ({ ...p, bloodType: e.target.value as typeof hlthForm.bloodType }))}>
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'شركة التأمين' : 'Insurance Provider'}</Label><Input value={hlthForm.insuranceProvider} onChange={(e) => setHlthForm((p) => ({ ...p, insuranceProvider: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الحساسية (عربي)' : 'Allergies (Arabic)'}</Label><Input value={hlthForm.allergiesAr} onChange={(e) => setHlthForm((p) => ({ ...p, allergiesAr: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الحساسية (إنجليزي)' : 'Allergies (English)'}</Label><Input dir="ltr" value={hlthForm.allergiesEn} onChange={(e) => setHlthForm((p) => ({ ...p, allergiesEn: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الأدوية المعتمدة' : 'Medications'}</Label><Input value={hlthForm.medications} onChange={(e) => setHlthForm((p) => ({ ...p, medications: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'تاريخ آخر فحص' : 'Last Checkup'}</Label><Input dir="ltr" type="date" value={hlthForm.lastCheckupDate} onChange={(e) => setHlthForm((p) => ({ ...p, lastCheckupDate: e.target.value }))} /></div>
            </div>
            <div><Label>{language === 'ar' ? 'بروتوكول الطوارئ' : 'Emergency Protocol'}</Label><Textarea value={hlthForm.emergencyProtocol} onChange={(e) => setHlthForm((p) => ({ ...p, emergencyProtocol: e.target.value }))} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setHealthOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={clinicOpen} onOpenChange={setClinicOpen}>
        <DialogContent title={language === 'ar' ? 'تسجيل زيارة للعيادة المدرسية' : 'Log Campus Clinic Visit'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل زيارة العيادة' : 'Confirm Clinic Visit',
                description: language === 'ar'
                  ? `توثيق زيارة العيادة للطالب "${student.nameAr}"؟`
                  : `Log clinic visit for "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  const now = new Date();
                  await logClinicVisit({
                    studentId: student.id,
                    branchId: student.branchId,
                    visitDate: now.toISOString().slice(0, 10),
                    visitTime: now.toTimeString().slice(0, 5),
                    symptomsEn: clinicForm.symptomsEn,
                    symptomsAr: clinicForm.symptomsAr || clinicForm.symptomsEn,
                    temperatureC: Number(clinicForm.temperatureC) || undefined,
                    actionTakenEn: clinicForm.actionTakenEn,
                    actionTakenAr: clinicForm.actionTakenAr || clinicForm.actionTakenEn,
                    guardianNotified: clinicForm.guardianNotified,
                    sentHome: clinicForm.sentHome,
                    nurseName: clinicForm.nurseName,
                  });
                  setClinicOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'الأعراض (عربي)' : 'Symptoms (Arabic)'}</Label><Input value={clinicForm.symptomsAr} onChange={(e) => setClinicForm((p) => ({ ...p, symptomsAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'الأعراض (إنجليزي)' : 'Symptoms (English)'}</Label><Input dir="ltr" value={clinicForm.symptomsEn} onChange={(e) => setClinicForm((p) => ({ ...p, symptomsEn: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'درجة الحرارة (°C)' : 'Temperature (°C)'}</Label><Input dir="ltr" type="number" step="0.1" value={clinicForm.temperatureC} onChange={(e) => setClinicForm((p) => ({ ...p, temperatureC: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'اسم الممرضة / الطبيب' : 'Nurse / Clinician'}</Label><Input value={clinicForm.nurseName} onChange={(e) => setClinicForm((p) => ({ ...p, nurseName: e.target.value }))} /></div>
            </div>
            <div><Label>{language === 'ar' ? 'الإجراء العلاجي' : 'Treatment / Action Taken'}</Label><Input value={clinicForm.actionTakenEn} onChange={(e) => setClinicForm((p) => ({ ...p, actionTakenEn: e.target.value }))} required /></div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={clinicForm.guardianNotified} onChange={(e) => setClinicForm((p) => ({ ...p, guardianNotified: e.target.checked }))} /><span>{language === 'ar' ? 'تم إشعار ولي الأمر' : 'Guardian Notified'}</span></label>
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={clinicForm.sentHome} onChange={(e) => setClinicForm((p) => ({ ...p, sentHome: e.target.checked }))} /><span>{language === 'ar' ? 'إرجاع الطالب للمنزل' : 'Sent Home'}</span></label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setClinicOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={vacOpen} onOpenChange={setVacOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة سجل تطعيم' : 'Record Student Vaccination'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل التطعيم' : 'Confirm Vaccination Record',
                description: language === 'ar'
                  ? `تسجيل لقاح "${vacForm.vaccineNameAr || vacForm.vaccineNameEn}" للطالب "${student.nameAr}"؟`
                  : `Record vaccination "${vacForm.vaccineNameEn}" for "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addVaccination({ studentId: student.id, branchId: student.branchId, ...vacForm });
                  setVacOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'اسم اللقاح (عربي)' : 'Vaccine (Arabic)'}</Label><Input value={vacForm.vaccineNameAr} onChange={(e) => setVacForm((p) => ({ ...p, vaccineNameAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'اسم اللقاح (إنجليزي)' : 'Vaccine (English)'}</Label><Input dir="ltr" value={vacForm.vaccineNameEn} onChange={(e) => setVacForm((p) => ({ ...p, vaccineNameEn: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'رقم الجرعة' : 'Dose #'}</Label><Input type="number" min={1} max={6} value={vacForm.doseNumber} onChange={(e) => setVacForm((p) => ({ ...p, doseNumber: Number(e.target.value) || 1 }))} /></div>
              <div><Label>{language === 'ar' ? 'تاريخ الجرعة' : 'Date Administered'}</Label><Input dir="ltr" type="date" value={vacForm.administeredDate} onChange={(e) => setVacForm((p) => ({ ...p, administeredDate: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setVacOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={docOpen} onOpenChange={setDocOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة مستند لملف الطالب' : 'Add Document to Student Vault'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد رفع المستند' : 'Confirm Add Document',
                description: language === 'ar'
                  ? `إضافة المستند "${docForm.titleAr || docForm.titleEn}" لملف الطالب "${student.nameAr}"؟`
                  : `Add document "${docForm.titleEn}" to "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addStudentDocument({
                    studentId: student.id,
                    branchId: student.branchId,
                    category: docForm.category,
                    titleEn: docForm.titleEn,
                    titleAr: docForm.titleAr || docForm.titleEn,
                    fileName: docForm.fileName,
                    mimeType: 'application/pdf',
                    sizeBytes: docForm.sizeBytes,
                    uploadedAt: new Date().toISOString().slice(0, 10),
                    uploadedBy: language === 'ar' ? 'شؤون الطلاب' : 'Registrar Office',
                    status: 'pending',
                    restricted: docForm.restricted,
                  });
                  setDocOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'التصنيف' : 'Category'}</Label>
              <NativeSelect value={docForm.category} onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value as typeof docForm.category }))}>
                {DOC_CATEGORIES.map((cat) => <option key={cat} value={cat}>{language === 'ar' ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={docForm.titleAr} onChange={(e) => setDocForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={docForm.titleEn} onChange={(e) => setDocForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
            </div>
            <div>
              <Label>{language === 'ar' ? 'ملف المستند (PDF / صورة)' : 'Document File (PDF / Image)'}</Label>
              <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={handleFilePick} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDocOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={linkGuardianOpen} onOpenChange={setLinkGuardianOpen}>
        <DialogContent title={language === 'ar' ? 'ربط ولي أمر بالطالب' : 'Link Guardian to Student'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد ربط ولي الأمر' : 'Confirm Link Guardian',
                description: language === 'ar'
                  ? `ربط ولي الأمر بملف الطالب "${student.nameAr}"؟`
                  : `Link guardian to "${student.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  let gId = linkForm.guardianId;
                  if (linkForm.mode === 'new') {
                    const created = addGuardian({
                      fullNameEn: linkForm.fullNameEn,
                      fullNameAr: linkForm.fullNameAr || linkForm.fullNameEn,
                      phone: linkForm.phone,
                      email: linkForm.email,
                      nationalId: linkForm.nationalId,
                      emergencyFlag: true,
                    });
                    gId = created.id;
                  }
                  if (gId) {
                    await linkGuardianToStudent(student.id, {
                      guardianId: gId,
                      relationship: linkForm.relationship,
                      isPrimary: linkForm.isPrimary,
                      pickupAuthorized: linkForm.pickupAuthorized,
                    });
                  }
                  setLinkGuardianOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="flex gap-2">
              <Button type="button" variant={linkForm.mode === 'existing' ? 'default' : 'outline'} size="sm" onClick={() => setLinkForm((p) => ({ ...p, mode: 'existing' }))}>
                {language === 'ar' ? 'ولي أمر مسجل' : 'Existing Guardian'}
              </Button>
              <Button type="button" variant={linkForm.mode === 'new' ? 'default' : 'outline'} size="sm" onClick={() => setLinkForm((p) => ({ ...p, mode: 'new' }))}>
                {language === 'ar' ? 'إضافة ولي أمر جديد' : 'New Guardian'}
              </Button>
            </div>
            {linkForm.mode === 'existing' ? (
              <div>
                <Label>{language === 'ar' ? 'اختر ولي الأمر' : 'Select Guardian'}</Label>
                <NativeSelect value={linkForm.guardianId} onChange={(e) => setLinkForm((p) => ({ ...p, guardianId: e.target.value }))}>
                  {guardians.map((g) => <option key={g.id} value={g.id}>{language === 'ar' ? g.fullNameAr : g.fullNameEn} ({g.phone})</option>)}
                </NativeSelect>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><Label>{t.students.guardianAr}</Label><Input value={linkForm.fullNameAr} onChange={(e) => setLinkForm((p) => ({ ...p, fullNameAr: e.target.value }))} required /></div>
                <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={linkForm.fullNameEn} onChange={(e) => setLinkForm((p) => ({ ...p, fullNameEn: e.target.value }))} required /></div>
                <div><Label>{t.students.phone}</Label><Input dir="ltr" value={linkForm.phone} onChange={(e) => setLinkForm((p) => ({ ...p, phone: e.target.value }))} required /></div>
                <div><Label>{t.students.email}</Label><Input dir="ltr" value={linkForm.email} onChange={(e) => setLinkForm((p) => ({ ...p, email: e.target.value }))} /></div>
              </div>
            )}
            <div>
              <Label>{language === 'ar' ? 'صلة القرابة' : 'Relationship'}</Label>
              <NativeSelect value={linkForm.relationship} onChange={(e) => setLinkForm((p) => ({ ...p, relationship: e.target.value as typeof linkForm.relationship }))}>
                <option value="father">{language === 'ar' ? 'الأب' : 'Father'}</option>
                <option value="mother">{language === 'ar' ? 'الأم' : 'Mother'}</option>
                <option value="legal_guardian">{language === 'ar' ? 'ولي أمر قانوني' : 'Legal Guardian'}</option>
                <option value="sibling">{language === 'ar' ? 'أخ / أخت بالغ' : 'Adult Sibling'}</option>
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLinkGuardianOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </ObjectPageFloorplan>
  );
}
