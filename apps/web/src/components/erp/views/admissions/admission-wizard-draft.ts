import { isSafeProfilePhotoUrl } from '@manara/domain';
import type { AdmissionWizardStepNumber } from '@/lib/erp/domain';
import type {
  AdmissionDocumentCategory,
  GuardianRelationship,
  LinkedGuardian,
} from '@/lib/erp/types';

export const ADMISSION_WIZARD_DRAFT_STORAGE_KEY = 'manara_admission_wizard_draft_v1';
export const ADMISSION_WIZARD_DRAFT_VERSION = 1;
/** Limit individual embedded preview URLs so localStorage stays well under quota. */
const MAX_STORED_DATA_URL_LENGTH = 180_000;

export interface WizardQueuedDocumentDraft {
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

export interface AdmissionWizardDraftState {
  version: number;
  savedAt: string;
  step: AdmissionWizardStepNumber;
  maxVisitedStep: AdmissionWizardStepNumber;
  nameAr: string;
  nameEn: string;
  branchId: string;
  targetGrade: string;
  gender: 'male' | 'female';
  dob: string;
  nationality: string;
  previousSchool: string;
  assessmentScore: string;
  interviewDate: string;
  notes: string;
  guardianMode: 'existing' | 'new';
  guardianQuery: string;
  pendingRelationship: GuardianRelationship;
  linkedGuardians: LinkedGuardian[];
  newGuardian: {
    fullNameAr: string;
    fullNameEn: string;
    phone: string;
    email: string;
    nationalId: string;
  };
  newGuardianRel: GuardianRelationship;
  newGuardianPickup: boolean;
  uploadCategory: AdmissionDocumentCategory;
  uploadTitle: string;
  queuedDocs: WizardQueuedDocumentDraft[];
  photoUrl?: string;
}

export interface SaveDraftResult {
  saved: boolean;
  strippedPreviews: boolean;
  savedAt?: string;
}

function clampStep(raw: unknown): AdmissionWizardStepNumber {
  const n = Number(raw);
  if (n === 2 || n === 3 || n === 4) return n;
  return 1;
}

function getSafeStorage(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function hasMeaningfulWizardDraft(
  draft: Omit<AdmissionWizardDraftState, 'version' | 'savedAt'>
): boolean {
  if (draft.step > 1 || draft.maxVisitedStep > 1) return true;
  if (draft.nameAr.trim().length > 0) return true;
  if (draft.nameEn.trim().length > 0) return true;
  if (draft.dob.trim().length > 0) return true;
  if (draft.previousSchool.trim().length > 0) return true;
  if (draft.assessmentScore.trim().length > 0) return true;
  if (draft.interviewDate.trim().length > 0) return true;
  if (draft.notes.trim().length > 0) return true;
  if (draft.linkedGuardians.length > 0) return true;
  if (draft.guardianQuery.trim().length > 0) return true;
  if (
    draft.newGuardian.fullNameAr.trim().length > 0 ||
    draft.newGuardian.fullNameEn.trim().length > 0 ||
    draft.newGuardian.phone.trim().length > 0 ||
    draft.newGuardian.email.trim().length > 0 ||
    draft.newGuardian.nationalId.trim().length > 0
  ) {
    return true;
  }
  if (draft.uploadTitle.trim().length > 0) return true;
  if (draft.queuedDocs.length > 0) return true;
  if (draft.photoUrl && isSafeProfilePhotoUrl(draft.photoUrl)) return true;
  return false;
}

function sanitizeDraftDocs(
  docs: WizardQueuedDocumentDraft[],
  stripAllPreviews: boolean
): { docs: WizardQueuedDocumentDraft[]; stripped: boolean } {
  let stripped = false;
  const sanitized = docs.map((d) => {
    if (!d.dataUrl) return d;
    if (stripAllPreviews || d.dataUrl.length > MAX_STORED_DATA_URL_LENGTH) {
      stripped = true;
      const { dataUrl: _omit, ...rest } = d;
      void _omit;
      return rest;
    }
    return d;
  });
  return { docs: sanitized, stripped };
}

export function loadWizardDraft(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): AdmissionWizardDraftState | null {
  const store = getSafeStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdmissionWizardDraftState> | null;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== ADMISSION_WIZARD_DRAFT_VERSION) {
      return null;
    }

    const step = clampStep(parsed.step);
    const maxVisitedStep = Math.max(step, clampStep(parsed.maxVisitedStep)) as AdmissionWizardStepNumber;

    const draft: AdmissionWizardDraftState = {
      version: ADMISSION_WIZARD_DRAFT_VERSION,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      step,
      maxVisitedStep,
      nameAr: typeof parsed.nameAr === 'string' ? parsed.nameAr : '',
      nameEn: typeof parsed.nameEn === 'string' ? parsed.nameEn : '',
      branchId: typeof parsed.branchId === 'string' ? parsed.branchId : '',
      targetGrade: typeof parsed.targetGrade === 'string' && parsed.targetGrade.trim() ? parsed.targetGrade : 'Grade 10',
      gender: parsed.gender === 'female' ? 'female' : 'male',
      dob: typeof parsed.dob === 'string' ? parsed.dob : '',
      nationality: typeof parsed.nationality === 'string' ? parsed.nationality : 'Saudi',
      previousSchool: typeof parsed.previousSchool === 'string' ? parsed.previousSchool : '',
      assessmentScore: typeof parsed.assessmentScore === 'string' ? parsed.assessmentScore : '',
      interviewDate: typeof parsed.interviewDate === 'string' ? parsed.interviewDate : '',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      guardianMode: parsed.guardianMode === 'new' ? 'new' : 'existing',
      guardianQuery: typeof parsed.guardianQuery === 'string' ? parsed.guardianQuery : '',
      pendingRelationship: parsed.pendingRelationship || 'father',
      linkedGuardians: Array.isArray(parsed.linkedGuardians)
        ? parsed.linkedGuardians.filter(
            (lg): lg is LinkedGuardian =>
              Boolean(lg && typeof lg === 'object' && typeof lg.guardianId === 'string')
          )
        : [],
      newGuardian: {
        fullNameAr: typeof parsed.newGuardian?.fullNameAr === 'string' ? parsed.newGuardian.fullNameAr : '',
        fullNameEn: typeof parsed.newGuardian?.fullNameEn === 'string' ? parsed.newGuardian.fullNameEn : '',
        phone: typeof parsed.newGuardian?.phone === 'string' ? parsed.newGuardian.phone : '',
        email: typeof parsed.newGuardian?.email === 'string' ? parsed.newGuardian.email : '',
        nationalId: typeof parsed.newGuardian?.nationalId === 'string' ? parsed.newGuardian.nationalId : '',
      },
      newGuardianRel: parsed.newGuardianRel || 'father',
      newGuardianPickup: typeof parsed.newGuardianPickup === 'boolean' ? parsed.newGuardianPickup : true,
      uploadCategory: parsed.uploadCategory || 'birth_certificate',
      uploadTitle: typeof parsed.uploadTitle === 'string' ? parsed.uploadTitle : '',
      queuedDocs: Array.isArray(parsed.queuedDocs)
        ? parsed.queuedDocs.filter(
            (d): d is WizardQueuedDocumentDraft =>
              Boolean(
                d &&
                  typeof d === 'object' &&
                  typeof d.localId === 'string' &&
                  typeof d.fileName === 'string' &&
                  typeof d.category === 'string'
              )
          )
        : [],
      ...(typeof parsed.photoUrl === 'string' && isSafeProfilePhotoUrl(parsed.photoUrl)
        ? { photoUrl: parsed.photoUrl }
        : {}),
    };

    return hasMeaningfulWizardDraft(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function saveWizardDraft(
  state: Omit<AdmissionWizardDraftState, 'version' | 'savedAt'>,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): SaveDraftResult {
  const store = getSafeStorage(storage);
  if (!store) return { saved: false, strippedPreviews: false };

  if (!hasMeaningfulWizardDraft(state)) {
    try {
      store.removeItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
    return { saved: false, strippedPreviews: false };
  }

  const savedAt = new Date().toISOString();
  const firstPass = sanitizeDraftDocs(state.queuedDocs, false);
  const safePhoto =
    state.photoUrl && isSafeProfilePhotoUrl(state.photoUrl) ? state.photoUrl : undefined;
  const photoTooLarge = Boolean(safePhoto && safePhoto.length > MAX_STORED_DATA_URL_LENGTH);
  const payload: AdmissionWizardDraftState = {
    ...state,
    photoUrl: photoTooLarge ? undefined : safePhoto,
    queuedDocs: firstPass.docs,
    version: ADMISSION_WIZARD_DRAFT_VERSION,
    savedAt,
  };

  try {
    store.setItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return { saved: true, strippedPreviews: firstPass.stripped || photoTooLarge, savedAt };
  } catch {
    // Retry once without embedded dataUrl previews to survive quota limits
    try {
      const strippedPass = sanitizeDraftDocs(state.queuedDocs, true);
      const compactPayload: AdmissionWizardDraftState = {
        ...state,
        photoUrl: undefined,
        queuedDocs: strippedPass.docs,
        version: ADMISSION_WIZARD_DRAFT_VERSION,
        savedAt,
      };
      store.setItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY, JSON.stringify(compactPayload));
      return { saved: true, strippedPreviews: true, savedAt };
    } catch {
      return { saved: false, strippedPreviews: false };
    }
  }
}

export function clearWizardDraft(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.removeItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function formatDraftTime(iso: string, language: 'ar' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso.slice(11, 16);
  }
}
