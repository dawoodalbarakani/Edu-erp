import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AnalyticalListPage, EmptyState, ErrorState, LoadingState, PageHeader, UnifiedObjectPage } from '@manara/ui';

function EmptyIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} data-testid="empty-icon" />;
}

describe('shared data state components', () => {
  it('renders an accessible page loading state', () => {
    render(<LoadingState label="Loading students" rows={3} variant="page" />);
    expect(screen.getByRole('status', { name: 'Loading students' })).toHaveAttribute('aria-busy', 'true');
  });

  it('supports compact inline and table loading variants', () => {
    const { rerender } = render(<LoadingState label="Refreshing" variant="inline" />);
    expect(screen.getByRole('status')).toHaveTextContent('Refreshing');
    rerender(<LoadingState label="Loading records" rows={2} variant="table" />);
    expect(screen.getByRole('status', { name: 'Loading records' })).toBeInTheDocument();
  });

  it('supports the enhanced empty state and the legacy message contract', () => {
    const { rerender } = render(
      <EmptyState icon={EmptyIcon} title="No students" description="Add a student to get started." />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('No students');
    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();

    rerender(<EmptyState icon={EmptyIcon} message="Nothing here yet" />);
    expect(screen.getByRole('status')).toHaveTextContent('Nothing here yet');
  });

  it('renders a recoverable error and invokes retry exactly once per activation', () => {
    const onRetry = vi.fn();
    render(
      <ErrorState
        title="Could not load students"
        description="Check your connection."
        retryLabel="Retry"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load students');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('does not render a retry action when no retry callback is provided', () => {
    render(<ErrorState title="Unavailable" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders a semantic page heading, breadcrumb trail, description, meta and actions', () => {
    render(
      <PageHeader
        title="إدارة الطلاب"
        description="متابعة سجلات الطلاب"
        breadcrumbs={[{ label: 'الرئيسية', href: '/' }, { label: 'الطلاب' }]}
        meta={<span>الفصل الحالي</span>}
        actions={<button type="button">إضافة طالب</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'إدارة الطلاب' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('الرئيسية');
    expect(screen.getByText('متابعة سجلات الطلاب')).toBeInTheDocument();
    expect(screen.getByText('الفصل الحالي')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إضافة طالب' })).toBeInTheDocument();
  });

  it('supports explicit RTL direction and exposes accessible analytical view state', () => {
    const onChangeViewMode = vi.fn();
    const onChangeChartType = vi.fn();
    render(
      <AnalyticalListPage
        title="قائمة الطلاب"
        dir="rtl"
        filterMode="visual"
        onToggleFilterMode={vi.fn()}
        activeFiltersCount={0}
        onClearFilters={vi.fn()}
        viewMode="hybrid"
        onChangeViewMode={onChangeViewMode}
        chartType="column"
        onChangeChartType={onChangeChartType}
        chartNode={<div>Chart</div>}
        tableNode={<div>Table</div>}
      />,
    );

    expect(screen.getByRole('heading', { name: 'قائمة الطلاب' }).closest('[dir="rtl"]')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'وضع عرض البيانات' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'مزدوج (Hybrid)' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'أعمدة بيانية' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'الجدول' }));
    fireEvent.click(screen.getByRole('button', { name: 'توزيع دائري' }));
    expect(onChangeViewMode).toHaveBeenCalledWith('table');
    expect(onChangeChartType).toHaveBeenCalledWith('donut');
  });

  it('sets localized Object Page direction and preserves accessible edit/save actions', () => {
    const onSave = vi.fn();
    const { rerender } = render(
      <UnifiedObjectPage
        language="ar"
        title="ملف الطالب"
        subtitle="البيانات الأساسية والسجل الأكاديمي"
        sections={[{ id: 'overview', label: 'نظرة عامة', content: <p>بيانات الطالب</p> }]}
      />,
    );

    const page = document.querySelector('[data-slot="unified-object-page"]');
    expect(page).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('heading', { level: 1, name: 'ملف الطالب' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'شريط تنقل أقسام الكائن' })).toBeInTheDocument();
    expect(screen.getByText('بيانات الطالب')).toBeInTheDocument();

    rerender(
      <UnifiedObjectPage
        language="en"
        title="Student Record"
        mode="edit"
        isDirty
        onSave={onSave}
        sections={[{ id: 'overview', label: 'Overview', content: <p>Student data</p> }]}
      />,
    );
    expect(page).toHaveAttribute('dir', 'ltr');
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
