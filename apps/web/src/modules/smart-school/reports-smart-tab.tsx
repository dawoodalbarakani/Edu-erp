'use client';

import * as React from 'react';
import { Bell, FileSpreadsheet, Landmark, Printer, Scale, Users } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  StatusText,
  Switch,
} from '@/components/ui/primitives';
import {
  computeBalanceSheetSummary,
  computeEnrollmentStatsByGrade,
  computeTaxReturnSummary,
  formatCurrency,
  formatNumber,
} from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useSmartSchool } from './use-smart-school-store';

type ReportSubSection = 'taxReturn' | 'balanceSheet' | 'enrollment' | 'header' | 'notifications';

export function ReportsSmartTab() {
  const { language, organization, accounts, invoices, students } = useErp();
  const isAr = language === 'ar';
  const { state, updateReportHeader, updateNotificationRule } = useSmartSchool();

  const [section, setSection] = React.useState<ReportSubSection>('taxReturn');
  const [rightDraft, setRightDraft] = React.useState(() => state.reportHeader.rightLines.join('\n'));
  const [leftDraft, setLeftDraft] = React.useState(() => state.reportHeader.leftLines.join('\n'));

  const taxSummary = React.useMemo(
    () =>
      computeTaxReturnSummary({
        invoices: invoices.map((inv) => ({ amount: inv.amount, discount: inv.discount })),
        salesReturns: state.salesReturns.map((sr) => ({ amount: sr.amount })),
        vatRatePct: 15,
      }),
    [invoices, state.salesReturns]
  );

  const balanceSheet = React.useMemo(
    () => computeBalanceSheetSummary(accounts),
    [accounts]
  );

  const enrollmentStats = React.useMemo(
    () => computeEnrollmentStatsByGrade(students),
    [students]
  );

  const subTabs: Array<{ id: ReportSubSection; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'taxReturn', labelAr: 'الإقرار الضريبي', labelEn: 'Tax Return', icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
    { id: 'balanceSheet', labelAr: 'الميزانية العمومية', labelEn: 'Balance Sheet', icon: <Scale className="h-3.5 w-3.5" /> },
    { id: 'enrollment', labelAr: 'إحصاءات الطلاب والكنترول', labelEn: 'Enrollment & Control', icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'header', labelAr: 'الترويسة المزدوجة والتوقيعات', labelEn: 'Dual Print Header', icon: <Landmark className="h-3.5 w-3.5" /> },
    { id: 'notifications', labelAr: 'قنوات الإشعارات الآلية', labelEn: 'Notification Matrix', icon: <Bell className="h-3.5 w-3.5" /> },
  ];

  const handleSaveHeader = () => {
    const rightLines = rightDraft.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
    const leftLines = leftDraft.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
    updateReportHeader({
      ...state.reportHeader,
      rightLines,
      leftLines,
    });
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/20">
        <div>
          <CardTitle className="text-base">{isAr ? 'تقارير Smart School والإقرارات الرسمية' : 'Smart School Official Reports & Configuration'}</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isAr ? 'الإقرار الضريبي، الميزانية العمومية، إحصاءات الطلاب، ترويسة الطباعة المزدوجة، ومصفوفة الإشعارات.' : 'Tax return, balance sheet, enrollment stats, dual print header, and notification matrix.'}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          <span>{isAr ? 'طباعة بالترويسة' : 'Print Official'}</span>
        </Button>
      </CardHeader>

      <CardContent className="p-5 space-y-5">
        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-border pb-1 no-print">
          {subTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                section === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab.icon}
              <span>{isAr ? tab.labelAr : tab.labelEn}</span>
            </button>
          ))}
        </div>

        {/* Printable Dual-Header Preview Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-md border border-border bg-muted/20 p-4 text-xs">
          <div className="space-y-0.5 text-start">
            {state.reportHeader.rightLines.map((line, i) => (
              <div key={i} className={i === 0 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>{line}</div>
            ))}
          </div>
          <div className="flex flex-col items-center justify-center text-center">
            <img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-10 w-10 rounded object-cover border border-border mb-1" />
            <div className="font-semibold text-foreground">{isAr ? organization.nameAr : organization.nameEn}</div>
          </div>
          <div dir="ltr" className="space-y-0.5 text-end">
            {state.reportHeader.leftLines.map((line, i) => (
              <div key={i} className={i === 0 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>{line}</div>
            ))}
          </div>
        </div>

        {section === 'taxReturn' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-md border border-border p-4">
              <div className="text-xs text-muted-foreground">{isAr ? 'إجمالي المبيعات (بعد الخصم)' : 'Gross Sales'}</div>
              <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-start">{formatCurrency(taxSummary.grossSales, organization.currency, language)}</div>
            </div>
            <div className="rounded-md border border-border p-4">
              <div className="text-xs text-muted-foreground">{isAr ? 'مردود المبيعات' : 'Sales Returns'}</div>
              <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-[var(--danger)] text-start">-{formatCurrency(taxSummary.returnsTotal, organization.currency, language)}</div>
            </div>
            <div className="rounded-md border border-border p-4">
              <div className="text-xs text-muted-foreground">{isAr ? 'صافي المبيعات الخاضعة (15%)' : 'Net Taxable Sales'}</div>
              <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-start">{formatCurrency(taxSummary.netTaxableSales, organization.currency, language)}</div>
            </div>
            <div className="rounded-md border border-border p-4">
              <div className="text-xs text-muted-foreground">{isAr ? 'صافي ضريبة المخرجات المستحقة' : 'Net VAT Payable'}</div>
              <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-primary text-start">{formatCurrency(taxSummary.netVatPayable, organization.currency, language)}</div>
            </div>
          </div>
        ) : null}

        {section === 'balanceSheet' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <StatusText
                tone={balanceSheet.balanced ? 'success' : 'warning'}
                label={balanceSheet.balanced ? (isAr ? 'الميزانية العمومية متوازنة (الأصول = الالتزامات + حقوق الملكية)' : 'Balance Sheet Balanced') : (isAr ? 'يوجد فرق بين جانبي الميزانية' : 'Balance Sheet variance detected')}
              />
              <span dir="ltr" className="tabular-nums text-muted-foreground">
                {isAr ? 'فائض الفترة الحالية:' : 'Period surplus:'} {formatCurrency(balanceSheet.currentPeriodSurplus, organization.currency, language)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-md border border-border p-4">
                <div className="text-xs text-muted-foreground">{isAr ? 'إجمالي الأصول' : 'Total Assets'}</div>
                <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-start">{formatCurrency(balanceSheet.totalAssets, organization.currency, language)}</div>
              </div>
              <div className="rounded-md border border-border p-4">
                <div className="text-xs text-muted-foreground">{isAr ? 'إجمالي الالتزامات' : 'Total Liabilities'}</div>
                <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-start">{formatCurrency(balanceSheet.totalLiabilities, organization.currency, language)}</div>
              </div>
              <div className="rounded-md border border-border p-4">
                <div className="text-xs text-muted-foreground">{isAr ? 'حقوق الملكية والفائض' : 'Total Equity & Surplus'}</div>
                <div dir="ltr" className="mt-1 text-xl font-semibold tabular-nums text-primary text-start">{formatCurrency(balanceSheet.totalEquity, organization.currency, language)}</div>
              </div>
            </div>
          </div>
        ) : null}

        {section === 'enrollment' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-md border border-border overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2 text-start font-medium">{isAr ? 'الصف الدراسي' : 'Grade'}</th>
                    <th className="px-4 py-2 text-end font-medium">{isAr ? 'بنين' : 'Male'}</th>
                    <th className="px-4 py-2 text-end font-medium">{isAr ? 'بنات' : 'Female'}</th>
                    <th className="px-4 py-2 text-end font-medium">{isAr ? 'الإجمالي' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {enrollmentStats.map((row) => (
                    <tr key={row.gradeLevel}>
                      <td dir="ltr" className="px-4 py-2 font-medium text-start">{row.gradeLevel}</td>
                      <td className="px-4 py-2 text-end">{formatNumber(row.male, language)}</td>
                      <td className="px-4 py-2 text-end">{formatNumber(row.female, language)}</td>
                      <td className="px-4 py-2 text-end font-semibold">{formatNumber(row.total, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-md border border-border p-4 space-y-2">
              <div className="text-xs font-semibold">{isAr ? 'تقرير الطلاب غير المسجلين للاختبارات' : 'Unregistered Exam Students'}</div>
              {state.unregisteredStudents.map((u) => (
                <div key={u.id} className="flex items-center justify-between text-xs border-b border-border pb-2 last:border-b-0 last:pb-0">
                  <div>
                    <div className="font-medium">{isAr ? u.studentNameAr : u.studentNameEn}</div>
                    <div className="text-muted-foreground">{u.reason} · <span dir="ltr">{u.gradeLevel}</span></div>
                  </div>
                  <StatusText
                    tone={u.decision === 'approved' ? 'success' : u.decision === 'rejected' ? 'danger' : 'warning'}
                    label={u.decision === 'approved' ? (isAr ? 'معتمد' : 'Approved') : u.decision === 'rejected' ? (isAr ? 'مرفوض' : 'Rejected') : (isAr ? 'قيد الدراسة' : 'Pending')}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {section === 'header' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{isAr ? 'الترويسة اليمنى (حتى 6 أسطر عربية)' : 'Right Header (AR, up to 6 lines)'}</Label>
                <textarea
                  rows={5}
                  value={rightDraft}
                  onChange={(e) => setRightDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-xs leading-relaxed"
                />
              </div>
              <div>
                <Label>{isAr ? 'الترويسة اليسرى (حتى 6 أسطر إنجليزية)' : 'Left Header (EN, up to 6 lines)'}</Label>
                <textarea
                  dir="ltr"
                  rows={5}
                  value={leftDraft}
                  onChange={(e) => setLeftDraft(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-xs leading-relaxed"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={handleSaveHeader}>{isAr ? 'تحديث ترويسة الطباعة' : 'Save Print Header'}</Button>
            </div>
          </div>
        ) : null}

        {section === 'notifications' ? (
          <div className="rounded-md border border-border overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحدث' : 'Event'}</th>
                  <th className="px-4 py-2.5 text-center font-medium">SMS</th>
                  <th className="px-4 py-2.5 text-center font-medium">Email</th>
                  <th className="px-4 py-2.5 text-center font-medium">Push</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'التنبيه قبل (أيام)' : 'Lead Days'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.notificationRules.map((rule) => (
                  <tr key={rule.eventKey}>
                    <td className="px-4 py-2.5 font-medium text-xs">{isAr ? rule.labelAr : rule.labelEn}</td>
                    <td className="px-4 py-2.5 text-center">
                      <Switch checked={rule.sms} onCheckedChange={(v) => updateNotificationRule(rule.eventKey, { sms: v })} />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <Switch checked={rule.email} onCheckedChange={(v) => updateNotificationRule(rule.eventKey, { email: v })} />
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <Switch checked={rule.push} onCheckedChange={(v) => updateNotificationRule(rule.eventKey, { push: v })} />
                    </td>
                    <td className="px-4 py-2.5 text-end">
                      <Input
                        dir="ltr"
                        type="number"
                        min={0}
                        max={30}
                        value={rule.leadDays}
                        onChange={(e) => updateNotificationRule(rule.eventKey, { leadDays: Math.max(0, Number(e.target.value) || 0) })}
                        className="h-8 w-20 ms-auto text-center tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Official Signatures Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-border text-xs text-muted-foreground">
          {state.reportHeader.signatures.map((sig, i) => (
            <div key={i} className="text-center">
              <div className="h-8 border-b border-dashed border-border mb-1" />
              <div className="font-medium text-foreground">{sig.roleAr}</div>
              <div>{sig.signerAr}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
