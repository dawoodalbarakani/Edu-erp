'use client';

import * as React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  History,
  Link2,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Unlink,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Drawer,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { LovField } from '@manara/ui';
import {
  ALLOWED_ADMISSION_TRANSITIONS,
  REQUIRED_ADMISSION_DOC_CATEGORIES,
  computeAdmissionChecklist,
  detectPotentialSiblingLinks,
  findMatchingGuardians,
  formatCurrency,
  formatNumber,
  hasExistingEnrolledSibling,
  isSafePreviewDataUrl,
  matchFeePlansForEnrollment,
  validateUploadFile,
} from '@/lib/erp/domain';
import type {
  Admission,
  AdmissionDocument,
  AdmissionDocumentCategory,
  AdmissionStage,
  GuardianRelationship,
} from '@/lib/erp/types';
import { useErp } from '../../store';
import { useOperationConfirm } from '../../operation-confirm-context';
import { StudentAvatar } from '../../student-avatar';
import { StudentPhotoEditorDialog } from '../../student-photo-studio';
import {
  DOC_CATEGORIES,
  DOC_CATEGORY_LABELS,
  DOC_STATUS_LABELS,
  PIPELINE_STAGES,
  RELATIONSHIP_LABELS,
  REVIEW_ACTION_LABELS,
  formatFileSize,
} from './admission-labels';

interface AdmissionReviewDrawerProps {
  admission: Admission | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: 'overview' | 'documents' | 'guardians' | 'timeline';
  onOpenEnrolledStudent?: () => void;
}

export function AdmissionReviewDrawer(props: AdmissionReviewDrawerProps) {
  if (!props.admission) return null;
  const resetKey = `${props.admission.id}:${props.admission.stage}:${props.defaultTab || 'overview'}:${props.open ? '1' : '0'}`;
  return <AdmissionReviewDrawerInner key={resetKey} {...props} admission={props.admission} />;
}

function AdmissionReviewDrawerInner({
  admission,
  open,
  onOpenChange,
  defaultTab = 'overview',
  onOpenEnrolledStudent,
}: Omit<AdmissionReviewDrawerProps, 'admission'> & { admission: Admission }) {
  const {
    language,
    t,
    organization,
    branches,
    students,
    guardians,
    feePlans,
    updateAdmission,
    reviewAdmissionDecision,
    uploadAdmissionDocument,
    reviewAdmissionDocument,
    deleteAdmissionDocument,
    linkGuardianToAdmission,
    unlinkGuardianFromAdmission,
    setPrimaryGuardianForAdmission,
    toggleGuardianPickupForAdmission,
    convertAdmissionToStudent,
  } = useErp();

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const [activeTab, setActiveTab] = React.useState<'overview' | 'documents' | 'guardians' | 'timeline'>(defaultTab);

  // Review form state initialized directly from props
  const [scoreInput, setScoreInput] = React.useState(
    admission.assessmentScore === null ? '' : String(admission.assessmentScore)
  );
  const [interviewDate, setInterviewDate] = React.useState(admission.interviewDate || '');
  const [interviewNotes, setInterviewNotes] = React.useState(admission.interviewNotes || '');
  const [decisionComment, setDecisionComment] = React.useState('');
  const [selectedTransition, setSelectedTransition] = React.useState<AdmissionStage | ''>(
    (ALLOWED_ADMISSION_TRANSITIONS[admission.stage] || [])[0] || ''
  );
  const [enrollSection, setEnrollSection] = React.useState(
    `${admission.targetGrade.replace(/\D/g, '') || '1'}-A`
  );
  const [autoGenerateInvoices, setAutoGenerateInvoices] = React.useState(true);

  // Document uploader state
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [docCategory, setDocCategory] = React.useState<AdmissionDocumentCategory>('birth_certificate');
  const [docTitle, setDocTitle] = React.useState('');
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = React.useState<AdmissionDocument | null>(null);
  const [rejectingDoc, setRejectingDoc] = React.useState<AdmissionDocument | null>(null);
  const [docRejectNote, setDocRejectNote] = React.useState('');
  const [deletingDoc, setDeletingDoc] = React.useState<AdmissionDocument | null>(null);
  const [photoEditorOpen, setPhotoEditorOpen] = React.useState(false);

  // Guardian linking state
  const [guardianMode, setGuardianMode] = React.useState<'none' | 'existing' | 'new'>('none');
  const [guardianSearch, setGuardianSearch] = React.useState('');
  const [linkRelationship, setLinkRelationship] = React.useState<GuardianRelationship>('father');
  const relationshipOptions = React.useMemo(
    () => (Object.keys(RELATIONSHIP_LABELS) as GuardianRelationship[]).map((relationship) => ({
      id: relationship,
      label: isAr ? RELATIONSHIP_LABELS[relationship].ar : RELATIONSHIP_LABELS[relationship].en,
    })),
    [isAr]
  );
  const [linkIsPrimary, setLinkIsPrimary] = React.useState(false);
  const [linkPickup, setLinkPickup] = React.useState(true);
  const [newGuardian, setNewGuardian] = React.useState({
    fullNameAr: '',
    fullNameEn: '',
    phone: '',
    email: '',
    nationalId: '',
    occupation: '',
    emergencyFlag: true,
  });

  const checklist = computeAdmissionChecklist(admission);
  const docs = admission.documents ?? [];
  const linkedGuardians = admission.linkedGuardians ?? [];
  const reviewHistory = admission.reviewHistory ?? [];
  const allowedTransitions = ALLOWED_ADMISSION_TRANSITIONS[admission.stage] || [];
  const branchObj = branches.find((b) => b.id === admission.branchId);
  const branchName = branchObj ? (isAr ? branchObj.nameAr : branchObj.nameEn) : admission.branchId;

  const linkedIds = new Set(linkedGuardians.map((g) => g.guardianId));
  const suggestedSiblings = detectPotentialSiblingLinks(
    guardians,
    admission.guardianPhone,
    admission.guardianEmail,
    Array.from(linkedIds)
  );
  const searchCandidates = findMatchingGuardians(guardians, guardianSearch).filter((g) => !linkedIds.has(g.id));

  const getLinkedStudentNames = (guardianId: string) =>
    students
      .filter((s) => (s.linkedGuardians ?? []).some((lg) => lg.guardianId === guardianId))
      .map((s) => (isAr ? s.nameAr : s.nameEn));

  const handleSaveEvaluation = () => {
    const parsedScore =
      scoreInput.trim() === '' ? null : Math.max(0, Math.min(100, Number(scoreInput)));
    confirmOperation({
      title: isAr ? 'تأكيد حفظ التقييم' : 'Confirm Evaluation Save',
      description: isAr
        ? `حفظ بيانات التقييم والمقابلة للمتقدم "${admission.nameAr}"؟`
        : `Save assessment and interview evaluation for "${admission.nameEn}"?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        await updateAdmission(admission.id, {
          assessmentScore: parsedScore !== null && Number.isFinite(parsedScore) ? parsedScore : null,
          interviewDate: interviewDate.trim() || undefined,
          interviewNotes: interviewNotes.trim(),
        });
      },
    });
  };

  const handleDecisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTransition) return;
    if ((selectedTransition === 'rejected' || selectedTransition === 'inquiry') && !decisionComment.trim()) {
      return;
    }
    const nextStage = selectedTransition;
    const isDestructive = nextStage === 'rejected';
    confirmOperation({
      title: nextStage === 'enrolled'
        ? (isAr ? 'تأكيد قيد الطالب رسمياً' : 'Confirm Student Enrollment')
        : nextStage === 'rejected'
          ? (isAr ? 'تأكيد رفض طلب القبول' : 'Confirm Application Rejection')
          : (isAr ? 'تأكيد قرار المراجعة' : 'Confirm Review Decision'),
      description: isAr
        ? `تنفيذ الانتقال إلى مرحلة "${t.admissions.stages[nextStage]}" للمتقدم "${admission.nameAr}"؟`
        : `Move "${admission.nameEn}" to stage "${t.admissions.stages[nextStage]}"?`,
      confirmLabel: nextStage === 'enrolled'
        ? (isAr ? 'اعتماد القيد' : 'Enroll Student')
        : nextStage === 'rejected'
          ? (isAr ? 'تأكيد الرفض' : 'Confirm Reject')
          : (isAr ? 'اعتماد القرار' : 'Confirm Decision'),
      destructive: isDestructive,
      onConfirm: async () => {
        if (nextStage === 'enrolled') {
          const studentId = await convertAdmissionToStudent(admission.id, { section: enrollSection, autoGenerateInvoices });
          if (studentId && onOpenEnrolledStudent) onOpenEnrolledStudent();
          return;
        }
        const parsedScore =
          scoreInput.trim() === '' ? null : Math.max(0, Math.min(100, Number(scoreInput)));
        await reviewAdmissionDecision(admission.id, {
          nextStage,
          comment: decisionComment.trim(),
          assessmentScore: parsedScore !== null && Number.isFinite(parsedScore) ? parsedScore : admission.assessmentScore,
          interviewDate: interviewDate.trim() || admission.interviewDate,
          interviewNotes: interviewNotes.trim(),
          decisionReason: nextStage === 'rejected' ? decisionComment.trim() : undefined,
        });
        setDecisionComment('');
      },
    });
  };

  const processSelectedFile = (file: File) => {
    setUploadError(null);
    const check = validateUploadFile({ name: file.name, type: file.type, size: file.size });
    if (!check.valid) {
      const msgMap: Record<string, { ar: string; en: string }> = {
        empty: { ar: 'الملف فارغ ولا يمكن رفعه.', en: 'The selected file is empty.' },
        too_large: { ar: 'يتجاوز حجم الملف الحد الأقصى المسموح (5 ميجابايت).', en: 'File exceeds the 5 MB maximum limit.' },
        invalid_type: { ar: 'صيغة الملف غير مدعومة. المسموح: PDF، JPG، PNG، WebP.', en: 'Unsupported file type. Allowed: PDF, JPG, PNG, WebP.' },
        invalid_extension: { ar: 'امتداد الملف غير مسموح به.', en: 'Unsupported file extension.' },
      };
      const localized = check.error ? msgMap[check.error] : msgMap.invalid_type;
      setUploadError(isAr ? localized.ar : localized.en);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : undefined;
      const safePreview = rawUrl && isSafePreviewDataUrl(rawUrl) ? rawUrl : undefined;
      void uploadAdmissionDocument(admission.id, {
        category: docCategory,
        title: docTitle.trim() || (isAr ? DOC_CATEGORY_LABELS[docCategory].ar : DOC_CATEGORY_LABELS[docCategory].en),
        fileName: check.sanitizedName,
        mimeType: file.type.toLowerCase(),
        sizeBytes: file.size,
        dataUrl: safePreview,
      });
      setDocTitle('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.onerror = () => {
      setUploadError(isAr ? 'تعذرت قراءة الملف المختار.' : 'Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleLinkExisting = (guardianId: string) => {
    const grd = guardians.find((g) => g.id === guardianId);
    confirmOperation({
      title: isAr ? 'تأكيد ربط ولي الأمر' : 'Confirm Guardian Link',
      description: isAr
        ? `ربط ولي الأمر "${grd?.fullNameAr || guardianId}" بطلب القبول؟`
        : `Link guardian "${grd?.fullNameEn || guardianId}" to this application?`,
      confirmLabel: isAr ? 'ربط' : 'Link',
      destructive: false,
      onConfirm: async () => {
        await linkGuardianToAdmission(admission.id, {
          guardianId,
          relationship: linkRelationship,
          isPrimary: linkIsPrimary || linkedGuardians.length === 0,
          pickupAuthorized: linkPickup,
        });
        setGuardianMode('none');
        setGuardianSearch('');
      },
    });
  };

  const handleCreateAndLinkGuardian = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuardian.fullNameAr.trim() || !newGuardian.fullNameEn.trim() || !newGuardian.phone.trim()) return;
    const payload = { ...newGuardian };
    confirmOperation({
      title: isAr ? 'تأكيد إنشاء وربط ولي أمر' : 'Confirm Create & Link Guardian',
      description: isAr
        ? `إنشاء سجل ولي الأمر "${payload.fullNameAr.trim()}" وربطه بالطلب؟`
        : `Create guardian "${payload.fullNameEn.trim()}" and link to this application?`,
      confirmLabel: isAr ? 'إنشاء وربط' : 'Create & Link',
      destructive: false,
      onConfirm: async () => {
        await linkGuardianToAdmission(admission.id, {
          newGuardian: {
            fullNameAr: payload.fullNameAr.trim(),
            fullNameEn: payload.fullNameEn.trim(),
            phone: payload.phone.trim(),
            email: payload.email.trim(),
            nationalId: payload.nationalId.trim(),
            occupation: payload.occupation.trim(),
            emergencyFlag: payload.emergencyFlag,
          },
          relationship: linkRelationship,
          isPrimary: linkIsPrimary || linkedGuardians.length === 0,
          pickupAuthorized: linkPickup,
        });
        setNewGuardian({
          fullNameAr: '',
          fullNameEn: '',
          phone: '',
          email: '',
          nationalId: '',
          occupation: '',
          emergencyFlag: true,
        });
        setGuardianMode('none');
      },
    });
  };

  const currentPipelineIdx = PIPELINE_STAGES.indexOf(admission.stage);

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
        title={isAr ? admission.nameAr : admission.nameEn}
        description={`${admission.applicantNo} · ${branchName} · ${admission.targetGrade}`}
      >
        <div className="space-y-5">
          {/* Header status & completion progress */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/25 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setPhotoEditorOpen(true)}
                aria-label={isAr ? 'تحديث صورة المتقدم' : 'Update applicant photo'}
                className="shrink-0 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
              >
                <StudentAvatar
                  name={isAr ? admission.nameAr : admission.nameEn}
                  photoUrl={admission.photoUrl}
                  size="md"
                />
              </button>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs text-muted-foreground">{isAr ? 'المرحلة الحالية' : 'Current Stage'}</div>
                <StatusText
                  tone={
                    admission.stage === 'enrolled' || admission.stage === 'approved'
                      ? 'success'
                      : admission.stage === 'rejected'
                        ? 'danger'
                        : admission.stage === 'interview'
                          ? 'primary'
                          : 'warning'
                  }
                  label={t.admissions.stages[admission.stage]}
                />
              </div>
            </div>
            <div className="min-w-[160px] flex-1 max-w-[240px]">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">{isAr ? 'جاهزية الملف' : 'File Readiness'}</span>
                <span className="font-semibold tabular-nums">{formatNumber(checklist.completionPercent, language)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-border overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    checklist.completionPercent >= 90
                      ? 'bg-[var(--success)]'
                      : checklist.completionPercent >= 50
                        ? 'bg-primary'
                        : 'bg-[var(--warning)]'
                  }`}
                  style={{ width: `${checklist.completionPercent}%` }}
                />
              </div>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
            <TabsList>
              <TabsTrigger value="overview" className="text-xs sm:text-sm">
                {isAr ? 'المراجعة والقرار' : 'Review & Decision'}
              </TabsTrigger>
              <TabsTrigger value="documents" className="text-xs sm:text-sm">
                {isAr ? `المستندات (${checklist.verifiedRequiredCount}/${checklist.requiredTotal})` : `Documents (${checklist.verifiedRequiredCount}/${checklist.requiredTotal})`}
              </TabsTrigger>
              <TabsTrigger value="guardians" className="text-xs sm:text-sm">
                {isAr ? `أولياء الأمور (${linkedGuardians.length})` : `Guardians (${linkedGuardians.length})`}
              </TabsTrigger>
              <TabsTrigger value="timeline" className="text-xs sm:text-sm">
                {isAr ? `السجل (${reviewHistory.length})` : `Timeline (${reviewHistory.length})`}
              </TabsTrigger>
            </TabsList>

            {/* ================= TAB 1: OVERVIEW & REVIEW ================= */}
            <TabsContent value="overview" className="space-y-5">
              {/* Workflow Stepper */}
              <div className="grid grid-cols-5 gap-1.5">
                {PIPELINE_STAGES.map((stage, idx) => {
                  const isCompleted = currentPipelineIdx > idx;
                  const isCurrent = admission.stage === stage;
                  return (
                    <div
                      key={stage}
                      className={`rounded-md border px-2 py-2 text-center text-[11px] font-medium transition-colors ${
                        isCurrent
                          ? 'border-primary bg-primary/10 text-primary'
                          : isCompleted
                            ? 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
                            : 'border-border bg-card text-muted-foreground'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 mb-0.5">
                        {isCompleted ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <span className="tabular-nums">{idx + 1}</span>}
                      </div>
                      <div className="truncate">{t.admissions.stages[stage]}</div>
                    </div>
                  );
                })}
              </div>

              {/* Readiness Checklist */}
              <div className="rounded-lg border border-border bg-card divide-y divide-border text-sm">
                <div className="px-4 py-2.5 bg-muted/35 text-xs font-semibold text-foreground">
                  {isAr ? 'قائمة التحقق من متطلبات القبول' : 'Admission Readiness Checklist'}
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">{isAr ? 'المستندات الإلزامية المعتمدة' : 'Required documents verified'}</span>
                  <StatusText
                    tone={checklist.verifiedRequiredCount === checklist.requiredTotal ? 'success' : 'warning'}
                    label={`${checklist.verifiedRequiredCount} / ${checklist.requiredTotal}`}
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">{isAr ? 'ربط ولي الأمر الرئيسي' : 'Primary guardian linked'}</span>
                  <StatusText
                    tone={checklist.hasPrimaryGuardian ? 'success' : 'danger'}
                    label={checklist.hasPrimaryGuardian ? (isAr ? 'مكتمل' : 'Linked') : (isAr ? 'غير مرتبط' : 'Missing')}
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">{isAr ? 'درجة اختبار القبول' : 'Placement assessment score'}</span>
                  <StatusText
                    tone={checklist.hasAssessmentScore ? ((admission.assessmentScore ?? 0) >= 60 ? 'success' : 'danger') : 'warning'}
                    label={checklist.hasAssessmentScore ? `${admission.assessmentScore}%` : (isAr ? 'لم تُرصد' : 'Pending')}
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">{isAr ? 'موعد المقابلة الشخصية' : 'Family interview scheduled'}</span>
                  <StatusText
                    tone={checklist.hasInterviewDate ? 'success' : 'neutral'}
                    label={checklist.hasInterviewDate ? admission.interviewDate! : (isAr ? 'غير محدد' : 'Not scheduled')}
                  />
                </div>
              </div>

              {/* Applicant Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs rounded-lg border border-border p-4 bg-card">
                <div>
                  <div className="text-muted-foreground">{isAr ? 'تاريخ التقديم' : 'Submitted'}</div>
                  <div className="font-medium mt-0.5 tabular-nums text-start"><span dir="ltr">{admission.submittedDate}</span></div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'الجنس' : 'Gender'}</div>
                  <div className="font-medium mt-0.5">
                    {admission.gender === 'female' ? (isAr ? 'أنثى' : 'Female') : (isAr ? 'ذكر' : 'Male')}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'تاريخ الميلاد' : 'Date of Birth'}</div>
                  <div className="font-medium mt-0.5 tabular-nums text-start"><span dir="ltr">{admission.dob || '—'}</span></div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'الجنسية' : 'Nationality'}</div>
                  <div className="font-medium mt-0.5">{admission.nationality || '—'}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-muted-foreground">{isAr ? 'المدرسة السابقة' : 'Previous School'}</div>
                  <div className="font-medium mt-0.5">{admission.previousSchool || '—'}</div>
                </div>
              </div>

              {/* Assessment & Interview Evaluation */}
              <div className="rounded-lg border border-border p-4 space-y-3 bg-card">
                <div className="text-xs font-semibold text-foreground">
                  {isAr ? 'التقييم الأكاديمي والمقابلة الشخصية' : 'Assessment & Interview Evaluation'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{t.admissions.score} (0–100)</Label>
                    <Input
                      dir="ltr"
                      type="number"
                      min={0}
                      max={100}
                      value={scoreInput}
                      onChange={(e) => setScoreInput(e.target.value)}
                      disabled={admission.stage === 'enrolled'}
                    />
                  </div>
                  <div>
                    <Label>{isAr ? 'تاريخ المقابلة' : 'Interview Date'}</Label>
                    <Input
                      dir="ltr"
                      type="date"
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      disabled={admission.stage === 'enrolled'}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>{isAr ? 'ملاحظات لجنة المقابلة' : 'Interview Notes'}</Label>
                    <Textarea
                      dir="auto"
                      value={interviewNotes}
                      onChange={(e) => setInterviewNotes(e.target.value)}
                      placeholder={isAr ? 'توصية اللجنة، نقاط القوة، أو أي ملاحظات أكاديمية...' : 'Committee notes, placement recommendations...'}
                      disabled={admission.stage === 'enrolled'}
                    />
                  </div>
                </div>
                {admission.stage !== 'enrolled' ? (
                  <div className="flex justify-end">
                    <Button variant="outline" size="sm" onClick={() => void handleSaveEvaluation()}>
                      {isAr ? 'حفظ بيانات التقييم' : 'Save Evaluation'}
                    </Button>
                  </div>
                ) : null}
              </div>

              {/* Reviewer Decision Composer */}
              {admission.stage === 'enrolled' ? (
                <div className="rounded-lg border border-[var(--success)]/40 bg-[var(--success)]/5 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-[var(--success)] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{isAr ? 'تم قيد الطالب رسمياً' : 'Applicant Enrolled'}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isAr
                        ? 'تم نقل أولياء الأمور والمستندات المعتمدة إلى سجل الطلاب.'
                        : 'Linked guardians and verified documents have been transferred to SIS.'}
                    </p>
                  </div>
                  {onOpenEnrolledStudent ? (
                    <Button size="sm" variant="outline" onClick={onOpenEnrolledStudent}>
                      <span>{isAr ? 'فتح سجل الطلاب' : 'View in Students'}</span>
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </Button>
                  ) : null}
                </div>
              ) : (
                <form onSubmit={(e) => void handleDecisionSubmit(e)} className="rounded-lg border border-primary/25 bg-primary/5 p-4 space-y-3">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>{isAr ? 'اتخاذ قرار المراجعة والانتقال للمرحلة التالية' : 'Record Review Decision'}</span>
                  </div>

                  {!checklist.readyForApproval && selectedTransition === 'approved' ? (
                    <div className="flex items-start gap-2 rounded-md border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3 py-2 text-xs text-foreground">
                      <AlertCircle className="h-4 w-4 text-[var(--warning)] shrink-0 mt-0.5" />
                      <span>
                        {isAr
                          ? 'تنبيه: بعض المستندات الإلزامية أو ولي الأمر الرئيسي أو درجة الاختبار لم تكتمل بعد. يمكنك المتابعة مع تسجيل مبرر واضح.'
                          : 'Note: Some required documents, primary guardian link, or assessment score are still incomplete. Document your override reason below.'}
                      </span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label>{isAr ? 'الإجراء / المرحلة المستهدفة' : 'Target Stage / Action'}</Label>
                      <NativeSelect
                        value={selectedTransition}
                        onChange={(e) => setSelectedTransition(e.target.value as AdmissionStage)}
                      >
                        {allowedTransitions.map((st) => (
                          <option key={st} value={st}>
                            {st === 'enrolled'
                              ? (isAr ? 'قيد رسمي وتحويل إلى طالب' : 'Enroll & Convert to Student')
                              : st === 'inquiry' && admission.stage === 'rejected'
                                ? (isAr ? 'إعادة فتح الطلب (استفسار)' : 'Reopen Application (Inquiry)')
                                : t.admissions.stages[st]}
                          </option>
                        ))}
                      </NativeSelect>
                    </div>
                    {selectedTransition === 'enrolled' ? (
                      <div>
                        <Label>{isAr ? 'الشعبة الدراسية عند القيد' : 'Assigned Section'}</Label>
                        <Input
                          dir="ltr"
                          value={enrollSection}
                          onChange={(e) => setEnrollSection(e.target.value)}
                          placeholder="10-A"
                          required
                        />
                      </div>
                    ) : null}
                  </div>

                  {selectedTransition === 'enrolled' ? (() => {
                    const matchedPlans = matchFeePlansForEnrollment(feePlans, admission.branchId, admission.targetGrade);
                    const hasSibling = hasExistingEnrolledSibling(students, linkedGuardians, undefined, admission.guardianPhone);
                    const previewPlan = matchedPlans[0];
                    const discountAmt = previewPlan && hasSibling && previewPlan.siblingDiscountPercent > 0
                      ? Math.round((previewPlan.annualAmount * previewPlan.siblingDiscountPercent) / 100)
                      : 0;
                    return (
                      <div className="rounded-md border border-border bg-card p-3 space-y-2 text-xs">
                        <label className="inline-flex items-center gap-2 font-medium text-foreground cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={autoGenerateInvoices}
                            onChange={(e) => setAutoGenerateInvoices(e.target.checked)}
                          />
                          <span>
                            {isAr ? 'إصدار فاتورة الرسوم وجدول الأقساط تلقائياً عند القيد' : 'Auto-generate term invoice & installments upon enrollment'}
                          </span>
                        </label>
                        {autoGenerateInvoices && previewPlan ? (
                          <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 ps-5">
                            <span>
                              {isAr ? previewPlan.nameAr : previewPlan.nameEn} ({previewPlan.installmentsCount} {isAr ? 'أقساط' : 'installments'})
                              {hasSibling && discountAmt > 0 ? ` · ${isAr ? `خصم إخوة ${previewPlan.siblingDiscountPercent}%` : `${previewPlan.siblingDiscountPercent}% sibling discount`}` : ''}
                            </span>
                            <span className="font-semibold text-foreground tabular-nums">
                              {formatCurrency(previewPlan.annualAmount - discountAmt, organization.currency, language)}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })() : null}

                  <div>
                    <Label>
                      {selectedTransition === 'rejected' || selectedTransition === 'inquiry'
                        ? (isAr ? 'مبرر القرار (إلزامي)' : 'Decision Reason (Required)')
                        : (isAr ? 'ملاحظات المراجع' : 'Reviewer Comment')}
                    </Label>
                    <Textarea
                      value={decisionComment}
                      onChange={(e) => setDecisionComment(e.target.value)}
                      required={selectedTransition === 'rejected' || selectedTransition === 'inquiry'}
                      placeholder={
                        selectedTransition === 'rejected'
                          ? (isAr ? 'اذكر سبب الرفض بوضوح لتسجيله في ملف المتقدم...' : 'Provide clear rejection reason for the review audit log...')
                          : (isAr ? 'اكتب توصية أو تعليق المراجعة...' : 'Add review notes or next steps...')
                      }
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button
                      type="submit"
                      variant={selectedTransition === 'rejected' ? 'destructive' : 'default'}
                    >
                      {selectedTransition === 'enrolled' ? (
                        <UserCheck className="h-4 w-4" />
                      ) : selectedTransition === 'rejected' ? (
                        <XCircle className="h-4 w-4" />
                      ) : selectedTransition === 'inquiry' && admission.stage === 'rejected' ? (
                        <RotateCcw className="h-4 w-4" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                      <span>
                        {selectedTransition === 'enrolled'
                          ? (isAr ? 'اعتماد القيد وإنشاء ملف الطالب' : 'Enroll Student')
                          : selectedTransition === 'approved'
                            ? (isAr ? 'اعتماد قبول الطالب' : 'Approve Admission')
                            : selectedTransition === 'rejected'
                              ? (isAr ? 'تأكيد رفض الطلب' : 'Reject Application')
                              : (isAr ? 'تسجيل القرار والانتقال' : 'Save & Advance Stage')}
                      </span>
                    </Button>
                  </div>
                </form>
              )}
            </TabsContent>

            {/* ================= TAB 2: DOCUMENTS ================= */}
            <TabsContent value="documents" className="space-y-5">
              {/* Required checklist strip */}
              <div className="grid grid-cols-2 gap-2">
                {REQUIRED_ADMISSION_DOC_CATEGORIES.map((cat) => {
                  const verified = docs.some((d) => d.category === cat && d.status === 'verified');
                  const pending = !verified && docs.some((d) => d.category === cat && d.status === 'pending');
                  const rejected = !verified && !pending && docs.some((d) => d.category === cat && d.status === 'rejected');
                  return (
                    <div
                      key={cat}
                      className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs ${
                        verified
                          ? 'border-[var(--success)]/40 bg-[var(--success)]/5'
                          : rejected
                            ? 'border-[var(--danger)]/40 bg-[var(--danger)]/5'
                            : 'border-border bg-card'
                      }`}
                    >
                      <span className="truncate font-medium">{isAr ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}</span>
                      {verified ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                      ) : pending ? (
                        <Clock className="h-3.5 w-3.5 text-[var(--warning)] shrink-0" />
                      ) : rejected ? (
                        <XCircle className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* File Uploader */}
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Upload className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'رفع مستند قبول جديد' : 'Upload Admission Document'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{isAr ? 'تصنيف المستند' : 'Document Category'}</Label>
                    <NativeSelect
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value as AdmissionDocumentCategory)}
                    >
                      {DOC_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {isAr ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'عنوان المستند (اختياري)' : 'Document Title (Optional)'}</Label>
                    <Input
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder={isAr ? DOC_CATEGORY_LABELS[docCategory].ar : DOC_CATEGORY_LABELS[docCategory].en}
                    />
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processSelectedFile(file);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
                    dragActive
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-muted/20 hover:border-primary/50 hover:bg-muted/35'
                  }`}
                >
                  <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                  <p className="text-xs font-medium text-foreground">
                    {isAr ? 'اسحب الملف وأفلته هنا أو انقر للاختيار' : 'Drag and drop file here, or click to browse'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {isAr ? (
                      <>
                        الصيغ المسموحة: <span dir="ltr" className="inline-block">PDF, JPG, PNG, WebP</span> · الحد الأقصى 5 ميجابايت
                      </>
                    ) : (
                      'Allowed: PDF, JPG, PNG, WebP · Max size 5 MB'
                    )}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) processSelectedFile(file);
                    }}
                  />
                </div>

                {uploadError ? (
                  <div className="flex items-center gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                ) : null}
              </div>

              {/* Uploaded Document List */}
              <div className="space-y-2.5">
                {docs.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    <FileText className="h-7 w-7 mx-auto mb-2 opacity-60" />
                    <p>{isAr ? 'لم يتم رفع أي مستندات بعد لهذا الطلب.' : 'No documents uploaded for this application yet.'}</p>
                  </div>
                ) : (
                  docs.map((doc) => (
                    <div key={doc.id} className="rounded-lg border border-border bg-card p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex items-start gap-2.5">
                          <FileCheck2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-foreground truncate">{doc.title}</div>
                            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span>{isAr ? DOC_CATEGORY_LABELS[doc.category].ar : DOC_CATEGORY_LABELS[doc.category].en}</span>
                              <span dir="ltr" className="font-mono">{doc.fileName}</span>
                              <span className="tabular-nums">{formatFileSize(doc.sizeBytes, language)}</span>
                            </div>
                          </div>
                        </div>
                        <StatusText
                          tone={doc.status === 'verified' ? 'success' : doc.status === 'rejected' ? 'danger' : 'warning'}
                          label={isAr ? DOC_STATUS_LABELS[doc.status].ar : DOC_STATUS_LABELS[doc.status].en}
                          className="shrink-0"
                        />
                      </div>

                      {doc.reviewNote ? (
                        <div className="rounded bg-muted/45 px-3 py-1.5 text-xs text-muted-foreground">
                          {doc.reviewNote}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {doc.uploadedBy} · <span dir="ltr">{doc.uploadedAt}</span>
                        </span>
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setPreviewDoc(doc)}>
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isAr ? 'معاينة' : 'Preview'}</span>
                          </Button>
                          {doc.status !== 'verified' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                confirmOperation({
                                  title: isAr ? 'تأكيد اعتماد المستند' : 'Confirm Document Verification',
                                  description: isAr
                                    ? `اعتماد المستند "${doc.title}" كوثيقة موثقة؟`
                                    : `Mark document "${doc.title}" as verified?`,
                                  confirmLabel: isAr ? 'اعتماد' : 'Verify',
                                  destructive: false,
                                  onConfirm: async () => {
                                    await reviewAdmissionDocument(admission.id, doc.id, 'verified');
                                  },
                                })
                              }
                            >
                              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                              <span>{isAr ? 'اعتماد' : 'Verify'}</span>
                            </Button>
                          ) : null}
                          {doc.status !== 'rejected' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-[var(--warning)]"
                              onClick={() => {
                                setRejectingDoc(doc);
                                setDocRejectNote('');
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>{t.reject}</span>
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => setDeletingDoc(doc)}
                            aria-label={t.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>

            {/* ================= TAB 3: GUARDIAN LINKING ================= */}
            <TabsContent value="guardians" className="space-y-4">
              {/* Auto-suggested Sibling Guardians */}
              {suggestedSiblings.length > 0 ? (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
                    <Users className="h-4 w-4" />
                    <span>
                      {isAr
                        ? 'تم اكتشاف أولياء أمور مطابقين مسجلين مسبقاً (إخوة محتملون)'
                        : 'Matching Existing Guardians Detected (Possible Sibling)'}
                    </span>
                  </div>
                  {suggestedSiblings.map((sg) => {
                    const sibs = getLinkedStudentNames(sg.id);
                    return (
                      <div key={sg.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium">{isAr ? sg.fullNameAr : sg.fullNameEn}</div>
                          <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-2">
                            <span dir="ltr" className="tabular-nums">{sg.phone}</span>
                            {sibs.length > 0 ? (
                              <span>{isAr ? `أبناء مسجلون: ${sibs.join('، ')}` : `Current students: ${sibs.join(', ')}`}</span>
                            ) : null}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() =>
                            confirmOperation({
                              title: isAr ? 'تأكيد ربط ولي الأمر' : 'Confirm Guardian Link',
                              description: isAr
                                ? `ربط ولي الأمر "${sg.fullNameAr}" بهذا الطلب؟`
                                : `Link guardian "${sg.fullNameEn}" to this application?`,
                              confirmLabel: isAr ? 'ربط مباشر' : 'Link Guardian',
                              destructive: false,
                              onConfirm: async () => {
                                await linkGuardianToAdmission(admission.id, {
                                  guardianId: sg.id,
                                  relationship: 'father',
                                  isPrimary: linkedGuardians.length === 0,
                                  pickupAuthorized: true,
                                });
                              },
                            })
                          }
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>{isAr ? 'ربط مباشر' : 'Link Guardian'}</span>
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Linked Guardians List */}
              <div className="space-y-2.5">
                {linkedGuardians.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    <Users className="h-7 w-7 mx-auto mb-2 opacity-60" />
                    <p>{isAr ? 'لا يوجد أولياء أمور مرتبطين بهذا الطلب حتى الآن.' : 'No guardians are linked to this application yet.'}</p>
                    <p className="text-xs mt-1">
                      {isAr ? (
                        <>
                          بيانات التواصل المبدئية: {admission.guardianNameAr} (<span dir="ltr" className="inline-block tabular-nums">{admission.guardianPhone}</span>)
                        </>
                      ) : (
                        <>
                          Initial contact: {admission.guardianNameEn} (<span dir="ltr" className="inline-block tabular-nums">{admission.guardianPhone}</span>)
                        </>
                      )}
                    </p>
                  </div>
                ) : (
                  linkedGuardians.map((link) => {
                    const grd = guardians.find((g) => g.id === link.guardianId);
                    if (!grd) return null;
                    const sibs = getLinkedStudentNames(grd.id);
                    return (
                      <div key={link.guardianId} className="rounded-lg border border-border bg-card p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-foreground">{isAr ? grd.fullNameAr : grd.fullNameEn}</span>
                              <span className="text-[11px] font-medium text-muted-foreground">
                                ({isAr ? RELATIONSHIP_LABELS[link.relationship].ar : RELATIONSHIP_LABELS[link.relationship].en})
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                              <span dir="ltr" className="tabular-nums">{grd.phone}</span>
                              {grd.email ? <span dir="ltr">{grd.email}</span> : null}
                              {grd.nationalId ? <span dir="ltr" className="font-mono">ID: {grd.nationalId}</span> : null}
                            </div>
                            {sibs.length > 0 ? (
                              <div className="text-[11px] text-primary mt-1">
                                {isAr ? `أبناء مسجلون بالنظام: ${sibs.join('، ')}` : `Linked enrolled students: ${sibs.join(', ')}`}
                              </div>
                            ) : null}
                          </div>
                          {link.isPrimary ? (
                            <StatusText tone="success" label={isAr ? 'رئيسي' : 'Primary'} />
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={link.pickupAuthorized}
                              onChange={() => void toggleGuardianPickupForAdmission(admission.id, link.guardianId)}
                              className="rounded border-input"
                            />
                            <span>{isAr ? 'مصرح باستلام الطالب' : 'Authorized for pickup'}</span>
                          </label>
                          <div className="inline-flex items-center gap-1">
                            {!link.isPrimary ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  confirmOperation({
                                    title: isAr ? 'تأكيد تعيين ولي الأمر الرئيسي' : 'Confirm Primary Guardian',
                                    description: isAr
                                      ? `تعيين "${grd.fullNameAr}" كولي أمر رئيسي لهذا الطلب؟`
                                      : `Set "${grd.fullNameEn}" as the primary guardian for this application?`,
                                    confirmLabel: isAr ? 'تعيين كرئيسي' : 'Set Primary',
                                    destructive: false,
                                    onConfirm: async () => {
                                      await setPrimaryGuardianForAdmission(admission.id, link.guardianId);
                                    },
                                  })
                                }
                              >
                                <Star className="h-3.5 w-3.5" />
                                <span>{isAr ? 'تعيين كرئيسي' : 'Set Primary'}</span>
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() =>
                                confirmOperation({
                                  title: isAr ? 'تأكيد إلغاء ربط ولي الأمر' : 'Confirm Unlink Guardian',
                                  description: isAr
                                    ? `إلغاء ربط "${grd.fullNameAr}" من طلب القبول؟`
                                    : `Unlink "${grd.fullNameEn}" from this application?`,
                                  confirmLabel: isAr ? 'إلغاء الربط' : 'Unlink',
                                  destructive: true,
                                  onConfirm: async () => {
                                    await unlinkGuardianFromAdmission(admission.id, link.guardianId);
                                  },
                                })
                              }
                            >
                              <Unlink className="h-3.5 w-3.5" />
                              <span>{isAr ? 'إلغاء الربط' : 'Unlink'}</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Action buttons to link existing or create new guardian */}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={guardianMode === 'existing' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setGuardianMode(guardianMode === 'existing' ? 'none' : 'existing')}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{isAr ? 'ربط ولي أمر مسجل' : 'Link Existing Guardian'}</span>
                </Button>
                <Button
                  variant={guardianMode === 'new' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setGuardianMode(guardianMode === 'new' ? 'none' : 'new');
                    setNewGuardian((prev) => ({
                      ...prev,
                      fullNameAr: prev.fullNameAr || admission.guardianNameAr,
                      fullNameEn: prev.fullNameEn || admission.guardianNameEn,
                      phone: prev.phone || admission.guardianPhone,
                      email: prev.email || admission.guardianEmail || '',
                    }));
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إنشاء وربط ولي أمر جديد' : 'Create & Link New Guardian'}</span>
                </Button>
              </div>

              {/* Link Existing Search Panel */}
              {guardianMode === 'existing' ? (
                <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <LovField
                        value={linkRelationship}
                        options={relationshipOptions}
                        label={isAr ? 'صلة القرابة' : 'Relationship'}
                        placeholder={isAr ? 'اختر صلة القرابة' : 'Select relationship'}
                        searchPlaceholder={isAr ? 'ابحث عن صلة القرابة' : 'Search relationships'}
                        emptyMessage={isAr ? 'لا توجد صلات قرابة مطابقة' : 'No matching relationships'}
                        dir={isAr ? 'rtl' : 'ltr'}
                        onValueChange={(option) => option && setLinkRelationship(option.id as GuardianRelationship)}
                      />
                    </div>
                    <div className="flex items-end gap-4 pb-1.5">
                      <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input type="checkbox" checked={linkIsPrimary} onChange={(e) => setLinkIsPrimary(e.target.checked)} />
                        <span>{isAr ? 'رئيسي' : 'Primary'}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input type="checkbox" checked={linkPickup} onChange={(e) => setLinkPickup(e.target.checked)} />
                        <span>{isAr ? 'مصرح بالاستلام' : 'Pickup'}</span>
                      </label>
                    </div>
                  </div>
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
                    <Input
                      className="ps-8"
                      value={guardianSearch}
                      onChange={(e) => setGuardianSearch(e.target.value)}
                      placeholder={isAr ? 'ابحث بالاسم أو الجوال أو رقم الهوية...' : 'Search by name, phone, email, or National ID...'}
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-border rounded-md border border-border">
                    {searchCandidates.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground">{isAr ? 'لا توجد نتائج مطابقة.' : 'No matching guardians found.'}</div>
                    ) : (
                      searchCandidates.map((grd) => (
                        <div key={grd.id} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/35">
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-foreground truncate">{isAr ? grd.fullNameAr : grd.fullNameEn}</div>
                            <div className="text-[11px] text-muted-foreground tabular-nums text-start"><span dir="ltr">{grd.phone} · {grd.nationalId}</span></div>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => void handleLinkExisting(grd.id)}>
                            <Link2 className="h-3.5 w-3.5" />
                            <span>{isAr ? 'ربط' : 'Link'}</span>
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}

              {/* Create & Link New Guardian Form */}
              {guardianMode === 'new' ? (
                <form onSubmit={(e) => void handleCreateAndLinkGuardian(e)} className="rounded-lg border border-border bg-card p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><Label>{t.students.guardianAr}</Label><Input value={newGuardian.fullNameAr} onChange={(e) => setNewGuardian({ ...newGuardian, fullNameAr: e.target.value })} required /></div>
                    <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={newGuardian.fullNameEn} onChange={(e) => setNewGuardian({ ...newGuardian, fullNameEn: e.target.value })} required /></div>
                    <div><LovField value={linkRelationship} options={relationshipOptions} label={isAr ? 'صلة القرابة' : 'Relationship'} placeholder={isAr ? 'اختر صلة القرابة' : 'Select relationship'} searchPlaceholder={isAr ? 'ابحث عن صلة القرابة' : 'Search relationships'} emptyMessage={isAr ? 'لا توجد صلات قرابة مطابقة' : 'No matching relationships'} dir={isAr ? 'rtl' : 'ltr'} onValueChange={(option) => option && setLinkRelationship(option.id as GuardianRelationship)} /></div>
                    <div><Label>{t.students.phone}</Label><Input dir="ltr" value={newGuardian.phone} onChange={(e) => setNewGuardian({ ...newGuardian, phone: e.target.value })} required /></div>
                    <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={newGuardian.email} onChange={(e) => setNewGuardian({ ...newGuardian, email: e.target.value })} /></div>
                    <div><Label>{isAr ? 'رقم الهوية / الإقامة' : 'National ID'}</Label><Input dir="ltr" value={newGuardian.nationalId} onChange={(e) => setNewGuardian({ ...newGuardian, nationalId: e.target.value })} /></div>
                    <div className="sm:col-span-2"><Label>{isAr ? 'جهة العمل / المهنة' : 'Occupation'}</Label><Input value={newGuardian.occupation} onChange={(e) => setNewGuardian({ ...newGuardian, occupation: e.target.value })} /></div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={linkIsPrimary} onChange={(e) => setLinkIsPrimary(e.target.checked)} /><span>{isAr ? 'تعيين كولي أمر رئيسي' : 'Set as Primary Guardian'}</span></label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={linkPickup} onChange={(e) => setLinkPickup(e.target.checked)} /><span>{isAr ? 'مصرح بالاستلام' : 'Pickup Authorized'}</span></label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={newGuardian.emergencyFlag} onChange={(e) => setNewGuardian({ ...newGuardian, emergencyFlag: e.target.checked })} /><span>{isAr ? 'جهة اتصال للطوارئ' : 'Emergency Contact'}</span></label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setGuardianMode('none')}>{t.cancel}</Button>
                    <Button type="submit" size="sm">{isAr ? 'إنشاء وربط' : 'Create & Link'}</Button>
                  </div>
                </form>
              ) : null}
            </TabsContent>

            {/* ================= TAB 4: REVIEW TIMELINE ================= */}
            <TabsContent value="timeline" className="space-y-3">
              {reviewHistory.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  <History className="h-7 w-7 mx-auto mb-2 opacity-60" />
                  <p>{isAr ? 'لا توجد أحداث مسجلة بعد.' : 'No review events recorded yet.'}</p>
                </div>
              ) : (
                <div className="relative space-y-3">
                  {reviewHistory.map((item) => (
                    <div key={item.id} className="rounded-lg border border-border bg-card p-3.5 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-primary">
                          {isAr ? REVIEW_ACTION_LABELS[item.action].ar : REVIEW_ACTION_LABELS[item.action].en}
                        </span>
                        <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">
                          {item.timestamp}
                        </span>
                      </div>
                      {item.fromStage && item.toStage ? (
                        <div className="text-[11px] text-muted-foreground">
                          {t.admissions.stages[item.fromStage]} {isAr ? '←' : '→'} {t.admissions.stages[item.toStage]}
                        </div>
                      ) : null}
                      <p dir="auto" className="text-xs text-foreground">{item.comment}</p>
                      <div className="text-[11px] text-muted-foreground">{item.actorName}</div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </Drawer>

      {/* Safe Document Preview Dialog */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent
          title={previewDoc?.title || ''}
          description={previewDoc ? `${previewDoc.fileName} · ${formatFileSize(previewDoc.sizeBytes, language)}` : ''}
          className="max-w-2xl"
        >
          {previewDoc ? (
            <div className="space-y-4">
              {previewDoc.dataUrl && isSafePreviewDataUrl(previewDoc.dataUrl) ? (
                previewDoc.mimeType.startsWith('image/') ? (
                  <img
                    src={previewDoc.dataUrl}
                    alt={previewDoc.title}
                    className="w-full max-h-[60vh] object-contain rounded-md border border-border bg-muted/20"
                  />
                ) : (
                  <iframe
                    src={previewDoc.dataUrl}
                    title={previewDoc.title}
                    sandbox=""
                    className="w-full h-[60vh] rounded-md border border-border bg-white dark:bg-card"
                  />
                )
              ) : (
                <div className="rounded-lg border border-dashed border-border bg-muted/20 p-8 text-center space-y-2">
                  <FileText className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">{previewDoc.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {isAr
                      ? 'تم تسجيل بيانات المستند المرجعي بأمان (في وضع الخادم تُعرض النسخة المحفوظة من المخزن المشفر).'
                      : 'Document metadata verified. When connected to the PostgreSQL/API server, the stored file streams securely from disk.'}
                  </p>
                </div>
              )}
              <div className="flex justify-end gap-2">
                {previewDoc.status !== 'verified' ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const targetDoc = previewDoc;
                      confirmOperation({
                        title: isAr ? 'تأكيد اعتماد المستند' : 'Confirm Document Verification',
                        description: isAr
                          ? `اعتماد المستند "${targetDoc.title}" كوثيقة موثقة؟`
                          : `Mark document "${targetDoc.title}" as verified?`,
                        confirmLabel: isAr ? 'اعتماد المستند' : 'Verify Document',
                        destructive: false,
                        onConfirm: async () => {
                          await reviewAdmissionDocument(admission.id, targetDoc.id, 'verified');
                          setPreviewDoc(null);
                        },
                      });
                    }}
                  >
                    <Check className="h-4 w-4 text-[var(--success)]" />
                    <span>{isAr ? 'اعتماد المستند' : 'Verify Document'}</span>
                  </Button>
                ) : null}
                <Button variant="outline" onClick={() => setPreviewDoc(null)}>{t.close}</Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Reject Document Reason Dialog */}
      <Dialog open={Boolean(rejectingDoc)} onOpenChange={(o) => !o && setRejectingDoc(null)}>
        <DialogContent
          title={isAr ? 'رفض المستند مع ذكر السبب' : 'Reject Document'}
          description={rejectingDoc?.title}
          className="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectingDoc || !docRejectNote.trim()) return;
              const targetDoc = rejectingDoc;
              const note = docRejectNote.trim();
              confirmOperation({
                title: isAr ? 'تأكيد رفض المستند' : 'Confirm Document Rejection',
                description: isAr
                  ? `رفض المستند "${targetDoc.title}" مع حفظ سبب الرفض في سجل المراجعة؟`
                  : `Reject document "${targetDoc.title}" and log the rejection reason?`,
                confirmLabel: isAr ? 'تأكيد الرفض' : 'Confirm Reject',
                destructive: true,
                onConfirm: async () => {
                  await reviewAdmissionDocument(admission.id, targetDoc.id, 'rejected', note);
                  setRejectingDoc(null);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{isAr ? 'سبب الرفض (يُحفظ في سجل المراجعة)' : 'Rejection Reason'}</Label>
              <Textarea
                value={docRejectNote}
                onChange={(e) => setDocRejectNote(e.target.value)}
                required
                placeholder={isAr ? 'مثال: الصورة غير واضحة أو الصفحة الثانية مقصوصة...' : 'e.g., Scan is blurry or missing signature page...'}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejectingDoc(null)}>{t.cancel}</Button>
              <Button type="submit" variant="destructive">{isAr ? 'تأكيد الرفض' : 'Confirm Reject'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Document Confirm */}
      <ConfirmDialog
        open={Boolean(deletingDoc)}
        onOpenChange={(o) => !o && setDeletingDoc(null)}
        title={isAr ? 'حذف المستند' : 'Delete Document'}
        description={deletingDoc ? (isAr ? `حذف المستند "${deletingDoc.title}" نهائياً؟` : `Remove "${deletingDoc.title}" from this application?`) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deletingDoc && deleteAdmissionDocument(admission.id, deletingDoc.id)}
      />

      <StudentPhotoEditorDialog
        open={photoEditorOpen}
        onOpenChange={setPhotoEditorOpen}
        studentName={isAr ? admission.nameAr : admission.nameEn}
        gender={admission.gender || 'male'}
        currentPhotoUrl={admission.photoUrl}
        language={language}
        onSave={async (nextPhotoUrl) => {
          await updateAdmission(admission.id, { photoUrl: nextPhotoUrl });
        }}
      />
    </>
  );
}
