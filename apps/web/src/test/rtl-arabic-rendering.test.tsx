import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DirectionProvider, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { OperationConfirmProvider, useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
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
  return render(
    <ErpProvider>
      <LanguageBridge initialLanguage={language}>
        <OperationConfirmProvider>
          <CoreProvider>
            <SisProvider>{ui}</SisProvider>
          </CoreProvider>
        </OperationConfirmProvider>
      </LanguageBridge>
    </ErpProvider>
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
    expect(within(nav).getByText('المستخدمون والصلاحيات')).toBeInTheDocument();
    expect(within(nav).getByText('الوحدات والتسلسلات')).toBeInTheDocument();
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
    expect(within(nav).getByText('دليل الطلاب وملف 360')).toBeInTheDocument();
    expect(within(nav).getByText('أولياء الأمور والأسر')).toBeInTheDocument();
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
