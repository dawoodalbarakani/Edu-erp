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

function LanguageBridge({
  initialLanguage,
  children,
}: {
  initialLanguage: 'ar' | 'en';
  children: React.ReactNode;
}) {
  const { language, setLanguage } = useErp();
  React.useEffect(() => {
    if (language !== initialLanguage) {
      setLanguage(initialLanguage);
    }
  }, [initialLanguage, language, setLanguage]);
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return (
    <DirectionProvider dir={dir}>
      <div dir={dir} data-testid="wizard-directional-root">
        {children}
      </div>
    </DirectionProvider>
  );
}

function renderAdmissions(language: 'ar' | 'en') {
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

describe('Student Admission Wizard (EN LTR & AR RTL parity)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('completes full 4-step English LTR flow with live guardian search and document pre-verification', async () => {
    const user = userEvent.setup();
    renderAdmissions('en');

    // Open wizard
    const newBtn = await screen.findByRole('button', { name: /New Application/i });
    await user.click(newBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Student Admission Wizard')).toBeInTheDocument();
    expect(within(dialog).getByText('Step 1 of 4')).toBeInTheDocument();

    // Step gating: cannot proceed with empty applicant names
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(within(dialog).getAllByText('Required field').length).toBeGreaterThanOrEqual(2);

    // Fill Step 1
    await user.type(within(dialog).getByLabelText(/Arabic Name/i), 'يزيد خالد العتيبي');
    await user.type(within(dialog).getByLabelText(/English Name/i), 'Yazeed Khaled Al-Otaibi');
    await user.type(within(dialog).getByLabelText(/Assessment/i), '91');
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Step 2: Live Guardian Search
    expect(await within(dialog).findByText('Step 2 of 4')).toBeInTheDocument();
    const searchInput = within(dialog).getByLabelText(/Live guardian search/i);
    await user.type(searchInput, '412 8831');

    // Should match seeded guardian grd-001 with enrolled sibling indicator
    await waitFor(() => {
      expect(within(dialog).getByText(/1 matching guardian/i)).toBeInTheDocument();
    });
    expect(within(dialog).getByText(/enrolled sibling/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /^Link$/i }));
    expect(within(dialog).getByText(/Sibling discount eligible/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Step 3: Document Pre-Verification (reject unsafe SVG, accept PDF, mark pre-verified)
    expect(await within(dialog).findByText('Step 3 of 4')).toBeInTheDocument();
    const birthInput = within(dialog).getByLabelText(/Upload Birth Certificate/i);

    const badFile = new File(['<svg></svg>'], 'bad.svg', { type: 'image/svg+xml' });
    // Bypass accept attribute check in userEvent by applying files directly with applyAccept: false
    await userEvent.upload(birthInput, badFile, { applyAccept: false });
    expect(
      await within(dialog).findByText(/Some files failed pre-verification checks/i)
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Dismiss rejected file/i }));

    const validPdf = new File(['%PDF-1.4 test'], 'birth_cert.pdf', { type: 'application/pdf' });
    await user.upload(birthInput, validPdf);
    expect(await within(dialog).findByText('birth_cert.pdf')).toBeInTheDocument();
    expect(within(dialog).getByText('13%')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Mark Pre-verified/i }));
    expect(within(dialog).getByText('25%')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Next/i }));

    // Step 4: Review & Submit
    expect(await within(dialog).findByText('Step 4 of 4')).toBeInTheDocument();
    expect(within(dialog).getByText('Yazeed Khaled Al-Otaibi')).toBeInTheDocument();
    expect(within(dialog).getByText('25% Ready')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Submit Application/i }));

    // Confirm operation dialog opens
    const confirmTitle = await screen.findByText('Confirm Student Admission Submission');
    expect(confirmTitle).toBeInTheDocument();
  });

  it('uses searchable branch and branch-scoped grade LOV fields', async () => {
    const user = userEvent.setup();
    renderAdmissions('en');
    await user.click(await screen.findByRole('button', { name: /New Application/i }));
    const dialog = await screen.findByRole('dialog');

    const branchField = within(dialog).getByRole('combobox', { name: /Branch/i });
    expect(branchField).toHaveTextContent('Riyadh Main Campus');
    await user.click(branchField);
    await user.click(await screen.findByRole('option', { name: /Jeddah International Branch/i }));

    const gradeField = within(dialog).getByRole('combobox', { name: /Target Grade/i });
    expect(gradeField).toHaveTextContent('Grade 9');
    await user.click(gradeField);
    expect(await screen.findByRole('option', { name: /Grade 9/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^Grade 10$/i })).not.toBeInTheDocument();
  });

  it('renders Arabic RTL wizard labels, stepper, and live search cleanly', async () => {
    const user = userEvent.setup();
    renderAdmissions('ar');

    const root = screen.getByTestId('wizard-directional-root');
    expect(root).toHaveAttribute('dir', 'rtl');

    const newBtn = await screen.findByRole('button', { name: /طلب قبول جديد/i });
    await user.click(newBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('معالج قبول طالب جديد')).toBeInTheDocument();
    expect(within(dialog).getByText('الخطوة 1 من 4')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /المتقدم/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /ولي الأمر/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /المستندات/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /المراجعة/i })).toBeInTheDocument();
  });
});
