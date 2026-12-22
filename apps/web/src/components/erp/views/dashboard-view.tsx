'use client';

import * as React from 'react';
import { apiRequest } from '@manara/api-client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowUpRight, CalendarCheck2, Check, Lightbulb, Megaphone, Plus, Receipt, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle,
  FacetGrid, type FacetItemData, OverviewPageFloorplan, StatusText,
} from '@manara/ui';
import { calculateInvoiceNetAmount, computeExecutiveKpis, filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { cn } from '@/lib/utils';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

type AiSchoolInsight = {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  summary: string;
  recommendation: string;
};
type AiSchoolInsightsResponse = {
  generatedAt: string;
  periodDays: number;
  metrics: {
    activeStudents: number;
    attendanceRecords: number;
    attendanceRate: number | null;
    outstandingAmount: number;
    overdueInvoices: number;
    currency: string;
  };
  insights: AiSchoolInsight[];
  engine: 'configured-model' | 'rules-fallback';
  disclaimer: string;
};

export function DashboardView() {
  const {
    language, t, organization, branches, students, admissions, invoices, paymentReceipts, staff, leaves,
    purchaseOrders, auditLogs, selectedBranchId, setSelectedBranchId, setActiveSection, convertAdmissionToStudent,
    updateLeaveStatus, approvePurchaseOrder,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const [aiInsights, setAiInsights] = React.useState<AiSchoolInsightsResponse | null>(null);
  const [aiLoading, setAiLoading] = React.useState(true);
  const [aiError, setAiError] = React.useState(false);
  const loadAiInsights = React.useCallback(async () => {
    setAiLoading(true);
    setAiError(false);
    try {
      const response = await apiRequest<AiSchoolInsightsResponse>('/ai/school-insights', {
        headers: selectedBranchId !== 'all' ? { 'X-Branch-Id': selectedBranchId } : undefined,
      });
      setAiInsights(response.data ?? null);
    } catch {
      setAiError(true);
    } finally {
      setAiLoading(false);
    }
  }, [selectedBranchId]);
  React.useEffect(() => {
    let cancelled = false;
    setAiLoading(true);
    setAiError(false);
    apiRequest<AiSchoolInsightsResponse>('/ai/school-insights', {
      headers: selectedBranchId !== 'all' ? { 'X-Branch-Id': selectedBranchId } : undefined,
    }).then((response) => {
      if (!cancelled) setAiInsights(response.data ?? null);
    }).catch(() => {
      if (!cancelled) setAiError(true);
    }).finally(() => {
      if (!cancelled) setAiLoading(false);
    });
    return () => { cancelled = true; };
  }, [selectedBranchId]);

  const kpis = React.useMemo(
    () => computeExecutiveKpis({ students, admissions, invoices, staff, branchId: selectedBranchId }),
    [admissions, invoices, selectedBranchId, staff, students]
  );
  const scopedBranches = React.useMemo(
    () => (selectedBranchId === 'all' ? branches : branches.filter((b) => b.id === selectedBranchId)),
    [branches, selectedBranchId]
  );
  const pendingLeaves = React.useMemo(
    () => filterByBranch(leaves, selectedBranchId).filter((l) => l.status === 'pending'),
    [leaves, selectedBranchId]
  );
  const pendingAdmissions = React.useMemo(
    () => filterByBranch(admissions, selectedBranchId).filter((a) => a.stage === 'approved'),
    [admissions, selectedBranchId]
  );
  const pendingPos = React.useMemo(
    () => filterByBranch(purchaseOrders, selectedBranchId).filter((p) => p.status === 'pending'),
    [purchaseOrders, selectedBranchId]
  );
  const totalPending = pendingLeaves.length + pendingAdmissions.length + pendingPos.length;

  const chartData = React.useMemo(() => {
    const scopedInvoices = filterByBranch(invoices, selectedBranchId);
    const scopedReceipts = filterByBranch(paymentReceipts, selectedBranchId);
    const activityDates = [
      ...scopedInvoices.map((invoice) => invoice.dueDate),
      ...scopedReceipts.map((receipt) => receipt.paidAt),
    ]
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort();
    const latestDate = activityDates[activityDates.length - 1];
    const anchor = latestDate ? new Date(`${latestDate.slice(0, 7)}-01T00:00:00Z`) : new Date();
    const monthKeys = Array.from({ length: 4 }, (_, index) => {
      const date = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 3 + index, 1));
      return {
        key: date.toISOString().slice(0, 7),
        label: new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-US', { month: 'short', timeZone: 'UTC' }).format(date),
      };
    });

    return monthKeys.map(({ key, label }) => ({
      month: label,
      billed: Math.round(
        scopedInvoices
          .filter((invoice) => invoice.dueDate.startsWith(key))
          .reduce((total, invoice) => total + calculateInvoiceNetAmount(invoice), 0) / 1000
      ),
      collected: Math.round(
        scopedReceipts
          .filter((receipt) => receipt.paidAt.startsWith(key))
          .reduce((total, receipt) => total + receipt.amount, 0) / 1000
      ),
    }));
  }, [invoices, language, paymentReceipts, selectedBranchId]);

  const branchSummary = React.useMemo(
    () =>
      branches.map((branch) => ({
        branch,
        ...computeExecutiveKpis({ students, admissions, invoices, staff, branchId: branch.id }),
      })),
    [admissions, branches, invoices, staff, students]
  );

  const metricStripItems: FacetItemData[] = [
    {
      key: 'students',
      label: t.dashboard.kpiStudents,
      value: formatNumber(kpis.totalStudents, language),
      hint: `${t.dashboard.avgGpa}: ${formatNumber(kpis.avgGpa, language, 2)}`,
      tone: 'default',
    },
    {
      key: 'attendance',
      label: t.dashboard.kpiAttendance,
      value: `${formatNumber(kpis.avgAttendance, language, 1)}%`,
      hint: `${formatNumber(kpis.activeStudents, language)} ${language === 'ar' ? 'منتظم' : 'active'}`,
      tone: 'success',
    },
    {
      key: 'collected',
      label: t.dashboard.kpiCollected,
      value: formatCurrency(kpis.totalCollected, organization.currency, language),
      hint: `${t.dashboard.collectionRate}: ${formatNumber(kpis.collectionRate, language, 1)}%`,
      tone: 'success',
    },
    {
      key: 'outstanding',
      label: t.dashboard.kpiOutstanding,
      value: formatCurrency(kpis.totalOutstanding, organization.currency, language),
      hint: language === 'ar' ? 'مستحق هذا الفصل' : 'Due this term',
      tone: kpis.totalOutstanding > 0 ? 'warning' : 'success',
    },
    {
      key: 'admissions',
      label: t.dashboard.kpiAdmissions,
      value: formatNumber(kpis.openAdmissions, language),
      hint: language === 'ar' ? 'قيد المتابعة' : 'In pipeline',
      tone: 'default',
    },
    {
      key: 'staff',
      label: t.dashboard.kpiStaff,
      value: formatNumber(kpis.staffCount, language),
      hint: `${formatNumber(pendingLeaves.length, language)} ${language === 'ar' ? 'إجازة معلقة' : 'pending leaves'}`,
      tone: 'default',
    },
  ];

  const activeBranchLabel =
    selectedBranchId === 'all'
      ? null
      : scopedBranches[0]
        ? language === 'ar'
          ? scopedBranches[0].nameAr
          : scopedBranches[0].nameEn
        : null;

  return (
    <OverviewPageFloorplan
      meta={
        <>
          {language === 'ar' ? organization.currentTermAr : organization.currentTermEn}
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span dir="ltr">{organization.academicYear}</span>
          {activeBranchLabel ? (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="text-primary">{activeBranchLabel}</span>
            </>
          ) : null}
        </>
      }
      title={t.dashboard.title}
      subtitle={t.dashboard.subtitle}
      actions={
        <>
          <Button size="sm" onClick={() => setActiveSection('students')}>
            <Plus className="h-3.5 w-3.5" />
            <span>{t.dashboard.addStudent}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setActiveSection('finance')}>
            <Receipt className="h-3.5 w-3.5" />
            <span>{t.dashboard.newInvoice}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setActiveSection('attendance')}>
            <CalendarCheck2 className="h-3.5 w-3.5" />
            <span>{t.dashboard.takeAttendance}</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setActiveSection('communication')}>
            <Megaphone className="h-3.5 w-3.5" />
            <span>{t.dashboard.newAnnouncement}</span>
          </Button>
        </>
      }
      asideBanner={
        <>
          <img
            src="/images/campus-riyadh.jpg"
            alt="Manara Riyadh Main Campus"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent flex items-end p-5">
            <div className="text-white text-start">
              <div className="text-xs opacity-85">{language === 'ar' ? organization.nameAr : organization.nameEn}</div>
              <div className="text-sm font-semibold tabular-nums mt-0.5">
                {formatNumber(branches.length, language)} {language === 'ar' ? 'فروع نشطة' : 'Active Branches'}
              </div>
            </div>
          </div>
        </>
      }
      kpiStrip={
        <section aria-label={language === 'ar' ? 'المؤشرات التنفيذية الرئيسية' : 'Key executive metrics'}>
          <FacetGrid items={metricStripItems} columns={6} />
        </section>
      }
    >
      <Card className="border-primary/20 bg-gradient-to-br from-primary/[0.045] to-card">
        <CardHeader className="flex-row items-start justify-between gap-3 pb-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><Sparkles className="h-5 w-5" /></div>
            <div className="min-w-0">
              <CardTitle>{language === 'ar' ? 'منارة للذكاء المدرسي' : 'Manara School Intelligence'}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1">{language === 'ar' ? 'رؤى تشغيلية من بيانات المؤسسة والفروع · آخر 30 يوماً' : 'Operational insights across your authorized branches · last 30 days'}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void loadAiInsights()} disabled={aiLoading}>
            <RefreshCw className={cn('h-3.5 w-3.5', aiLoading && 'animate-spin')} />
            <span>{language === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {aiLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4"><Sparkles className="h-4 w-4 animate-pulse" />{language === 'ar' ? 'جارٍ تحليل المؤشرات...' : 'Analyzing school signals...'}</div>
          ) : aiError ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-3"><AlertTriangle className="h-4 w-4" />{language === 'ar' ? 'تعذر تحميل الرؤى. تحقق من صلاحية التقارير واتصال API.' : 'Insights are unavailable. Check reports permission and API connectivity.'}</div>
          ) : aiInsights ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { label: language === 'ar' ? 'الطلاب النشطون' : 'Active students', value: formatNumber(aiInsights.metrics.activeStudents, language) },
                  { label: language === 'ar' ? 'الحضور' : 'Attendance', value: aiInsights.metrics.attendanceRate === null ? '—' : `${formatNumber(aiInsights.metrics.attendanceRate, language, 1)}%` },
                  { label: language === 'ar' ? 'فواتير متأخرة' : 'Overdue invoices', value: formatNumber(aiInsights.metrics.overdueInvoices, language) },
                  { label: language === 'ar' ? 'الرصيد المستحق' : 'Outstanding', value: formatCurrency(aiInsights.metrics.outstandingAmount, aiInsights.metrics.currency, language) },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-lg border border-border/70 bg-background/70 px-3 py-2">
                    <div className="text-[11px] text-muted-foreground">{metric.label}</div>
                    <div className="mt-1 text-sm font-semibold tabular-nums">{metric.value}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {aiInsights.insights.map((insight) => (
                  <article key={insight.id} className="rounded-lg border border-border/70 bg-background/70 p-3">
                    <div className="flex items-start gap-2">
                      <span className={cn('mt-0.5 rounded-md p-1.5', insight.severity === 'critical' ? 'bg-destructive/10 text-destructive' : insight.severity === 'warning' ? 'bg-amber-500/10 text-amber-600' : 'bg-primary/10 text-primary')}>
                        {insight.severity === 'info' ? <Lightbulb className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold">{insight.title}</h3>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{insight.summary}</p>
                        <p className="mt-2 text-xs leading-5">{insight.recommendation}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>{aiInsights.engine === 'configured-model' ? (language === 'ar' ? 'تحليل بمزود الذكاء الاصطناعي' : 'AI model analysis') : (language === 'ar' ? 'تحليل قواعد ذكي · يمكن تفعيل مزود AI' : 'Rules-based insights · configure an AI provider for generated analysis')}</span>
                <span>{aiInsights.disclaimer}</span>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Primary Analytics + Pending Action Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <Card className="xl:col-span-7 flex flex-col">
          <CardHeader className="flex-row items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t.dashboard.trendTitle}</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t.dashboard.trendSub} · {language === 'ar' ? `بالآلاف (${organization.currency})` : `thousands (${organization.currency})`}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-border inline-block" aria-hidden="true" />
                  <span>{language === 'ar' ? 'المفوتر' : 'Billed'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-primary inline-block" aria-hidden="true" />
                  <span>{language === 'ar' ? 'المحصل' : 'Collected'}</span>
                </span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setActiveSection('reports')}>
                <span>{t.nav.reports}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="h-[268px] flex-1 pt-4" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip
                  cursor={{ fill: 'var(--muted)', opacity: 0.45 }}
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--foreground)',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                  }}
                />
                <Bar dataKey="billed" name={language === 'ar' ? 'المفوتر' : 'Billed'} fill="var(--border)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name={language === 'ar' ? 'المحصل' : 'Collected'} fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-5 flex flex-col overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>{t.dashboard.approvalsTitle}</CardTitle>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(totalPending, language)} {language === 'ar' ? 'معلّق' : 'pending'}
            </span>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-border/80 flex-1 overflow-y-auto max-h-[300px]">
            {totalPending === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                {language === 'ar' ? 'لا توجد اعتمادات معلقة حالياً' : 'All approvals are up to date.'}
              </div>
            ) : (
              <>
                {pendingLeaves.map((lv) => (
                  <div key={lv.id} className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-muted/25 transition-colors">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{language === 'ar' ? lv.staffNameAr : lv.staffNameEn}</div>
                      <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                        {language === 'ar' ? `طلب إجازة · ${formatNumber(lv.days, language)} أيام` : `Leave · ${lv.days} days`} · <span dir="ltr">{lv.startDate}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          confirmOperation({
                            title: language === 'ar' ? 'تأكيد اعتماد طلب الإجازة' : 'Confirm Leave Approval',
                            description:
                              language === 'ar'
                                ? `هل أنت متأكد من اعتماد طلب الإجازة للموظف ${lv.staffNameAr}؟`
                                : `Are you sure you want to approve the leave request for ${lv.staffNameEn}?`,
                            confirmLabel: t.approve,
                            destructive: false,
                            onConfirm: () => updateLeaveStatus(lv.id, 'approved'),
                          })
                        }
                        aria-label={t.approve}
                        data-testid="leave-approval-trigger"
                      >
                        <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() =>
                          confirmOperation({
                            title: language === 'ar' ? 'تأكيد رفض طلب الإجازة' : 'Confirm Leave Rejection',
                            description:
                              language === 'ar'
                                ? `هل أنت متأكد من رفض طلب الإجازة للموظف ${lv.staffNameAr}؟`
                                : `Are you sure you want to reject the leave request for ${lv.staffNameEn}?`,
                            confirmLabel: t.reject,
                            destructive: true,
                            onConfirm: () => updateLeaveStatus(lv.id, 'rejected'),
                          })
                        }
                        aria-label={t.reject}
                      >
                        <X className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>
                  </div>
                ))}
                {pendingAdmissions.map((adm) => (
                  <div key={adm.id} className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-muted/25 transition-colors">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{language === 'ar' ? adm.nameAr : adm.nameEn}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {language === 'ar' ? 'قبول جاهز للقيد' : 'Approved applicant'} · <span dir="ltr">{adm.targetGrade}</span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        confirmOperation({
                          title: language === 'ar' ? 'تأكيد قيد الطالب' : 'Confirm Student Enrollment',
                          description:
                            language === 'ar'
                              ? `هل ترغب في تحويل طلب القبول للمتقدم ${adm.nameAr} إلى سجل طالب نشط؟`
                              : `Convert approved applicant ${adm.nameEn} into an active student record?`,
                          confirmLabel: t.admissions.enrollAction,
                          destructive: false,
                          onConfirm: async () => {
                            await convertAdmissionToStudent(adm.id);
                          },
                        })
                      }
                    >
                      {t.admissions.enrollAction}
                    </Button>
                  </div>
                ))}
                {pendingPos.map((po) => (
                  <div key={po.id} className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-muted/25 transition-colors">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        <span dir="ltr">{po.poNo}</span> · {language === 'ar' ? po.vendorAr : po.vendorEn}
                      </div>
                      <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                        {formatCurrency(po.amount, organization.currency, language)}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        confirmOperation({
                          title: language === 'ar' ? 'تأكيد اعتماد أمر الشراء' : 'Confirm Purchase Order Approval',
                          description:
                            language === 'ar'
                              ? `هل أنت متأكد من اعتماد أمر الشراء ${po.poNo} بمبلغ ${formatCurrency(po.amount, organization.currency, language)}؟`
                              : `Approve purchase order ${po.poNo} for ${formatCurrency(po.amount, organization.currency, language)}?`,
                          confirmLabel: t.approve,
                          destructive: false,
                          onConfirm: () => approvePurchaseOrder(po.id),
                        })
                      }
                    >
                      {t.approve}
                    </Button>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Interactive Branch Performance Matrix + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <Card className="xl:col-span-7 overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>{t.dashboard.branchCompareTitle}</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {language === 'ar' ? 'انقر على أي فرع لتصفية المؤشرات حسب نطاقه' : 'Click any branch row to filter dashboard metrics'}
              </p>
            </div>
            {selectedBranchId !== 'all' ? (
              <Button variant="ghost" size="sm" onClick={() => setSelectedBranchId('all')}>
                {t.allBranches}
              </Button>
            ) : null}
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-border/80 bg-muted/30 text-xs text-muted-foreground">
                  <th className="px-6 py-2.5 text-start font-medium">{t.branch}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.nav.students}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.dashboard.collectionRate}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.dashboard.kpiAttendance}</th>
                  <th className="px-6 py-2.5 text-start font-medium">{t.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {branchSummary.map(({ branch, totalStudents, collectionRate, avgAttendance }) => {
                  const isSelected = selectedBranchId === branch.id;
                  return (
                    <tr
                      key={branch.id}
                      onClick={() => setSelectedBranchId(isSelected ? 'all' : branch.id)}
                      className={cn(
                        'cursor-pointer transition-colors',
                        isSelected ? 'bg-accent/55 hover:bg-accent/70' : 'hover:bg-muted/35'
                      )}
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-foreground">{language === 'ar' ? branch.nameAr : branch.nameEn}</div>
                        <div dir="ltr" className="text-[11px] text-muted-foreground font-mono text-start">{branch.code}</div>
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums">{formatNumber(totalStudents, language)}</td>
                      <td className="px-4 py-3 text-end tabular-nums">{formatNumber(collectionRate, language, 1)}%</td>
                      <td className="px-4 py-3 text-end tabular-nums">{formatNumber(avgAttendance, language, 1)}%</td>
                      <td className="px-6 py-3">
                        <StatusText
                          tone={branch.status === 'active' ? 'success' : 'neutral'}
                          label={
                            branch.status === 'active'
                              ? language === 'ar' ? 'نشط' : 'Active'
                              : language === 'ar' ? 'موقوف' : 'Inactive'
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-5 flex flex-col overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>{t.dashboard.auditTitle}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setActiveSection('core_observability')}>
              <span>{t.nav.core_observability}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-border/80 flex-1">
            {auditLogs.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-muted-foreground">
                {language === 'ar' ? 'لا توجد أنشطة مسجلة حتى الآن.' : 'No activity has been recorded yet.'}
              </div>
            ) : (
              auditLogs.slice(0, 5).map((entry) => (
                <div key={entry.id} className="px-6 py-3.5 space-y-0.5 hover:bg-muted/20 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-primary">{entry.module}</span>
                    <span dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums">{entry.timestamp}</span>
                  </div>
                  <p className="text-xs text-foreground leading-relaxed">
                    {language === 'ar' && entry.summaryAr ? entry.summaryAr : entry.summary}
                  </p>
                  <div className="text-[11px] text-muted-foreground">{entry.actorName}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </OverviewPageFloorplan>
  );
}
