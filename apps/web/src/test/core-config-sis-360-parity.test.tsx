import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@manara/domain';
import { DirectionProvider } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { CoreSubnav } from '@/modules/core/components/core-subnav';
import { ConfigLocalizationPage } from '@/modules/core/components/config-localization-page';
import { PlatformRegistryPage } from '@/modules/core/components/platform-registry-page';
import { IdentityRbacPage } from '@/modules/core/components/identity-rbac-page';
import { WorkflowsApprovalsPage } from '@/modules/core/components/workflows-approvals-page';
import { StudioBatchIoPage } from '@/modules/core/components/studio-batch-io-page';
import { ObservabilityPage } from '@/modules/core/components/observability-page';
import { MomkenStudioTab } from '@/modules/core/components/momken-studio-tab';
import { SettingsView } from '@/components/erp/views/settings-view';
import { StudentsView } from '@/components/erp/views/students-view';
import { SisSubnav } from '@/modules/sis/components/sis-subnav';
import { Student360Page } from '@/modules/sis/components/student-360-page';
import { GuardiansPage } from '@/modules/sis/components/guardians-page';
import { BehaviorPage } from '@/modules/sis/components/behavior-page';
import { HealthPage } from '@/modules/sis/components/health-page';
import { DocumentsPage } from '@/modules/sis/components/documents-page';
import { TransfersLifecyclePage } from '@/modules/sis/components/transfers-lifecycle-page';

const mockAuthState = {
  required: true,
  user: null as { id: string; email: string; displayName: string; role: string } | null,
  isAuthenticated: false,
  loading: false,
  needsBootstrap: false,
  error: null as string | null,
  login: vi.fn(),
  bootstrap: vi.fn(),
  logout: vi.fn(),
  clearError: vi.fn(),
};

vi.mock('@/modules/auth/auth-provider', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockAuthState,
}));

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
  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (language !== initialLanguage) {
        setLanguage(initialLanguage);
      }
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

async function renderParity(ui: React.ReactElement, language: 'ar' | 'en') {
  const expectedDir = language === 'ar' ? 'rtl' : 'ltr';
  window.localStorage.setItem('manara_erp_prefs_v1', JSON.stringify({ language }));

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ErpProvider>
          <LanguageBridge initialLanguage={language}>
            <OperationConfirmProvider>
              <CoreProvider>
                <SisProvider>{ui}</SisProvider>
              </CoreProvider>
            </OperationConfirmProvider>
          </LanguageBridge>
        </ErpProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );

  await waitFor(() => {
    expect(document.documentElement.dir).toBe(expectedDir);
    expect(document.documentElement.lang).toBe(language);
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', expectedDir);
    expect(screen.getByTestId('directional-root')).toHaveAttribute('data-direction', expectedDir);
  });

  return view;
}

function assertDirectionAndCleanMarkup(container: HTMLElement, language: 'ar' | 'en', label: string) {
  const expectedDir = language === 'ar' ? 'rtl' : 'ltr';
  expect(document.documentElement.dir, `${label} document dir`).toBe(expectedDir);
  expect(document.documentElement.lang, `${label} document lang`).toBe(language);
  expect(container.querySelector(`[data-direction="${expectedDir}"]`), `${label} wrapper dir`).not.toBeNull();

  // Western Latin digits only (0-9), never Arabic-Indic numerals (٠-٩)
  expect(document.body.textContent || '', `${label} Western digits`).not.toMatch(/[٠-٩]/);

  // Zero-pill discipline for status indicators (allow Switch thumbs and inline color swatch dots)
  const badStatusPills = Array.from(document.body.querySelectorAll('span.rounded-full')).filter(
    (el) => !el.closest('button[role="switch"]') && !(el as HTMLElement).style.backgroundColor
  );
  expect(badStatusPills.length, `${label} status pills`).toBe(0);
}

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
  vi.restoreAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('API offline in unit test environment'))
  );
  mockAuthState.isAuthenticated = false;
  mockAuthState.user = null;
});

describe('Core Configuration Components — EN LTR & AR RTL Rendering Parity', () => {
  it.each(['en', 'ar'] as const)('renders CoreSubnav with identical 7 items and scrollable non-wrapping nav (%s)', async (language) => {
    const { container, unmount } = await renderParity(<CoreSubnav />, language);
    assertDirectionAndCleanMarkup(container, language, `CoreSubnav(${language})`);

    const navLabel = language === 'ar' ? 'التنقل داخل نواة النظام' : 'Core platform navigation';
    const nav = screen.getByRole('navigation', { name: navLabel });
    expect(nav.className).toContain('flex-nowrap');
    expect(nav.className).toContain('overflow-x-auto');

    const buttons = within(nav).getAllByRole('button');
    expect(buttons).toHaveLength(7);

    const expectedLabels =
      language === 'ar'
        ? [
            /المستخدمون/,
            /الوحدات/,
            /التكوين/,
            /الاعتمادات/,
            /الطباعة/,
            /التدقيق/,
            /الإعدادات/,
          ]
        : [
            /Identity/,
            /Modules/,
            /Config/,
            /Workflows/,
            /Print/,
            /Audit/,
            /Settings/,
          ];

    for (const pattern of expectedLabels) {
      expect(within(nav).getByRole('button', { name: pattern })).toBeInTheDocument();
    }

    unmount();
  });

  it.each(['en', 'ar'] as const)('renders ConfigLocalizationPage with all 4 tabs and config modal parity (%s)', async (language) => {
    const user = userEvent.setup();
    const { container, unmount } = await renderParity(<ConfigLocalizationPage />, language);
    assertDirectionAndCleanMarkup(container, language, `ConfigLocalizationPage(${language})`);

    expect(
      screen.getByText(
        language === 'ar'
          ? 'الإعدادات العامة والمتغيرات واللغات والرسائل'
          : 'Global Config, Variables, Localization & Messages'
      )
    ).toBeInTheDocument();

    const tablist = screen.getByRole('tablist');
    expect(tablist.className).toContain('overflow-x-auto');
    expect(tablist.className).toContain('flex-nowrap');

    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(4);

    // Tab 1: Global Configs (active by default)
    expect(screen.getByPlaceholderText(language === 'ar' ? 'ابحث بمفتاح الإعداد أو الوصف...' : 'Search by config key or label...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: language === 'ar' ? 'تصدير JSON' : 'Export JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: language === 'ar' ? 'استيراد JSON' : 'Import JSON' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'مالي' : 'Finance' }));
    expect(screen.getByText('finance.vat_rate_pct')).toBeInTheDocument();

    // Tab 2: Global Variables
    await user.click(tabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'مختبر دمج المتغيرات الحية {{key}}' : 'Live {{variable}} Template Interpolation Tester')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'الناتج الفعلي للفرع المحدد:' : 'Resolved output for active branch:')
    ).toBeInTheDocument();
    expect(screen.getByLabelText(language === 'ar' ? 'فرع المعاينة' : 'Preview branch')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'متغير عام جديد' : 'New Variable' }));
    const varDialog = await screen.findByRole('dialog');
    expect(within(varDialog).getByText(language === 'ar' ? 'إدارة المتغير العام وتخصيص الفروع' : 'Global Variable & Branch Override')).toBeInTheDocument();
    await user.click(within(varDialog).getByRole('button', { name: language === 'ar' ? 'إلغاء' : 'Cancel' }));

    // Tab 3: Localization & Languages
    await user.click(tabs[2]);
    expect(
      await screen.findByRole('button', { name: language === 'ar' ? 'إضافة مفتاح ترجمة' : 'Add Translation Key' })
    ).toBeInTheDocument();
    expect(screen.getByText(language === 'ar' ? 'النص العربي' : 'Arabic (AR)')).toBeInTheDocument();
    expect(screen.getByText(language === 'ar' ? 'النص الإنجليزي' : 'English (EN)')).toBeInTheDocument();

    // Tab 4: System Messages
    await user.click(tabs[3]);
    expect(
      await screen.findByRole('button', { name: language === 'ar' ? 'إضافة رسالة نظام' : 'New System Message' })
    ).toBeInTheDocument();

    // Open New Config dialog & verify validation error + localized modal title
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'إعداد جديد' : 'New Config' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(language === 'ar' ? 'إعداد عام للنظام' : 'Global Configuration Entry')
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: language === 'ar' ? 'حفظ الإعداد' : 'Save Config' }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: language === 'ar' ? 'إلغاء' : 'Cancel' }));

    assertDirectionAndCleanMarkup(container, language, `ConfigLocalizationPage-afterTabs(${language})`);
    unmount();
  });

  it.each(['en', 'ar'] as const)('renders SettingsView across all 5 configuration tabs with RTL/LTR parity (%s)', async (language) => {
    const user = userEvent.setup();
    const dict = getDictionary(language);
    const { container, unmount } = await renderParity(<SettingsView />, language);
    assertDirectionAndCleanMarkup(container, language, `SettingsView(${language})`);

    expect(screen.getByText(dict.settings.title)).toBeInTheDocument();

    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(tabs).toHaveLength(5);

    // Tab 1: Appearance + Linked Operational Defaults
    expect(screen.getByText(dict.settings.colorMode)).toBeInTheDocument();
    expect(screen.getByTestId('layout-classic-sidebar')).toHaveTextContent(
      language === 'ar' ? 'الشريط الجانبي الكامل' : 'Classic Sidebar'
    );
    expect(screen.getByTestId('layout-top-menubar')).toHaveTextContent(
      language === 'ar' ? 'القائمة العلوية الأفقية' : 'Top Menubar'
    );
    expect(
      screen.getByText(
        language === 'ar'
          ? 'الإعدادات التشغيلية والمتغيرات العامة المرتبطة'
          : 'Linked Operational Defaults & Global Variables'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: language === 'ar' ? 'استعادة المظهر الافتراضي' : 'Reset Appearance Defaults' })
    ).toBeInTheDocument();

    // Tab 2: Dynamic UI Kit
    await user.click(tabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'نموذج ديناميكي مولّد بالمخطط (DynamicForm)' : 'Schema-Driven DynamicForm Showcase')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: language === 'ar' ? 'المستخدمون والمجموعات والصلاحيات' : 'Identity, Groups & Action RBAC' })
    ).toBeInTheDocument();

    // Tab 3: RBAC Matrix
    await user.click(tabs[2]);
    expect(await screen.findByText(language === 'ar' ? 'الدور الوظيفي' : 'Role')).toBeInTheDocument();

    // Tab 4: Audit Log
    await user.click(tabs[3]);
    expect(await screen.findByText(language === 'ar' ? 'المستخدم' : 'Actor')).toBeInTheDocument();

    // Tab 5: Deployment
    await user.click(tabs[4]);
    expect(
      await screen.findByText(
        language === 'ar'
          ? /نواة النظام الشاملة للتحكم بالصلاحيات/
          : /Clean Architecture Monorepo featuring the unified Core Kernel/
      )
    ).toBeInTheDocument();

    assertDirectionAndCleanMarkup(container, language, `SettingsView-afterTabs(${language})`);
    unmount();
  });

  it('dynamically switches document direction, lang, and copy when toggling language inside SettingsView', async () => {
    const user = userEvent.setup();
    const { container, unmount } = await renderParity(<SettingsView />, 'ar');

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(screen.getByText('الشريط الجانبي الكامل')).toBeInTheDocument();

    // Flip Arabic RTL -> English LTR
    await user.click(screen.getByRole('button', { name: 'English (LTR)' }));
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('ltr');
      expect(document.documentElement.lang).toBe('en');
      expect(screen.getByTestId('directional-root')).toHaveAttribute('data-direction', 'ltr');
      expect(screen.getByText('Classic Sidebar')).toBeInTheDocument();
    });
    assertDirectionAndCleanMarkup(container, 'en', 'SettingsView-switchedToEn');

    // Flip English LTR -> Arabic RTL
    await user.click(screen.getByRole('button', { name: 'العربية (RTL)' }));
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
      expect(document.documentElement.lang).toBe('ar');
      expect(screen.getByTestId('directional-root')).toHaveAttribute('data-direction', 'rtl');
      expect(screen.getByText('الشريط الجانبي الكامل')).toBeInTheDocument();
    });
    assertDirectionAndCleanMarkup(container, 'ar', 'SettingsView-switchedToAr');

    unmount();
  });

  it.each(['en', 'ar'] as const)('renders PlatformRegistryPage and MomkenStudioTab tabs interactively in %s', async (language) => {
    const user = userEvent.setup();
    const { container, unmount } = await renderParity(<PlatformRegistryPage />, language);
    assertDirectionAndCleanMarkup(container, language, `PlatformRegistryPage(${language})`);

    expect(
      screen.getByText(
        language === 'ar'
          ? 'إدارة الوحدات والقوائم والإجراءات والتسلسلات'
          : 'Modules Framework, Menus, Actions & Sequences'
      )
    ).toBeInTheDocument();

    const outerTabs = within(screen.getAllByRole('tablist')[0]).getAllByRole('tab');
    expect(outerTabs).toHaveLength(5);

    // Tab 2: Modules & Kahn Order
    await user.click(outerTabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'التسلسل الطوبولوجي للتحميل (Kahn Algorithm Topo-Sort)' : 'Topological Kahn Module Load Order')
    ).toBeInTheDocument();

    // Tab 3: Dynamic Navigation
    await user.click(outerTabs[2]);
    expect(
      await screen.findByPlaceholderText(language === 'ar' ? 'ابحث في عناصر القائمة...' : 'Search menu entries...')
    ).toBeInTheDocument();

    // Tab 4: System Actions
    await user.click(outerTabs[3]);
    expect(
      await screen.findByText(language === 'ar' ? 'سجل إجراءات النظام الخاضعة للصلاحيات والتدقيق' : 'Governed & Auditable System Actions')
    ).toBeInTheDocument();

    // Tab 5: Numbering Sequences
    await user.click(outerTabs[4]);
    expect(screen.getAllByRole('button', { name: language === 'ar' ? 'تعديل النمط' : 'Configure' }).length).toBeGreaterThan(0);

    unmount();
  });

  it.each(['en', 'ar'] as const)('renders MomkenStudioTab vertical switcher and 4 sub-tabs cleanly in %s', async (language) => {
    const user = userEvent.setup();
    const { container, unmount } = await renderParity(<MomkenStudioTab />, language);
    assertDirectionAndCleanMarkup(container, language, `MomkenStudioTab(${language})`);

    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(tabs).toHaveLength(4);

    // Switch vertical to School ERP
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'نظام المدارس' : 'School ERP' }));
    expect(await screen.findByText(language === 'ar' ? 'نظام معلومات الطلاب' : 'Student Information System')).toBeInTheDocument();

    // Switch to IR Models & Expressions tab & evaluate AST formula
    await user.click(tabs[1]);
    await user.click(await screen.findByRole('button', { name: language === 'ar' ? 'تنفيذ التعبير' : 'Evaluate Expression' }));
    expect(await screen.findByText('34800')).toBeInTheDocument();

    // Switch to Record Rules tab & test rule
    await user.click(tabs[2]);
    await user.click(await screen.findByRole('button', { name: language === 'ar' ? 'اختبار قاعدة النطاق' : 'Test Domain Rule' }));
    expect(await screen.findByText(language === 'ar' ? 'مسموح (PERMIT)' : 'PERMIT (Allowed by Rule)')).toBeInTheDocument();

    // Switch to UI Document Builder tab
    await user.click(tabs[3]);
    expect(
      await screen.findByText(language === 'ar' ? 'محرر مخطط UI Document' : 'UiDocument Schema Editor')
    ).toBeInTheDocument();

    assertDirectionAndCleanMarkup(container, language, `MomkenStudioTab-afterTabs(${language})`);
    unmount();
  });

  it.each(['en', 'ar'] as const)('renders IdentityRbacPage, WorkflowsApprovalsPage, StudioBatchIoPage, and ObservabilityPage with tab & drawer parity (%s)', async (language) => {
    const user = userEvent.setup();

    // 1. IdentityRbacPage (4 tabs)
    const idView = await renderParity(<IdentityRbacPage />, language);
    assertDirectionAndCleanMarkup(idView.container, language, `IdentityRbacPage(${language})`);
    const idTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(idTabs).toHaveLength(4);
    await user.click(idTabs[1]);
    expect(await screen.findByText(language === 'ar' ? 'مصفوفة الصلاحيات على مستوى الوحدة والإجراء' : 'Module × Action Permission Matrix')).toBeInTheDocument();
    await user.click(idTabs[3]);
    expect(await screen.findByText(language === 'ar' ? 'سياسة المصادقة والأمان' : 'Authentication & Session Policy')).toBeInTheDocument();
    idView.unmount();

    // 2. WorkflowsApprovalsPage (2 tabs + drawer)
    const wfView = await renderParity(<WorkflowsApprovalsPage />, language);
    assertDirectionAndCleanMarkup(wfView.container, language, `WorkflowsApprovalsPage(${language})`);
    const wfTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(wfTabs).toHaveLength(2);
    const trailButtons = screen.getAllByRole('button', { name: language === 'ar' ? 'سجل المراحل' : 'Inspect Trail' });
    await user.click(trailButtons[0]);
    expect(await screen.findByText(language === 'ar' ? 'سجل القرارات والتوقيعات' : 'Decision History')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(wfTabs[1]);
    expect(await screen.findByRole('button', { name: language === 'ar' ? 'إضافة مرحلة' : 'Add Stage' })).toBeInTheDocument();
    wfView.unmount();

    // 3. StudioBatchIoPage (3 tabs + CSV Dry-Run)
    const studioView = await renderParity(<StudioBatchIoPage />, language);
    assertDirectionAndCleanMarkup(studioView.container, language, `StudioBatchIoPage(${language})`);
    const studioTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(studioTabs).toHaveLength(3);
    await user.click(studioTabs[1]);
    await user.click(screen.getByTestId('run-csv-dry-run'));
    expect(await screen.findByText(language === 'ar' ? 'نتيجة الفحص التجريبي' : 'Validation Result')).toBeInTheDocument();
    await user.click(studioTabs[2]);
    expect(await screen.findByPlaceholderText(language === 'ar' ? 'ابحث في مكتبة الوثائق...' : 'Search repository documents...')).toBeInTheDocument();
    studioView.unmount();

    // 4. ObservabilityPage (3 tabs + audit diff drawer)
    const obsView = await renderParity(<ObservabilityPage />, language);
    assertDirectionAndCleanMarkup(obsView.container, language, `ObservabilityPage(${language})`);
    const obsTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(obsTabs).toHaveLength(3);
    const diffButtons = screen.getAllByRole('button', { name: language === 'ar' ? 'فحص التغييرات' : 'Inspect Diff' });
    await user.click(diffButtons[0]);
    expect(await screen.findByText(language === 'ar' ? 'جدول الفروقات الحقلية (قبل / بعد)' : 'Field-Level Before / After Diff')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(obsTabs[1]);
    expect(await screen.findByPlaceholderText(language === 'ar' ? 'ابحث بالمسار أو رمز التتبع...' : 'Search path, message, or correlation ID...')).toBeInTheDocument();
    obsView.unmount();
  });
});

describe('SIS Student 360 & Companion Modules — EN LTR & AR RTL Rendering Parity', () => {
  it.each(['en', 'ar'] as const)('renders SisSubnav with 6 non-wrapping tabs and localized labels (%s)', async (language) => {
    const { container, unmount } = await renderParity(<SisSubnav />, language);
    assertDirectionAndCleanMarkup(container, language, `SisSubnav(${language})`);

    const navLabel = language === 'ar' ? 'التنقل داخل شؤون الطلاب' : 'SIS navigation';
    const nav = screen.getByRole('navigation', { name: navLabel });
    expect(nav.className).toContain('flex-nowrap');
    expect(nav.className).toContain('overflow-x-auto');

    const buttons = within(nav).getAllByRole('button');
    expect(buttons).toHaveLength(6);

    const expected =
      language === 'ar'
        ? [
            'الطلاب',
            'الأولياء',
            'السلوك',
            'الصحة',
            'الوثائق',
            'التنقلات',
          ]
        : [
            'Students',
            'Guardians',
            'Behavior',
            'Health',
            'Documents',
            'Transfers',
          ];

    for (const label of expected) {
      expect(within(nav).getByRole('button', { name: label })).toBeInTheDocument();
    }

    unmount();
  });

  it.each(['en', 'ar'] as const)('opens Student360Page from StudentsView directory and navigates back in %s', async (language) => {
    const user = userEvent.setup();
    const dict = getDictionary(language);
    const { container, unmount } = await renderParity(<StudentsView />, language);
    assertDirectionAndCleanMarkup(container, language, `StudentsView(${language})`);

    expect(screen.getByText(dict.students.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: language === 'ar' ? 'ترفيع الطلاب' : 'Promote Cohort' })).toBeInTheDocument();
    expect(screen.getByText(language === 'ar' ? 'ليلى الراشد' : 'Layla Al-Rashid')).toBeInTheDocument();

    // Open Layla's Student 360 profile via View Profile action button
    const viewButtons = screen.getAllByRole('button', { name: dict.students.viewProfile });
    await user.click(viewButtons[0]);

    expect(
      await screen.findByRole('button', { name: language === 'ar' ? 'العودة لدليل الطلاب' : 'Back to Directory' })
    ).toBeInTheDocument();
    expect(within(screen.getByRole('tablist')).getAllByRole('tab')).toHaveLength(8);

    // Return back to directory
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'العودة لدليل الطلاب' : 'Back to Directory' }));
    expect(await screen.findByText(dict.students.title)).toBeInTheDocument();

    assertDirectionAndCleanMarkup(container, language, `StudentsView-after360(${language})`);
    unmount();
  });

  it.each(['en', 'ar'] as const)('renders Student360Page across all 8 tabs, sibling selection, and print dialogs (%s)', async (language) => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const onSelectStudent = vi.fn();
    const { container, unmount } = await renderParity(
      <Student360Page studentId="stu-001" onBack={onBack} onSelectStudent={onSelectStudent} />,
      language
    );
    assertDirectionAndCleanMarkup(container, language, `Student360Page(${language})`);

    // Header KPIs & Student summary
    expect(screen.getByRole('heading', { name: language === 'ar' ? 'ليلى الراشد' : 'Layla Al-Rashid' })).toBeInTheDocument();
    expect(screen.getAllByText('MNR-26-1001').length).toBeGreaterThan(0);
    expect(screen.getByText(language === 'ar' ? 'نقاط السلوك' : 'Behavior Points')).toBeInTheDocument();

    const tablist = screen.getByRole('tablist');
    expect(tablist.className).toContain('flex-nowrap');
    expect(tablist.className).toContain('overflow-x-auto');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(8);

    // Tab 1: Overview & Household (default)
    expect(
      screen.getByText(language === 'ar' ? 'البيانات الشخصية والأكاديمية' : 'Student Demographics & Enrollment')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'أولياء الأمور والإخوة بالمنشأة' : 'Linked Guardians & Siblings')
    ).toBeInTheDocument();

    // Sibling click callback check (stu-010 Tariq Al-Rashid)
    const siblingBtn = screen.getByRole('button', {
      name: language === 'ar' ? /طارق الراشد/ : /Tariq Al-Rashid/,
    });
    await user.click(siblingBtn);
    expect(onSelectStudent).toHaveBeenCalledWith('stu-010');

    // Tab 2: Academics
    await user.click(tabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'المقررات والدرجات المسجلة' : 'Course Grades & Academic Standing')
    ).toBeInTheDocument();

    // Tab 3: Attendance
    await user.click(tabs[2]);
    expect(
      await screen.findByText(language === 'ar' ? /ملخص الحضور/ : /Attendance Log/)
    ).toBeInTheDocument();

    // Tab 4: Behavior & Counseling
    await user.click(tabs[3]);
    expect(
      await screen.findByText(language === 'ar' ? 'سجل السلوك والمواظبة والتميز' : 'Behavior & Merit Register')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'ملاحظات المرشد الطلابي' : 'Counselor Guidance Notes')
    ).toBeInTheDocument();

    // Tab 5: Health & Clinic
    await user.click(tabs[4]);
    expect(
      await screen.findByText(language === 'ar' ? 'البيانات الطبية والطوارئ' : 'Medical Profile & Allergies')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? /سجل التطعيمات/ : /Immunization Compliance/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'زيارات العيادة المدرسية' : 'Campus Clinic Visit Log')
    ).toBeInTheDocument();

    // Tab 6: Docs & Clearance
    await user.click(tabs[5]);
    expect(
      await screen.findByText(language === 'ar' ? 'خزنة مستندات الطالب' : 'Student Document Vault')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'قائمة إخلاء الطرف والجاهزية' : 'Departmental Clearance Checklist')
    ).toBeInTheDocument();

    // Tab 7: Finance
    await user.click(tabs[6]);
    expect(
      await screen.findByText(language === 'ar' ? 'فواتير الرسوم والأقساط' : 'Student Tuition Ledger')
    ).toBeInTheDocument();

    // Tab 8: Activity & Change History
    await user.click(tabs[7]);
    expect(
      await screen.findByText(language === 'ar' ? 'سجل النشاط والتغييرات' : 'Activity & Change History')
    ).toBeInTheDocument();

    // Student ID Card Dialog parity
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'بطاقة الطالب' : 'Student ID Card' }));
    const idDialog = await screen.findByRole('dialog');
    expect(
      within(idDialog).getByText(language === 'ar' ? 'البطاقة الجامعية / المدرسية للطالب' : 'Official Student ID Card')
    ).toBeInTheDocument();
    expect(within(idDialog).getByText(language === 'ar' ? 'فصيلة الدم' : 'Blood Type')).toBeInTheDocument();
    const idCloseBtns = within(idDialog).getAllByRole('button', { name: language === 'ar' ? 'إغلاق' : 'Close' });
    await user.click(idCloseBtns[idCloseBtns.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Official Transcript Dialog parity
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'كشف الدرجات الرسمي' : 'Official Transcript' }));
    const transcriptDialog = await screen.findByRole('dialog');
    expect(
      within(transcriptDialog).getByText(
        language === 'ar' ? 'السجل الأكاديمي الرسمي (كشف الدرجات)' : 'Official Academic Transcript'
      )
    ).toBeInTheDocument();
    expect(
      within(transcriptDialog).getByText(language === 'ar' ? 'المعدل التراكمي' : 'Cumulative GPA')
    ).toBeInTheDocument();
    const transcriptCloseBtns = within(transcriptDialog).getAllByRole('button', {
      name: language === 'ar' ? 'إغلاق' : 'Close',
    });
    await user.click(transcriptCloseBtns[transcriptCloseBtns.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Leaving Certificate Dialog parity
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'شهادة المغادرة' : 'Leaving Certificate' }));
    const leavingDialog = await screen.findByRole('dialog');
    expect(
      within(leavingDialog).getByText(
        language === 'ar' ? 'شهادة إخلاء الطرف والمغادرة / النقل' : 'Official Leaving & Transfer Certificate'
      )
    ).toBeInTheDocument();
    const leavingCloseBtns = within(leavingDialog).getAllByRole('button', {
      name: language === 'ar' ? 'إغلاق' : 'Close',
    });
    await user.click(leavingCloseBtns[leavingCloseBtns.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    assertDirectionAndCleanMarkup(container, language, `Student360Page-afterDialogs(${language})`);
    unmount();
  });

  it.each(['en', 'ar'] as const)('renders Student360Page localized not-found fallback with working Back button (%s)', async (language) => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const { container, unmount } = await renderParity(
      <Student360Page studentId="non-existent-student" onBack={onBack} onSelectStudent={vi.fn()} />,
      language
    );
    assertDirectionAndCleanMarkup(container, language, `Student360Page-notFound(${language})`);

    expect(
      screen.getByText(language === 'ar' ? 'تعذر العثور على ملف الطالب المطلوب.' : 'Student record not found.')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: language === 'ar' ? 'العودة لدليل الطلاب' : 'Back to Student Directory' })
    );
    expect(onBack).toHaveBeenCalledTimes(1);

    unmount();
  });

  it.each(['en', 'ar'] as const)('renders GuardiansPage, BehaviorPage, HealthPage, and DocumentsPage with tab parity (%s)', async (language) => {
    const user = userEvent.setup();

    // 1. GuardiansPage
    const grd = await renderParity(<GuardiansPage />, language);
    assertDirectionAndCleanMarkup(grd.container, language, `GuardiansPage(${language})`);
    expect(
      screen.getByText(language === 'ar' ? 'دليل أولياء الأمور والأسر الطلابية' : 'Guardians & Household Directory')
    ).toBeInTheDocument();
    expect(
      screen.getByText(language === 'ar' ? 'إجمالي أولياء الأمور' : 'Registered Guardians')
    ).toBeInTheDocument();
    grd.unmount();

    // 2. BehaviorPage (2 tabs)
    const beh = await renderParity(<BehaviorPage />, language);
    assertDirectionAndCleanMarkup(beh.container, language, `BehaviorPage(${language})`);
    expect(
      screen.getByText(language === 'ar' ? 'السلوك والمواظبة والإرشاد الطلابي' : 'Student Behavior, Merits & Counseling')
    ).toBeInTheDocument();
    const behTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(behTabs).toHaveLength(2);
    await user.click(behTabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'جلسات الإرشاد وخطط المتابعة' : 'Counseling Sessions & Follow-Up Plans')
    ).toBeInTheDocument();
    beh.unmount();

    // 3. HealthPage (3 tabs)
    const hlth = await renderParity(<HealthPage />, language);
    assertDirectionAndCleanMarkup(hlth.container, language, `HealthPage(${language})`);
    expect(
      screen.getByText(language === 'ar' ? 'الصحة المدرسية والعيادة والتطعيمات' : 'Student Health, Clinic & Immunizations')
    ).toBeInTheDocument();
    const hlthTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(hlthTabs).toHaveLength(3);
    await user.click(hlthTabs[1]);
    expect(
      await screen.findByPlaceholderText(language === 'ar' ? 'ابحث باسم الطالب أو الأعراض...' : 'Search student or clinic symptoms...')
    ).toBeInTheDocument();
    await user.click(hlthTabs[2]);
    expect(
      await screen.findByPlaceholderText(language === 'ar' ? 'ابحث باسم الطالب أو اللقاح...' : 'Search student or vaccine name...')
    ).toBeInTheDocument();
    hlth.unmount();

    // 4. DocumentsPage (3 tabs)
    const docs = await renderParity(<DocumentsPage />, language);
    assertDirectionAndCleanMarkup(docs.container, language, `DocumentsPage(${language})`);
    expect(
      screen.getByText(language === 'ar' ? 'خزنة الوثائق، إخلاء الطرف، والشهادات والبطاقات' : 'Student Vault, Clearance, Transcripts & ID Cards')
    ).toBeInTheDocument();
    const docsTabs = within(screen.getByRole('tablist')).getAllByRole('tab');
    expect(docsTabs).toHaveLength(3);
    await user.click(docsTabs[1]);
    expect(
      await screen.findByPlaceholderText(language === 'ar' ? 'ابحث باسم الطالب أو الرقم الطلابي...' : 'Search student name or ID...')
    ).toBeInTheDocument();
    await user.click(docsTabs[2]);
    const transcriptButtons = await screen.findAllByRole('button', {
      name: language === 'ar' ? 'كشف الدرجات' : 'Transcript',
    });
    expect(transcriptButtons.length).toBeGreaterThan(0);
    docs.unmount();
  });

  it.each(['en', 'ar'] as const)('renders TransfersLifecyclePage across all 3 tabs and verifies pickup gate (%s)', async (language) => {
    const user = userEvent.setup();
    const { container, unmount } = await renderParity(<TransfersLifecyclePage />, language);
    assertDirectionAndCleanMarkup(container, language, `TransfersLifecyclePage(${language})`);

    expect(
      screen.getByText(
        language === 'ar'
          ? 'التنقلات، الترفيع، التصريح بالاستلام وشهادات المغادرة'
          : 'Transfers, Cohort Promotions, Pickup Gate & Leaving Certificates'
      )
    ).toBeInTheDocument();

    const tablist = screen.getByRole('tablist');
    expect(tablist.className).toContain('flex-nowrap');
    expect(tablist.className).toContain('overflow-x-auto');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(3);

    // Tab 2: Promotion Readiness
    await user.click(tabs[1]);
    expect(
      await screen.findByText(language === 'ar' ? 'الحد الأدنى للمعدل' : 'Min GPA')
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(language === 'ar' ? 'ابحث باسم الطالب أو الرقم الطلابي...' : 'Search student name or student ID...')
    ).toBeInTheDocument();

    // Tab 3: Pickup Gate & Leaving Certificates
    await user.click(tabs[2]);
    expect(
      await screen.findByText(language === 'ar' ? 'التحقق من تخويل الاستلام اليومي' : 'Campus Pickup Authorization Verifier')
    ).toBeInTheDocument();

    const phoneInput = screen.getByPlaceholderText('+966 50 412 8831');
    await user.type(phoneInput, '+966 50 412 8831');
    await user.click(screen.getByRole('button', { name: language === 'ar' ? 'تحقق الآن' : 'Verify Authorization' }));
    expect(
      await screen.findByText(language === 'ar' ? 'مصرّح بالاستلام' : 'Pickup Authorized')
    ).toBeInTheDocument();

    // Open Leaving Certificate printable dialog
    const certButtons = screen.getAllByRole('button', { name: language === 'ar' ? 'شهادة مغادرة' : 'Leaving Cert' });
    await user.click(certButtons[0]);
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        language === 'ar' ? 'شهادة إخلاء الطرف والمغادرة / النقل' : 'Official Leaving & Transfer Certificate'
      )
    ).toBeInTheDocument();
    const closeBtns = within(dialog).getAllByRole('button', { name: language === 'ar' ? 'إغلاق' : 'Close' });
    await user.click(closeBtns[closeBtns.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    assertDirectionAndCleanMarkup(container, language, `TransfersLifecyclePage-afterTabs(${language})`);
    unmount();
  });
});
