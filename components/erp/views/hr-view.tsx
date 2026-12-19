'use client';

import * as React from 'react';
import { Check, CheckCircle2, X } from 'lucide-react';
import { Button, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateNetSalary, filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { useErp } from '../store';

export function HrView() {
  const { language, t, organization, staff, leaves, selectedBranchId, updateLeaveStatus, approvePayrollRun } = useErp();
  const scopedStaff = React.useMemo(() => filterByBranch(staff, selectedBranchId), [selectedBranchId, staff]);
  const scopedLeaves = React.useMemo(() => filterByBranch(leaves, selectedBranchId), [leaves, selectedBranchId]);
  const totalPayroll = React.useMemo(() => scopedStaff.reduce((sum, m) => sum + calculateNetSalary(m).net, 0), [scopedStaff]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.hr.title} subtitle={t.hr.subtitle} actions={<Button onClick={approvePayrollRun}><CheckCircle2 className="h-4 w-4" /><span>{t.hr.runPayroll}</span></Button>} />
      <Tabs defaultValue="staff">
        <TabsList><TabsTrigger value="staff">{t.hr.tabStaff}</TabsTrigger><TabsTrigger value="leaves">{t.hr.tabLeaves}</TabsTrigger><TabsTrigger value="payroll">{t.hr.tabPayroll}</TabsTrigger></TabsList>
        <TabsContent value="staff">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[700px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">#</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'القسم' : 'Department'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المسمى الوظيفي' : 'Role'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedStaff.map((m) => (<tr key={m.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{m.employeeNo}</td><td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? m.nameAr : m.nameEn}</div><div dir="ltr" className="text-xs text-muted-foreground text-start">{m.email}</div></td><td className="px-4 py-3 text-muted-foreground">{language === 'ar' ? m.departmentAr : m.departmentEn}</td><td className="px-4 py-3">{language === 'ar' ? m.roleTitleAr : m.roleTitleEn}</td><td className="px-4 py-3"><StatusText tone={m.status === 'active' ? 'success' : 'warning'} label={m.status === 'active' ? (language === 'ar' ? 'على رأس العمل' : 'Active') : (language === 'ar' ? 'في إجازة' : 'On Leave')} /></td></tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="leaves">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الفترة' : 'Dates'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الأيام' : 'Days'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedLeaves.map((lv) => (<tr key={lv.id}><td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? lv.staffNameAr : lv.staffNameEn}</div><div className="text-xs text-muted-foreground">{lv.reason}</div></td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{lv.startDate} → {lv.endDate}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(lv.days, language)}</td><td className="px-4 py-3"><StatusText tone={lv.status === 'approved' ? 'success' : lv.status === 'rejected' ? 'danger' : 'warning'} label={lv.status} /></td><td className="px-4 py-3 text-end">{lv.status === 'pending' ? <div className="inline-flex items-center gap-1"><Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateLeaveStatus(lv.id, 'approved')} aria-label={t.approve}><Check className="h-3.5 w-3.5 text-[var(--success)]" /></Button><Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateLeaveStatus(lv.id, 'rejected')} aria-label={t.reject}><X className="h-3.5 w-3.5 text-[var(--danger)]" /></Button></div> : null}</td></tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="payroll" className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-5 py-4"><span className="text-sm text-muted-foreground">{language === 'ar' ? 'إجمالي صافي مسير الرواتب' : 'Total Monthly Net Payroll'}</span><span className="text-xl font-semibold tabular-nums">{formatCurrency(totalPayroll, organization.currency, language)}</span></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[720px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.baseSalary}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.allowances}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.deductions}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.netSalary}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedStaff.map((m) => { const calc = calculateNetSalary(m); return (<tr key={m.id}><td className="px-4 py-3 font-medium">{language === 'ar' ? m.nameAr : m.nameEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatCurrency(m.baseSalary, organization.currency, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--success)]">{formatCurrency(m.allowances, organization.currency, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--danger)]">{formatCurrency(calc.totalDeductions, organization.currency, language)}</td><td className="px-4 py-3 text-end font-semibold tabular-nums">{formatCurrency(calc.net, organization.currency, language)}</td></tr>); })}</tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
