import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDictionary } from '@manara/domain';
import {
  buildVariantStorageKey,
  DynamicPage,
  FacetGrid,
  FilterBar,
  FlexibleColumnLayout,
  IllustratedMessage,
  MessageStrip,
  ObjectNumber,
  ObjectStatus,
  VariantManager,
  WorklistFloorplan,
  type FilterVariantRecord,
} from '@manara/ui';
import {
  DirectionProvider,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { DashboardView } from '@/components/erp/views/dashboard-view';
import { AcademicsView } from '@/components/erp/views/academics-view';
import { AttendanceView } from '@/components/erp/views/attendance-view';
import { ExamsView } from '@/components/erp/views/exams-view';
import { AdmissionsView } from '@/components/erp/views/admissions-view';
import { StudentsView } from '@/components/erp/views/students-view';
import { FinanceView } from '@/components/erp/views/finance-view';
import { SettingsView } from '@/components/erp/views/settings-view';
import { UnifiedObjectPageView } from '@/components/erp/views/unified-object-page-view';
import { Student360Page } from '@/modules/sis/components/student-360-page';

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
    lng: 'en',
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

async function renderWithErp(ui: React.ReactElement, language: 'ar' | 'en' = 'en') {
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
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', expectedDir);
  });

  return view;
}

function assertCleanFioriDom() {
  const roundPills = Array.from(document.body.querySelectorAll('span.rounded-full')).filter((el) => {
    if (el.closest('button[role="switch"]')) return false;
    return !(el as HTMLElement).style.backgroundColor;
  });
  expect(roundPills).toHaveLength(0);
  expect(document.body.textContent || '').not.toMatch(/[٠-٩]/);
}





describe('exams workspace Manara floorplan', () => {
  it('exposes localized accessible section navigation and semantic table headers', async () => {
    const enView = await renderWithErp(<ExamsView />, 'en');
    expect(screen.getByRole('tablist', { name: 'Exams and assessment sections' })).toBeInTheDocument();
    for (const table of screen.getAllByRole('table')) {
      for (const header of within(table).getAllByRole('columnheader')) {
        expect(header).toHaveAttribute('scope', 'col');
      }
    }
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'ltr');
    enView.unmount();

    const arView = await renderWithErp(<ExamsView />, 'ar');
    expect(screen.getByRole('tablist', { name: 'أقسام الاختبارات والتقييم' })).toBeInTheDocument();
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'rtl');
    arView.unmount();
  });
});

describe('attendance workspace Manara floorplan', () => {
  it('renders in English LTR and Arabic RTL with semantic attendance table headers', async () => {
    const enView = await renderWithErp(<AttendanceView />, 'en');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
    for (const header of within(table).getAllByRole('columnheader')) {
      expect(header).toHaveAttribute('scope', 'col');
    }
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'ltr');
    enView.unmount();

    const arView = await renderWithErp(<AttendanceView />, 'ar');
    expect(screen.getByTestId('directional-root')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('table')).toBeInTheDocument();
    arView.unmount();
  });
});

describe('academic workspace accessibility', () => {
  it('exposes a localized tab list and scoped table headers', async () => {
    await renderWithErp(<AcademicsView />, 'en');
    expect(screen.getByRole('tablist', { name: 'Academic workspace sections' })).toBeInTheDocument();
    for (const table of screen.getAllByRole('table')) {
      for (const header of within(table).getAllByRole('columnheader')) {
        expect(header).toHaveAttribute('scope', 'col');
      }
    }
  });
});
describe('Manara Enterprise Design System (SAP Fiori Horizon)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders DynamicPage with collapsible and pinnable header behavior', async () => {
    const user = userEvent.setup();
    render(
      <DynamicPage
        language="en"
        breadcrumbs={[{ label: 'Operations' }, { label: 'Invoices' }]}
        title="Receivables"
        subtitle="Fiori dynamic page header test"
        headerContent={<div>Summary KPI Strip Content</div>}
      >
        <div>Workspace Body</div>
      </DynamicPage>
    );

    expect(screen.getByText('Summary KPI Strip Content')).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: 'Collapse header' });
    await user.click(collapseBtn);
    expect(screen.queryByText('Summary KPI Strip Content')).not.toBeInTheDocument();

    const pinBtn = screen.getByRole('button', { name: 'Pin header' });
    await user.click(pinBtn);
    expect(screen.getByText('Summary KPI Strip Content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse header' })).toBeDisabled();
  });

  it('manages FilterBar, VariantManager persistence, and reset flows', async () => {
    const user = userEvent.setup();
    const builtIn: FilterVariantRecord<{ stage: string }>[] = [
      { id: 'all', name: 'Standard View', filters: { stage: 'all' }, isBuiltIn: true, updatedAt: '2026-01-01T00:00:00Z' },
      { id: 'enrolled', name: 'Enrolled Only', filters: { stage: 'enrolled' }, isBuiltIn: true, updatedAt: '2026-01-01T00:00:00Z' },
    ];

    function Harness() {
      const [filters, setFilters] = React.useState({ stage: 'all' });
      const [variantId, setVariantId] = React.useState('all');
      const [search, setSearch] = React.useState('');
      const [density, setDensity] = React.useState<'compact' | 'comfortable'>('comfortable');
      return (
        <div>
          <FilterBar
            language="en"
            searchValue={search}
            onSearchChange={setSearch}
            activeFilterCount={(filters.stage !== 'all' ? 1 : 0) + (search ? 1 : 0)}
            onResetFilters={() => {
              setFilters({ stage: 'all' });
              setSearch('');
              setVariantId('all');
            }}
            density={density}
            onDensityToggle={() => setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))}
            variantManager={
              <VariantManager
                language="en"
                scopeKey="test_admissions"
                builtInVariants={builtIn}
                activeVariantId={variantId}
                currentFilters={filters}
                onSelectVariant={(v) => {
                  setVariantId(v.id);
                  setFilters(v.filters);
                }}
              />
            }
          >
            <button type="button" onClick={() => setFilters({ stage: 'inquiry' })}>
              Filter Inquiry
            </button>
          </FilterBar>
          <div data-testid="active-stage">{filters.stage}</div>
        </div>
      );
    }

    render(<Harness />);
    expect(screen.getByTestId('active-stage')).toHaveTextContent('all');

    const filterToggle = screen.getByRole('button', { name: /Hide Filters/ });
    expect(filterToggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(filterToggle);
    expect(screen.getByRole('button', { name: /Show Filters/ })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Filter Inquiry' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show Filters/ }));
    expect(screen.getByRole('button', { name: /Hide Filters/ })).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: 'Filter Inquiry' }));
    expect(screen.getByTestId('active-stage')).toHaveTextContent('inquiry');

    const trigger = screen.getByTestId('variant-trigger-test_admissions');
    expect(within(trigger).getByText('*')).toBeInTheDocument();

    await user.click(trigger);
    await user.type(screen.getByPlaceholderText('e.g. Ready to Enroll'), 'Inquiry Queue');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(window.localStorage.getItem(buildVariantStorageKey('test_admissions'))).toContain('Inquiry Queue');
    expect(screen.getByTestId('variant-trigger-test_admissions')).toHaveTextContent('Inquiry Queue');

    await user.click(screen.getByRole('button', { name: 'Toggle Density' }));
    expect(screen.getByRole('button', { name: 'Toggle Density' })).toHaveTextContent('Compact');

    await user.click(screen.getByTestId('variant-trigger-test_admissions'));
    await user.click(screen.getByRole('button', { name: 'Delete Inquiry Queue' }));
    expect(screen.getByTestId('active-stage')).toHaveTextContent('all');
  });

  it('renders semantic UI elements cleanly with zero pill tags', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <div dir="rtl">
        <MessageStrip tone="warning" title="Attention:" onDismiss={onDismiss} dismissLabel="Close notice">
          Check balances before closing period.
        </MessageStrip>
        <ObjectStatus inverted tone="success" label="Balanced" />
        <ObjectNumber value="125,400.00" unit="SAR" tone="primary" size="lg" />
        <FacetGrid
          columns={2}
          items={[
            { key: 'a', label: 'Metric A', value: '98%' },
            { key: 'b', label: 'Metric B', value: '42' },
          ]}
        />
        <IllustratedMessage variant="empty" title="No Records" description="Create your first entry." />
      </div>
    );

    expect(screen.getByText('Balanced')).toBeInTheDocument();
    expect(screen.getByText('125,400.00').closest('span[dir="ltr"]')).toHaveClass('tabular-nums');
    await user.click(screen.getByRole('button', { name: 'Close notice' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    assertCleanFioriDom();
  });

  it('supports FlexibleColumnLayout 1/2/3-column progressive transitions and expand controls', async () => {
    const user = userEvent.setup();
    function FclHarness() {
      const [mid, setMid] = React.useState(true);
      const [end, setEnd] = React.useState(false);
      const [midExpanded, setMidExpanded] = React.useState(false);
      return (
        <FlexibleColumnLayout
          language="en"
          midTitle="Detail Panel"
          endTitle="Inspector Panel"
          midExpanded={midExpanded}
          onToggleMidExpand={() => setMidExpanded((p) => !p)}
          onCloseMid={() => {
            setMid(false);
            setEnd(false);
          }}
          onCloseEnd={() => setEnd(false)}
          beginColumn={<button type="button" onClick={() => setMid(true)}>Master List</button>}
          midColumn={mid ? <button type="button" onClick={() => setEnd(true)}>Open End Column</button> : undefined}
          endColumn={end ? <div>End Inspector Content</div> : undefined}
        />
      );
    }

    const { container } = render(<FclHarness />);
    expect(container.firstChild).toHaveAttribute('data-fcl-mode', 'two-columns');

    await user.click(screen.getByRole('button', { name: 'Open End Column' }));
    expect(container.firstChild).toHaveAttribute('data-fcl-mode', 'three-columns');
    expect(screen.getByText('End Inspector Content')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close auxiliary column' }));
    expect(container.firstChild).toHaveAttribute('data-fcl-mode', 'two-columns');

    await user.click(screen.getByRole('button', { name: 'Close detail column' }));
    expect(container.firstChild).toHaveAttribute('data-fcl-mode', 'one-column');
  });

  it('renders upgraded Fiori floorplans across Dashboard, Admissions, Students, Student 360, Finance, and Settings', async () => {
    const user = userEvent.setup();

    let view = await renderWithErp(<DashboardView />, 'en');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    assertCleanFioriDom();
    view.unmount();

    view = await renderWithErp(<AdmissionsView />, 'en');
    expect(screen.getByTestId('variant-trigger-admissions')).toBeInTheDocument();
    assertCleanFioriDom();
    view.unmount();

    view = await renderWithErp(<StudentsView />, 'en');
    expect(screen.getByTestId('variant-trigger-students')).toBeInTheDocument();
    assertCleanFioriDom();
    view.unmount();

    view = await renderWithErp(<FinanceView />, 'en');
    expect(screen.getByText('Collection Rate')).toBeInTheDocument();
    assertCleanFioriDom();
    view.unmount();

    view = await renderWithErp(<Student360Page studentId="stu-001" onBack={vi.fn()} onSelectStudent={vi.fn()} />, 'en');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Layla Al-Rashid');
    expect(screen.getAllByText(/MNR-26-1001/).length).toBeGreaterThanOrEqual(1);
    assertCleanFioriDom();
    view.unmount();

    view = await renderWithErp(<SettingsView />, 'ar');
    expect(screen.getByText(/أفق إنتربرايز/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'المكونات الديناميكية' }));
    expect(screen.getByText(/نظام التصميم المؤسسي الموحد/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /فتح عمود المفتش/ }));
    expect(screen.getByText('العمود الثالث نشط')).toBeInTheDocument();
    assertCleanFioriDom();
    view.unmount();
  });

  it('animates Tabs and WorklistFloorplan switches with directional fade-slide attributes in LTR and RTL', async () => {
    const user = userEvent.setup();

    function TabsMotionHarness({ dir }: { dir: 'ltr' | 'rtl' }) {
      const [segment, setSegment] = React.useState('queue');
      return (
        <DirectionProvider dir={dir}>
          <div dir={dir}>
            <Tabs defaultValue="first">
              <TabsList>
                <TabsTrigger value="first">First</TabsTrigger>
                <TabsTrigger value="second">Second</TabsTrigger>
                <TabsTrigger value="third">Third</TabsTrigger>
              </TabsList>
              <TabsContent value="first" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div>First Panel</div>
                <div>First Secondary</div>
              </TabsContent>
              <TabsContent value="second">Second Panel</TabsContent>
              <TabsContent value="third">Third Panel</TabsContent>
            </Tabs>

            <WorklistFloorplan
              language={dir === 'rtl' ? 'ar' : 'en'}
              title="Worklist Motion"
              activeSegment={segment}
              onSegmentChange={setSegment}
              segments={[
                { id: 'queue', label: 'Queue', count: 4 },
                { id: 'review', label: 'Review', count: 2 },
                { id: 'done', label: 'Done', count: 8 },
              ]}
            >
              <div>Segment:{segment}</div>
            </WorklistFloorplan>
          </div>
        </DirectionProvider>
      );
    }

    const ltrView = render(<TabsMotionHarness dir="ltr" />);
    const getActiveTabPanel = () =>
      Array.from(document.querySelectorAll('[data-slot="tabs-motion-panel"]')).find((el) =>
        el.closest('[data-state="active"]')
      );

    expect(getActiveTabPanel()).toHaveAttribute('data-motion-direction', 'neutral');
    expect(getActiveTabPanel()).toHaveClass('lg:grid-cols-2');

    await user.click(screen.getByRole('tab', { name: 'Third' }));
    expect(screen.getByText('Third Panel')).toBeInTheDocument();
    expect(getActiveTabPanel()).toHaveAttribute('data-motion-direction', 'forward');

    await user.click(screen.getByRole('tab', { name: 'First' }));
    expect(screen.getByText('First Panel')).toBeInTheDocument();
    expect(getActiveTabPanel()).toHaveAttribute('data-motion-direction', 'backward');

    await user.click(screen.getByRole('tab', { name: /Done/ }));
    expect(screen.getByText('Segment:done')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="worklist-motion-panel"]')).toHaveAttribute(
      'data-motion-direction',
      'forward'
    );

    await user.click(screen.getByRole('tab', { name: /Queue/ }));
    expect(screen.getByText('Segment:queue')).toBeInTheDocument();
    expect(document.querySelector('[data-slot="worklist-motion-panel"]')).toHaveAttribute(
      'data-motion-direction',
      'backward'
    );

    assertCleanFioriDom();
    ltrView.unmount();

    const rtlView = render(<TabsMotionHarness dir="rtl" />);
    await user.click(screen.getByRole('tab', { name: 'Second' }));
    expect(getActiveTabPanel()).toHaveAttribute('data-motion-direction', 'forward');
    await user.click(screen.getByRole('tab', { name: 'First' }));
    expect(getActiveTabPanel()).toHaveAttribute('data-motion-direction', 'backward');
    assertCleanFioriDom();
    rtlView.unmount();
  });

  it('supports UnifiedObjectPageView header facets, Anchor/Icon Tabs, Display/Edit draft validation, and timeline logging in EN & AR', async () => {
    const user = userEvent.setup();

    const enView = await renderWithErp(<UnifiedObjectPageView />, 'en');

    // Verify all 5 header facet types are present
    expect(screen.getByText('Allocated Valuation')).toBeInTheDocument();
    expect(screen.getByText('Utilization & Execution')).toBeInTheDocument();
    expect(screen.getByText('Governance Readiness')).toBeInTheDocument();
    expect(screen.getByText('Key Reference')).toBeInTheDocument();
    expect(screen.getByText('Object Owner')).toBeInTheDocument();
    assertCleanFioriDom();

    // Header collapse -> snapped summary -> pin
    await user.click(screen.getByRole('button', { name: 'Collapse header' }));
    expect(screen.queryByText('Allocated Valuation')).not.toBeInTheDocument();
    expect(document.querySelector('[data-slot="object-header-snapped"]')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pin header' }));
    expect(screen.getByText('Allocated Valuation')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse header' })).toBeDisabled();

    // Switch Anchor Bar -> Icon Tabs -> test animated section switching
    await user.click(screen.getByRole('button', { name: 'Icon Tabs' }));
    expect(screen.getByRole('tablist')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Approvals & Timeline/ }));
    expect(document.querySelector('[data-slot="object-tab-motion-panel"]')).toHaveAttribute('data-motion-direction', 'forward');

    // Log a review note
    await user.type(screen.getByLabelText('Review note'), 'Verified Q3 tuition exemption threshold.');
    await user.click(screen.getByRole('button', { name: 'Log Note' }));
    expect(screen.getByText('Verified Q3 tuition exemption threshold.')).toBeInTheDocument();

    // Switch back to General Overview and enter Edit mode
    await user.click(screen.getByRole('tab', { name: /General Overview/ }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(document.querySelector('[data-slot="object-page-footer"]')).toBeInTheDocument();

    // Clear required title -> error appears & Save disabled -> click popover error to jump
    const titleInput = screen.getByLabelText(/Object Title/);
    await user.clear(titleInput);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await user.click(screen.getByTestId('object-message-popover-trigger'));
    expect(screen.getByText('Object title is required')).toBeInTheDocument();
    await user.click(screen.getByText('Object title is required'));

    // Fill title + save draft -> commit save -> footer disappears
    await user.type(screen.getByLabelText(/Object Title/), 'Annual Tuition & Merit Grant 2027');
    await user.click(screen.getByRole('button', { name: 'Save Draft' }));
    expect(screen.getByText(/Draft saved at/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(document.querySelector('[data-slot="object-page-footer"]')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Annual Tuition & Merit Grant 2027');
    assertCleanFioriDom();
    enView.unmount();

    // Verify Arabic RTL rendering + record switch
    const arView = await renderWithErp(<UnifiedObjectPageView />, 'ar');
    expect(screen.getByText('القيمة المعتمدة / السقف')).toBeInTheDocument();
    expect(screen.getByText('نسبة التنفيذ والالتزام')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /PO-2026-884/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('تحديث مختبرات الروبوتات والضوئيات للعلوم والتقنية');

    // Open mobile collapsible side drawer in Arabic RTL, toggle subsections, navigate section
    await user.click(screen.getByTestId('object-anchor-mobile-trigger'));
    const arDrawer = screen.getByRole('dialog', { name: 'أقسام الكائن' });
    expect(arDrawer).toHaveAttribute('dir', 'rtl');
    await user.click(within(arDrawer).getByRole('button', { name: /تبديل الأقسام الفرعية لـ النظرة العامة/ }));
    await user.click(within(arDrawer).getByRole('button', { name: /تبديل الأقسام الفرعية لـ النظرة العامة/ }));
    await user.click(within(arDrawer).getByRole('button', { name: /السجل والاعتمادات/ }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'أقسام الكائن' })).not.toBeInTheDocument();
    });

    assertCleanFioriDom();
    arView.unmount();

    // Open mobile collapsible side drawer in English LTR and close via Escape
    const enMobileView = await renderWithErp(<UnifiedObjectPageView />, 'en');
    const mobileTrigger = screen.getByTestId('object-anchor-mobile-trigger');
    expect(mobileTrigger).toHaveTextContent('1/4');
    await user.click(mobileTrigger);
    const enDrawer = screen.getByRole('dialog', { name: 'Object Sections' });
    expect(enDrawer).toHaveAttribute('dir', 'ltr');
    expect(within(enDrawer).getByRole('button', { name: 'Core Attributes' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Object Sections' })).not.toBeInTheDocument();
    });
    assertCleanFioriDom();
    enMobileView.unmount();
  });

  it('inspects live Branches, creates and approves a live Purchase Order, and persists edits in UnifiedObjectPageView', async () => {
    const user = userEvent.setup();

    const view = await renderWithErp(<UnifiedObjectPageView />, 'en');

    // Switch to Live Branches
    await user.click(screen.getByRole('button', { name: /Live Branches/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Riyadh Main Campus');
    expect(screen.getByText('Branch Fee Collection')).toBeInTheDocument();
    expect(screen.getByText('Campus Seat Utilization')).toBeInTheDocument();
    assertCleanFioriDom();

    // Create a live Purchase Order via UnifiedObjectPage Create Mode
    await user.click(screen.getByRole('button', { name: 'New Purchase Order' }));
    expect(screen.getByRole('button', { name: 'Create Object' })).toBeDisabled();

    await user.type(screen.getByLabelText(/Vendor Name/), 'Apex Robotics Supply');
    await user.click(screen.getByRole('button', { name: 'Create Object' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Apex Robotics Supply');
    });

    // Workflow Approve PO action updates status badge
    await user.click(screen.getByRole('button', { name: 'Approve PO' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Mark Received' })).toBeInTheDocument();
    });

    assertCleanFioriDom();
    view.unmount();
  });
  it('exposes the system audit log as a named region with semantic column headers', async () => {
    const view = await renderWithErp(<SettingsView />, 'en');
    await userEvent.setup().click(screen.getByRole('tab', { name: 'Audit Log' }));
    const region = screen.getByRole('region', { name: 'System audit log' });
    const table = within(region).getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
    expect(within(table).getByRole('columnheader', { name: 'Actor' })).toHaveAttribute('scope', 'col');
    expect(within(table).getByRole('columnheader', { name: 'Summary' })).toHaveAttribute('scope', 'col');
    view.unmount();
  });

});
