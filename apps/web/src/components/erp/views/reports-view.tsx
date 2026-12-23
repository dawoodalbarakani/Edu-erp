'use client';

import * as React from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowUpRight, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from '@/components/ui/primitives';
import { buildCsvExport, computeExecutiveKpis, computeFeeAgingReport, filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import { toast } from 'sonner';
import { useErp } from '../store';
import { ReportsSmartTab } from '@/modules/smart-school/reports-smart-tab';

export function ReportsView() {
  const { language, t, organization, branches, students, admissions, invoices, staff, alerts, selectedBranchId, setActiveSection, setFinanceTab, canAccess } = useErp();
  const todayIso = new Date().toISOString().slice(0, 10);
  const enrollmentTrend = React.useMemo(() => {
    const scopedStudents = filterByBranch(students, selectedBranchId);
    const enrollmentYears = scopedStudents
      .map((student) => student.enrolledDate.slice(0, 4))
      .filter((year) => /^\d{4}$/.test(year));
    const latestYear = enrollmentYears.length > 0
      ? Math.max(...enrollmentYears.map(Number))
      : new Date().getUTCFullYear();

    return Array.from({ length: 5 }, (_, index) => {
      const year = String(latestYear - 4 + index);
      return {
        month: year,
        enrollment: scopedStudents.filter((student) => student.enrolledDate.startsWith(year)).length,
      };
    });
  }, [selectedBranchId, students]);
  const branchData = React.useMemo(() => branches.map((b) => { const bk = computeExecutiveKpis({ students, admissions, invoices, staff, branchId: b.id }); return { name: language === 'ar' ? b.cityAr : b.cityEn, attendance: bk.avgAttendance, collection: bk.collectionRate }; }), [admissions, branches, invoices, language, staff, students]);
  const aging = React.useMemo(() => computeFeeAgingReport(invoices, todayIso, selectedBranchId), [invoices, selectedBranchId, todayIso]);

  const branchSummaryRows = React.useMemo(
    () =>
      branches.map((branch) => {
        const bk = computeExecutiveKpis({ students, admissions, invoices, staff, branchId: branch.id });
        return {
          name: language === 'ar' ? branch.nameAr : branch.nameEn,
          students: bk.totalStudents,
          attendance: `${bk.avgAttendance}%`,
          collectionRate: `${bk.collectionRate}%`,
          collected: formatCurrency(bk.totalCollected, organization.currency, language),
          outstanding: formatCurrency(bk.totalOutstanding, organization.currency, language),
        };
      }),
    [admissions, branches, invoices, language, organization.currency, staff, students]
  );

  const handleExportCsv = () => {
    const headers =
      language === 'ar'
        ? ['الفرع', 'الطلاب', 'الحضور %', 'التحصيل %', 'المحصّل', 'المتبقي']
        : ['Branch', 'Students', 'Attendance %', 'Collection %', 'Collected', 'Outstanding'];
    const csv = buildCsvExport(
      headers,
      branchSummaryRows.map((r) => [r.name, r.students, r.attendance, r.collectionRate, r.collected, r.outstanding])
    );
    downloadUtf8Csv(`executive-branch-summary-${todayIso}.csv`, csv);
    toast.success(language === 'ar' ? 'تم تصدير ملخص الفروع (CSV).' : 'Exported executive branch summary to CSV.');
  };

  const handleExportPdf = () => {
    const filename = exportStructuredTablePdf({
      filename: `executive-branch-summary-${todayIso}.pdf`,
      language,
      orientation: language === 'ar' ? 'portrait' : 'landscape',
      titleAr: 'التقرير التنفيذي وأعمار الديون والفروع',
      titleEn: 'Manara School ERP — Executive Branch & Receivables Report',
      subtitleAr: `تاريخ التقرير: ${todayIso}`,
      subtitleEn: `Report Date: ${todayIso}`,
      kpis: [
        { labelAr: 'حالية', labelEn: 'Current', value: formatCurrency(aging.current, organization.currency, language) },
        { labelAr: 'متأخرة 1-30', labelEn: '1-30d Overdue', value: formatCurrency(aging.days_1_30, organization.currency, language) },
        { labelAr: 'متأخرة 31-60', labelEn: '31-60d Overdue', value: formatCurrency(aging.days_31_60, organization.currency, language) },
        { labelAr: 'إجمالي الذمم', labelEn: 'Total Receivables', value: formatCurrency(aging.totalReceivable, organization.currency, language) },
      ],
      columns: [
        { labelAr: 'الفرع', labelEn: 'Branch', widthWeight: 26 },
        { labelAr: 'الطلاب', labelEn: 'Students', widthWeight: 12, align: 'end' },
        { labelAr: 'الحضور', labelEn: 'Attendance', widthWeight: 14, align: 'end' },
        { labelAr: 'التحصيل', labelEn: 'Collection', widthWeight: 14, align: 'end' },
        { labelAr: 'المحصّل', labelEn: 'Collected', widthWeight: 17, align: 'end' },
        { labelAr: 'المتبقي', labelEn: 'Outstanding', widthWeight: 17, align: 'end' },
      ],
      rows: branchSummaryRows.map((r) => [
        r.name,
        String(r.students),
        r.attendance,
        r.collectionRate,
        r.collected,
        r.outstanding,
      ]),
    });
    toast.success(language === 'ar' ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.reports.title}
        subtitle={t.reports.subtitle}
        actions={
          <>
            {canAccess('finance') ? (
              <Button variant="outline" onClick={() => { setFinanceTab('reports'); setActiveSection('finance'); }}>
                <span>{language === 'ar' ? 'ميزان المراجعة وقائمة الدخل' : 'Trial Balance & P&L'}</span>
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            ) : null}
            <Button variant="outline" onClick={handleExportCsv}>
              <FileSpreadsheet className="h-4 w-4" />
              <span>CSV</span>
            </Button>
            <Button variant="outline" onClick={handleExportPdf}>
              <FileText className="h-4 w-4" />
              <span>PDF</span>
            </Button>
            <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.print}</span></Button>
          </>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'حالية (غير مستحقة)' : 'Current Receivables'}</div><div className="mt-1.5 text-2xl font-semibold text-[var(--success)] tabular-nums">{formatCurrency(aging.current, organization.currency, language)}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'متأخرة 1 – 30 يوماً' : '1–30 Days Overdue'}</div><div className="mt-1.5 text-2xl font-semibold text-[var(--warning)] tabular-nums">{formatCurrency(aging.days_1_30, organization.currency, language)}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'متأخرة 31 – 60 يوماً' : '31–60 Days Overdue'}</div><div className="mt-1.5 text-2xl font-semibold text-[var(--danger)] tabular-nums">{formatCurrency(aging.days_31_60, organization.currency, language)}</div></CardContent></Card>
        <Card><CardContent className="p-5"><div className="text-xs text-muted-foreground">{language === 'ar' ? 'إجمالي الذمم المفتوحة' : 'Total Open Receivables'}</div><div className="mt-1.5 text-2xl font-semibold tabular-nums">{formatCurrency(aging.totalReceivable, organization.currency, language)}</div></CardContent></Card>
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
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} width={48} allowDecimals={false} />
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
      <ReportsSmartTab />
    </div>
  );
}
