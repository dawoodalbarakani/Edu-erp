import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getDictionary } from '@manara/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DirectionProvider, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { OperationConfirmProvider, useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { ErpWorkspace } from '@/components/erp/erp-workspace';
import { AppShell } from '@/components/erp/app-shell';
import { DashboardView } from '@/components/erp/views/dashboard-view';
import { FinanceView } from '@/components/erp/views/finance-view';
import { AdmissionsView } from '@/components/erp/views/admissions-view';
import { HrView } from '@/components/erp/views/hr-view';
import { OrganizationView } from '@/components/erp/views/organization-view';
import { AttendanceView } from '@/components/erp/views/attendance-view';
import { OperationsView } from '@/components/erp/views/operations-view';
import { PortalsView } from '@/components/erp/views/portals-view';
import { SettingsView } from '@/components/erp/views/settings-view';
import { CommunicationView } from '@/components/erp/views/communication-view';
import { AuthProvider } from '@/modules/auth/auth-provider';
import { BootstrapPage, LoginPage } from '@/modules/auth/auth-pages';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { CoreSubnav } from '@/modules/core/components/core-subnav';
import { PlatformRegistryPage } from '@/modules/core/components/platform-registry-page';
import { IdentityRbacPage } from '@/modules/core/components/identity-rbac-page';
import { WorkflowsApprovalsPage } from '@/modules/core/components/workflows-approvals-page';
import { ConfigLocalizationPage } from '@/modules/core/components/config-localization-page';
import { StudioBatchIoPage } from '@/modules/core/components/studio-batch-io-page';
import { ObservabilityPage } from '@/modules/core/components/observability-page';
import { MomkenStudioTab } from '@/modules/core/components/momken-studio-tab';
import { SisSubnav } from '@/modules/sis/components/sis-subnav';
import { GuardiansPage } from '@/modules/sis/components/guardians-page';
import { BehaviorPage } from '@/modules/sis/components/behavior-page';
import { HealthPage } from '@/modules/sis/components/health-page';
import { DocumentsPage } from '@/modules/sis/components/documents-page';
import { Student360Page } from '@/modules/sis/components/student-360-page';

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

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0 },
    },
  });
}

const repoRoot = path.resolve(__dirname, '../../../..');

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

function renderWithErp(
  ui: React.ReactElement,
  { language = 'ar' }: { language?: 'ar' | 'en' } = {}
) {
  window.localStorage.setItem('manara_erp_lang', language);
  const queryClient = createTestQueryClient();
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

function ConfirmProbe({ onExecuted }: { onExecuted: () => void }) {
  const { language } = useErp();
  const { confirmOperation } = useOperationConfirm();
  return (
    <button
      type="button"
      onClick={() =>
        confirmOperation({
          title: language === 'ar' ? 'تأكيد الإجراء التجريبي' : 'Confirm Probe Action',
          description: language === 'ar' ? 'هل تريد المتابعة؟' : 'Proceed with action?',
          onConfirm: onExecuted,
        })
      }
    >
      {language === 'ar' ? 'تنفيذ العملية' : 'Execute Action'}
    </button>
  );
}

function FirstStudent360Harness() {
  const { students } = useErp();
  const firstId = students[0]?.id;
  if (!firstId) return null;
  return <Student360Page studentId={firstId} onBack={vi.fn()} onSelectStudent={vi.fn()} />;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('API offline in unit test environment'))
  );
});

describe('Arabic Font Rendering & RTL CSS Contract', () => {
  it('declares IBM Plex Sans Arabic, Plus Jakarta Sans, and IBM Plex Mono in index.css with rtl body rule', () => {
    const css = fs.readFileSync(path.join(repoRoot, 'apps/web/src/index.css'), 'utf8');
    expect(css).toContain('IBM Plex Sans Arabic');
    expect(css).toContain('Plus Jakarta Sans');
    expect(css).toContain('IBM Plex Mono');
    expect(css).toContain('html[dir="rtl"] body');
    expect(css).toContain('font-family: var(--font-ibm-arabic)');
    expect(css).toContain('.tabular-nums');
  });

  it('loads Arabic Google Font stylesheets and sets default html lang="ar" dir="rtl" in index.html', () => {
    const html = fs.readFileSync(path.join(repoRoot, 'apps/web/index.html'), 'utf8');
    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain('family=IBM+Plex+Sans+Arabic');
    expect(html).toContain('family=Plus+Jakarta+Sans');
    expect(html).toContain('family=IBM+Plex+Mono');
  });
});

describe('Radix DirectionProvider & Confirmation Dialog System', () => {
  it('sets dir="rtl" on documentElement and wrapper in Arabic mode and switches to dir="ltr" in English', () => {
    const { rerender } = renderWithErp(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">التبويب الأول</TabsTrigger>
          <TabsTrigger value="b">التبويب الثاني</TabsTrigger>
        </TabsList>
        <TabsContent value="a">محتوى عربي</TabsContent>
      </Tabs>,
      { language: 'ar' }
    );

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('tablist').parentElement).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('tablist').className).toContain('flex-nowrap');
    expect(screen.getByRole('tablist').className).toContain('overflow-x-auto');

    rerender(
      <ErpProvider>
        <LanguageBridge initialLanguage="en">
          <OperationConfirmProvider>
            <CoreProvider>
              <SisProvider>
                <Tabs defaultValue="a">
                  <TabsList>
                    <TabsTrigger value="a">First Tab</TabsTrigger>
                  </TabsList>
                  <TabsContent value="a">English Content</TabsContent>
                </Tabs>
              </SisProvider>
            </CoreProvider>
          </OperationConfirmProvider>
        </LanguageBridge>
      </ErpProvider>
    );

    return waitFor(() => {
      expect(document.documentElement.dir).toBe('ltr');
      expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'ltr');
    });
  });

  it('opens Arabic confirmation dialog, aborts on cancel, and executes on confirm', async () => {
    const user = userEvent.setup();
    const onExecuted = vi.fn();
    renderWithErp(<ConfirmProbe onExecuted={onExecuted} />, { language: 'ar' });

    await user.click(screen.getByRole('button', { name: 'تنفيذ العملية' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('تأكيد الإجراء التجريبي')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'إلغاء' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'تأكيد العملية' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    expect(onExecuted).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'تنفيذ العملية' }));
    const dialog2 = await screen.findByRole('dialog');
    await user.click(within(dialog2).getByRole('button', { name: 'تأكيد العملية' }));
    await waitFor(() => expect(onExecuted).toHaveBeenCalledTimes(1));
  });

  it('renders StatusText without pill borders or rounded-full backgrounds', () => {
    const { container } = render(<StatusText tone="success" label="متوفر" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el).toHaveTextContent('متوفر');
    expect(el.className).not.toContain('rounded-full');
    expect(el.className).not.toContain('border');
  });
});

describe('Core Platform Modules — RTL Layout, Arabic Copy & Scrollable Nav', () => {
  it('renders CoreSubnav as single-line horizontally scrollable semantic nav in RTL', () => {
    renderWithErp(<CoreSubnav />, { language: 'ar' });
    const nav = screen.getByRole('navigation', { name: 'التنقل داخل نواة النظام' });
    expect(nav.className).toContain('flex-nowrap');
    expect(nav.className).toContain('overflow-x-auto');
    expect(within(nav).getByText('المستخدمون')).toBeInTheDocument();
    expect(within(nav).getByText('الوحدات')).toBeInTheDocument();
    nav.querySelectorAll('button').forEach((btn) => {
      expect(btn.className).not.toContain('rounded-full');
      expect(btn.className).toContain('whitespace-nowrap');
    });
  });

  it('renders MomkenStudioTab in Arabic RTL with clean offline fallback status and zero pills', async () => {
    const { container } = renderWithErp(<MomkenStudioTab />, { language: 'ar' });
    expect(await screen.findByText(/منصة ممكن: إطار تخطيط الموارد المؤسسي/)).toBeInTheDocument();
    expect(screen.getByRole('tablist').parentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByText(/وضع المعاينة المحلية/)).toBeInTheDocument();

    // Verify no pill status badges inside Studio content
    const statusPills = container.querySelectorAll('span.rounded-full');
    expect(statusPills.length).toBe(0);
  });

  it('renders all Core module pages cleanly in RTL Arabic mode', async () => {
    const pages: Array<[string, React.ReactElement, RegExp]> = [
      ['PlatformRegistryPage', <PlatformRegistryPage key="p" />, /الوحدات|التسلسلات/],
      ['IdentityRbacPage', <IdentityRbacPage key="i" />, /المستخدمون|الأدوار|الصلاحيات/],
      ['WorkflowsApprovalsPage', <WorkflowsApprovalsPage key="w" />, /سير العمل|الاعتمادات/],
      ['ConfigLocalizationPage', <ConfigLocalizationPage key="c" />, /الإعدادات|اللغات/],
      ['StudioBatchIoPage', <StudioBatchIoPage key="s" />, /الطباعة|الاستيراد/],
      ['ObservabilityPage', <ObservabilityPage key="o" />, /التدقيق|السجلات/],
    ];

    for (const [, element, pattern] of pages) {
      const { unmount, container } = renderWithErp(element, { language: 'ar' });
      expect(container.querySelector('[dir="rtl"]')).not.toBeNull();
      expect(await screen.findAllByText(pattern)).not.toHaveLength(0);
      unmount();
    }
  });
});

describe('SIS Modules — RTL Layout, Arabic Copy & Confirmation Gates', () => {
  it('renders SisSubnav as single-line horizontally scrollable semantic nav in RTL', () => {
    renderWithErp(<SisSubnav />, { language: 'ar' });
    const nav = screen.getByRole('navigation', { name: 'التنقل داخل شؤون الطلاب' });
    expect(nav.className).toContain('flex-nowrap');
    expect(nav.className).toContain('overflow-x-auto');
    expect(within(nav).getByText('الطلاب')).toBeInTheDocument();
    expect(within(nav).getByText('الأولياء')).toBeInTheDocument();
  });

  it('renders all SIS module pages and Student 360 cleanly in RTL Arabic mode with single-line TabsList', async () => {
    const pages: Array<[string, React.ReactElement, RegExp]> = [
      ['GuardiansPage', <GuardiansPage key="g" />, /أولياء الأمور/],
      ['BehaviorPage', <BehaviorPage key="b" />, /السلوك والمواظبة/],
      ['HealthPage', <HealthPage key="h" />, /الصحة المدرسية/],
      ['DocumentsPage', <DocumentsPage key="d" />, /خزنة الوثائق/],
      ['Student360Page', <FirstStudent360Harness key="s360" />, /الملف والأسرة/],
    ];

    for (const [name, element, headingPattern] of pages) {
      const { unmount, container } = renderWithErp(element, { language: 'ar' });
      expect(container.querySelector('[dir="rtl"]')).not.toBeNull();
      expect((await screen.findAllByText(headingPattern)).length).toBeGreaterThan(0);

      // Ensure TabsList is always single-line scrollable on mobile (never flex-wrap)
      const tablists = container.querySelectorAll('[role="tablist"]');
      tablists.forEach((list) => {
        expect(list.className, `${name} TabsList should not wrap`).not.toContain('flex-wrap');
        expect(list.className, `${name} TabsList should scroll`).toContain('overflow-x-auto');
      });

      unmount();
    }
  });

  it('prompts confirmation dialog before resolving a behavior incident in BehaviorPage', async () => {
    const user = userEvent.setup();
    renderWithErp(<BehaviorPage />, { language: 'ar' });

    const resolveButtons = screen.queryAllByRole('button', { name: 'إغلاق' });
    if (resolveButtons.length > 0) {
      await user.click(resolveButtons[0]);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('تأكيد إغلاق الحالة السلوكية')).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    } else {
      // Fallback: verify header exists when seed records are all resolved
      expect(screen.getByText(/السلوك والمواظبة/)).toBeInTheDocument();
    }
  });
});

describe('Workspace RTL, Dashboard Confirmations, Auth Branding & Notifications Fallback', () => {
  it('wraps ErpWorkspace with Radix DirectionProvider and sets rtl data-direction', () => {
    window.localStorage.setItem('manara_erp_lang', 'ar');
    const queryClient = createTestQueryClient();
    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <ErpWorkspace />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const directionalRoot = container.querySelector('[data-direction="rtl"]');
    expect(directionalRoot).not.toBeNull();
    expect(directionalRoot).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
  });

  it('prompts Arabic confirmation dialogs on DashboardView pending approvals and cancels without mutating', async () => {
    const user = userEvent.setup();
    renderWithErp(<DashboardView />, { language: 'ar' });

    const approveButtons = screen.queryAllByRole('button', { name: 'اعتماد' });
    const rejectButtons = screen.queryAllByRole('button', { name: 'رفض' });
    const enrollButtons = screen.queryAllByRole('button', { name: /قيد|تسجيل الطالب/ });

    if (approveButtons.length > 0) {
      await user.click(approveButtons[0]);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/تأكيد اعتماد/)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
      expect(screen.queryAllByRole('button', { name: 'اعتماد' }).length).toBe(approveButtons.length);
    }

    if (rejectButtons.length > 0) {
      await user.click(rejectButtons[0]);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(/تأكيد رفض طلب الإجازة/)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    }

    if (enrollButtons.length > 0) {
      await user.click(enrollButtons[0]);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('تأكيد قيد الطالب')).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'إلغاء' }));
    }
  });

  it('renders unified branding, AR/EN language toggle, and LTR-isolated auth inputs on LoginPage and BootstrapPage', async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage('ar');
    window.localStorage.setItem('manara_erp_lang', 'ar');

    const { unmount } = render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('نظام منارة المدرسي ERP — مدعوم بمنصة ممكن')).toBeInTheDocument();
    expect(document.querySelector('[data-direction="rtl"]')).not.toBeNull();
    expect(screen.getByLabelText('السنة المالية')).toBeInTheDocument();
    expect(screen.getByLabelText('المؤسسة')).toBeInTheDocument();
    expect(screen.getByLabelText('الفرع')).toBeInTheDocument();
    expect(screen.getByLabelText('اسم المستخدم أو البريد الإلكتروني')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText('كلمة المرور')).toHaveAttribute('dir', 'ltr');

    await user.click(screen.getByTestId('auth-lang-switch'));
    await waitFor(() => {
      expect(screen.getByText('Manara School ERP powered by Momken Platform')).toBeInTheDocument();
    });
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem('manara_erp_lang')).toBe('en');
    unmount();

    await i18n.changeLanguage('ar');
    window.localStorage.setItem('manara_erp_lang', 'ar');
    render(
      <MemoryRouter>
        <AuthProvider>
          <BootstrapPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText('معالج الإعداد الأول للنظام')).toBeInTheDocument();
    expect(screen.getByTestId('erp-setup-wizard')).toBeInTheDocument();
    expect(screen.getByLabelText('البريد الإلكتروني')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText(/كلمة مرور قوية/)).toHaveAttribute('dir', 'ltr');
  });

  it('shows local offline fallback status inside AppShell notifications inbox when unauthenticated', async () => {
    const user = userEvent.setup();
    renderWithErp(
      <AppShell>
        <div>محتوى تجريبي</div>
      </AppShell>,
      { language: 'ar' }
    );

    await user.click(screen.getByTestId('alerts-trigger'));
    expect(await screen.findByText('تنبيهات محلية (وضع عدم الاتصال)')).toBeInTheDocument();
  });

  it('renders remaining ERP views cleanly in RTL Arabic mode with single-line TabsList', async () => {
    const views: Array<[string, React.ReactElement]> = [
      ['FinanceView', <FinanceView key="fin" />],
      ['AdmissionsView', <AdmissionsView key="adm" />],
      ['HrView', <HrView key="hr" />],
      ['OrganizationView', <OrganizationView key="org" />],
      ['AttendanceView', <AttendanceView key="att" />],
      ['OperationsView', <OperationsView key="ops" />],
      ['PortalsView', <PortalsView key="por" />],
      ['SettingsView', <SettingsView key="set" />],
      ['CommunicationView', <CommunicationView key="com" />],
    ];

    for (const [name, element] of views) {
      const { unmount, container } = renderWithErp(element, { language: 'ar' });
      expect(container.querySelector('[dir="rtl"]'), `${name} should render inside RTL wrapper`).not.toBeNull();

      const tablists = container.querySelectorAll('[role="tablist"]');
      tablists.forEach((list) => {
        expect(list.className, `${name} TabsList should not wrap`).not.toContain('flex-wrap');
        expect(list.className, `${name} TabsList should scroll horizontally`).toContain('overflow-x-auto');
      });

      unmount();
    }
  });
});

