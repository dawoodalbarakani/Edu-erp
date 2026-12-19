import type {
  AdmissionDocumentCategory,
  AdmissionDocumentStatus,
  AdmissionReviewAction,
  AdmissionStage,
  GuardianRelationship,
  Language,
} from '@/lib/erp/types';

export const PIPELINE_STAGES: ReadonlyArray<AdmissionStage> = [
  'inquiry',
  'assessment',
  'interview',
  'approved',
  'enrolled',
];

export const DOC_CATEGORIES: ReadonlyArray<AdmissionDocumentCategory> = [
  'birth_certificate',
  'national_id',
  'transcript',
  'immunization',
  'transfer_letter',
  'photo',
  'other',
];

export const DOC_CATEGORY_LABELS: Record<AdmissionDocumentCategory, { ar: string; en: string }> = {
  birth_certificate: { ar: 'شهادة الميلاد', en: 'Birth Certificate' },
  national_id: { ar: 'الهوية الوطنية / سجل الأسرة', en: 'National ID / Family Registry' },
  transcript: { ar: 'الشهادة الدراسية السابقة', en: 'Previous Transcript' },
  immunization: { ar: 'سجل التطعيمات', en: 'Immunization Record' },
  transfer_letter: { ar: 'خطاب النقل / حسن السيرة', en: 'Transfer Letter' },
  photo: { ar: 'صورة شخصية للطالب', en: 'Student Photo' },
  other: { ar: 'مستند إضافي', en: 'Supporting Document' },
};

export const DOC_STATUS_LABELS: Record<AdmissionDocumentStatus, { ar: string; en: string }> = {
  pending: { ar: 'بانتظار المراجعة', en: 'Pending Review' },
  verified: { ar: 'معتمد', en: 'Verified' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
};

export const RELATIONSHIP_LABELS: Record<GuardianRelationship, { ar: string; en: string }> = {
  father: { ar: 'الأب', en: 'Father' },
  mother: { ar: 'الأم', en: 'Mother' },
  legal_guardian: { ar: 'ولي أمر قانوني', en: 'Legal Guardian' },
  sibling: { ar: 'أخ / أخت بالغ', en: 'Adult Sibling' },
  other: { ar: 'صلة قرابة أخرى', en: 'Other Relative' },
};

export const REVIEW_ACTION_LABELS: Record<AdmissionReviewAction, { ar: string; en: string }> = {
  submitted: { ar: 'تقديم الطلب', en: 'Application Submitted' },
  stage_changed: { ar: 'تحديث المرحلة', en: 'Stage Updated' },
  document_uploaded: { ar: 'رفع مستند', en: 'Document Uploaded' },
  document_verified: { ar: 'اعتماد مستند', en: 'Document Verified' },
  document_rejected: { ar: 'رفض مستند', en: 'Document Rejected' },
  guardian_linked: { ar: 'ربط ولي أمر', en: 'Guardian Linked' },
  guardian_unlinked: { ar: 'فك ربط ولي أمر', en: 'Guardian Unlinked' },
  score_updated: { ar: 'تحديث درجة التقييم', en: 'Assessment Score Updated' },
  note_added: { ar: 'إضافة ملاحظة', en: 'Note Added' },
  decision_approved: { ar: 'اعتماد القبول', en: 'Admission Approved' },
  decision_rejected: { ar: 'رفض الطلب', en: 'Application Rejected' },
  enrolled: { ar: 'قيد رسمي كطالب', en: 'Enrolled as Student' },
};

export function formatFileSize(bytes: number, language: Language): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return language === 'ar' ? `${kb} ك.ب` : `${kb} KB`;
  }
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return language === 'ar' ? `${mb} م.ب` : `${mb} MB`;
}
