import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getDictionary } from '@manara/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DirectionProvider } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { AuthProvider } from '@/modules/auth/auth-provider';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { SmartSchoolProvider } from '@/modules/smart-school/use-smart-school-store';
import { AcademicsSmartTab } from '@/modules/smart-school/academics-smart-tab';
import { ControlRoomTab } from '@/modules/smart-school/control-room-tab';
import { LmsTab } from '@/modules/smart-school/lms-tab';
import { TaxDiscountClosingTab, VouchersAndGlTab } from '@/modules/smart-school/finance-smart-tabs';
import { HousingAndLibraryTab, PortalCmsTab } from '@/modules/smart-school/campus-smart-tabs';
import { ReportsSmartTab } from '@/modules/smart-school/reports-smart-tab';

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      ar: { translation: getDictionary('ar') as unknown as Record<string, unknown> },
      en: { translation: getDictionary('en') as unknown as Record<string, unknown> },
    },
    lng: 'ar',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });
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
    if (language !== initialLanguage) {
      setLanguage(initialLanguage);
    }
  }, [initialLanguage, language, setLanguage]);

  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return (
    <DirectionProvider dir={dir}>
      <div dir={dir} data-direction={dir} data-testid="directional-root">
        {children}
      </div>
    </DirectionProvider>
  );
}

function renderSmartSchool(
  ui: React.ReactElement,
  { language = 'ar' }: { language?: 'ar' | 'en' } = {}
) {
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
                    <SmartSchoolProvider>{ui}</SmartSchoolProvider>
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

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('API offline in unit test environment'))
  );
});

describe('Smart School Modules — Arabic RTL Rendering & Western Digits', () => {
  it('renders all Smart School tabs cleanly in Arabic RTL mode with Western digits and no pill badges', () => {
    const components: Array<[string, React.ReactElement, RegExp]> = [
      ['AcademicsSmartTab', <AcademicsSmartTab key="ac" />, /الأقسام|المباني/],
      ['ControlRoomTab', <ControlRoomTab key="cr" />, /اللجان|أرقام الجلوس/],
      ['LmsTab', <LmsTab key="lms" />, /الواجبات|الدروس/],
      ['VouchersAndGlTab', <VouchersAndGlTab key="vgl" />, /السندات|العملات/],
      ['TaxDiscountClosingTab', <TaxDiscountClosingTab key="tdc" />, /الضرائب|الإقفال/],
      ['HousingAndLibraryTab', <HousingAndLibraryTab key="hl" />, /السكن الطلابي|المكتبة/],
      ['PortalCmsTab', <PortalCmsTab key="pcms" />, /استطلاع رأي|الأخبار/],
      ['ReportsSmartTab', <ReportsSmartTab key="rep" />, /الإقرار الضريبي|الميزانية/],
    ];

    for (const [name, element, headingRegex] of components) {
      const { container, unmount } = renderSmartSchool(element, { language: 'ar' });
      expect(container.querySelector('[dir="rtl"]'), `${name} should be RTL`).not.toBeNull();
      expect(screen.getAllByText(headingRegex).length, `${name} should render Arabic labels`).toBeGreaterThan(0);

      // Verify Western digits only (no Arabic-Indic digits ٠-٩)
      expect(container.textContent || '', `${name} should use Western digits`).not.toMatch(/[٠-٩]/);

      // Verify Zero-Pill discipline on status spans (excluding Radix/UI Switch thumbs)
      const nonSwitchPills = Array.from(container.querySelectorAll('span.rounded-full')).filter(
        (el) => !el.closest('button[role="switch"]')
      );
      expect(nonSwitchPills.length, `${name} should avoid pill badges`).toBe(0);

      unmount();
    }
  });

  it('rejects homework creation with an alert when publish date is after due date', async () => {
    const user = userEvent.setup();
    renderSmartSchool(<LmsTab />, { language: 'ar' });

    await user.click(screen.getByRole('button', { name: /الواجبات/ }));

    const titleInput = screen.getByText('عنوان الواجب').parentElement?.querySelector('input');
    const publishInput = screen.getByText('تاريخ الظهور').parentElement?.querySelector('input');
    const dueInput = screen.getByText('تاريخ التسليم').parentElement?.querySelector('input');
    const gradeInput = screen.getByText('تاريخ التقييم').parentElement?.querySelector('input');
    const revealInput = screen.getByText('إظهار الحل النموذجي').parentElement?.querySelector('input');

    expect(titleInput).toBeTruthy();
    expect(publishInput).toBeTruthy();
    expect(dueInput).toBeTruthy();

    await user.type(titleInput!, 'واجب تجريبي لاختبار التواريخ');
    await user.clear(publishInput!);
    await user.type(publishInput!, '2026-12-25');
    await user.clear(dueInput!);
    await user.type(dueInput!, '2026-12-20');
    if (gradeInput) {
      await user.clear(gradeInput);
      await user.type(gradeInput, '2026-12-26');
    }
    if (revealInput) {
      await user.clear(revealInput);
      await user.type(revealInput, '2026-12-27');
    }

    await user.click(screen.getByRole('button', { name: 'حفظ الواجب' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('opens the online exam quiz runner and auto-grades submitted answers', async () => {
    const user = userEvent.setup();
    renderSmartSchool(<LmsTab />, { language: 'ar' });

    await user.click(screen.getByRole('button', { name: /الاختبارات الإلكترونية/ }));
    const runButtons = await screen.findAllByRole('button', { name: /تشغيل الاختبار/ });
    expect(runButtons.length).toBeGreaterThan(0);

    await user.click(runButtons[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'تسليم وتصحيح تلقائي' }));
    expect(await within(dialog).findByText('تم التصحيح التلقائي بنجاح')).toBeInTheDocument();
  });

  it('enforces single-active opinion poll when switching active poll in PortalCmsTab', async () => {
    const user = userEvent.setup();
    renderSmartSchool(<PortalCmsTab />, { language: 'ar' });

    const poll1 = screen.getByTestId('poll-card-poll-1');
    const poll2 = screen.getByTestId('poll-card-poll-2');

    expect(within(poll1).getByText('نشط الآن')).toBeInTheDocument();
    expect(within(poll2).getByText('غير نشط')).toBeInTheDocument();

    await user.click(within(poll2).getByRole('button', { name: 'تفعيل هذا الاستطلاع' }));

    await waitFor(() => {
      expect(within(poll2).getByText('نشط الآن')).toBeInTheDocument();
      expect(within(poll1).getByText('غير نشط')).toBeInTheDocument();
    });
  });

  it('renders Smart School modules with LTR English parity when language is en', () => {
    const { container } = renderSmartSchool(<ReportsSmartTab />, { language: 'en' });
    expect(container.querySelector('[dir="ltr"]')).not.toBeNull();
    expect(screen.getAllByText(/Tax Return|Balance Sheet|Enrollment/i).length).toBeGreaterThan(0);
    expect(container.textContent || '').not.toMatch(/[٠-٩]/);
  });
});
