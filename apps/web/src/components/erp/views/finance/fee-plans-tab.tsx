'use client';

import * as React from 'react';
import { Layers, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Switch,
} from '@/components/ui/primitives';
import { filterByBranch, formatCurrency, formatNumber } from '@/lib/erp/domain';
import type { FeePlan, Invoice } from '@/lib/erp/types';
import { useErp } from '../../store';
import { useOperationConfirm } from '../../operation-confirm-context';

export function FeePlansTab() {
  const {
    language,
    t,
    organization,
    branches,
    feePlans,
    selectedBranchId,
    addFeePlan,
    updateFeePlan,
    deleteFeePlan,
    batchGenerateTermInvoices,
  } = useErp();

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeePlan | null>(null);
  const [deleting, setDeleting] = React.useState<FeePlan | null>(null);
  const [form, setForm] = React.useState({
    code: '',
    branchId: 'br-riyadh',
    gradeLevel: 'Grade 10',
    category: 'tuition' as Invoice['category'],
    nameEn: '',
    nameAr: '',
    annualAmount: '28000',
    installmentsCount: '2',
    term: 'Term 2',
    siblingDiscountPercent: '10',
    autoGenerateOnEnroll: true,
    active: true,
  });

  const scopedPlans = React.useMemo(() => filterByBranch(feePlans, selectedBranchId), [feePlans, selectedBranchId]);

  const branchName = (branchId: string) => {
    if (branchId === 'all') return t.allBranches;
    const b = branches.find((item) => item.id === branchId);
    return b ? (isAr ? b.nameAr : b.nameEn) : branchId;
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: `FP-${feePlans.length + 101}`,
      branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId,
      gradeLevel: 'Grade 10',
      category: 'tuition',
      nameEn: '',
      nameAr: '',
      annualAmount: '26000',
      installmentsCount: '2',
      term: 'Term 2',
      siblingDiscountPercent: '10',
      autoGenerateOnEnroll: true,
      active: true,
    });
    setDialogOpen(true);
  };

  const openEdit = (plan: FeePlan) => {
    setEditing(plan);
    setForm({
      code: plan.code,
      branchId: plan.branchId,
      gradeLevel: plan.gradeLevel,
      category: plan.category,
      nameEn: plan.nameEn,
      nameAr: plan.nameAr,
      annualAmount: String(plan.annualAmount),
      installmentsCount: String(plan.installmentsCount),
      term: plan.term,
      siblingDiscountPercent: String(plan.siblingDiscountPercent),
      autoGenerateOnEnroll: plan.autoGenerateOnEnroll,
      active: plan.active,
    });
    setDialogOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const annualAmount = Number(form.annualAmount);
    const installmentsCount = Math.max(1, Math.min(12, Number(form.installmentsCount) || 1));
    const siblingDiscountPercent = Math.max(0, Math.min(50, Number(form.siblingDiscountPercent) || 0));
    if (!form.code.trim() || !form.nameEn.trim() || !form.nameAr.trim() || !Number.isFinite(annualAmount) || annualAmount <= 0) return;

    const payload: Omit<FeePlan, 'id'> = {
      code: form.code.trim().toUpperCase(),
      branchId: form.branchId,
      gradeLevel: form.gradeLevel.trim() || 'All Grades',
      category: form.category,
      nameEn: form.nameEn.trim(),
      nameAr: form.nameAr.trim(),
      annualAmount,
      installmentsCount,
      term: form.term.trim() || 'Term 2',
      autoGenerateOnEnroll: form.autoGenerateOnEnroll,
      siblingDiscountPercent,
      active: form.active,
    };

    confirmOperation({
      title: editing
        ? (isAr ? 'تأكيد تعديل خطة الرسوم' : 'Confirm Fee Plan Update')
        : (isAr ? 'تأكيد إنشاء خطة رسوم' : 'Confirm New Fee Plan'),
      description: isAr
        ? `${editing ? 'حفظ تعديلات' : 'إنشاء'} خطة الرسوم "${payload.nameAr}" (${payload.code})؟`
        : `${editing ? 'Save changes to' : 'Create'} fee plan "${payload.nameEn}" (${payload.code})?`,
      confirmLabel: editing ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editing) await updateFeePlan(editing.id, payload);
        else await addFeePlan(payload);
        setDialogOpen(false);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 py-4">
        <div className="flex items-start gap-3">
          <Layers className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-foreground">
              {isAr ? 'هياكل الرسوم وجدولة الأقساط التلقائية' : 'Branch & Grade Fee Plans & Installment Schedules'}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isAr
                ? 'تُطبق الخطط المفعّلة تلقائياً عند قيد المتقدمين أو تسجيل الطلاب الجدد مع احتساب خصم الإخوة وجدول الأقساط.'
                : 'Active auto-billing plans generate term invoices, installment schedules, and sibling discounts automatically when enrolling students.'}
            </p>
          </div>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          <span>{isAr ? 'خطة رسوم جديدة' : 'New Fee Plan'}</span>
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الرمز' : 'Code'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'خطة الرسوم' : 'Plan Name'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{t.branch}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الصف المستهدف' : 'Target Grade'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t.amount}</th>
                <th className="px-4 py-2.5 text-center font-medium">{isAr ? 'الأقساط' : 'Installments'}</th>
                <th className="px-4 py-2.5 text-center font-medium">{isAr ? 'خصم الإخوة' : 'Sibling %'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التوليد التلقائي' : 'Auto-Enroll'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scopedPlans.map((plan) => (
                <tr key={plan.id} className="hover:bg-muted/25 transition-colors">
                  <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start whitespace-nowrap">{plan.code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-foreground">{isAr ? plan.nameAr : plan.nameEn}</div>
                    <div className="text-xs text-muted-foreground">
                      {t.finance.categories[plan.category]} · {plan.term}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">{branchName(plan.branchId)}</td>
                  <td dir="ltr" className="px-4 py-3 text-xs font-medium text-start whitespace-nowrap">{plan.gradeLevel}</td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums whitespace-nowrap">
                    {formatCurrency(plan.annualAmount, organization.currency, language)}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-xs">
                    {formatNumber(plan.installmentsCount, language)}
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-xs">
                    {plan.siblingDiscountPercent > 0 ? `${plan.siblingDiscountPercent}%` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <StatusText
                      tone={!plan.active ? 'neutral' : plan.autoGenerateOnEnroll ? 'success' : 'primary'}
                      label={
                        !plan.active
                          ? (isAr ? 'متوقفة' : 'Inactive')
                          : plan.autoGenerateOnEnroll
                            ? (isAr ? 'تلقائي عند القيد' : 'Auto on Enroll')
                            : (isAr ? 'يدوي' : 'Manual')
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!plan.active}
                        onClick={() =>
                          confirmOperation({
                            title: isAr ? 'تأكيد فوترة الدفعة' : 'Confirm Cohort Billing',
                            description: isAr
                              ? `إصدار الفواتير المستحقة تلقائياً لجميع الطلاب المؤهلين ضمن خطة "${plan.nameAr}"؟`
                              : `Generate missing term invoices for all eligible students on plan "${plan.nameEn}"?`,
                            confirmLabel: isAr ? 'فوترة الدفعة' : 'Bill Cohort',
                            destructive: false,
                            onConfirm: async () => {
                              await batchGenerateTermInvoices(plan.id);
                            },
                          })
                        }
                        title={isAr ? 'إصدار الفواتير للطلاب المؤهلين' : 'Generate missing invoices for eligible students'}
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{isAr ? 'فوترة الدفعة' : 'Bill Cohort'}</span>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(plan)} aria-label={t.edit}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(plan)} aria-label={t.delete}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent title={editing ? (isAr ? 'تعديل خطة الرسوم' : 'Edit Fee Plan') : (isAr ? 'إنشاء خطة رسوم جديدة' : 'Create Fee Plan')}>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{isAr ? 'رمز الخطة' : 'Plan Code'}</Label>
                <Input dir="ltr" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
              </div>
              <div>
                <Label>{t.branch}</Label>
                <NativeSelect value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
                  <option value="all">{t.allBranches}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label>{isAr ? 'الصف الدراسي' : 'Target Grade'}</Label>
                <Input dir="ltr" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} placeholder="Grade 10 or All Grades" required />
              </div>
              <div>
                <Label>{isAr ? 'الفئة' : 'Fee Category'}</Label>
                <NativeSelect value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Invoice['category'] })}>
                  <option value="tuition">{t.finance.categories.tuition}</option>
                  <option value="transport">{t.finance.categories.transport}</option>
                  <option value="books">{t.finance.categories.books}</option>
                  <option value="activity">{t.finance.categories.activity}</option>
                  <option value="registration">{t.finance.categories.registration}</option>
                </NativeSelect>
              </div>
              <div className="sm:col-span-2">
                <Label>{isAr ? 'اسم الخطة بالعربية' : 'Plan Name (Arabic)'}</Label>
                <Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required />
              </div>
              <div className="sm:col-span-2">
                <Label>{isAr ? 'اسم الخطة بالإنجليزية' : 'Plan Name (English)'}</Label>
                <Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required />
              </div>
              <div>
                <Label>{t.amount} ({organization.currency})</Label>
                <Input dir="ltr" type="number" min={1} value={form.annualAmount} onChange={(e) => setForm({ ...form, annualAmount: e.target.value })} required />
              </div>
              <div>
                <Label>{isAr ? 'عدد الأقساط (1–12)' : 'Installments (1–12)'}</Label>
                <Input dir="ltr" type="number" min={1} max={12} value={form.installmentsCount} onChange={(e) => setForm({ ...form, installmentsCount: e.target.value })} required />
              </div>
              <div>
                <Label>{isAr ? 'نسبة خصم الإخوة (%)' : 'Sibling Discount (%)'}</Label>
                <Input dir="ltr" type="number" min={0} max={50} value={form.siblingDiscountPercent} onChange={(e) => setForm({ ...form, siblingDiscountPercent: e.target.value })} />
              </div>
              <div>
                <Label>{isAr ? 'الفصل الدراسي' : 'Academic Term'}</Label>
                <Input dir="ltr" value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} required />
              </div>
              <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <span className="text-xs font-medium">{isAr ? 'توليد الفاتورة تلقائياً عند القيد' : 'Auto-generate on Enrollment'}</span>
                <Switch checked={form.autoGenerateOnEnroll} onCheckedChange={(checked) => setForm({ ...form, autoGenerateOnEnroll: checked })} />
              </div>
              <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <span className="text-xs font-medium">{isAr ? 'خطة فعالة' : 'Active Plan'}</span>
                <Switch checked={form.active} onCheckedChange={(checked) => setForm({ ...form, active: checked })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{editing ? t.save : t.create}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={isAr ? 'حذف خطة الرسوم' : 'Delete Fee Plan'}
        description={deleting ? `${deleting.code} — ${isAr ? deleting.nameAr : deleting.nameEn}` : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deleting && deleteFeePlan(deleting.id)}
      />
    </div>
  );
}
