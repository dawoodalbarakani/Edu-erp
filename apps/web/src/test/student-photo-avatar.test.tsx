import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DirectionProvider } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { StudentAvatar } from '@/components/erp/student-avatar';
import { StudentPhotoEditorDialog } from '@/components/erp/student-photo-studio';
import { AdmissionsView } from '@/components/erp/views/admissions-view';
import { AuthProvider } from '@/modules/auth/auth-provider';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { Student360Page } from '@/modules/sis/components/student-360-page';
import { StudentIdCardDialog } from '@/modules/sis/components/student-printables';
import { generateStudentIdCardPayload } from '@manara/sis';
import { INITIAL_BRANCHES, INITIAL_STUDENTS } from '@manara/domain';

const SAFE_PNG_URL = `data:image/png;base64,${'A'.repeat(64)}`;
const UNSAFE_SVG_URL = `data:image/svg+xml;base64,${'A'.repeat(64)}`;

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
      <div dir={dir}>{children}</div>
    </DirectionProvider>
  );
}

function renderWithProviders(language: 'ar' | 'en', ui: React.ReactNode) {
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
                  <SisProvider>{ui}</SisProvider>
                </CoreProvider>
              </OperationConfirmProvider>
            </LanguageBridge>
          </ErpProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Student profile photo & avatar studio', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('StudentAvatar renders safe raster images and falls back to initials for unsafe URLs', () => {
    const { rerender } = render(
      <StudentAvatar name="Noura Al-Qahtani" photoUrl={SAFE_PNG_URL} size="lg" />
    );
    const img = screen.getByRole('img', { name: 'Noura Al-Qahtani' });
    expect(img).toHaveAttribute('src', SAFE_PNG_URL);
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');

    rerender(<StudentAvatar name="Noura Al-Qahtani" photoUrl={UNSAFE_SVG_URL} size="lg" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('NA')).toBeInTheDocument();

    rerender(<StudentAvatar name="Noura Al-Qahtani" photoUrl="javascript:alert(1)" size="lg" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('NA')).toBeInTheDocument();
  });

  it('validates uploaded file types and navigates avatar customization controls (EN & AR)', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <DirectionProvider dir="ltr">
        <StudentPhotoEditorDialog
          open={true}
          onOpenChange={vi.fn()}
          studentName="Lina Al-Harbi"
          gender="female"
          language="en"
          onSave={onSave}
        />
      </DirectionProvider>
    );

    const dialog = await screen.findByRole('dialog');
    const fileInput = within(dialog).getByLabelText(/Select student photo to upload/i);
    const badSvg = new File(['<svg></svg>'], 'evil.svg', { type: 'image/svg+xml' });
    await userEvent.upload(fileInput, badSvg, { applyAccept: false });

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/Unsupported file type/i);

    await user.click(within(dialog).getByRole('tab', { name: /Generate Avatar/i }));
    expect(await within(dialog).findByTestId('avatar-generator-preview')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Hijab/i }));
    expect(within(dialog).getByText('Scarf Color')).toBeInTheDocument();

    const glassesToggle = within(dialog).getByRole('switch', { name: /Include glasses/i });
    await user.click(glassesToggle);
    await user.click(within(dialog).getByRole('button', { name: /Randomize/i }));

    await user.click(within(dialog).getByRole('button', { name: /Monogram Initials/i }));
    expect(within(dialog).queryByText('Skin Tone')).not.toBeInTheDocument();
  });

  it('renders Arabic RTL labels inside StudentPhotoEditorDialog', async () => {
    render(
      <DirectionProvider dir="rtl">
        <StudentPhotoEditorDialog
          open={true}
          onOpenChange={vi.fn()}
          studentName="سارة المنصور"
          gender="female"
          language="ar"
          onSave={vi.fn()}
        />
      </DirectionProvider>
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('الصورة الشخصية للطالب')).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: /رفع صورة/i })).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: /توليد صورة رمزية/i })).toBeInTheDocument();
  });

  it('renders StudentPhotoField in Admission Wizard Step 1 and opens photo studio', async () => {
    const user = userEvent.setup();
    renderWithProviders('en', <AdmissionsView />);

    await user.click(await screen.findByRole('button', { name: /New Application/i }));
    const wizardDialog = await screen.findByRole('dialog');
    expect(within(wizardDialog).getByText('Student Profile Photo')).toBeInTheDocument();

    await user.click(within(wizardDialog).getByRole('button', { name: /Upload \/ Generate/i }));
    await waitFor(() => {
      const topDialog = screen.getByRole('dialog');
      expect(within(topDialog).getByRole('tab', { name: /Upload Photo/i })).toBeInTheDocument();
      expect(within(topDialog).getByRole('tab', { name: /Generate Avatar/i })).toBeInTheDocument();
    });
  });

  it('renders clickable Student 360 hero photo trigger and forwards photoUrl to StudentIdCardDialog', async () => {
    const user = userEvent.setup();
    const student = INITIAL_STUDENTS[0];
    renderWithProviders(
      'en',
      <Student360Page
        studentId={student.id}
        onBack={vi.fn()}
        onSelectStudent={vi.fn()}
      />
    );

    const studentSections = await screen.findByRole('tablist', { name: 'Student record sections' });
    expect(within(studentSections).getByRole('tab', { name: /Overview & Household/i })).toBeInTheDocument();
    expect(within(studentSections).getByRole('tab', { name: /Academics/i })).toBeInTheDocument();

    const photoTrigger = await screen.findByRole('button', {
      name: /Update student photo/i,
    });
    await user.click(photoTrigger);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const payload = generateStudentIdCardPayload({
      student: { ...student, photoUrl: SAFE_PNG_URL },
      branch: INITIAL_BRANCHES[0],
      guardians: [],
      academicYear: '2026-2027',
    });
    expect(payload.photoUrl).toBe(SAFE_PNG_URL);

    renderWithProviders(
      'en',
      <StudentIdCardDialog open={true} onOpenChange={vi.fn()} payload={payload} />
    );
    const idCardImg = await screen.findByRole('img', { name: student.nameEn });
    expect(idCardImg).toHaveAttribute('src', SAFE_PNG_URL);
  });
});
