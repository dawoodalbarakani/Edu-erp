'use client';

import * as React from 'react';
import { Banknote, CheckCircle2, Clock, Printer, Scale, TrendingUp } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  KpiTile,
  StatusText,
} from '@/components/ui/primitives';
import {
  computeFeeAgingReport,
  computeIncomeStatement,
  computeTrialBalance,
  formatCurrency,
  formatNumber,
} from '@/lib/erp/domain';
import type { FeeAgingBucketKey, Invoice } from '@/lib/erp/types';
import { useErp } from '../../store';

export function AccountingReportsTab({
  onPayInvoice,
}: {
  onPayInvoice: (invoice: Invoice, suggestedAmount: number) => void;
}) {
  const { language, t, organization, accounts, journal, invoices, selectedBranchId } = useErp();
  const isAr = language === 'ar';
  const todayIso = '2026-12-19';

  const trialBalance = React.useMemo(
    () => computeTrialBalance(accounts, journal, selectedBranchId),
    [accounts, journal, selectedBranchId]
  );
  const incomeStatement = React.useMemo(
    () => computeIncomeStatement(trialBalance.rows),
    [trialBalance.rows]
  );
  const feeAging = React.useMemo(
    () => computeFeeAgingReport(invoices, todayIso, selectedBranchId),
    [invoices, selectedBranchId]
  );

  const bucketLabels: Record<FeeAgingBucketKey, { ar: string; en: string; tone: 'success' | 'warning' | 'danger' }> = {
    current: { ar: 'غير مستحقة بعد (حالية)', en: 'Current (Not Due)', tone: 'success' },
    days_1_30: { ar: 'متأخرة ١ – ٣٠ يوماً', en: '1–30 Days Overdue', tone: 'warning' },
    days_31_60: { ar: 'متأخرة ٣١ – ٦٠ يوماً', en: '31–60 Days Overdue', tone: 'danger' },
    days_60_plus: { ar: 'متأخرة أكثر من ٦٠ يوماً', en: '60+ Days Overdue', tone: 'danger' },
  };

  return (
    <div className="space-y-6 print-area">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {isAr ? 'القوائم المالية وأعمار ذمم الرسوم' : 'Financial Statements & Fee Aging Analysis'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isAr
              ? 'ميزان المراجعة الفوري، قائمة الدخل (الأرباح والخسائر)، وتحليل أعمار الذمم المستحقة على الطلاب'
              : 'Live Trial Balance, Income Statement (P&L), and Student Receivable Aging Report'}
          </p>
        </div>
        <Button variant="outline" className="no-print" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          <span>{t.print}</span>
        </Button>
      </div>

      {/* Fee Aging KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          label={isAr ? 'حالية (غير متأخرة)' : 'Current (0 Days)'}
          value={formatCurrency(feeAging.current, organization.currency, language)}
          icon={Clock}
          tone="success"
        />
        <KpiTile
          label={isAr ? 'متأخرة ١ – ٣٠ يوماً' : '1–30 Days Overdue'}
          value={formatCurrency(feeAging.days_1_30, organization.currency, language)}
          icon={Clock}
          tone="warning"
        />
        <KpiTile
          label={isAr ? 'متأخرة ٣١ – ٦٠ يوماً' : '31–60 Days Overdue'}
          value={formatCurrency(feeAging.days_31_60, organization.currency, language)}
          icon={Clock}
          tone="danger"
        />
        <KpiTile
          label={isAr ? 'متأخرة +٦٠ يوماً' : '60+ Days Overdue'}
          value={formatCurrency(feeAging.days_60_plus, organization.currency, language)}
          meta={`${isAr ? 'إجمالي الذمم' : 'Total AR'}: ${formatCurrency(feeAging.totalReceivable, organization.currency, language)}`}
          icon={Banknote}
          tone={feeAging.days_60_plus > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Trial Balance & Income Statement side by side */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7 overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle className="inline-flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" />
              <span>{isAr ? 'ميزان المراجعة (Trial Balance)' : 'Trial Balance'}</span>
            </CardTitle>
            <StatusText
              tone={trialBalance.isBalanced ? 'success' : 'danger'}
              label={
                trialBalance.isBalanced
                  ? (isAr ? 'متوازن' : 'Balanced')
                  : (isAr ? 'غير متوازن' : 'Out of Balance')
              }
            />
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الكود' : 'Code'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحساب' : 'Account'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.finance.debit}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.finance.credit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {trialBalance.rows.map((row) => (
                  <tr key={row.code}>
                    <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-muted-foreground text-start">{row.code}</td>
                    <td className="px-4 py-2.5 font-medium">{isAr ? row.nameAr : row.nameEn}</td>
                    <td className="px-4 py-2.5 text-end tabular-nums">
                      {row.closingDebit > 0 ? formatCurrency(row.closingDebit, organization.currency, language) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-end tabular-nums">
                      {row.closingCredit > 0 ? formatCurrency(row.closingCredit, organization.currency, language) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/35 font-semibold">
                  <td colSpan={2} className="px-4 py-2.5 text-start">{t.total}</td>
                  <td className="px-4 py-2.5 text-end tabular-nums">
                    {formatCurrency(trialBalance.totalDebit, organization.currency, language)}
                  </td>
                  <td className="px-4 py-2.5 text-end tabular-nums">
                    {formatCurrency(trialBalance.totalCredit, organization.currency, language)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5 flex flex-col justify-between">
          <div>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="inline-flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--success)]" />
                <span>{isAr ? 'قائمة الدخل (الأرباح والخسائر)' : 'Income Statement (P&L)'}</span>
              </CardTitle>
              <span className="text-xs text-muted-foreground">{organization.academicYear}</span>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border text-sm">
              <div className="px-5 py-2 bg-muted/30 text-xs font-semibold text-muted-foreground">
                {isAr ? 'الإيرادات التشغيلية' : 'Operating Revenues'}
              </div>
              {incomeStatement.revenues.map((rev) => (
                <div key={rev.code} className="flex items-center justify-between px-5 py-2.5">
                  <span>{isAr ? rev.nameAr : rev.nameEn}</span>
                  <span className="font-medium tabular-nums text-[var(--success)]">
                    {formatCurrency(rev.amount, organization.currency, language)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between px-5 py-2.5 bg-muted/20 font-semibold">
                <span>{isAr ? 'إجمالي الإيرادات' : 'Total Revenues'}</span>
                <span className="tabular-nums text-[var(--success)]">
                  {formatCurrency(incomeStatement.totalRevenue, organization.currency, language)}
                </span>
              </div>

              <div className="px-5 py-2 bg-muted/30 text-xs font-semibold text-muted-foreground">
                {isAr ? 'المصروفات التشغيلية' : 'Operating Expenses'}
              </div>
              {incomeStatement.expenses.map((exp) => (
                <div key={exp.code} className="flex items-center justify-between px-5 py-2.5">
                  <span>{isAr ? exp.nameAr : exp.nameEn}</span>
                  <span className="font-medium tabular-nums text-[var(--warning)]">
                    {formatCurrency(exp.amount, organization.currency, language)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between px-5 py-2.5 bg-muted/20 font-semibold">
                <span>{isAr ? 'إجمالي المصروفات' : 'Total Expenses'}</span>
                <span className="tabular-nums text-[var(--warning)]">
                  {formatCurrency(incomeStatement.totalExpense, organization.currency, language)}
                </span>
              </div>
            </CardContent>
          </div>
          <div className="flex items-center justify-between border-t-2 border-border bg-muted/35 px-5 py-4">
            <div>
              <div className="text-xs text-muted-foreground">{isAr ? 'صافي الفائض التشغيلي' : 'Net Operating Surplus'}</div>
              {incomeStatement.totalRevenue > 0 ? (
                <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                  {isAr ? 'هامش الفائض' : 'Operating Margin'}:{' '}
                  {formatNumber((incomeStatement.netSurplus / incomeStatement.totalRevenue) * 100, language, 1)}%
                </div>
              ) : null}
            </div>
            <div className={`text-xl font-bold tabular-nums ${incomeStatement.netSurplus >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
              {formatCurrency(incomeStatement.netSurplus, organization.currency, language)}
            </div>
          </div>
        </Card>
      </div>

      {/* Fee Aging Breakdown Table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{isAr ? 'تفصيل أعمار ذمم الرسوم الدراسية' : 'Student Receivable Aging Schedule'}</CardTitle>
          <span className="text-xs text-muted-foreground tabular-nums">
            {feeAging.rows.length} {isAr ? 'فاتورة مفتوحة' : 'open invoices'}
          </span>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{t.finance.invoiceNo}</th>
                <th className="px-4 py-2.5 text-start font-medium">{t.students.name}</th>
                <th className="px-4 py-2.5 text-start font-medium">{t.finance.dueDate}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'أيام التأخير' : 'Days Overdue'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الفئة العمرية' : 'Aging Bucket'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t.finance.balance}</th>
                <th className="px-4 py-2.5 text-end font-medium no-print">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {feeAging.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    <CheckCircle2 className="h-5 w-5 mx-auto mb-1 text-[var(--success)]" />
                    <span>{isAr ? 'لا توجد ذمم متأخرة أو مفتوحة في هذا النطاق.' : 'Zero outstanding receivables in this branch scope.'}</span>
                  </td>
                </tr>
              ) : (
                feeAging.rows.map((row) => {
                  const invObj = invoices.find((i) => i.id === row.invoiceId);
                  const bInfo = bucketLabels[row.bucket];
                  return (
                    <tr key={row.invoiceId} className="hover:bg-muted/25">
                      <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{row.invoiceNo}</td>
                      <td className="px-4 py-3 font-medium">{isAr ? row.studentNameAr : row.studentNameEn}</td>
                      <td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{row.dueDate}</td>
                      <td className="px-4 py-3 text-end tabular-nums font-medium">
                        {row.daysOverdue > 0 ? `${formatNumber(row.daysOverdue, language)}d` : '0d'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText tone={bInfo.tone} label={isAr ? bInfo.ar : bInfo.en} />
                      </td>
                      <td className="px-4 py-3 text-end font-semibold tabular-nums">
                        {formatCurrency(row.balance, organization.currency, language)}
                      </td>
                      <td className="px-4 py-3 text-end no-print">
                        {invObj ? (
                          <Button variant="outline" size="sm" onClick={() => onPayInvoice(invObj, row.balance)}>
                            <Banknote className="h-3.5 w-3.5" />
                            <span>{t.finance.recordPayment}</span>
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
