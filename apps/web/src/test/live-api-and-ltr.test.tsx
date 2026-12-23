import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCurrency, formatNumber, getDictionary } from '@manara/domain';
import { erpApi, type NotificationDto } from '@manara/api-client';
import { DirectionProvider, StatusText } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { AppShell } from '@/components/erp/app-shell';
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
import { DataTable, type DataColumn } from '@/components/erp/data-table';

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
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  return render(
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
}

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  mockAuthState.isAuthenticated = false;
  mockAuthState.user = null;
});

describe('Western Digits Standardization & StatusText Neutral Icon', () => {
  it('formats Arabic numbers and currency using Western Latin digits', () => {
    expect(formatNumber(1234.5, 'ar', 1)).toBe('1,234.5');
    expect(formatNumber(95.5, 'ar', 1)).toBe('95.5');
    const currencyText = formatCurrency(93100, 'SAR', 'ar');
    expect(currencyText).toContain('93,100');
    expect(currencyText).not.toMatch(/[٠-٩]/);
  });

  it('renders StatusText neutral tone with Info icon instead of an error cross icon', () => {
    const { container } = render(<StatusText tone="neutral" label="وضع المعاينة المحلية" />);
    expect(container.textContent).toContain('وضع المعاينة المحلية');
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('class')).toContain('lucide-info');
  });
});

describe('Mocked Live API Integration — Notifications & Core Studio', () => {
  it('loads live notifications when authenticated and marks a notification as read', async () => {
    const user = userEvent.setup();
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {
      id: 'user-1',
      email: 'director@manara.edu.sa',
      displayName: 'د. طارق المنصور',
      role: 'super_admin',
    };

    const sampleNotification: NotificationDto = {
      id: 'notif-1',
      tenantId: 'tenant-1',
      userId: 'user-1',
      titleEn: 'Board Approval Ready',
      titleAr: 'اعتماد مجلس الإدارة جاهز',
      body: 'PO-26-118 awaits final sign-off.',
      channel: 'in_app',
      status: 'unread',
      readAt: null,
      createdAt: '2026-12-19T10:00:00.000Z',
    };

    const listSpy = vi.spyOn(erpApi.notifications, 'list').mockResolvedValue({
      data: [sampleNotification],
    } as Awaited<ReturnType<typeof erpApi.notifications.list>>);
    const markReadSpy = vi.spyOn(erpApi.notifications, 'markRead').mockResolvedValue({
      data: { ...sampleNotification, status: 'read', readAt: '2026-12-19T10:05:00.000Z' },
    } as Awaited<ReturnType<typeof erpApi.notifications.markRead>>);

    renderWithErp(
      <AppShell>
        <div>لوحة تجريبية</div>
      </AppShell>,
      { language: 'ar' }
    );

    await waitFor(() => expect(listSpy).toHaveBeenCalledTimes(1));

    await user.click(screen.getByTestId('alerts-trigger'));
    expect(await screen.findByText('صندوق إشعارات مباشر')).toBeInTheDocument();
    const notificationRegion = screen.getByRole('region', { name: 'صندوق الإشعارات' });
    expect(notificationRegion).toHaveAttribute('aria-live', 'polite');
    expect(notificationRegion).toHaveAttribute('aria-busy', 'false');
    const itemBtn = await screen.findByRole('button', { name: /اعتماد مجلس الإدارة جاهز/ });
    await user.click(itemBtn);

    await waitFor(() => expect(markReadSpy).toHaveBeenCalledWith('notif-1'));
  });

  it('skips Core Studio auto-fetch when unauthenticated and renders clean offline preview state', () => {
    const listModelsSpy = vi.spyOn(erpApi.corePlatform, 'listModels');
    const listRecordsSpy = vi.spyOn(erpApi.corePlatform, 'listRecords');
    const listDocsSpy = vi.spyOn(erpApi.corePlatform, 'listUiDocuments');

    renderWithErp(<MomkenStudioTab />, { language: 'ar' });

    expect(screen.getByText(/وضع المعاينة المحلية/)).toBeInTheDocument();
    expect(listModelsSpy).not.toHaveBeenCalled();
    expect(listRecordsSpy).not.toHaveBeenCalled();
    expect(listDocsSpy).not.toHaveBeenCalled();
  });

  it('auto-fetches live Core Studio metadata, records, and UI documents when authenticated', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {
      id: 'user-1',
      email: 'admin@manara.edu.sa',
      displayName: 'System Admin',
      role: 'super_admin',
    };

    const listModelsSpy = vi.spyOn(erpApi.corePlatform, 'listModels').mockResolvedValue({
      data: [],
    } as unknown as Awaited<ReturnType<typeof erpApi.corePlatform.listModels>>);
    const listRecordsSpy = vi.spyOn(erpApi.corePlatform, 'listRecords').mockImplementation(async (modelCode) => {
      if (modelCode === 'inventory.item') {
        return {
          data: [
            {
              id: 'rec-live-1',
              data: {
                sku: 'SKU-LIVE-900',
                name: 'Live Synced 3D Lab Printer',
                category: 'STEM',
                warehouse: 'Riyadh Central',
                quantityOnHand: 12,
                unitCost: 2500,
                reorderPoint: 3,
                status: 'in_stock',
              },
            },
          ],
        } as unknown as Awaited<ReturnType<typeof erpApi.corePlatform.listRecords>>;
      }
      return { data: [] } as unknown as Awaited<ReturnType<typeof erpApi.corePlatform.listRecords>>;
    });
    const listDocsSpy = vi.spyOn(erpApi.corePlatform, 'listUiDocuments').mockResolvedValue({
      data: [],
    } as unknown as Awaited<ReturnType<typeof erpApi.corePlatform.listUiDocuments>>);

    renderWithErp(<MomkenStudioTab />, { language: 'en' });

    await waitFor(() => expect(listModelsSpy).toHaveBeenCalledTimes(1));
    expect(listRecordsSpy).toHaveBeenCalledWith('inventory.item');
    expect(listRecordsSpy).not.toHaveBeenCalledWith('school.student');
    expect(listDocsSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Connected to NestJS / Prisma')).toBeInTheDocument();
    expect(await screen.findByText('Live Synced 3D Lab Printer')).toBeInTheDocument();
  });
});


describe('Enterprise Application Shell accessibility', () => {
  it('keeps keyboard focus inside mobile navigation and restores the trigger on Escape', async () => {
    const user = userEvent.setup();
    renderWithErp(
      <AppShell>
        <main>
          <h1>Workspace content</h1>
        </main>
      </AppShell>,
      { language: 'en' }
    );

    const trigger = screen.getByRole('button', { name: 'Open navigation menu' });
    await user.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Navigation menu' });
    const closeButton = within(dialog).getByRole('button', { name: 'Close menu' });
    await waitFor(() => expect(closeButton).toHaveFocus());

    closeButton.focus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Navigation menu' })).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  });

  it('exposes named navigation groups and only one current page item', () => {
    renderWithErp(
      <AppShell>
        <main>
          <h1>Workspace content</h1>
        </main>
      </AppShell>,
      { language: 'en' }
    );

    const navigation = screen.getByRole('navigation', { name: 'Primary navigation' });
    const groups = within(navigation).getAllByRole('group');
    expect(groups.length).toBeGreaterThan(0);
    groups.forEach((group) => {
      expect(group).toHaveAttribute('aria-label');
      expect(group.getAttribute('aria-label')).not.toBe('');
      expect(group).toHaveAttribute('data-nav-group');
    });
    expect(within(navigation).getAllByRole('button', { current: 'page' })).toHaveLength(1);
  });

  it('exposes the current section through primary navigation semantics', () => {
    renderWithErp(
      <AppShell>
        <main>
          <h1>Workspace content</h1>
        </main>
      </AppShell>,
      { language: 'en' }
    );

    const navigation = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(navigation).getByRole('button', { current: 'page' })).toBeInTheDocument();
  });
  
  it('opens an explicitly labelled command input with the active text direction', async () => {
    const user = userEvent.setup();
    const { container } = renderWithErp(
      <AppShell>
        <main><h1>Workspace content</h1></main>
      </AppShell>,
      { language: 'en' }
    );

    await user.keyboard('{Control>}k{/Control}');

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    const commandRoot = container.querySelector('[cmdk-root]');
    const commandInput = container.querySelector<HTMLInputElement>('[cmdk-input]');
    expect(commandRoot).toHaveAttribute('dir', 'ltr');
    expect(commandInput).toHaveAttribute('aria-label');
    expect(commandInput?.getAttribute('aria-label')).not.toBe('');
  });

  it('exposes the workspace branch selector and updates the active branch', async () => {
    const user = userEvent.setup();
    renderWithErp(
      <AppShell><main><h1>Workspace content</h1></main></AppShell>,
      { language: 'en' }
    );

    expect(screen.getByTestId('account-organization-context')).toHaveTextContent('Manara Education Group');
    const branchSelector = screen.getByRole('combobox', { name: 'Branch' });
    expect(branchSelector).toHaveValue('all');
    await user.selectOptions(branchSelector, 'br-jeddah');
    expect(branchSelector).toHaveValue('br-jeddah');
  });

});

describe('Core & SIS Modules — English LTR Parity', () => {
  it('renders CoreSubnav and SisSubnav in English LTR mode with single-line scrollable nav', () => {
    const { unmount } = renderWithErp(<CoreSubnav />, { language: 'en' });
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    const coreNav = screen.getByRole('navigation');
    expect(coreNav.className).toContain('flex-nowrap');
    expect(coreNav.className).toContain('overflow-x-auto');
    expect(within(coreNav).getByText('Identity')).toBeInTheDocument();
    unmount();

    renderWithErp(<SisSubnav />, { language: 'en' });
    const sisNav = screen.getByRole('navigation');
    expect(sisNav.className).toContain('flex-nowrap');
    expect(sisNav.className).toContain('overflow-x-auto');
    expect(within(sisNav).getByText('Students')).toBeInTheDocument();
  });

  it('renders all Core module pages cleanly in English LTR mode', async () => {
    const pages: Array<[string, React.ReactElement]> = [
      ['PlatformRegistryPage', <PlatformRegistryPage key="p" />],
      ['IdentityRbacPage', <IdentityRbacPage key="i" />],
      ['WorkflowsApprovalsPage', <WorkflowsApprovalsPage key="w" />],
      ['ConfigLocalizationPage', <ConfigLocalizationPage key="c" />],
      ['StudioBatchIoPage', <StudioBatchIoPage key="s" />],
      ['ObservabilityPage', <ObservabilityPage key="o" />],
    ];

    for (const [name, element] of pages) {
      const { unmount, container } = renderWithErp(element, { language: 'en' });
      expect(container.querySelector('[data-direction="ltr"]'), `${name} should render in LTR`).not.toBeNull();
      const tablists = container.querySelectorAll('[role="tablist"]');
      tablists.forEach((list) => {
        expect(list.className, `${name} TabsList should stay single-line`).not.toContain('flex-wrap');
        expect(list.className, `${name} TabsList should scroll horizontally`).toContain('overflow-x-auto');
      });
      unmount();
    }
  });

  it('renders all SIS module pages cleanly in English LTR mode', () => {
    const pages: Array<[string, React.ReactElement]> = [
      ['GuardiansPage', <GuardiansPage key="g" />],
      ['BehaviorPage', <BehaviorPage key="b" />],
      ['HealthPage', <HealthPage key="h" />],
      ['DocumentsPage', <DocumentsPage key="d" />],
    ];

    for (const [name, element] of pages) {
      const { unmount, container } = renderWithErp(element, { language: 'en' });
      expect(container.querySelector('[data-direction="ltr"]'), `${name} should render in LTR`).not.toBeNull();
      const tablists = container.querySelectorAll('[role="tablist"]');
      tablists.forEach((list) => {
        expect(list.className, `${name} TabsList should stay single-line`).not.toContain('flex-wrap');
        expect(list.className, `${name} TabsList should scroll horizontally`).toContain('overflow-x-auto');
      });
      unmount();
    }
  });
});


describe('Manara Advanced DataTable semantics', () => {
  it('announces sortable column state to assistive technology in both directions', async () => {
    const user = userEvent.setup();
    type Row = { id: string; name: string; score: number };
    const rows: Row[] = [
      { id: 'row-1', name: 'Zayd', score: 20 },
      { id: 'row-2', name: 'Amal', score: 10 },
      { id: 'row-3', name: 'Bashir', score: 15 },
    ];
    const columns: DataColumn<Row>[] = [
      { id: 'name', header: 'Name', accessor: (row) => row.name, cell: (row) => row.name, sortable: true },
      { id: 'score', header: 'Score', accessor: (row) => row.score, cell: (row) => row.score, sortable: true },
    ];

    renderWithErp(<DataTable data={rows} columns={columns} pageSize={2} />, { language: 'en' });

    const nameHeader = screen.getByRole('columnheader', { name: /Name/ });
    expect(nameHeader).toHaveAttribute('scope', 'col');
    expect(nameHeader).toHaveAttribute('aria-sort', 'none');

    await user.click(within(nameHeader).getByRole('button'));
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Amal');

    await user.click(within(nameHeader).getByRole('button'));
    expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Zayd');

    await user.click(within(nameHeader).getByRole('button'));
    expect(nameHeader).toHaveAttribute('aria-sort', 'none');
  });
});
