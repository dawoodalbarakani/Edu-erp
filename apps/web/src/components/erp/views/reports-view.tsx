'use client';

import * as React from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Printer } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from '@/components/ui/primitives';
import { calculateInvoiceBalance, computeExecutiveKpis, filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { MONTHLY_ANALYTICS } from '@/lib/erp/seed-data';
import { useErp } from '../store';

export function ReportsView() {
  const { language, t, organization, branches, students, admissions, invoices, staff, alerts, selectedBranchId, setActiveSection, canAccess } = useErp();
  const enrollmentTrend = React.useMemo(() => MONTHLY_ANALYTICS.map((row) => ({ month: language === 'ar' ? row.monthAr : row.monthEn, enrollment: row.enrollment, collected: Math.round(row.collected / 1000) })), [language]);
  const branchData = React.useMemo(() => branches.map((b) => { const bk = computeExecutiveKpis({ students, admissions, invoices, staff, branchId: b.id }); return { name: language === 'ar' ? b.cityAr : b.cityEn, attendance: bk.avgAttendance, collection: bk.collectionRate }; }), [admissions, branches, invoices, language, staff, students]);
  const overdueTotal = React.useMemo(() => filterByBranch(invoices, selectedBranchId).filter((i) => i.status === 'overdue').reduce((sum, i) => sum + calculateInvoiceBalance(i), 0), [invoices, selectedBranchId]);
  const partialTotal = React.useMemo(() => filterByBranch(invoices, selectedBranchId).filter((i) => i.status === 'partial').reduce((sum, i) => sum + calculateInvoiceBalance(i), 0), [invoices, selectedBranchId]);
  const unpaidTotal = React.useMemo(() => filterByBranch(invoices, selectedBranchId).filter((i) => i.status === 'unpaid').reduce((sum, i) => sum + calculateInvoiceBalance(i), 0), [invoices, selectedBranchId]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.reports.title} subtitle={t.reports.subtitle} actions={<Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.print}</span></Button>} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'متأخرة السداد' : 'Overdue Receivables'}</div><div className="mt-1.5 text-2xl font-semibold text-[var(--danger)] tabular-nums">{formatCurrency(overdueTotal, organization.currency, language)}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'مدفوعة جزئياً' : 'Partial Balances'}</div><div className="mt-1.5 text-2xl font-semibold text-[var(--warning)] tabular-nums">{formatCurrency(partialTotal, organization.currency, language)}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'غير مستحقة بعد' : 'Current Unpaid'}</div><div className="mt-1.5 text-2xl font-semibold tabular-nums">{formatCurrency(unpaidTotal, organization.currency, language)}</div></CardContent></Card>
      </div>

      {/* Automated Alert Center Summary */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
            <span>{language === 'ar' ? 'التنبيهات الآلية للرسوم المتأخرة والحضور والعمليات' : 'Automated Overdue-Fee, Attendance & Operational Alerts'}</span>
          </CardTitle>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{formatNumber(alerts.length, language)}</span>
        </CardHeader>
        <CardContent className="p-0 divide-y divide-border">
          {alerts.length === 0 ? (
            <div className="p-5 text-sm text-muted-foreground text-center">{language === 'ar' ? 'جميع المؤشرات ضمن الحدود الآمنة' : 'All indicators are within healthy thresholds.'}</div>
          ) : alerts.map((alert) => (
            <div key={alert.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium text-foreground truncate">{language === 'ar' ? alert.titleAr : alert.titleEn}</div>
                <div dir="ltr" className="text-xs text-muted-foreground text-start">{language === 'ar' ? alert.metaAr : alert.metaEn}</div>
              </div>
              {canAccess(alert.section) ? (
                <Button variant="outline" size="sm" onClick={() => setActiveSection(alert.section)}>
                  {language === 'ar' ? 'معالجة' : 'Review'}
                </Button>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader><CardTitle>{language === 'ar' ? 'نمو إجمالي الطلاب' : 'Enrollment Growth'}</CardTitle></CardHeader>
          <CardContent className="h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={enrollmentTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} width={48} domain={[1950, 2250]} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '6px', fontSize: '12px' }} />
                <Area type="monotone" dataKey="enrollment" name={t.nav.students} stroke="var(--primary)" fill="var(--accent)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{language === 'ar' ? 'مقارنة نسب التحصيل والحضور (%)' : 'Collection vs Attendance by Branch (%)'}</CardTitle></CardHeader>
          <CardContent className="h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} width={42} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', borderRadius: '6px', fontSize: '12px' }} />
                <Bar dataKey="attendance" name={t.dashboard.kpiAttendance} fill="var(--success)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collection" name={t.dashboard.collectionRate} fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <CardHeader><CardTitle>{t.dashboard.branchCompareTitle}</CardTitle></CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-5 py-2.5 text-start font-medium">{t.branch}</th><th className="px-4 py-2.5 text-end font-medium">{t.nav.students}</th><th className="px-4 py-2.5 text-end font-medium">{t.dashboard.kpiCollected}</th><th className="px-4 py-2.5 text-end font-medium">{t.dashboard.kpiOutstanding}</th></tr></thead>
            <tbody className="divide-y divide-border">{branches.map((branch) => { const bk = computeExecutiveKpis({ students, admissions, invoices, staff, branchId: branch.id }); return (<tr key={branch.id}><td className="px-5 py-3 font-medium">{language === 'ar' ? branch.nameAr : branch.nameEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(bk.totalStudents, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--success)]">{formatCurrency(bk.totalCollected, organization.currency, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--warning)]">{formatCurrency(bk.totalOutstanding, organization.currency, language)}</td></tr>); })}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
