import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { DirectionProvider } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { AdmissionsView } from '@/components/erp/views/admissions-view';
import { AuthProvider } from '@/modules/auth/auth-provider';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import {
  ADMISSION_WIZARD_DRAFT_STORAGE_KEY,
  clearWizardDraft,
  hasMeaningfulWizardDraft,
  loadWizardDraft,
  saveWizardDraft,
} from '@/components/erp/views/admissions/admission-wizard-draft';

const BASE_DRAFT = {
  step: 1 as const,
  maxVisitedStep: 1 as const,
  nameAr: '',
  nameEn: '',
  branchId: 'br-riyadh',
  targetGrade: 'Grade 10',
  gender: 'male' as const,
  dob: '',
  nationality: 'Saudi',
  previousSchool: '',
  assessmentScore: '',
  interviewDate: '',
  notes: '',
  guardianMode: 'existing' as const,
  guardianQuery: '',
  pendingRelationship: 'father' as const,
  linkedGuardians: [],
  newGuardian: { fullNameAr: '', fullNameEn: '', phone: '', email: '', nationalId: '' },
  newGuardianRel: 'father' as const,
  newGuardianPickup: true,
  uploadCategory: 'birth_certificate' as const,
  uploadTitle: '',
  queuedDocs: [],
};

function createMemoryStorage(quotaBytes?: number) {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (quotaBytes !== undefined && value.length > quotaBytes) {
        throw new Error('QuotaExceededError');
      }
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function LanguageBridge({
  initialLanguage,
  children,
}: {
  initialLanguage: 'ar' | 'en';
  children: React.ReactNode;
}) {
  const { language, setLanguage } = useErp();
  React.useEffect(() => {
    if (language !== initialLanguage) setLanguage(initialLanguage);
  }, [initialLanguage, language, setLanguage]);
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return (
    <DirectionProvider dir={dir}>
      <div dir={dir}>{children}</div>
    </DirectionProvider>
  );
}

function renderAdmissions(language: 'ar' | 'en' = 'en') {
  window.localStorage.setItem('manara_erp_lang', language);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <ErpProvider>
            <LanguageBridge initialLanguage={language}>
              <OperationConfirmProvider>
                <CoreProvider>
                  <SisProvider>
                    <AdmissionsView />
                  </SisProvider>
                </CoreProvider>
              </OperationConfirmProvider>
            </LanguageBridge>
          </ErpProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Admission Wizard localStorage session backup helpers', () => {
  it('ignores blank drafts and removes empty storage entries', () => {
    const store = createMemoryStorage();
    expect(hasMeaningfulWizardDraft(BASE_DRAFT)).toBe(false);
    const res = saveWizardDraft(BASE_DRAFT, store);
    expect(res.saved).toBe(false);
    expect(loadWizardDraft(store)).toBeNull();
  });

  it('persists, restores, and clears full multi-step wizard drafts', () => {
    const store = createMemoryStorage();
    const res = saveWizardDraft(
      {
        ...BASE_DRAFT,
        step: 2,
        maxVisitedStep: 3,
        nameAr: 'سارة محمد',
        nameEn: 'Sara Mohammed',
        linkedGuardians: [
          { guardianId: 'grd-001', relationship: 'father', isPrimary: true, pickupAuthorized: true },
        ],
        queuedDocs: [
          {
            localId: 'd1',
            category: 'birth_certificate',
            title: 'Birth Certificate',
            fileName: 'birth.pdf',
            fileType: 'application/pdf',
            fileSize: 1024,
            preVerified: true,
            reviewNote: 'Checked original',
          },
        ],
      },
      store
    );
    expect(res.saved).toBe(true);
    expect(res.strippedPreviews).toBe(false);

    const loaded = loadWizardDraft(store);
    expect(loaded).not.toBeNull();
    expect(loaded?.step).toBe(2);
    expect(loaded?.maxVisitedStep).toBe(3);
    expect(loaded?.nameEn).toBe('Sara Mohammed');
    expect(loaded?.linkedGuardians.length).toBe(1);
    expect(loaded?.queuedDocs[0]?.preVerified).toBe(true);
    expect(loaded?.queuedDocs[0]?.reviewNote).toBe('Checked original');

    clearWizardDraft(store);
    expect(loadWizardDraft(store)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON or mismatched schema versions', () => {
    const store = createMemoryStorage();
    store.setItem(ADMISSION_WIZARD_DRAFT_STORAGE_KEY, '{invalid-json');
    expect(loadWizardDraft(store)).toBeNull();

    store.setItem(
      ADMISSION_WIZARD_DRAFT_STORAGE_KEY,
      JSON.stringify({ version: 99, step: 2, nameEn: 'Old Schema' })
    );
    expect(loadWizardDraft(store)).toBeNull();
  });

  it('strips embedded dataUrl previews when storage quota is exceeded while keeping metadata', () => {
    const store = createMemoryStorage(1200);
    const largePreview = `data:image/png;base64,${'A'.repeat(2000)}`;
    const res = saveWizardDraft(
      {
        ...BASE_DRAFT,
        nameEn: 'Tariq Ali',
        queuedDocs: [
          {
            localId: 'd1',
            category: 'photo',
            title: 'Student Photo',
            fileName: 'photo.png',
            fileType: 'image/png',
            fileSize: 4000,
            dataUrl: largePreview,
            preVerified: false,
            reviewNote: '',
          },
        ],
      },
      store
    );
    expect(res.saved).toBe(true);
    expect(res.strippedPreviews).toBe(true);

    const loaded = loadWizardDraft(store);
    expect(loaded?.queuedDocs[0]?.fileName).toBe('photo.png');
    expect(loaded?.queuedDocs[0]?.dataUrl).toBeUndefined();
  });
});

describe('Admission Wizard automatic session backup UI integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('auto-saves wizard state, restores it after closing and reopening, and clears on Start Fresh', async () => {
    const user = userEvent.setup();
    renderAdmissions('en');

    // Open wizard and enter Step 1 + advance to Step 2
    await user.click(await screen.findByRole('button', { name: /New Application/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Arabic Name/i), 'ماجد الحربي');
    await user.type(within(dialog).getByLabelText(/English Name/i), 'Majed Al-Harbi');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(await within(dialog).findByText('Step 2 of 4')).toBeInTheDocument();

    // Wait for debounced auto-save to flush
    await waitFor(() => {
      const saved = loadWizardDraft();
      expect(saved?.nameEn).toBe('Majed Al-Harbi');
      expect(saved?.step).toBe(2);
    });

    // Close dialog via X button
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    // Resume banner appears on Admissions view
    expect(await screen.findByText(/Unfinished admission draft saved/i)).toBeInTheDocument();
    expect(screen.getByText(/Majed Al-Harbi/i)).toBeInTheDocument();

    // Reopen via Resume Draft — lands directly on Step 2 with restored banner
    await user.click(screen.getByRole('button', { name: /Resume Draft/i }));
    const reopened = await screen.findByRole('dialog');
    expect(within(reopened).getByText('Step 2 of 4')).toBeInTheDocument();
    expect(within(reopened).getByText(/Restored your saved draft/i)).toBeInTheDocument();

    // Click Start Fresh — resets back to Step 1 and clears localStorage
    await user.click(within(reopened).getByRole('button', { name: /Start Fresh/i }));
    expect(await within(reopened).findByText('Step 1 of 4')).toBeInTheDocument();
    expect(within(reopened).getByLabelText(/English Name/i)).toHaveValue('');
    expect(loadWizardDraft()).toBeNull();
  });

  it('clears the saved draft after successful submission confirmation', async () => {
    const user = userEvent.setup();
    renderAdmissions('en');

    await user.click(await screen.findByRole('button', { name: /New Application/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Arabic Name/i), 'ندى السالم');
    await user.type(within(dialog).getByLabelText(/English Name/i), 'Nada Al-Salem');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Link existing guardian
    await user.click(within(dialog).getAllByRole('button', { name: /^Link$/i })[0]);
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(await within(dialog).findByText('Step 4 of 4')).toBeInTheDocument();

    await waitFor(() => {
      expect(loadWizardDraft()).not.toBeNull();
    });

    // Submit and confirm
    await user.click(within(dialog).getByRole('button', { name: /Submit Application/i }));
    const confirmBtn = await screen.findByRole('button', { name: /^Submit Application$/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(loadWizardDraft()).toBeNull();
    });
  });

  it('renders Arabic RTL saved draft banner and restored status cleanly', async () => {
    saveWizardDraft({
      ...BASE_DRAFT,
      step: 2,
      maxVisitedStep: 2,
      nameAr: 'فيصل الشمري',
      nameEn: 'Faisal Al-Shammari',
    });

    const user = userEvent.setup();
    renderAdmissions('ar');

    expect(await screen.findByText(/توجد مسودة طلب قبول غير مكتملة/i)).toBeInTheDocument();
    expect(screen.getByText(/فيصل الشمري/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /استكمال المسودة/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/تم استعادة المسودة المحفوظة تلقائياً/i)).toBeInTheDocument();
    expect(within(dialog).getByText('الخطوة 2 من 4')).toBeInTheDocument();
  });
});
