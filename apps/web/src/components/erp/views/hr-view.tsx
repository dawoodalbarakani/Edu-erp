'use client';

import * as React from 'react';
import { Check, CheckCircle2, FileSpreadsheet, FileText, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import { LovField } from '@manara/ui';
import { Button, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui/primitives';
import { buildCsvExport, calculateNetSalary, filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import type { LeaveRequest, StaffMember } from '@/lib/erp/types';
import { toast } from 'sonner';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

export function HrView() {
  const {
    language, t, organization, branches, staff, leaves, selectedBranchId,
    addStaffMember, updateStaffMember, deleteStaffMember,
    addLeaveRequest, updateLeaveStatus, deleteLeaveRequest, approvePayrollRun,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();

  const scopedStaff = React.useMemo(() => filterByBranch(staff, selectedBranchId), [selectedBranchId, staff]);
  const leaveStaff = React.useMemo(() => filterByBranch(staff, selectedBranchId), [selectedBranchId, staff]);
  const branchOptions = React.useMemo(() => branches.map((branch) => ({
    id: branch.id, label: language === 'ar' ? branch.nameAr : branch.nameEn,
  })), [branches, language]);
  const leaveStaffOptions = React.useMemo(() => leaveStaff.map((member) => ({
    id: member.id,
    label: `${language === 'ar' ? member.nameAr : member.nameEn} (${member.employeeNo})`,
    description: language === 'ar' ? member.departmentAr : member.departmentEn,
    keywords: [member.employeeNo, member.nameAr, member.nameEn, member.email],
  })), [language, leaveStaff]);
  const scopedLeaves = React.useMemo(() => filterByBranch(leaves, selectedBranchId), [leaves, selectedBranchId]);
  const totalPayroll = React.useMemo(() => scopedStaff.reduce((sum, m) => sum + calculateNetSalary(m).net, 0), [scopedStaff]);

  const [staffOpen, setStaffOpen] = React.useState(false);
  const [editingStaff, setEditingStaff] = React.useState<StaffMember | null>(null);
  const [deletingStaff, setDeletingStaff] = React.useState<StaffMember | null>(null);
  const [slipMember, setSlipMember] = React.useState<StaffMember | null>(null);
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const [deletingLeave, setDeletingLeave] = React.useState<LeaveRequest | null>(null);

  const [stfForm, setStfForm] = React.useState({
    nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', departmentAr: '', departmentEn: '',
    roleTitleAr: '', roleTitleEn: '', email: '', phone: '', hireDate: new Date().toISOString().slice(0, 10),
    baseSalary: '12000', allowances: '2500', deductions: '500', absenceDays: '0', status: 'active' as StaffMember['status'],
  });
  const [lvForm, setLvForm] = React.useState({
    staffId: staff[0]?.id || 'stf-1', type: 'annual' as LeaveRequest['type'],
    startDate: '2027-01-10', endDate: '2027-01-12', days: '3', reason: '',
  });

  const leaveStatusLabel = (status: LeaveRequest['status']) => {
    if (language === 'ar') return status === 'approved' ? 'معتمد' : status === 'rejected' ? 'مرفوض' : 'بانتظار الاعتماد';
    return status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Pending';
  };
  const leaveTypeLabel = (type: LeaveRequest['type']) => {
    if (language === 'ar') return type === 'annual' ? 'سنوية' : type === 'sick' ? 'مرضية' : type === 'emergency' ? 'اضطرارية' : 'أكاديمية';
    return type;
  };

  const openNewStaff = () => {
    setEditingStaff(null);
    setStfForm({ nameAr: '', nameEn: '', branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId, departmentAr: '', departmentEn: '', roleTitleAr: '', roleTitleEn: '', email: '', phone: '', hireDate: new Date().toISOString().slice(0, 10), baseSalary: '12000', allowances: '2500', deductions: '500', absenceDays: '0', status: 'active' });
    setStaffOpen(true);
  };

  const openEditStaff = (m: StaffMember) => {
    setEditingStaff(m);
    setStfForm({ nameAr: m.nameAr, nameEn: m.nameEn, branchId: m.branchId, departmentAr: m.departmentAr, departmentEn: m.departmentEn, roleTitleAr: m.roleTitleAr, roleTitleEn: m.roleTitleEn, email: m.email, phone: m.phone, hireDate: m.hireDate, baseSalary: String(m.baseSalary), allowances: String(m.allowances), deductions: String(m.deductions), absenceDays: String(m.absenceDays), status: m.status });
    setStaffOpen(true);
  };

  const submitStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      nameAr: stfForm.nameAr.trim(), nameEn: stfForm.nameEn.trim(), branchId: stfForm.branchId,
      departmentAr: stfForm.departmentAr.trim(), departmentEn: stfForm.departmentEn.trim(),
      roleTitleAr: stfForm.roleTitleAr.trim(), roleTitleEn: stfForm.roleTitleEn.trim(),
      email: stfForm.email.trim(), phone: stfForm.phone.trim(), hireDate: stfForm.hireDate,
      baseSalary: Math.max(0, Number(stfForm.baseSalary) || 0), allowances: Math.max(0, Number(stfForm.allowances) || 0),
      deductions: Math.max(0, Number(stfForm.deductions) || 0), absenceDays: Math.max(0, Number(stfForm.absenceDays) || 0),
      status: stfForm.status,
    };
    confirmOperation({
      title: editingStaff
        ? (language === 'ar' ? 'تأكيد تعديل بيانات الموظف' : 'Confirm Staff Update')
        : (language === 'ar' ? 'تأكيد تعيين موظف جديد' : 'Confirm New Staff Onboarding'),
      description: language === 'ar'
        ? `${editingStaff ? 'حفظ تعديلات' : 'إضافة'} ملف الموظف "${payload.nameAr}"؟`
        : `${editingStaff ? 'Save changes for' : 'Onboard'} staff member "${payload.nameEn}"?`,
      confirmLabel: editingStaff ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingStaff) await updateStaffMember(editingStaff.id, payload);
        else await addStaffMember(payload);
        setStaffOpen(false);
      },
    });
  };

  const submitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const member = staff.find((m) => m.id === lvForm.staffId) || staff[0];
    if (!member) return;
    const days = Math.max(1, Number(lvForm.days) || 1);
    confirmOperation({
      title: language === 'ar' ? 'تأكيد تقديم طلب الإجازة' : 'Confirm Leave Request',
      description: language === 'ar'
        ? `تقديم طلب إجازة للموظف "${member.nameAr}" لمدة ${formatNumber(days, language)} أيام؟`
        : `Submit a ${days}-day leave request for "${member.nameEn}"?`,
      confirmLabel: t.create,
      destructive: false,
      onConfirm: async () => {
        await addLeaveRequest({
          staffId: member.id, staffNameEn: member.nameEn, staffNameAr: member.nameAr, branchId: member.branchId,
          type: lvForm.type, startDate: lvForm.startDate, endDate: lvForm.endDate,
          days, reason: lvForm.reason.trim() || '-',
        });
        setLeaveOpen(false);
      },
    });
  };

  const handleExportCsv = () => {
    const headers =
      language === 'ar'
        ? ['الرقم الوظيفي', 'الموظف', 'القسم', 'المسمى الوظيفي', 'الراتب الأساسي', 'البدلات', 'الحسميات', 'صافي الراتب', 'الحالة']
        : ['Employee No', 'Employee', 'Department', 'Role', 'Base Salary', 'Allowances', 'Deductions', 'Net Salary', 'Status'];
    const csv = buildCsvExport(
      headers,
      scopedStaff.map((m) => {
        const calc = calculateNetSalary(m);
        return [
          m.employeeNo,
          language === 'ar' ? m.nameAr : m.nameEn,
          language === 'ar' ? m.departmentAr : m.departmentEn,
          language === 'ar' ? m.roleTitleAr : m.roleTitleEn,
          m.baseSalary,
          m.allowances,
          calc.totalDeductions,
          calc.net,
          m.status,
        ];
      })
    );
    downloadUtf8Csv(`hr-staff-payroll-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    toast.success(language === 'ar' ? `تم تصدير كشف الموظفين والرواتب (${scopedStaff.length}).` : `Exported HR directory & payroll (${scopedStaff.length} staff) to CSV.`);
  };

  const handleExportPdf = () => {
    const filename = exportStructuredTablePdf({
      filename: `hr-staff-payroll-${new Date().toISOString().slice(0, 10)}.pdf`,
      language,
      orientation: language === 'ar' ? 'portrait' : 'landscape',
      titleAr: 'كشف الموارد البشرية ومسيرات الرواتب',
      titleEn: 'Manara School ERP — Staff Directory & Payroll Summary',
      subtitleAr: `إجمالي الموظفين: ${scopedStaff.length} · صافي الرواتب: ${formatCurrency(totalPayroll, organization.currency, language)}`,
      subtitleEn: `Headcount: ${scopedStaff.length} | Total Net Payroll: ${formatCurrency(totalPayroll, organization.currency, language)}`,
      columns: [
        { labelAr: 'الرقم', labelEn: 'No.', widthWeight: 12 },
        { labelAr: 'الموظف', labelEn: 'Employee', widthWeight: 26 },
        { labelAr: 'القسم', labelEn: 'Department', widthWeight: 20 },
        { labelAr: 'الأساسي', labelEn: 'Base', widthWeight: 14, align: 'end' },
        { labelAr: 'الصافي', labelEn: 'Net Pay', widthWeight: 16, align: 'end' },
        { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 12 },
      ],
      rows: scopedStaff.map((m) => {
        const calc = calculateNetSalary(m);
        return [
          m.employeeNo,
          language === 'ar' ? m.nameAr : m.nameEn,
          language === 'ar' ? m.departmentAr : m.departmentEn,
          formatCurrency(m.baseSalary, organization.currency, language),
          formatCurrency(calc.net, organization.currency, language),
          m.status,
        ];
      }),
    });
    toast.success(language === 'ar' ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.hr.title} subtitle={t.hr.subtitle}
        actions={
          <>
            <Button variant="outline" onClick={handleExportCsv} disabled={scopedStaff.length === 0}>
              <FileSpreadsheet className="h-4 w-4" />
              <span>CSV</span>
            </Button>
            <Button variant="outline" onClick={handleExportPdf} disabled={scopedStaff.length === 0}>
              <FileText className="h-4 w-4" />
              <span>PDF</span>
            </Button>
            <Button variant="outline" onClick={() => setLeaveOpen(true)}><Plus className="h-4 w-4" /><span>{language === 'ar' ? 'طلب إجازة' : 'Request Leave'}</span></Button>
            <Button variant="outline" onClick={openNewStaff}><Plus className="h-4 w-4" /><span>{language === 'ar' ? 'تعيين موظف' : 'Add Staff'}</span></Button>
            <Button
              onClick={() =>
                confirmOperation({
                  title: language === 'ar' ? 'تأكيد اعتماد مسير الرواتب' : 'Confirm Payroll Approval',
                  description: language === 'ar'
                    ? `اعتماد وصرف مسير الرواتب الشهري بإجمالي ${formatCurrency(totalPayroll, organization.currency, language)}؟`
                    : `Approve monthly payroll run totaling ${formatCurrency(totalPayroll, organization.currency, language)}?`,
                  confirmLabel: t.hr.runPayroll,
                  destructive: false,
                  onConfirm: async () => {
                    await approvePayrollRun();
                  },
                })
              }
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t.hr.runPayroll}</span>
            </Button>
          </>
        }
      />
      <Tabs defaultValue="staff">
        <TabsList className="no-print"><TabsTrigger value="staff">{t.hr.tabStaff}</TabsTrigger><TabsTrigger value="leaves">{t.hr.tabLeaves}</TabsTrigger><TabsTrigger value="payroll">{t.hr.tabPayroll}</TabsTrigger></TabsList>
        <TabsContent value="staff">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[740px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">#</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'القسم' : 'Department'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المسمى الوظيفي' : 'Role'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedStaff.map((m) => (
                <tr key={m.id}>
                  <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{m.employeeNo}</td>
                  <td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? m.nameAr : m.nameEn}</div><div dir="ltr" className="text-xs text-muted-foreground text-start">{m.email}</div></td>
                  <td className="px-4 py-3 text-muted-foreground">{language === 'ar' ? m.departmentAr : m.departmentEn}</td>
                  <td className="px-4 py-3">{language === 'ar' ? m.roleTitleAr : m.roleTitleEn}</td>
                  <td className="px-4 py-3"><StatusText tone={m.status === 'active' ? 'success' : 'warning'} label={m.status === 'active' ? (language === 'ar' ? 'على رأس العمل' : 'Active') : m.status === 'on_leave' ? (language === 'ar' ? 'في إجازة' : 'On Leave') : (language === 'ar' ? 'غير نشط' : 'Inactive')} /></td>
                  <td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-0.5"><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSlipMember(m)} aria-label={t.print}><Printer className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditStaff(m)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingStaff(m)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="leaves">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[700px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النوع' : 'Type'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الفترة' : 'Dates'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الأيام' : 'Days'}</th><th className="px-4 py-2.5 text-start font-medium">{t.status}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedLeaves.map((lv) => (
                <tr key={lv.id}>
                  <td className="px-4 py-3"><div className="font-medium">{language === 'ar' ? lv.staffNameAr : lv.staffNameEn}</div><div className="text-xs text-muted-foreground">{lv.reason}</div></td>
                  <td className="px-4 py-3 text-xs capitalize">{leaveTypeLabel(lv.type)}</td>
                  <td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{lv.startDate} → {lv.endDate}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatNumber(lv.days, language)}</td>
                  <td className="px-4 py-3"><StatusText tone={lv.status === 'approved' ? 'success' : lv.status === 'rejected' ? 'danger' : 'warning'} label={leaveStatusLabel(lv.status)} /></td>
                  <td className="px-4 py-3 text-end"><div className="inline-flex items-center gap-1">{lv.status === 'pending' ? (<><Button variant="outline" size="icon" className="h-7 w-7" onClick={() => confirmOperation({ title: language === 'ar' ? 'تأكيد اعتماد الإجازة' : 'Confirm Leave Approval', description: language === 'ar' ? `اعتماد طلب الإجازة للموظف "${lv.staffNameAr}"؟` : `Approve leave request for "${lv.staffNameEn}"?`, confirmLabel: t.approve, destructive: false, onConfirm: async () => { await updateLeaveStatus(lv.id, 'approved'); } })} aria-label={t.approve}><Check className="h-3.5 w-3.5 text-[var(--success)]" /></Button><Button variant="outline" size="icon" className="h-7 w-7" onClick={() => confirmOperation({ title: language === 'ar' ? 'تأكيد رفض الإجازة' : 'Confirm Leave Rejection', description: language === 'ar' ? `رفض طلب الإجازة للموظف "${lv.staffNameAr}"؟` : `Reject leave request for "${lv.staffNameEn}"?`, confirmLabel: t.reject, destructive: true, onConfirm: async () => { await updateLeaveStatus(lv.id, 'rejected'); } })} aria-label={t.reject}><X className="h-3.5 w-3.5 text-[var(--danger)]" /></Button></>) : null}<Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingLeave(lv)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="payroll" className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card px-5 py-4"><span className="text-sm text-muted-foreground">{language === 'ar' ? 'إجمالي صافي مسير الرواتب' : 'Total Monthly Net Payroll'}</span><span className="text-xl font-semibold tabular-nums">{formatCurrency(totalPayroll, organization.currency, language)}</span></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[740px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الموظف' : 'Employee'}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.baseSalary}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.allowances}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.deductions}</th><th className="px-4 py-2.5 text-end font-medium">{t.hr.netSalary}</th><th className="px-4 py-2.5 text-end font-medium">{t.print}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedStaff.map((m) => { const calc = calculateNetSalary(m); return (<tr key={m.id}><td className="px-4 py-3 font-medium">{language === 'ar' ? m.nameAr : m.nameEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatCurrency(m.baseSalary, organization.currency, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--success)]">{formatCurrency(m.allowances, organization.currency, language)}</td><td className="px-4 py-3 text-end tabular-nums text-[var(--danger)]">{formatCurrency(calc.totalDeductions, organization.currency, language)}</td><td className="px-4 py-3 text-end font-semibold tabular-nums">{formatCurrency(calc.net, organization.currency, language)}</td><td className="px-4 py-3 text-end"><Button variant="outline" size="sm" onClick={() => setSlipMember(m)}><Printer className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'قسيمة الراتب' : 'Payslip'}</span></Button></td></tr>); })}</tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Staff Add/Edit Dialog */}
      <Dialog open={staffOpen} onOpenChange={setStaffOpen}>
        <DialogContent title={editingStaff ? (language === 'ar' ? 'تعديل بيانات الموظف' : 'Edit Staff Member') : (language === 'ar' ? 'تعيين موظف جديد' : 'Onboard New Staff')}>
          <form onSubmit={(e) => void submitStaff(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={stfForm.nameAr} onChange={(e) => setStfForm({ ...stfForm, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={stfForm.nameEn} onChange={(e) => setStfForm({ ...stfForm, nameEn: e.target.value })} required /></div>
              <LovField value={stfForm.branchId} options={branchOptions} label={t.branch} placeholder={language === 'ar' ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={language === 'ar' ? 'ابحث عن فرع' : 'Search branches'} emptyMessage={language === 'ar' ? 'لا توجد فروع مطابقة' : 'No matching branches'} dir={language === 'ar' ? 'rtl' : 'ltr'} onValueChange={(option) => setStfForm((current) => ({ ...current, branchId: option?.id ?? current.branchId }))} />
              <div><Label>{t.status}</Label><NativeSelect value={stfForm.status} onChange={(e) => setStfForm({ ...stfForm, status: e.target.value as StaffMember['status'] })}><option value="active">{language === 'ar' ? 'على رأس العمل' : 'Active'}</option><option value="on_leave">{language === 'ar' ? 'في إجازة' : 'On Leave'}</option><option value="inactive">{language === 'ar' ? 'غير نشط' : 'Inactive'}</option></NativeSelect></div>
              <div><Label>{language === 'ar' ? 'القسم (AR)' : 'Department (AR)'}</Label><Input value={stfForm.departmentAr} onChange={(e) => setStfForm({ ...stfForm, departmentAr: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'القسم (EN)' : 'Department (EN)'}</Label><Input dir="ltr" value={stfForm.departmentEn} onChange={(e) => setStfForm({ ...stfForm, departmentEn: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'المسمى (AR)' : 'Title (AR)'}</Label><Input value={stfForm.roleTitleAr} onChange={(e) => setStfForm({ ...stfForm, roleTitleAr: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'المسمى (EN)' : 'Title (EN)'}</Label><Input dir="ltr" value={stfForm.roleTitleEn} onChange={(e) => setStfForm({ ...stfForm, roleTitleEn: e.target.value })} required /></div>
              <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={stfForm.email} onChange={(e) => setStfForm({ ...stfForm, email: e.target.value })} required /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={stfForm.phone} onChange={(e) => setStfForm({ ...stfForm, phone: e.target.value })} required /></div>
              <div><Label>{t.hr.baseSalary}</Label><Input dir="ltr" type="number" min={0} value={stfForm.baseSalary} onChange={(e) => setStfForm({ ...stfForm, baseSalary: e.target.value })} required /></div>
              <div><Label>{t.hr.allowances}</Label><Input dir="ltr" type="number" min={0} value={stfForm.allowances} onChange={(e) => setStfForm({ ...stfForm, allowances: e.target.value })} /></div>
              <div><Label>{t.hr.deductions}</Label><Input dir="ltr" type="number" min={0} value={stfForm.deductions} onChange={(e) => setStfForm({ ...stfForm, deductions: e.target.value })} /></div>
              <div><Label>{language === 'ar' ? 'أيام الغياب' : 'Absence Days'}</Label><Input dir="ltr" type="number" min={0} max={31} value={stfForm.absenceDays} onChange={(e) => setStfForm({ ...stfForm, absenceDays: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setStaffOpen(false)}>{t.cancel}</Button><Button type="submit">{editingStaff ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Leave Submission Dialog */}
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent title={language === 'ar' ? 'تقديم طلب إجازة جديد' : 'Submit Leave Request'}>
          <form onSubmit={(e) => void submitLeave(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2"><LovField value={leaveStaff.some((member) => member.id === lvForm.staffId) ? lvForm.staffId : (leaveStaff[0]?.id ?? null)} options={leaveStaffOptions} label={language === 'ar' ? 'الموظف' : 'Employee'} placeholder={language === 'ar' ? 'اختر الموظف' : 'Select employee'} searchPlaceholder={language === 'ar' ? 'ابحث بالاسم أو الرقم الوظيفي' : 'Search by name or employee number'} emptyMessage={language === 'ar' ? 'لا يوجد موظفون ضمن الفرع الحالي' : 'No employees in the current branch'} dir={language === 'ar' ? 'rtl' : 'ltr'} disabled={leaveStaff.length === 0} required onValueChange={(option) => setLvForm((current) => ({ ...current, staffId: option?.id ?? '' }))} /></div>
              <div><Label>{language === 'ar' ? 'نوع الإجازة' : 'Leave Type'}</Label><NativeSelect value={lvForm.type} onChange={(e) => setLvForm({ ...lvForm, type: e.target.value as LeaveRequest['type'] })}><option value="annual">{leaveTypeLabel('annual')}</option><option value="sick">{leaveTypeLabel('sick')}</option><option value="emergency">{leaveTypeLabel('emergency')}</option><option value="academic">{leaveTypeLabel('academic')}</option></NativeSelect></div>
              <div><Label>{language === 'ar' ? 'عدد الأيام' : 'Days'}</Label><Input dir="ltr" type="number" min={1} max={365} value={lvForm.days} onChange={(e) => setLvForm({ ...lvForm, days: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'من تاريخ' : 'Start Date'}</Label><Input dir="ltr" type="date" value={lvForm.startDate} onChange={(e) => setLvForm({ ...lvForm, startDate: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'إلى تاريخ' : 'End Date'}</Label><Input dir="ltr" type="date" value={lvForm.endDate} onChange={(e) => setLvForm({ ...lvForm, endDate: e.target.value })} required /></div>
              <div className="sm:col-span-2"><Label>{language === 'ar' ? 'السبب / الملاحظات' : 'Reason / Notes'}</Label><Textarea value={lvForm.reason} onChange={(e) => setLvForm({ ...lvForm, reason: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setLeaveOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Bilingual Payslip */}
      <Dialog open={Boolean(slipMember)} onOpenChange={(o) => !o && setSlipMember(null)}>
        <DialogContent title={language === 'ar' ? 'قسيمة الراتب الشهرية' : 'Monthly Employee Payroll Slip'} className="max-w-xl">
          {slipMember ? (() => {
            const calc = calculateNetSalary(slipMember);
            return (
              <div className="space-y-4 print-area">
                <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-10 w-10 rounded-md object-cover border border-border" />
                    <div>
                      <div className="font-semibold text-sm">{organization.nameAr} / {organization.nameEn}</div>
                      <div className="text-xs text-muted-foreground">{language === 'ar' ? 'قسيمة راتب · Payslip' : 'Payroll Slip · قسيمة راتب'}</div>
                    </div>
                  </div>
                  <div dir="ltr" className="text-xs font-mono text-muted-foreground">{slipMember.employeeNo}</div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'الموظف' : 'Employee'}</div><div className="font-semibold">{slipMember.nameAr} / {slipMember.nameEn}</div></div>
                  <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'المسمى / القسم' : 'Role / Dept'}</div><div>{language === 'ar' ? `${slipMember.roleTitleAr} · ${slipMember.departmentAr}` : `${slipMember.roleTitleEn} · ${slipMember.departmentEn}`}</div></div>
                </div>
                <table className="w-full text-sm border border-border rounded-md overflow-hidden">
                  <tbody className="divide-y divide-border">
                    <tr><td className="px-4 py-2">{t.hr.baseSalary}</td><td className="px-4 py-2 text-end tabular-nums">{formatCurrency(slipMember.baseSalary, organization.currency, language)}</td></tr>
                    <tr><td className="px-4 py-2">{t.hr.allowances}</td><td className="px-4 py-2 text-end tabular-nums text-[var(--success)]">+{formatCurrency(slipMember.allowances, organization.currency, language)}</td></tr>
                    <tr><td className="px-4 py-2">{t.hr.deductions}</td><td className="px-4 py-2 text-end tabular-nums text-[var(--danger)]">-{formatCurrency(slipMember.deductions, organization.currency, language)}</td></tr>
                    <tr><td className="px-4 py-2">{language === 'ar' ? `خصم الغياب (${formatNumber(slipMember.absenceDays, language)} يوم)` : `Absence Penalty (${slipMember.absenceDays}d)`}</td><td className="px-4 py-2 text-end tabular-nums text-[var(--danger)]">-{formatCurrency(calc.absencePenalty, organization.currency, language)}</td></tr>
                    <tr className="bg-muted/40 font-semibold"><td className="px-4 py-2.5">{t.hr.netSalary}</td><td className="px-4 py-2.5 text-end tabular-nums text-primary">{formatCurrency(calc.net, organization.currency, language)}</td></tr>
                  </tbody>
                </table>
                <div className="flex justify-end gap-2 no-print pt-2">
                  <Button variant="outline" onClick={() => setSlipMember(null)}>{t.close}</Button>
                  <Button onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.print}</span></Button>
                </div>
              </div>
            );
          })() : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deletingStaff)} onOpenChange={(o) => !o && setDeletingStaff(null)} title={language === 'ar' ? 'حذف ملف الموظف' : 'Delete Staff Member'} description={deletingStaff ? (language === 'ar' ? deletingStaff.nameAr : deletingStaff.nameEn) : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingStaff && deleteStaffMember(deletingStaff.id)} />
      <ConfirmDialog open={Boolean(deletingLeave)} onOpenChange={(o) => !o && setDeletingLeave(null)} title={language === 'ar' ? 'حذف طلب الإجازة' : 'Delete Leave Request'} description={deletingLeave ? (language === 'ar' ? deletingLeave.staffNameAr : deletingLeave.staffNameEn) : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingLeave && deleteLeaveRequest(deletingLeave.id)} />
    </div>
  );
}
