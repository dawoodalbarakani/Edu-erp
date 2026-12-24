import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { DirectionProvider } from '@/components/ui/primitives';
import { OperationConfirmProvider } from '@/components/erp/operation-confirm-context';
import { ErpProvider, useErp } from '@/components/erp/store';
import { AcademicsView } from '@/components/erp/views/academics-view';
import { AuthProvider } from '@/modules/auth/auth-provider';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';

function LanguageBridge({ children }: { children: React.ReactNode }) {
  const { language } = useErp();
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  return <DirectionProvider dir={dir}><div dir={dir}>{children}</div></DirectionProvider>;
}

function renderAcademics() {
  window.localStorage.setItem('manara_erp_lang', 'en');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthProvider>
          <ErpProvider>
            <LanguageBridge>
              <OperationConfirmProvider>
                <CoreProvider>
                  <SisProvider><AcademicsView /></SisProvider>
                </CoreProvider>
              </OperationConfirmProvider>
            </LanguageBridge>
          </ErpProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Academic Structure LOV integration', () => {
  beforeEach(() => window.localStorage.clear());

  it('scopes stage and grade LOVs to the selected branch', async () => {
    const user = userEvent.setup();
    renderAcademics();
    await user.click(screen.getByRole('button', { name: /إضافة شعبة/ }));
    const dialog = await screen.findByRole('dialog');

    const branch = within(dialog).getByRole('combobox', { name: /الفرع/ });
    await user.click(branch);
    await user.click(await screen.findByRole('option', { name: /أكاديمية الدمام للعلوم والتقنية/ }));

    expect(within(dialog).getByRole('combobox', { name: /المرحلة الدراسية/ })).toHaveTextContent('الثانوية التقنية');
    expect(within(dialog).getByRole('combobox', { name: /الصف/ })).toHaveTextContent('Grade 11');
  });

  it('selects a branch-scoped homeroom teacher from the staff catalog', async () => {
    const user = userEvent.setup();
    renderAcademics();
    await user.click(screen.getByRole('button', { name: /إضافة شعبة/ }));
    const dialog = await screen.findByRole('dialog');
    const teacher = within(dialog).getByRole('combobox', { name: /رائد الفصل|Homeroom Teacher/ });
    await user.click(teacher);
    const option = await screen.findByRole('option', { name: /أحمد البيشي/ });
    await user.click(option);
    expect(teacher).toHaveTextContent('أحمد البيشي');
  });

  it('filters timetable section LOV options to the selected branch', async () => {
    const user = userEvent.setup();
    renderAcademics();
    await user.click(screen.getByRole('tab', { name: /الجدول الأسبوعي/ }));
    await user.click(screen.getByRole('button', { name: /إضافة حصة/ }));
    const dialog = await screen.findByRole('dialog');
    const branch = within(dialog).getByRole('combobox', { name: /الفرع/ });
    await user.click(branch);
    await user.click(await screen.findByRole('option', { name: /فرع جدة الدولي/ }));

    const section = within(dialog).getByRole('combobox', { name: /الشعبة/ });
    await user.click(section);
    expect(await screen.findByRole('option', { name: /9-A/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /10-A/i })).not.toBeInTheDocument();
  });

  it('scopes timetable teacher LOV to the branch and selects a staff member', async () => {
    const user = userEvent.setup();
    renderAcademics();
    await user.click(screen.getByRole('tab', { name: /الجدول الأسبوعي/ }));
    await user.click(screen.getByRole('button', { name: /إضافة حصة/ }));
    const dialog = await screen.findByRole('dialog');
    const branch = within(dialog).getByRole('combobox', { name: /الفرع/ });
    await user.click(branch);
    await user.click(await screen.findByRole('option', { name: /فرع جدة الدولي/ }));

    const teacher = within(dialog).getByRole('combobox', { name: /المعلم|Teacher/ });
    await user.click(teacher);
    const option = await screen.findByRole('option', { name: /سارة الخطيب/ });
    await user.click(option);
    expect(teacher).toHaveTextContent('سارة الخطيب');
    expect(screen.queryByRole('option', { name: /أحمد البيشي/ })).not.toBeInTheDocument();
  });

  it('shows weekly scheduled periods from the staff and timetable catalogs', async () => {
    renderAcademics();
    await userEvent.setup().click(screen.getByRole('tab', { name: /الجدول الأسبوعي/ }));
    const workload = screen.getByRole('region', { name: /عبء المعلمين الأسبوعي/ });
    const teacherRow = within(workload).getByRole('row', { name: /هدى الفارسي EMP-101/ });
    expect(teacherRow).toBeInTheDocument();
    expect(within(teacherRow).getByRole('cell', { name: '2 / 24' })).toBeInTheDocument();
  });

  it('selects a catalog subject and fills both timetable subject names', async () => {
    const user = userEvent.setup();
    renderAcademics();
    await user.click(screen.getByRole('tab', { name: /الجدول الأسبوعي/ }));
    await user.click(screen.getByRole('button', { name: /إضافة حصة/ }));
    const dialog = await screen.findByRole('dialog');
    const subject = within(dialog).getByRole('combobox', { name: /المقرر الدراسي|Subject/ });
    await user.click(subject);
    const option = await screen.findByRole('option', { name: /الرياضيات المتقدمة/ });
    await user.click(option);
    expect(subject).toHaveTextContent('الرياضيات المتقدمة');
  });
});
