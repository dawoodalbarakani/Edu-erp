'use client';

import * as React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileText,
  Pencil,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Textarea,
} from '@/components/ui/primitives';
import { LovField } from '@manara/ui';
import {
  REQUIRED_ADMISSION_DOC_CATEGORIES,
  detectPotentialSiblingLinks,
  evaluateWizardDocumentPreVerification,
  findMatchingGuardians,
  formatNumber,
  hasExistingEnrolledSibling,
  isSafePreviewDataUrl,
  linkGuardianToList,
  unlinkGuardianFromList,
  validateAdmissionWizardStep,
  validateUploadFile,
  type AdmissionWizardErrorKey,
  type AdmissionWizardStepNumber,
} from '@/lib/erp/domain';
import type {
  AdmissionDocument,
  AdmissionDocumentCategory,
  AdmissionReviewEntry,
  Guardian,
  GuardianRelationship,
  LinkedGuardian,
} from '@/lib/erp/types';
import { useErp } from '../../store';
import { useOperationConfirm } from '../../operation-confirm-context';
import { StudentAvatar } from '../../student-avatar';
import { StudentPhotoField } from '../../student-photo-studio';
import {
  DOC_CATEGORIES,
  DOC_CATEGORY_LABELS,
  RELATIONSHIP_LABELS,
  formatFileSize,
} from './admission-labels';
import {
  clearWizardDraft,
  formatDraftTime,
  hasMeaningfulWizardDraft,
  loadWizardDraft,
  saveWizardDraft,
  type AdmissionWizardDraftState,
  type WizardQueuedDocumentDraft,
} from './admission-wizard-draft';

interface WizardQueuedDocument {
  localId: string;
  category: AdmissionDocumentCategory;
  title: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  dataUrl?: string;
  preVerified: boolean;
  reviewNote: string;
}

interface WizardRejectedFile {
  localId: string;
  rawName: string;
  error: 'empty' | 'too_large' | 'invalid_type' | 'invalid_extension';
}

interface AdmissionWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultBranchId: string;
  onCreated: (admissionId: string) => void;
  onDraftChange?: (draft: AdmissionWizardDraftState | null) => void;
}

const STEP_META: ReadonlyArray<{
  num: AdmissionWizardStepNumber;
  en: string;
  ar: string;
}> = [
  { num: 1, en: 'Applicant', ar: 'المتقدم' },
  { num: 2, en: 'Guardian', ar: 'ولي الأمر' },
  { num: 3, en: 'Documents', ar: 'المستندات' },
  { num: 4, en: 'Review', ar: 'المراجعة' },
];

const GRADE_SUGGESTIONS: ReadonlyArray<string> = [
  'KG 1',
  'KG 2',
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
];

function getUploadErrorMessage(
  error: 'empty' | 'too_large' | 'invalid_type' | 'invalid_extension',
  isAr: boolean
): string {
  switch (error) {
    case 'empty':
      return isAr ? 'الملف فارغ ولا يمكن رفعه.' : 'File is empty and cannot be attached.';
    case 'too_large':
      return isAr ? 'حجم الملف يتجاوز الحد الأقصى (5 م.ب).' : 'File exceeds the 5 MB size limit.';
    case 'invalid_type':
      return isAr
        ? 'نوع الملف غير مدعوم. المسموح: PDF, JPG, PNG, WEBP.'
        : 'Unsupported file type. Allowed: PDF, JPG, PNG, WEBP.';
    case 'invalid_extension':
      return isAr
        ? 'امتداد الملف غير مسموح. المسموح: .pdf, .jpg, .jpeg, .png, .webp.'
        : 'Unsupported file extension. Allowed: .pdf, .jpg, .jpeg, .png, .webp.';
  }
}

function getFieldErrorLabel(key: AdmissionWizardErrorKey | undefined, isAr: boolean): string | null {
  if (!key) return null;
  switch (key) {
    case 'required':
      return isAr ? 'هذا الحقل مطلوب' : 'Required field';
    case 'invalid_score':
      return isAr ? 'أدخل درجة بين 0 و 100' : 'Enter a score between 0 and 100';
    case 'guardian_required':
      return isAr ? 'اختر ولي أمر واحد على الأقل أو أنشئ ولي أمر جديد' : 'Link at least one existing guardian or switch to New Guardian';
    case 'invalid_phone':
      return isAr ? 'أدخل رقم جوال صحيح (7 أرقام على الأقل)' : 'Enter a valid phone number (at least 7 digits)';
    case 'invalid_email':
      return isAr ? 'صيغة البريد الإلكتروني غير صحيحة' : 'Invalid email address';
    case 'doc_errors':
      return isAr ? 'عالج أو أزل الملفات المرفوضة قبل المتابعة' : 'Dismiss or resolve rejected files before continuing';
  }
}

export function AdmissionWizardDialog(props: AdmissionWizardDialogProps) {
  const { language } = useErp();
  const isAr = language === 'ar';
  const [resetSeed, setResetSeed] = React.useState(0);

  const handleDiscardAndReset = React.useCallback(() => {
    clearWizardDraft();
    props.onDraftChange?.(null);
    setResetSeed((s) => s + 1);
  }, [props]);

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        title={isAr ? 'معالج قبول طالب جديد' : 'Student Admission Wizard'}
        description={
          isAr
            ? 'أدخل بيانات المتقدم، ابحث واربط ولي الأمر، ثم تحقق من جاهزية المستندات قبل التقديم.'
            : 'Capture applicant details, link a household via live guardian search, and pre-verify documents before submitting.'
        }
        className="max-w-4xl"
      >
        {props.open ? (
          <AdmissionWizardInner
            key={`wizard-${props.defaultBranchId}-${resetSeed}`}
            {...props}
            onDiscardDraft={handleDiscardAndReset}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AdmissionWizardInner({
  onOpenChange,
  defaultBranchId,
  onCreated,
  onDraftChange,
  onDiscardDraft,
}: AdmissionWizardDialogProps & { onDiscardDraft: () => void }) {
  const {
    language,
    activeRole,
    t,
    branches,
    classes,
    guardians,
    students,
    addGuardian,
    addAdmission,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  // Hydrate once from localStorage session backup without setState inside useEffect
  const [initialDraft] = React.useState<AdmissionWizardDraftState | null>(() => loadWizardDraft());
  const [restoredFromIso, setRestoredFromIso] = React.useState<string | null>(
    () => initialDraft?.savedAt ?? null
  );
  const [lastSavedIso, setLastSavedIso] = React.useState<string | null>(
    () => initialDraft?.savedAt ?? null
  );
  const [strippedPreviewNotice, setStrippedPreviewNotice] = React.useState(false);

  const [step, setStep] = React.useState<AdmissionWizardStepNumber>(() => initialDraft?.step ?? 1);
  const [maxVisitedStep, setMaxVisitedStep] = React.useState<AdmissionWizardStepNumber>(
    () => initialDraft?.maxVisitedStep ?? 1
  );
  const [errors, setErrors] = React.useState<Record<string, AdmissionWizardErrorKey>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const skipNextSaveRef = React.useRef(false);

  const clearError = React.useCallback((key: string) => {
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  // Step 1: Applicant Profile
  const [nameAr, setNameAr] = React.useState(() => initialDraft?.nameAr ?? '');
  const [nameEn, setNameEn] = React.useState(() => initialDraft?.nameEn ?? '');
  const [branchId, setBranchId] = React.useState(() => {
    if (initialDraft?.branchId && branches.some((b) => b.id === initialDraft.branchId)) {
      return initialDraft.branchId;
    }
    return defaultBranchId && defaultBranchId !== 'all'
      ? defaultBranchId
      : (branches[0]?.id || 'br-riyadh');
  });
  const [targetGrade, setTargetGrade] = React.useState(() => initialDraft?.targetGrade ?? 'Grade 10');
  const [gender, setGender] = React.useState<'male' | 'female'>(() => initialDraft?.gender ?? 'male');
  const [dob, setDob] = React.useState(() => initialDraft?.dob ?? '');
  const [nationality, setNationality] = React.useState(() => initialDraft?.nationality ?? 'Saudi');
  const [previousSchool, setPreviousSchool] = React.useState(() => initialDraft?.previousSchool ?? '');
  const [assessmentScore, setAssessmentScore] = React.useState(() => initialDraft?.assessmentScore ?? '');
  const [interviewDate, setInterviewDate] = React.useState(() => initialDraft?.interviewDate ?? '');
  const [notes, setNotes] = React.useState(() => initialDraft?.notes ?? '');
  const [photoUrl, setPhotoUrl] = React.useState<string | undefined>(() => initialDraft?.photoUrl);

  // Step 2: Live Guardian Search & Household Linking
  const [guardianMode, setGuardianMode] = React.useState<'existing' | 'new'>(
    () => initialDraft?.guardianMode ?? 'existing'
  );
  const [guardianQuery, setGuardianQuery] = React.useState(() => initialDraft?.guardianQuery ?? '');
  const [pendingRelationship, setPendingRelationship] = React.useState<GuardianRelationship>(
    () => initialDraft?.pendingRelationship ?? 'father'
  );
  const [linkedGuardians, setLinkedGuardians] = React.useState<LinkedGuardian[]>(
    () => initialDraft?.linkedGuardians ?? []
  );
  const [newGuardian, setNewGuardian] = React.useState(() =>
    initialDraft?.newGuardian ?? {
      fullNameAr: '',
      fullNameEn: '',
      phone: '',
      email: '',
      nationalId: '',
    }
  );
  const [newGuardianRel, setNewGuardianRel] = React.useState<GuardianRelationship>(
    () => initialDraft?.newGuardianRel ?? 'father'
  );
  const [newGuardianPickup, setNewGuardianPickup] = React.useState(
    () => initialDraft?.newGuardianPickup ?? true
  );

  // Step 3: Documents & Pre-Verification
  const [uploadCategory, setUploadCategory] = React.useState<AdmissionDocumentCategory>(
    () => initialDraft?.uploadCategory ?? 'birth_certificate'
  );
  const [uploadTitle, setUploadTitle] = React.useState(() => initialDraft?.uploadTitle ?? '');
  const [queuedDocs, setQueuedDocs] = React.useState<WizardQueuedDocument[]>(
    () => (initialDraft?.queuedDocs as WizardQueuedDocumentDraft[] | undefined) ?? []
  );
  const [rejectedFiles, setRejectedFiles] = React.useState<WizardRejectedFile[]>([]);
  const [isDragging, setIsDragging] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<WizardQueuedDocument | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const categoryInputRefs = React.useRef<Partial<Record<AdmissionDocumentCategory, HTMLInputElement | null>>>({});

  // Automatically persist wizard form state to localStorage (debounced)
  const draftSnapshot = React.useMemo(
    () => ({
      step,
      maxVisitedStep,
      nameAr,
      nameEn,
      branchId,
      targetGrade,
      gender,
      dob,
      nationality,
      previousSchool,
      assessmentScore,
      interviewDate,
      notes,
      guardianMode,
      guardianQuery,
      pendingRelationship,
      linkedGuardians,
      newGuardian,
      newGuardianRel,
      newGuardianPickup,
      uploadCategory,
      uploadTitle,
      queuedDocs,
      photoUrl,
    }),
    [
      assessmentScore,
      branchId,
      dob,
      gender,
      guardianMode,
      guardianQuery,
      interviewDate,
      linkedGuardians,
      maxVisitedStep,
      nameAr,
      nameEn,
      nationality,
      newGuardian,
      newGuardianPickup,
      newGuardianRel,
      notes,
      pendingRelationship,
      photoUrl,
      previousSchool,
      queuedDocs,
      step,
      targetGrade,
      uploadCategory,
      uploadTitle,
    ]
  );

  const hasMountedSaveRef = React.useRef(false);
  const latestSnapshotRef = React.useRef(draftSnapshot);

  React.useEffect(() => {
    latestSnapshotRef.current = draftSnapshot;
  }, [draftSnapshot]);

  React.useEffect(() => {
    const flushDraft = () => {
      if (skipNextSaveRef.current) return;
      saveWizardDraft(latestSnapshotRef.current);
    };
    window.addEventListener('beforeunload', flushDraft);
    return () => {
      window.removeEventListener('beforeunload', flushDraft);
      flushDraft();
    };
  }, []);

  React.useEffect(() => {
    if (skipNextSaveRef.current) return;
    if (!hasMountedSaveRef.current) {
      hasMountedSaveRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      if (skipNextSaveRef.current) return;
      const result = saveWizardDraft(draftSnapshot);
      if (result.saved && result.savedAt) {
        setLastSavedIso(result.savedAt);
        setStrippedPreviewNotice(result.strippedPreviews);
        onDraftChange?.({
          ...draftSnapshot,
          version: 1,
          savedAt: result.savedAt,
        });
      } else if (!hasMeaningfulWizardDraft(draftSnapshot)) {
        setLastSavedIso(null);
        setRestoredFromIso(null);
        setStrippedPreviewNotice(false);
        onDraftChange?.(null);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draftSnapshot, onDraftChange]);

  const matchedGuardians = React.useMemo(
    () => findMatchingGuardians(guardians, guardianQuery),
    [guardians, guardianQuery]
  );

  const duplicateSuggestions = React.useMemo(() => {
    if (guardianMode !== 'new') return [];
    const hasContact = newGuardian.phone.replace(/\D/g, '').length >= 7 || newGuardian.email.includes('@');
    if (!hasContact) return [];
    return detectPotentialSiblingLinks(
      guardians,
      newGuardian.phone,
      newGuardian.email,
      linkedGuardians.map((lg) => lg.guardianId)
    );
  }, [guardianMode, guardians, linkedGuardians, newGuardian.email, newGuardian.phone]);

  const linkedGuardianDetails = React.useMemo(() => {
    return linkedGuardians
      .map((link) => {
        const record = guardians.find((g) => g.id === link.guardianId);
        return record ? { link, record } : null;
      })
      .filter((item): item is { link: LinkedGuardian; record: Guardian } => item !== null);
  }, [guardians, linkedGuardians]);

  const siblingCountByGuardian = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const g of guardians) {
      const count = students.filter(
        (s) => s.status === 'active' && (s.linkedGuardians ?? []).some((lg) => lg.guardianId === g.id)
      ).length;
      map.set(g.id, count);
    }
    return map;
  }, [guardians, students]);

  const hasSiblingDiscountEligibility = React.useMemo(() => {
    if (guardianMode === 'existing') {
      return hasExistingEnrolledSibling(students, linkedGuardians);
    }
    return hasExistingEnrolledSibling(students, linkedGuardians, undefined, newGuardian.phone);
  }, [guardianMode, linkedGuardians, newGuardian.phone, students]);

  const docSummary = React.useMemo(
    () =>
      evaluateWizardDocumentPreVerification([
        ...queuedDocs.map((d) => ({ category: d.category, preVerified: d.preVerified })),
        ...rejectedFiles.map((r) => ({ category: uploadCategory, preVerified: false, validationError: r.error })),
      ]),
    [queuedDocs, rejectedFiles, uploadCategory]
  );

  const buildDraftForValidation = React.useCallback(
    () => ({
      nameAr,
      nameEn,
      branchId,
      targetGrade,
      assessmentScore,
      guardianMode,
      linkedGuardiansCount: linkedGuardians.length,
      newGuardian: {
        fullNameAr: newGuardian.fullNameAr,
        fullNameEn: newGuardian.fullNameEn,
        phone: newGuardian.phone,
        email: newGuardian.email,
      },
      documents: [
        ...queuedDocs.map((d) => ({ category: d.category, preVerified: d.preVerified })),
        ...rejectedFiles.map((r) => ({ category: uploadCategory, preVerified: false, validationError: r.error })),
      ],
    }),
    [
      assessmentScore,
      branchId,
      guardianMode,
      linkedGuardians.length,
      nameAr,
      nameEn,
      newGuardian.email,
      newGuardian.fullNameAr,
      newGuardian.fullNameEn,
      newGuardian.phone,
      queuedDocs,
      rejectedFiles,
      targetGrade,
      uploadCategory,
    ]
  );

  const goToStep = (target: AdmissionWizardStepNumber) => {
    if (target <= maxVisitedStep || target < step) {
      setErrors({});
      setStep(target);
      return;
    }
    // Validate intermediate step before jumping forward
    const check = validateAdmissionWizardStep(step, buildDraftForValidation());
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    setStep(target);
    setMaxVisitedStep((prev) => (target > prev ? target : prev));
  };

  const handleNext = () => {
    const check = validateAdmissionWizardStep(step, buildDraftForValidation());
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    if (step < 4) {
      const next = (step + 1) as AdmissionWizardStepNumber;
      setStep(next);
      setMaxVisitedStep((prev) => (next > prev ? next : prev));
    }
  };

  const handleBack = () => {
    setErrors({});
    if (step > 1) {
      setStep((step - 1) as AdmissionWizardStepNumber);
    }
  };

  const handleLinkGuardian = (guardian: Guardian, relationship: GuardianRelationship = pendingRelationship) => {
    setLinkedGuardians((prev) =>
      linkGuardianToList(prev, {
        guardianId: guardian.id,
        relationship,
        isPrimary: prev.length === 0,
        pickupAuthorized: true,
      })
    );
    setErrors((prev) => {
      if (!prev.guardian) return prev;
      const next = { ...prev };
      delete next.guardian;
      return next;
    });
  };

  const handleUnlinkGuardian = (guardianId: string) => {
    setLinkedGuardians((prev) => unlinkGuardianFromList(prev, guardianId));
  };

  const handleSetPrimaryGuardian = (guardianId: string) => {
    setLinkedGuardians((prev) =>
      prev.map((lg) => ({ ...lg, isPrimary: lg.guardianId === guardianId }))
    );
  };

  const handleTogglePickup = (guardianId: string) => {
    setLinkedGuardians((prev) =>
      prev.map((lg) =>
        lg.guardianId === guardianId ? { ...lg, pickupAuthorized: !lg.pickupAuthorized } : lg
      )
    );
  };

  const handleUpdateLinkedRelationship = (guardianId: string, relationship: GuardianRelationship) => {
    setLinkedGuardians((prev) =>
      prev.map((lg) => (lg.guardianId === guardianId ? { ...lg, relationship } : lg))
    );
  };

  const processFiles = (files: FileList | File[], categoryOverride?: AdmissionDocumentCategory) => {
    const category = categoryOverride ?? uploadCategory;
    const labelObj = DOC_CATEGORY_LABELS[category];
    const defaultTitle = isAr ? labelObj.ar : labelObj.en;

    Array.from(files).forEach((file) => {
      const validation = validateUploadFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });

      if (!validation.valid && validation.error) {
        setRejectedFiles((prev) => [
          {
            localId: `rej-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            rawName: file.name,
            error: validation.error!,
          },
          ...prev,
        ]);
        return;
      }

      const localId = `qdoc-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const title = uploadTitle.trim() && !categoryOverride ? uploadTitle.trim() : defaultTitle;

      const pushDoc = (dataUrl?: string) => {
        setQueuedDocs((prev) => [
          {
            localId,
            category,
            title,
            fileName: validation.sanitizedName,
            fileType: file.type || 'application/pdf',
            fileSize: file.size,
            dataUrl,
            preVerified: false,
            reviewNote: '',
          },
          ...prev,
        ]);
        setErrors((prev) => {
          if (!prev.documents) return prev;
          const next = { ...prev };
          delete next.documents;
          return next;
        });
      };

      if (typeof FileReader !== 'undefined' && file.size <= 2 * 1024 * 1024) {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : undefined;
          pushDoc(isSafePreviewDataUrl(result) ? result : undefined);
        };
        reader.onerror = () => pushDoc(undefined);
        reader.readAsDataURL(file);
      } else {
        pushDoc(undefined);
      }
    });

    if (!categoryOverride) {
      setUploadTitle('');
    }
  };

  const handleTogglePreVerified = (localId: string) => {
    setQueuedDocs((prev) =>
      prev.map((d) => (d.localId === localId ? { ...d, preVerified: !d.preVerified } : d))
    );
  };

  const handleUpdateDocNote = (localId: string, reviewNote: string) => {
    setQueuedDocs((prev) =>
      prev.map((d) => (d.localId === localId ? { ...d, reviewNote } : d))
    );
  };

  const handleRemoveQueuedDoc = (localId: string) => {
    setQueuedDocs((prev) => prev.filter((d) => d.localId !== localId));
    if (previewDoc?.localId === localId) setPreviewDoc(null);
  };

  const handleDismissRejected = (localId: string) => {
    setRejectedFiles((prev) => prev.filter((r) => r.localId !== localId));
    setErrors((prev) => {
      if (rejectedFiles.length <= 1 && prev.documents) {
        const next = { ...prev };
        delete next.documents;
        return next;
      }
      return prev;
    });
  };

  const handleSubmit = () => {
    const check = validateAdmissionWizardStep(4, buildDraftForValidation());
    if (!check.valid) {
      setErrors(check.errors);
      if (check.errors.nameAr || check.errors.nameEn || check.errors.branchId || check.errors.targetGrade || check.errors.assessmentScore) {
        setStep(1);
      } else if (check.errors.guardian || check.errors.guardianNameAr || check.errors.guardianNameEn || check.errors.guardianPhone || check.errors.guardianEmail) {
        setStep(2);
      } else if (check.errors.documents) {
        setStep(3);
      }
      return;
    }

    confirmOperation({
      title: isAr ? 'تأكيد تقديم طلب القبول' : 'Confirm Student Admission Submission',
      description: isAr
        ? `تقديم طلب القبول للطالب "${nameAr.trim()}" مع ${queuedDocs.length} مستند مرفق (${docSummary.preVerifiedRequiredCount}/${docSummary.requiredTotal} مطلوب معتمد مسبقاً)؟`
        : `Submit admission application for "${nameEn.trim()}" with ${queuedDocs.length} attached document(s) (${docSummary.preVerifiedRequiredCount}/${docSummary.requiredTotal} required pre-verified)?`,
      confirmLabel: isAr ? 'تقديم الطلب' : 'Submit Application',
      destructive: false,
      onConfirm: async () => {
        setSubmitting(true);
        try {
          const today = new Date().toISOString().slice(0, 10);
          const nowTime = new Date().toTimeString().slice(0, 5);
          const actorName = isAr ? 'المدير التنفيذي' : 'Executive Admin';

          let finalLinked: LinkedGuardian[] = [...linkedGuardians];
          let primaryGuardian: Guardian | undefined;

          if (guardianMode === 'new') {
            const createdGuardian = addGuardian({
              fullNameAr: newGuardian.fullNameAr.trim(),
              fullNameEn: newGuardian.fullNameEn.trim(),
              phone: newGuardian.phone.trim(),
              email: newGuardian.email.trim() || `${Date.now()}@guardian.manara.edu.sa`,
              nationalId: newGuardian.nationalId.trim() || '1000000000',
              emergencyFlag: true,
            });
            finalLinked = linkGuardianToList(finalLinked, {
              guardianId: createdGuardian.id,
              relationship: newGuardianRel,
              isPrimary: true,
              pickupAuthorized: newGuardianPickup,
            });
            primaryGuardian = createdGuardian;
          } else {
            const primaryLink = finalLinked.find((lg) => lg.isPrimary) || finalLinked[0];
            primaryGuardian = primaryLink ? guardians.find((g) => g.id === primaryLink.guardianId) : undefined;
          }

          const finalDocuments: AdmissionDocument[] = queuedDocs.map((d, idx) => ({
            id: `adoc-${Date.now()}-${idx}`,
            category: d.category,
            title: d.title,
            fileName: d.fileName,
            mimeType: d.fileType,
            sizeBytes: d.fileSize,
            dataUrl: d.dataUrl,
            uploadedAt: today,
            uploadedBy: actorName,
            status: d.preVerified ? 'verified' : 'pending',
            ...(d.preVerified ? { reviewedBy: actorName, reviewedAt: today } : {}),
            ...(d.reviewNote.trim() ? { reviewNote: d.reviewNote.trim() } : {}),
          }));

          const historyEntries: AdmissionReviewEntry[] = [];
          for (const d of finalDocuments) {
            historyEntries.push({
              id: `arh-doc-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              timestamp: `${today} ${nowTime}`,
              actorName,
              actorRole: activeRole,
              action: d.status === 'verified' ? 'document_verified' : 'document_uploaded',
              comment:
                d.status === 'verified'
                  ? isAr
                    ? `تم التحقق المسبق واعتماد المستند: ${d.title}`
                    : `Pre-verified document during admission wizard: ${d.title}`
                  : isAr
                    ? `تم إرفاق المستند للمراجعة: ${d.title}`
                    : `Attached document for review: ${d.title}`,
            });
          }

          if (primaryGuardian) {
            historyEntries.push({
              id: `arh-grd-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              timestamp: `${today} ${nowTime}`,
              actorName,
              actorRole: activeRole,
              action: 'guardian_linked',
              comment: isAr
                ? `تم ربط ولي الأمر الرئيسي: ${primaryGuardian.fullNameAr}`
                : `Linked primary guardian: ${primaryGuardian.fullNameEn}`,
            });
          }

          const scoreVal =
            assessmentScore.trim() === ''
              ? null
              : Math.max(0, Math.min(100, Number(assessmentScore)));

          const createdId = await addAdmission({
            nameAr: nameAr.trim(),
            nameEn: nameEn.trim(),
            branchId,
            targetGrade: targetGrade.trim() || 'Grade 10',
            gender,
            dob: dob || undefined,
            nationality: nationality.trim() || undefined,
            previousSchool: previousSchool.trim() || undefined,
            guardianNameAr: primaryGuardian?.fullNameAr || newGuardian.fullNameAr.trim() || nameAr.trim(),
            guardianNameEn: primaryGuardian?.fullNameEn || newGuardian.fullNameEn.trim() || nameEn.trim(),
            guardianPhone: primaryGuardian?.phone || newGuardian.phone.trim() || '+966 50 000 0000',
            guardianEmail: primaryGuardian?.email || newGuardian.email.trim() || undefined,
            assessmentScore: scoreVal !== null && Number.isFinite(scoreVal) ? scoreVal : null,
            interviewDate: interviewDate || undefined,
            notes: notes.trim(),
            linkedGuardians: finalLinked,
            documents: finalDocuments,
            reviewHistory: historyEntries,
            ...(photoUrl ? { photoUrl } : {}),
          });

          skipNextSaveRef.current = true;
          clearWizardDraft();
          onDraftChange?.(null);
          onOpenChange(false);
          onCreated(createdId);
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  const selectedBranch = branches.find((b) => b.id === branchId);
  const branchOptions = React.useMemo(
    () => branches.map((branch) => ({ id: branch.id, label: isAr ? branch.nameAr : branch.nameEn })),
    [branches, isAr]
  );
  const gradeOptions = React.useMemo(() => {
    const catalogGrades = [...new Set(classes.filter((item) => item.branchId === branchId).map((item) => item.gradeLevel))];
    const availableGrades = catalogGrades.length > 0 ? catalogGrades : [...GRADE_SUGGESTIONS];
    if (targetGrade && !availableGrades.includes(targetGrade)) availableGrades.push(targetGrade);
    return availableGrades.map((grade) => ({ id: grade, label: grade }));
  }, [branchId, classes, targetGrade]);
  const PrevIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      {/* Restored Session Draft Banner */}
      {restoredFromIso ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs"
        >
          <div className="flex items-center gap-2 text-foreground min-w-0">
            <RotateCcw className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              {isAr
                ? `تم استعادة المسودة المحفوظة تلقائياً (${formatDraftTime(restoredFromIso, language)}).`
                : `Restored your saved draft from ${formatDraftTime(restoredFromIso, language)}.`}
              {strippedPreviewNotice
                ? isAr
                  ? ' (تم حفظ بيانات الملفات دون المعاينة الكبيرة للحفاظ على السعة.)'
                  : ' (Large file previews omitted to stay within browser storage limits.)'
                : ''}
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground hover:text-destructive"
            onClick={() => {
              skipNextSaveRef.current = true;
              onDiscardDraft();
            }}
          >
            {isAr ? 'بدء طلب جديد' : 'Start Fresh'}
          </Button>
        </div>
      ) : null}

      {/* Stepper Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {isAr ? STEP_META[step - 1].ar : STEP_META[step - 1].en}
          </span>
          <div className="flex items-center gap-3 tabular-nums">
            {lastSavedIso ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Save className="h-3 w-3" />
                <span>
                  {isAr
                    ? `محفوظ · ${formatDraftTime(lastSavedIso, language)}`
                    : `Draft saved · ${formatDraftTime(lastSavedIso, language)}`}
                </span>
              </span>
            ) : null}
            <span>{isAr ? `الخطوة ${step} من 4` : `Step ${step} of 4`}</span>
          </div>
        </div>

        <nav
          aria-label={isAr ? 'خطوات معالج القبول' : 'Admission wizard steps'}
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {STEP_META.map((item) => {
            const isActive = step === item.num;
            const isCompleted = item.num < step || (item.num <= maxVisitedStep && item.num !== step);
            const canClick = item.num <= maxVisitedStep;
            return (
              <button
                key={item.num}
                type="button"
                aria-current={isActive ? 'step' : undefined}
                disabled={!canClick}
                onClick={() => canClick && goToStep(item.num)}
                className={`group flex items-center gap-2.5 rounded-lg border px-3 py-2 text-start transition-colors ${
                  isActive
                    ? 'border-primary bg-primary/5 text-foreground'
                    : isCompleted
                      ? 'border-border bg-card text-foreground hover:bg-muted/40 cursor-pointer'
                      : 'border-border/60 bg-muted/20 text-muted-foreground cursor-not-allowed'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums transition-colors ${
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : item.num < step
                        ? 'bg-[var(--success)]/15 text-[var(--success)]'
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {item.num < step ? <Check className="h-3.5 w-3.5" /> : item.num}
                </span>
                <span className="truncate text-xs font-medium">
                  {isAr ? item.ar : item.en}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Wizard Step Body */}
      <div className="space-y-5">
        {/* STEP 1: Applicant Profile */}
        {step === 1 ? (
          <div className="space-y-4">
            <StudentPhotoField
              name={isAr ? nameAr || nameEn : nameEn || nameAr}
              gender={gender}
              photoUrl={photoUrl}
              language={language}
              onChange={setPhotoUrl}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="wiz-name-ar">
                  {t.students.nameAr} <span className="text-[var(--danger)]">*</span>
                </Label>
                <Input
                  id="wiz-name-ar"
                  value={nameAr}
                  onChange={(e) => {
                    setNameAr(e.target.value);
                    if (errors.nameAr) clearError('nameAr');
                  }}
                  placeholder={isAr ? 'مثال: عمر خالد العتيبي' : 'e.g. عمر خالد العتيبي'}
                />
                {errors.nameAr ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">{getFieldErrorLabel(errors.nameAr, isAr)}</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="wiz-name-en">
                  {t.students.nameEn} <span className="text-[var(--danger)]">*</span>
                </Label>
                <Input
                  id="wiz-name-en"
                  dir="ltr"
                  value={nameEn}
                  onChange={(e) => {
                    setNameEn(e.target.value);
                    if (errors.nameEn) clearError('nameEn');
                  }}
                  placeholder="e.g. Omar Khaled Al-Otaibi"
                />
                {errors.nameEn ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">{getFieldErrorLabel(errors.nameEn, isAr)}</p>
                ) : null}
              </div>

              <div>
                <LovField
                  value={branchId}
                  options={branchOptions}
                  label={t.branch}
                  placeholder={isAr ? 'اختر الفرع' : 'Select branch'}
                  searchPlaceholder={isAr ? 'ابحث عن فرع' : 'Search branches'}
                  emptyMessage={isAr ? 'لا توجد فروع مطابقة' : 'No matching branches'}
                  dir={isAr ? 'rtl' : 'ltr'}
                  required
                  onValueChange={(option) => {
                    if (!option) return;
                    setBranchId(option.id);
                    const nextGrades = classes.filter((item) => item.branchId === option.id).map((item) => item.gradeLevel);
                    if (nextGrades.length > 0 && !nextGrades.includes(targetGrade)) setTargetGrade(nextGrades[0]);
                  }}
                />
              </div>

              <div>
                <LovField
                  value={targetGrade}
                  selectedLabel={targetGrade}
                  options={gradeOptions}
                  label={t.admissions.targetGrade}
                  placeholder={isAr ? 'اختر الصف' : 'Select grade'}
                  searchPlaceholder={isAr ? 'ابحث عن صف' : 'Search grades'}
                  emptyMessage={isAr ? 'لا توجد صفوف لهذا الفرع' : 'No grades for this branch'}
                  dir="ltr"
                  required
                  onValueChange={(option) => option && setTargetGrade(option.id)}
                />
              </div>

              <div>
                <Label htmlFor="wiz-gender">{isAr ? 'الجنس' : 'Gender'}</Label>
                <NativeSelect
                  id="wiz-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                >
                  <option value="male">{isAr ? 'ذكر' : 'Male'}</option>
                  <option value="female">{isAr ? 'أنثى' : 'Female'}</option>
                </NativeSelect>
              </div>

              <div>
                <Label htmlFor="wiz-dob">{isAr ? 'تاريخ الميلاد' : 'Date of Birth'}</Label>
                <Input
                  id="wiz-dob"
                  dir="ltr"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="wiz-nationality">{isAr ? 'الجنسية' : 'Nationality'}</Label>
                <Input
                  id="wiz-nationality"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="wiz-prev-school">{isAr ? 'المدرسة السابقة' : 'Previous School'}</Label>
                <Input
                  id="wiz-prev-school"
                  value={previousSchool}
                  onChange={(e) => setPreviousSchool(e.target.value)}
                  placeholder={isAr ? 'اختياري' : 'Optional'}
                />
              </div>

              <div>
                <Label htmlFor="wiz-score">{t.admissions.score} (0–100)</Label>
                <Input
                  id="wiz-score"
                  dir="ltr"
                  type="number"
                  min={0}
                  max={100}
                  value={assessmentScore}
                  onChange={(e) => {
                    setAssessmentScore(e.target.value);
                    if (errors.assessmentScore) {
                      clearError('assessmentScore');
                    }
                  }}
                  placeholder="85"
                />
                {errors.assessmentScore ? (
                  <p className="mt-1 text-xs text-[var(--danger)]">
                    {getFieldErrorLabel(errors.assessmentScore, isAr)}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="wiz-interview">{isAr ? 'موعد المقابلة' : 'Interview Date'}</Label>
                <Input
                  id="wiz-interview"
                  dir="ltr"
                  type="date"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="wiz-notes">{isAr ? 'ملاحظات اللجنة' : 'Committee Notes'}</Label>
                <Textarea
                  id="wiz-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={isAr ? 'أي ملاحظات أكاديمية أو صحية أولية...' : 'Initial academic, transfer, or scheduling notes...'}
                  className="min-h-[76px]"
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* STEP 2: Live Guardian Search & Household Linking */}
        {step === 2 ? (
          <div className="space-y-4">
            {/* Segmented Mode Control */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label={isAr ? 'وضع ولي الأمر' : 'Guardian mode'}
                className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={guardianMode === 'existing'}
                  onClick={() => {
                    setGuardianMode('existing');
                    setErrors({});
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    guardianMode === 'existing'
                      ? 'bg-card text-foreground shadow-[var(--shadow-surface)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{isAr ? 'بحث في السجل' : 'Search Existing'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={guardianMode === 'new'}
                  onClick={() => {
                    setGuardianMode('new');
                    setErrors({});
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    guardianMode === 'new'
                      ? 'bg-card text-foreground shadow-[var(--shadow-surface)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'ولي أمر جديد' : 'New Guardian'}</span>
                </button>
              </div>

              {hasSiblingDiscountEligibility ? (
                <div className="inline-flex items-center gap-1.5 text-xs text-[var(--success)] font-medium">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isAr
                      ? 'مؤهل لخصم الإخوة (أخ/أخت مسجل بالمدرسة)'
                      : 'Sibling discount eligible (enrolled sibling detected)'}
                  </span>
                </div>
              ) : null}
            </div>

            {errors.guardian ? (
              <div className="flex items-center gap-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/5 px-3.5 py-2.5 text-xs text-[var(--danger)]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{getFieldErrorLabel(errors.guardian, isAr)}</span>
              </div>
            ) : null}

            {/* Linked Guardians Strip */}
            {linkedGuardianDetails.length > 0 ? (
              <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    <span>
                      {isAr ? 'أولياء الأمور المرتبطون' : 'Linked Household Guardians'}{' '}
                      <span className="tabular-nums text-muted-foreground">({linkedGuardianDetails.length})</span>
                    </span>
                  </span>
                </div>
                <div className="space-y-2">
                  {linkedGuardianDetails.map(({ link, record }) => (
                    <div
                      key={record.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground truncate">
                            {isAr ? record.fullNameAr : record.fullNameEn}
                          </span>
                          {link.isPrimary ? (
                            <StatusText tone="success" label={isAr ? 'رئيسي' : 'Primary'} />
                          ) : null}
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                          <span dir="ltr" className="tabular-nums">{record.phone}</span>
                          <span>·</span>
                          <span dir="ltr">{record.email}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <NativeSelect
                          aria-label={isAr ? 'صلة القرابة' : 'Relationship'}
                          value={link.relationship}
                          onChange={(e) =>
                            handleUpdateLinkedRelationship(record.id, e.target.value as GuardianRelationship)
                          }
                          className="h-8 text-xs w-32"
                        >
                          {(Object.keys(RELATIONSHIP_LABELS) as GuardianRelationship[]).map((rel) => (
                            <option key={rel} value={rel}>
                              {isAr ? RELATIONSHIP_LABELS[rel].ar : RELATIONSHIP_LABELS[rel].en}
                            </option>
                          ))}
                        </NativeSelect>
                        {!link.isPrimary ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => handleSetPrimaryGuardian(record.id)}
                          >
                            {isAr ? 'تعيين كرئيسي' : 'Make Primary'}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant={link.pickupAuthorized ? 'secondary' : 'outline'}
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => handleTogglePickup(record.id)}
                        >
                          {link.pickupAuthorized
                            ? (isAr ? 'مخول بالاستلام' : 'Pickup OK')
                            : (isAr ? 'غير مخول' : 'No Pickup')}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          aria-label={isAr ? 'إزالة الربط' : 'Unlink guardian'}
                          onClick={() => handleUnlinkGuardian(record.id)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {guardianMode === 'existing' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 relative">
                    <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      aria-label={isAr ? 'بحث مباشر عن ولي الأمر' : 'Live guardian search'}
                      value={guardianQuery}
                      onChange={(e) => setGuardianQuery(e.target.value)}
                      placeholder={
                        isAr
                          ? 'ابحث بالاسم، رقم الجوال، البريد، أو رقم الهوية...'
                          : 'Search by name, phone, email, or national ID...'
                      }
                      className="ps-9"
                    />
                  </div>
                  <NativeSelect
                    aria-label={isAr ? 'صلة القرابة عند الربط' : 'Relationship on link'}
                    value={pendingRelationship}
                    onChange={(e) => setPendingRelationship(e.target.value as GuardianRelationship)}
                  >
                    {(Object.keys(RELATIONSHIP_LABELS) as GuardianRelationship[]).map((rel) => (
                      <option key={rel} value={rel}>
                        {isAr ? RELATIONSHIP_LABELS[rel].ar : RELATIONSHIP_LABELS[rel].en}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="tabular-nums">
                    {isAr
                      ? `${formatNumber(matchedGuardians.length, language)} نتيجة مطابقة`
                      : `${formatNumber(matchedGuardians.length, language)} matching guardian(s)`}
                  </span>
                  {guardianQuery.trim() ? (
                    <button
                      type="button"
                      onClick={() => setGuardianQuery('')}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      {isAr ? 'مسح البحث' : 'Clear search'}
                    </button>
                  ) : null}
                </div>

                <div className="max-h-64 overflow-y-auto rounded-xl border border-border divide-y divide-border bg-card">
                  {matchedGuardians.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <p className="text-sm text-muted-foreground">
                        {isAr ? 'لم يتم العثور على أولياء أمور مطابقين للبحث.' : 'No matching guardians found for this query.'}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setGuardianMode('new')}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>{isAr ? 'تسجيل ولي أمر جديد' : 'Add New Guardian'}</span>
                      </Button>
                    </div>
                  ) : (
                    matchedGuardians.slice(0, 12).map((g) => {
                      const isLinked = linkedGuardians.some((lg) => lg.guardianId === g.id);
                      const enrolledSiblings = siblingCountByGuardian.get(g.id) ?? 0;
                      return (
                        <div
                          key={g.id}
                          className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                            isLinked ? 'bg-primary/5' : 'hover:bg-muted/35'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium text-foreground">
                                {isAr ? g.fullNameAr : g.fullNameEn}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                ({isAr ? g.fullNameEn : g.fullNameAr})
                              </span>
                              {enrolledSiblings > 0 ? (
                                <StatusText
                                  tone="primary"
                                  label={
                                    isAr
                                      ? `${enrolledSiblings} إخوة مسجلون`
                                      : `${enrolledSiblings} enrolled sibling${enrolledSiblings > 1 ? 's' : ''}`
                                  }
                                />
                              ) : null}
                            </div>
                            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                              <span dir="ltr" className="tabular-nums">{g.phone}</span>
                              <span>·</span>
                              <span dir="ltr">{g.email}</span>
                              <span>·</span>
                              <span dir="ltr" className="font-mono">{g.nationalId}</span>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={isLinked ? 'secondary' : 'outline'}
                            onClick={() => (isLinked ? handleUnlinkGuardian(g.id) : handleLinkGuardian(g))}
                            className="shrink-0"
                          >
                            {isLinked ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>{isAr ? 'مرتبط' : 'Linked'}</span>
                              </>
                            ) : (
                              <span>{isAr ? 'ربط' : 'Link'}</span>
                            )}
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <Label htmlFor="wiz-grd-ar">
                      {t.students.guardianAr} <span className="text-[var(--danger)]">*</span>
                    </Label>
                    <Input
                      id="wiz-grd-ar"
                      value={newGuardian.fullNameAr}
                      onChange={(e) => {
                        setNewGuardian((p) => ({ ...p, fullNameAr: e.target.value }));
                        if (errors.guardianNameAr) clearError('guardianNameAr');
                      }}
                    />
                    {errors.guardianNameAr ? (
                      <p className="mt-1 text-xs text-[var(--danger)]">
                        {getFieldErrorLabel(errors.guardianNameAr, isAr)}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="wiz-grd-en">
                      {t.students.guardianEn} <span className="text-[var(--danger)]">*</span>
                    </Label>
                    <Input
                      id="wiz-grd-en"
                      dir="ltr"
                      value={newGuardian.fullNameEn}
                      onChange={(e) => {
                        setNewGuardian((p) => ({ ...p, fullNameEn: e.target.value }));
                        if (errors.guardianNameEn) clearError('guardianNameEn');
                      }}
                    />
                    {errors.guardianNameEn ? (
                      <p className="mt-1 text-xs text-[var(--danger)]">
                        {getFieldErrorLabel(errors.guardianNameEn, isAr)}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="wiz-grd-phone">
                      {t.students.phone} <span className="text-[var(--danger)]">*</span>
                    </Label>
                    <Input
                      id="wiz-grd-phone"
                      dir="ltr"
                      value={newGuardian.phone}
                      onChange={(e) => {
                        setNewGuardian((p) => ({ ...p, phone: e.target.value }));
                        if (errors.guardianPhone) clearError('guardianPhone');
                      }}
                      placeholder="+966 50 123 4567"
                    />
                    {errors.guardianPhone ? (
                      <p className="mt-1 text-xs text-[var(--danger)]">
                        {getFieldErrorLabel(errors.guardianPhone, isAr)}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="wiz-grd-email">{t.students.email}</Label>
                    <Input
                      id="wiz-grd-email"
                      dir="ltr"
                      type="email"
                      value={newGuardian.email}
                      onChange={(e) => {
                        setNewGuardian((p) => ({ ...p, email: e.target.value }));
                        if (errors.guardianEmail) clearError('guardianEmail');
                      }}
                      placeholder="guardian@example.com"
                    />
                    {errors.guardianEmail ? (
                      <p className="mt-1 text-xs text-[var(--danger)]">
                        {getFieldErrorLabel(errors.guardianEmail, isAr)}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="wiz-grd-nid">{isAr ? 'رقم الهوية / الإقامة' : 'National ID'}</Label>
                    <Input
                      id="wiz-grd-nid"
                      dir="ltr"
                      value={newGuardian.nationalId}
                      onChange={(e) => setNewGuardian((p) => ({ ...p, nationalId: e.target.value }))}
                      placeholder="10XXXXXXXX"
                    />
                  </div>
                  <div>
                    <Label htmlFor="wiz-grd-rel">{isAr ? 'صلة القرابة' : 'Relationship'}</Label>
                    <NativeSelect
                      id="wiz-grd-rel"
                      value={newGuardianRel}
                      onChange={(e) => setNewGuardianRel(e.target.value as GuardianRelationship)}
                    >
                      {(Object.keys(RELATIONSHIP_LABELS) as GuardianRelationship[]).map((rel) => (
                        <option key={rel} value={rel}>
                          {isAr ? RELATIONSHIP_LABELS[rel].ar : RELATIONSHIP_LABELS[rel].en}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newGuardianPickup}
                    onChange={(e) => setNewGuardianPickup(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-primary"
                  />
                  <span>{isAr ? 'مخول باستلام الطالب من المدرسة' : 'Authorized for student pickup'}</span>
                </label>

                {duplicateSuggestions.length > 0 ? (
                  <div className="rounded-lg border border-[var(--warning)]/40 bg-[var(--warning)]/5 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-[var(--warning)]">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        {isAr
                          ? 'تم اكتشاف ولي أمر مسجل مطابق لرقم الجوال أو البريد الإلكتروني'
                          : 'Matching household record found by phone or email'}
                      </span>
                    </div>
                    {duplicateSuggestions.map((match) => (
                      <div
                        key={match.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs bg-card border border-border rounded-md px-3 py-2"
                      >
                        <div>
                          <div className="font-medium text-foreground">
                            {isAr ? match.fullNameAr : match.fullNameEn}
                          </div>
                          <div className="text-muted-foreground text-start">
                            <span dir="ltr">{match.phone} · {match.email}</span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            handleLinkGuardian(match, newGuardianRel);
                            setGuardianMode('existing');
                          }}
                        >
                          {isAr ? 'ربط هذا السجل بدلاً من التكرار' : 'Link Existing Instead'}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* STEP 3: Document Upload & Pre-Verification */}
        {step === 3 ? (
          <div className="space-y-4">
            {/* Readiness Summary Strip */}
            <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'جاهزية المستندات والتحقق المسبق' : 'Document Pre-Verification Readiness'}</span>
                </div>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    {isAr
                      ? `المرفق: ${docSummary.uploadedRequiredCount}/${docSummary.requiredTotal}`
                      : `Attached: ${docSummary.uploadedRequiredCount}/${docSummary.requiredTotal}`}
                  </span>
                  <span className="text-[var(--success)] font-medium">
                    {isAr
                      ? `معتمد مسبقاً: ${docSummary.preVerifiedRequiredCount}/${docSummary.requiredTotal}`
                      : `Pre-verified: ${docSummary.preVerifiedRequiredCount}/${docSummary.requiredTotal}`}
                  </span>
                  <span className="font-semibold text-foreground">{docSummary.readinessPercent}%</span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    docSummary.readinessPercent >= 80
                      ? 'bg-[var(--success)]'
                      : docSummary.readinessPercent >= 40
                        ? 'bg-primary'
                        : 'bg-[var(--warning)]'
                  }`}
                  style={{ width: `${docSummary.readinessPercent}%` }}
                />
              </div>
            </div>

            {/* Required 4-Document Checklist */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {REQUIRED_ADMISSION_DOC_CATEGORIES.map((cat) => {
                const catDocs = queuedDocs.filter((d) => d.category === cat);
                const isPreVerified = catDocs.some((d) => d.preVerified);
                const isAttached = catDocs.length > 0;
                return (
                  <div
                    key={cat}
                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                      isPreVerified
                        ? 'border-[var(--success)]/50 bg-[var(--success)]/5'
                        : isAttached
                          ? 'border-primary/40 bg-primary/5'
                          : 'border-border bg-card'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-xs font-medium text-foreground leading-snug">
                          {isAr ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}
                        </span>
                        {isPreVerified ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                        ) : isAttached ? (
                          <FileText className="h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                      </div>
                      <StatusText
                        tone={isPreVerified ? 'success' : isAttached ? 'primary' : 'neutral'}
                        label={
                          isPreVerified
                            ? (isAr ? 'معتمد مسبقاً' : 'Pre-verified')
                            : isAttached
                              ? (isAr ? 'بانتظار التحقق' : 'Pending check')
                              : (isAr ? 'مطلوب' : 'Required')
                        }
                      />
                    </div>
                    <input
                      ref={(el) => {
                        categoryInputRefs.current[cat] = el;
                      }}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      className="sr-only"
                      aria-label={
                        isAr
                          ? `رفع ${DOC_CATEGORY_LABELS[cat].ar}`
                          : `Upload ${DOC_CATEGORY_LABELS[cat].en}`
                      }
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          processFiles(e.target.files, cat);
                          e.target.value = '';
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 w-full text-[11px]"
                      onClick={() => categoryInputRefs.current[cat]?.click()}
                    >
                      <Upload className="h-3 w-3" />
                      <span>{isAttached ? (isAr ? 'إضافة نسخة' : 'Add File') : (isAr ? 'رفع الملف' : 'Attach File')}</span>
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Rejected Files Banner */}
            {rejectedFiles.length > 0 ? (
              <div className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3 space-y-2">
                <div className="text-xs font-medium text-[var(--danger)] flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'تم رفض ملفات لم تستوفِ قواعد التحقق الأمني أو الحجم'
                      : 'Some files failed pre-verification checks and were rejected'}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {rejectedFiles.map((rej) => (
                    <div
                      key={rej.localId}
                      className="flex items-center justify-between gap-2 text-xs bg-card border border-border rounded-md px-3 py-1.5"
                    >
                      <div className="min-w-0">
                        <span dir="ltr" className="font-mono text-foreground">{rej.rawName}</span>
                        <span className="mx-1.5 text-muted-foreground">·</span>
                        <span className="text-[var(--danger)]">{getUploadErrorMessage(rej.error, isAr)}</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss rejected file'}
                        onClick={() => handleDismissRejected(rej.localId)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* General Upload Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files.length > 0) {
                  processFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border border-dashed p-4 transition-colors ${
                isDragging ? 'border-primary bg-primary/5' : 'border-border bg-card'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <Label htmlFor="wiz-doc-cat">{isAr ? 'تصنيف المستند' : 'Document Category'}</Label>
                  <NativeSelect
                    id="wiz-doc-cat"
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value as AdmissionDocumentCategory)}
                  >
                    {DOC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {isAr ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="wiz-doc-title">{isAr ? 'وصف المستند (اختياري)' : 'Document Title (Optional)'}</Label>
                  <Input
                    id="wiz-doc-title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder={isAr ? 'مثال: نسخة مصدقة 2026' : 'e.g. Certified copy 2026'}
                  />
                </div>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="sr-only"
                    aria-label={isAr ? 'اختيار مستندات للرفع' : 'Select documents to upload'}
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        processFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-4 w-4" />
                    <span>{isAr ? 'اختيار ملف (PDF / صورة)' : 'Browse File (PDF / Image)'}</span>
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {isAr
                  ? 'يمكنك سحب الملفات وإفلاتها هنا. الصيغ المسموحة: PDF, JPG, PNG, WEBP بحد أقصى 5 م.ب للملف.'
                  : 'Drag & drop files here or click Browse. Allowed formats: PDF, JPG, PNG, WEBP up to 5 MB per file.'}
              </p>
            </div>

            {/* Queued Documents List */}
            {queuedDocs.length > 0 ? (
              <div className="rounded-xl border border-border divide-y divide-border bg-card">
                {queuedDocs.map((doc) => (
                  <div key={doc.localId} className="p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground">{doc.title}</span>
                          <StatusText
                            tone={doc.preVerified ? 'success' : 'warning'}
                            label={doc.preVerified ? (isAr ? 'معتمد مسبقاً' : 'Pre-verified') : (isAr ? 'بانتظار المراجعة' : 'Pending')}
                          />
                        </div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                          <span>{isAr ? DOC_CATEGORY_LABELS[doc.category].ar : DOC_CATEGORY_LABELS[doc.category].en}</span>
                          <span>·</span>
                          <span dir="ltr" className="font-mono">{doc.fileName}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatFileSize(doc.fileSize, language)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {doc.dataUrl ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => setPreviewDoc(doc)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>{isAr ? 'معاينة' : 'Preview'}</span>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant={doc.preVerified ? 'secondary' : 'outline'}
                          className="h-8 text-xs"
                          onClick={() => handleTogglePreVerified(doc.localId)}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>
                            {doc.preVerified
                              ? (isAr ? 'إلغاء الاعتماد' : 'Undo Verify')
                              : (isAr ? 'اعتماد مسبق' : 'Mark Pre-verified')}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          aria-label={isAr ? 'حذف المستند' : 'Remove document'}
                          onClick={() => handleRemoveQueuedDoc(doc.localId)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <Input
                      value={doc.reviewNote}
                      onChange={(e) => handleUpdateDocNote(doc.localId, e.target.value)}
                      placeholder={
                        isAr
                          ? 'ملاحظة التحقق المسبق (اختياري)...'
                          : 'Optional pre-verification note...'
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* STEP 4: Review & Submit */}
        {step === 4 ? (
          <div className="space-y-4">
            {/* Applicant Card */}
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {isAr ? '1. ملخص بيانات المتقدم' : '1. Applicant Profile'}
                </h3>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setStep(1)}>
                  <Pencil className="h-3 w-3" />
                  <span>{t.edit}</span>
                </Button>
              </div>
              <div className="flex items-center gap-3.5 pb-1">
                <StudentAvatar
                  name={isAr ? nameAr || nameEn : nameEn || nameAr}
                  photoUrl={photoUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground truncate">{(isAr ? nameAr : nameEn) || '—'}</div>
                  <div className="text-xs text-muted-foreground truncate" dir={isAr ? 'ltr' : 'rtl'}>
                    {(isAr ? nameEn : nameAr) || '—'}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-muted-foreground">{t.branch}</div>
                  <div className="font-medium text-foreground mt-0.5">
                    {selectedBranch ? (isAr ? selectedBranch.nameAr : selectedBranch.nameEn) : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">{t.admissions.targetGrade}</div>
                  <div className="font-medium text-foreground mt-0.5 text-start"><span dir="ltr">{targetGrade}</span></div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'الجنس' : 'Gender'}</div>
                  <div className="font-medium text-foreground mt-0.5">
                    {gender === 'male' ? (isAr ? 'ذكر' : 'Male') : (isAr ? 'أنثى' : 'Female')}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'تاريخ الميلاد' : 'Date of Birth'}</div>
                  <div className="font-medium text-foreground mt-0.5 tabular-nums text-start"><span dir="ltr">{dob || '—'}</span></div>
                </div>
                <div>
                  <div className="text-muted-foreground">{t.admissions.score}</div>
                  <div className="font-medium text-foreground mt-0.5 tabular-nums">
                    {assessmentScore.trim() ? `${formatNumber(Number(assessmentScore), language)}%` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">{isAr ? 'موعد المقابلة' : 'Interview Date'}</div>
                  <div className="font-medium text-foreground mt-0.5 tabular-nums text-start"><span dir="ltr">{interviewDate || '—'}</span></div>
                </div>
              </div>
              {notes.trim() ? (
                <div className="text-xs border-t border-border pt-2.5">
                  <span className="text-muted-foreground">{isAr ? 'ملاحظات اللجنة: ' : 'Notes: '}</span>
                  <span className="text-foreground">{notes}</span>
                </div>
              ) : null}
            </section>

            {/* Guardian Card */}
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-foreground">
                    {isAr ? '2. أولياء الأمور وربط الأسرة' : '2. Household & Guardians'}
                  </h3>
                  {hasSiblingDiscountEligibility ? (
                    <StatusText
                      tone="success"
                      label={isAr ? 'مؤهل لخصم الإخوة' : 'Sibling discount eligible'}
                    />
                  ) : null}
                </div>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setStep(2)}>
                  <Pencil className="h-3 w-3" />
                  <span>{t.edit}</span>
                </Button>
              </div>

              <div className="space-y-2">
                {guardianMode === 'new' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs">
                    <div>
                      <div className="font-medium text-foreground">
                        {isAr ? newGuardian.fullNameAr : newGuardian.fullNameEn}{' '}
                        <span className="text-muted-foreground">({isAr ? 'جديد' : 'New'})</span>
                      </div>
                      <div className="text-muted-foreground text-start">
                        <span dir="ltr">{newGuardian.phone} {newGuardian.email ? `· ${newGuardian.email}` : ''}</span>
                      </div>
                    </div>
                    <StatusText
                      tone="success"
                      label={isAr ? RELATIONSHIP_LABELS[newGuardianRel].ar : RELATIONSHIP_LABELS[newGuardianRel].en}
                    />
                  </div>
                ) : null}

                {linkedGuardianDetails.map(({ link, record }) => (
                  <div
                    key={record.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-foreground flex items-center gap-2">
                        <span>{isAr ? record.fullNameAr : record.fullNameEn}</span>
                        {link.isPrimary ? <StatusText tone="success" label={isAr ? 'رئيسي' : 'Primary'} /> : null}
                      </div>
                      <div className="text-muted-foreground text-start">
                        <span dir="ltr">{record.phone} · {record.email}</span>
                      </div>
                    </div>
                    <span className="text-muted-foreground">
                      {isAr ? RELATIONSHIP_LABELS[link.relationship].ar : RELATIONSHIP_LABELS[link.relationship].en}
                      {link.pickupAuthorized ? (isAr ? ' · مخول بالاستلام' : ' · Pickup OK') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Documents Card */}
            <section className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-foreground">
                    {isAr ? '3. المستندات والتحقق المسبق' : '3. Documents & Pre-Verification'}
                  </h3>
                  <StatusText
                    tone={docSummary.allRequiredPreVerified ? 'success' : docSummary.allRequiredUploaded ? 'primary' : 'warning'}
                    label={
                      isAr
                        ? `الجاهزية ${docSummary.readinessPercent}%`
                        : `${docSummary.readinessPercent}% Ready`
                    }
                  />
                </div>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setStep(3)}>
                  <Pencil className="h-3 w-3" />
                  <span>{t.edit}</span>
                </Button>
              </div>

              {queuedDocs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {isAr
                    ? 'لم يتم إرفاق مستندات بعد. يمكنك تقديم الطلب وإرفاق المستندات لاحقاً من نافذة المراجعة.'
                    : 'No documents attached yet. You can still submit and upload documents later in the review drawer.'}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {queuedDocs.map((doc) => (
                    <div
                      key={doc.localId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">{doc.title}</span>
                        <span className="mx-1.5 text-muted-foreground">·</span>
                        <span dir="ltr" className="font-mono text-muted-foreground">{doc.fileName}</span>
                      </div>
                      <StatusText
                        tone={doc.preVerified ? 'success' : 'warning'}
                        label={doc.preVerified ? (isAr ? 'معتمد مسبقاً' : 'Pre-verified') : (isAr ? 'بانتظار المراجعة' : 'Pending')}
                      />
                    </div>
                  ))}
                </div>
              )}

              {docSummary.missingCategories.length > 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  {isAr ? 'مستندات مطلوبة متبقية: ' : 'Missing required categories: '}
                  {docSummary.missingCategories
                    .map((cat) => (isAr ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en))
                    .join(' · ')}
                </p>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>

      {/* Footer Actions */}
      <div className="border-t border-border pt-4 flex items-center justify-between gap-3">
        <div>
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={handleBack} disabled={submitting}>
              <PrevIcon className="h-4 w-4" />
              <span>{isAr ? 'السابق' : 'Back'}</span>
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
              {t.cancel}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {step < 4 ? (
            <Button type="button" onClick={handleNext}>
              <span>{isAr ? 'التالي' : 'Next'}</span>
              <NextIcon className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={submitting}>
              <CheckCircle2 className="h-4 w-4" />
              <span>{isAr ? 'تقديم الطلب' : 'Submit Application'}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Safe Document Preview Sub-Dialog */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent
          title={previewDoc?.title || (isAr ? 'معاينة المستند' : 'Document Preview')}
          description={previewDoc?.fileName}
          className="max-w-2xl"
        >
          {previewDoc?.dataUrl && isSafePreviewDataUrl(previewDoc.dataUrl) ? (
            previewDoc.fileType.startsWith('image/') ? (
              <div className="rounded-lg border border-border overflow-hidden bg-muted/20 flex items-center justify-center p-2">
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="max-h-[65vh] w-auto object-contain rounded"
                />
              </div>
            ) : (
              <iframe
                src={previewDoc.dataUrl}
                title={previewDoc.title}
                className="h-[65vh] w-full rounded-lg border border-border bg-white dark:bg-card"
              />
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              {isAr ? 'المعاينة المباشرة غير متاحة لهذا الملف.' : 'Inline preview is not available for this file.'}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
