'use client';

import * as React from 'react';
import { Banknote, Eye, Pencil, Plus, Printer, Receipt, Trash2 } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import {
  DynamicPage,
  FacetGrid,
  MessageStrip,
  ObjectNumber,
  ObjectStatus,
  ObjectPageRelatedRecords,
  type RelatedRecordItem,
} from '@manara/ui';
import { TaxDiscountClosingTab, VouchersAndGlTab } from '@/modules/smart-school/finance-smart-tabs';
import {
  calculateInvoiceBalance,
  calculateInvoiceNetAmount,
  computeTrialBalance,
  filterByBranch,
  formatCurrency,
  validateDoubleEntryBalance,
} from '@/lib/erp/domain';
import type { Invoice, PaymentReceipt } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { FeePlansTab } from './finance/fee-plans-tab';
import { AccountingReportsTab } from './finance/accounting-reports-tab';

const PAYMENT_METHOD_LABELS: Record<PaymentReceipt['method'], { ar: string; en: string }> = {
  mada: { ar: 'مدى (Mada)', en: 'Mada' },
  bank_transfer: { ar: 'تحويل بنكي / سداد', en: 'Bank Transfer / SADAD' },
  card: { ar: 'بطاقة ائتمانية', en: 'Card POS' },
  cash: { ar: 'نقدي (الخزينة)', en: 'Cash' },
};

export function FinanceView() {
  const {
    language,
    t,
    openStudent360,
    organization,
    branches,
    students,
    feePlans,
    invoices,
    paymentReceipts,
    accounts,
    journal,
    selectedBranchId,
    financeTab,
    setFinanceTab,
    addInvoice,
    updateInvoice,
    deleteInvoice,
    recordInvoicePayment,
    addManualJournalEntry,
  } = useErp();

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const [newInvOpen, setNewInvOpen] = React.useState(false);
  const [editingInv, setEditingInv] = React.useState<Invoice | null>(null);
  const [deletingInv, setDeletingInv] = React.useState<Invoice | null>(null);
  const [detailInvId, setDetailInvId] = React.useState<string | null>(null);
  const [printInv, setPrintInv] = React.useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = React.useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [payMethod, setPayMethod] = React.useState<PaymentReceipt['method']>('mada');
  const [payRef, setPayRef] = React.useState('');

  const [invForm, setInvForm] = React.useState({
    studentId: students[0]?.id || 'stu-001',
    category: 'tuition' as Invoice['category'],
    amount: '25000',
    discount: '0',
    dueDate: '2027-01-31',
    installmentsCount: '2',
  });

  const [journalOpen, setJournalOpen] = React.useState(false);
  const [jeForm, setJeForm] = React.useState({
    branchId: branches[0]?.id || 'br-riyadh',
    reference: 'VCH-2026-01',
    descriptionAr: '',
    descriptionEn: '',
    debitAccount: '5040 Facilities & Utilities',
    creditAccount: '1010 Bank',
    amount: '4500',
    entryDate: new Date().toISOString().slice(0, 10),
  });

  const scopedInvoices = React.useMemo(() => filterByBranch(invoices, selectedBranchId), [invoices, selectedBranchId]);
  const scopedJournal = React.useMemo(() => filterByBranch(journal, selectedBranchId), [journal, selectedBranchId]);
  const ledgerCheck = React.useMemo(() => validateDoubleEntryBalance(scopedJournal), [scopedJournal]);
  const liveTrialBalance = React.useMemo(() => computeTrialBalance(accounts, journal, selectedBranchId), [accounts, journal, selectedBranchId]);
  const financeTotals = React.useMemo(() => {
    const billed = scopedInvoices.reduce((sum, inv) => sum + calculateInvoiceNetAmount(inv), 0);
    const collected = scopedInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
    const outstanding = scopedInvoices.reduce((sum, inv) => sum + calculateInvoiceBalance(inv), 0);
    const collectionRate = billed > 0 ? Math.round((collected / billed) * 100) : 100;
    return { billed, collected, outstanding, collectionRate };
  }, [scopedInvoices]);

  const detailInv = React.useMemo(
    () => (detailInvId ? invoices.find((i) => i.id === detailInvId) ?? null : null),
    [detailInvId, invoices]
  );
  const detailReceipts = React.useMemo(
    () => (detailInv ? paymentReceipts.filter((r) => r.invoiceId === detailInv.id) : []),
    [detailInv, paymentReceipts]
  );

  const detailRelatedRecords = React.useMemo<RelatedRecordItem[]>(() => {
    if (!detailInv) return [];
    const student = students.find((item) => item.id === detailInv.studentId);
    const branch = branches.find((item) => item.id === detailInv.branchId);
    const feePlan = detailInv.feePlanId
      ? feePlans.find((item) => item.id === detailInv.feePlanId)
      : undefined;
    return [
      ...(student ? [{
        id: `student:${student.id}`,
        title: language === 'ar' ? student.nameAr : student.nameEn,
        subtitle: language === 'ar' ? 'ملف الطالب' : 'Student record',
        reference: student.studentNo,
        status: { label: language === 'ar' ? 'طالب' : 'Student', tone: 'info' as const },
      }] : []),
      ...(branch ? [{
        id: `branch:${branch.id}`,
        title: language === 'ar' ? branch.nameAr : branch.nameEn,
        subtitle: language === 'ar' ? 'الفرع المصدر للفاتورة' : 'Issuing branch',
        status: { label: language === 'ar' ? 'فرع' : 'Branch', tone: 'neutral' as const },
      }] : []),
      ...(feePlan ? [{
        id: `fee-plan:${feePlan.id}`,
        title: language === 'ar' ? feePlan.nameAr : feePlan.nameEn,
        subtitle: language === 'ar' ? 'خطة الرسوم المرتبطة' : 'Linked fee plan',
        reference: feePlan.code,
        status: { label: language === 'ar' ? 'خطة رسوم' : 'Fee plan', tone: 'neutral' as const },
      }] : []),
      ...detailReceipts.map((receipt) => ({
        id: `receipt:${receipt.id}`,
        title: receipt.receiptNo,
        subtitle: language === 'ar' ? 'سند قبض' : 'Payment receipt',
        reference: receipt.paidAt,
        status: { label: language === 'ar' ? 'مسدد' : 'Received', tone: 'success' as const },
        metadata: [{
          label: language === 'ar' ? 'المبلغ' : 'Amount',
          value: formatCurrency(receipt.amount, organization.currency, language),
          dir: 'ltr' as const,
        }],
      })),
    ];
  }, [branches, detailInv, detailReceipts, feePlans, language, organization.currency, students]);

  const openNewInv = () => {
    setEditingInv(null);
    setInvForm({
      studentId: students[0]?.id || 'stu-001',
      category: 'tuition',
      amount: '25000',
      discount: '0',
      dueDate: '2027-01-31',
      installmentsCount: '2',
    });
    setNewInvOpen(true);
  };

  const openEditInv = (inv: Invoice) => {
    setEditingInv(inv);
    setInvForm({
      studentId: inv.studentId,
      category: inv.category,
      amount: String(inv.amount),
      discount: String(inv.discount),
      dueDate: inv.dueDate,
      installmentsCount: String(inv.installments?.length || 1),
    });
    setNewInvOpen(true);
  };

  const openPayDialog = React.useCallback((inv: Invoice, suggestedAmt: number) => {
    setPayInvoice(inv);
    setPayAmount(String(suggestedAmt));
    setPayMethod('mada');
    setPayRef('');
  }, []);

  const columns: DataColumn<Invoice>[] = React.useMemo(() => [
    {
      id: 'invoiceNo',
      header: t.finance.invoiceNo,
      accessor: (r) => r.invoiceNo,
      sortable: true,
      cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.invoiceNo}</span>,
    },
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => (isAr ? r.studentNameAr : r.studentNameEn),
      sortable: true,
      cell: (r) => {
        const instList = r.installments ?? [];
        const paidInst = instList.filter((i) => i.status === 'paid').length;
        return (
          <div>
            <div className="font-medium text-foreground">{isAr ? r.studentNameAr : r.studentNameEn}</div>
            <div className="text-xs text-muted-foreground">
              {t.finance.categories[r.category]}
              {instList.length > 1
                ? ` · ${isAr ? `الأقساط ${paidInst}/${instList.length}` : `${paidInst}/${instList.length} installments`}`
                : ''}
              {r.discountReason ? ` · ${r.discountReason}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      id: 'net',
      header: t.total,
      accessor: (r) => calculateInvoiceNetAmount(r),
      sortable: true,
      align: 'end',
      cell: (r) => <span className="tabular-nums">{formatCurrency(calculateInvoiceNetAmount(r), organization.currency, language)}</span>,
    },
    {
      id: 'paid',
      header: t.finance.paid,
      accessor: (r) => r.paidAmount,
      sortable: true,
      align: 'end',
      cell: (r) => <span className="tabular-nums text-[var(--success)]">{formatCurrency(r.paidAmount, organization.currency, language)}</span>,
    },
    {
      id: 'balance',
      header: t.finance.balance,
      accessor: (r) => calculateInvoiceBalance(r),
      sortable: true,
      align: 'end',
      cell: (r) => {
        const bal = calculateInvoiceBalance(r);
        return (
          <span className={bal > 0 ? 'font-medium tabular-nums text-[var(--warning)]' : 'tabular-nums text-muted-foreground'}>
            {formatCurrency(bal, organization.currency, language)}
          </span>
        );
      },
    },
    {
      id: 'dueDate',
      header: t.finance.dueDate,
      accessor: (r) => r.dueDate,
      sortable: true,
      cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.dueDate}</span>,
    },
    {
      id: 'status',
      header: t.status,
      accessor: (r) => r.status,
      cell: (r) => (
        <ObjectStatus
          inverted
          tone={r.status === 'paid' ? 'success' : r.status === 'overdue' ? 'danger' : 'warning'}
          label={t.finance.statuses[r.status]}
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => {
        const bal = calculateInvoiceBalance(r);
        return (
          <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
            {bal > 0 ? (
              <Button variant="outline" size="sm" onClick={() => openPayDialog(r, bal)}>
                <Banknote className="h-3.5 w-3.5" />
                <span>{t.finance.recordPayment}</span>
              </Button>
            ) : null}
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDetailInvId(r.id)} aria-label={isAr ? 'الأقساط والإيصالات' : 'Installments & Receipts'}>
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPrintInv(r)} aria-label={t.print}>
              <Printer className="h-3.5 w-3.5" />
            </Button>
            {r.status !== 'paid' ? (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditInv(r)} aria-label={t.edit}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingInv(r)} aria-label={t.delete}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      },
    },
  ], [isAr, language, openPayDialog, organization.currency, t]);

  const handleSaveInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(invForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const discount = Math.max(0, Number(invForm.discount) || 0);
    const installmentsCount = Math.max(1, Math.min(12, Number(invForm.installmentsCount) || 1));
    confirmOperation({
      title: editingInv
        ? (isAr ? 'تأكيد تعديل الفاتورة' : 'Confirm Invoice Update')
        : (isAr ? 'تأكيد إصدار فاتورة جديدة' : 'Confirm New Invoice'),
      description: editingInv
        ? (isAr ? `حفظ التعديلات على الفاتورة ${editingInv.invoiceNo}؟` : `Save changes to invoice ${editingInv.invoiceNo}?`)
        : (isAr ? `إصدار فاتورة بمبلغ ${formatCurrency(amount - discount, organization.currency, language)}؟` : `Issue invoice for ${formatCurrency(amount - discount, organization.currency, language)}?`),
      confirmLabel: editingInv ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingInv) {
          await updateInvoice(editingInv.id, { category: invForm.category, amount, discount, dueDate: invForm.dueDate });
        } else {
          await addInvoice({
            studentId: invForm.studentId,
            category: invForm.category,
            amount,
            discount,
            dueDate: invForm.dueDate,
            installmentsCount,
          });
        }
        setNewInvOpen(false);
      },
    });
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const targetInv = payInvoice;
    confirmOperation({
      title: isAr ? 'تأكيد تسجيل دفعة مالية' : 'Confirm Payment Recording',
      description: isAr
        ? `تسجيل سداد بقيمة ${formatCurrency(amt, organization.currency, language)} للفاتورة ${targetInv.invoiceNo}؟`
        : `Record payment of ${formatCurrency(amt, organization.currency, language)} for invoice ${targetInv.invoiceNo}?`,
      confirmLabel: t.finance.recordPayment,
      destructive: false,
      onConfirm: async () => {
        await recordInvoicePayment(targetInv.id, amt, { method: payMethod, reference: payRef });
        setPayInvoice(null);
        setPayAmount('');
        setPayRef('');
      },
    });
  };

  const handlePostJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(jeForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    confirmOperation({
      title: isAr ? 'تأكيد ترحيل قيد يومية' : 'Confirm Journal Posting',
      description: isAr
        ? `ترحيل القيد ${jeForm.reference} بمبلغ ${formatCurrency(amount, organization.currency, language)} إلى دفتر الأستاذ؟`
        : `Post journal entry ${jeForm.reference} for ${formatCurrency(amount, organization.currency, language)} to the ledger?`,
      confirmLabel: isAr ? 'ترحيل القيد' : 'Post Entry',
      destructive: false,
      onConfirm: async () => {
        const ok = await addManualJournalEntry({ ...jeForm, amount });
        if (ok) {
          setJeForm((prev) => ({ ...prev, descriptionAr: '', descriptionEn: '' }));
          setJournalOpen(false);
        }
      },
    });
  };

  const accountOptions = accounts.map((a) => `${a.code} ${a.nameEn}`);

  return (
    <DynamicPage
      language={language}
      breadcrumbs={[{ label: t.navGroups.operations }, { label: t.finance.title }]}
      title={t.finance.title}
      subtitle={t.finance.subtitle}
      status={
        <ObjectStatus
          inverted
          tone={ledgerCheck.isBalanced ? 'success' : 'danger'}
          label={t.finance.balanced}
        />
      }
      actions={
        <>
          <Button variant="outline" onClick={() => setJournalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{isAr ? 'قيد يومية / سند صرف' : 'Journal / Expense'}</span>
          </Button>
          <Button onClick={openNewInv}>
            <Plus className="h-4 w-4" />
            <span>{t.finance.newInvoice}</span>
          </Button>
        </>
      }
      headerContent={
        <FacetGrid
          variant="inline"
          columns={4}
          items={[
            {
              key: 'billed',
              label: isAr ? 'إجمالي الفواتير الصافية' : 'Total Net Billed',
              value: <ObjectNumber value={formatCurrency(financeTotals.billed, organization.currency, language)} size="lg" />,
              hint: `${scopedInvoices.length} ${isAr ? 'فاتورة' : 'invoices'}`,
            },
            {
              key: 'collected',
              label: t.finance.paid,
              value: <ObjectNumber value={formatCurrency(financeTotals.collected, organization.currency, language)} size="lg" tone="success" />,
            },
            {
              key: 'outstanding',
              label: t.finance.balance,
              value: (
                <ObjectNumber
                  value={formatCurrency(financeTotals.outstanding, organization.currency, language)}
                  size="lg"
                  tone={financeTotals.outstanding > 0 ? 'warning' : 'success'}
                />
              ),
            },
            {
              key: 'rate',
              label: isAr ? 'نسبة التحصيل' : 'Collection Rate',
              value: <ObjectNumber value={`${financeTotals.collectionRate}%`} size="lg" tone="primary" />,
            },
          ]}
        />
      }
    >

      <Tabs value={financeTab} onValueChange={(val) => setFinanceTab(val as typeof financeTab)}>
        <TabsList className="no-print">
          <TabsTrigger value="invoices">{t.finance.tabInvoices}</TabsTrigger>
          <TabsTrigger value="feePlans">{t.finance.tabFeePlans}</TabsTrigger>
          <TabsTrigger value="reports">{t.finance.tabReports}</TabsTrigger>
          <TabsTrigger value="journal">{t.finance.tabJournal}</TabsTrigger>
          <TabsTrigger value="accounts">{t.finance.tabAccounts}</TabsTrigger>
          <TabsTrigger value="vouchers">{isAr ? 'السندات والعملات' : 'Vouchers & GL'}</TabsTrigger>
          <TabsTrigger value="taxClosing">{isAr ? 'الضرائب والإقفال' : 'Tax & Closing'}</TabsTrigger>
        </TabsList>

        <TabsContent value="invoices">
          <DataTable
            data={scopedInvoices}
            columns={columns}
            searchPlaceholder={t.students.search}
            searchAccessor={(r) => `${r.invoiceNo} ${r.studentNameAr} ${r.studentNameEn}`}
            onRowClick={(r) => setDetailInvId(r.id)}
            exportFilename="manara-invoices"
          />
        </TabsContent>

        <TabsContent value="feePlans">
          <FeePlansTab />
        </TabsContent>

        <TabsContent value="reports">
          <AccountingReportsTab onPayInvoice={openPayDialog} />
        </TabsContent>

        <TabsContent value="journal" className="space-y-4">
          <MessageStrip
            tone={ledgerCheck.isBalanced ? 'success' : 'danger'}
            title={t.finance.balanced}
            action={
              <div className="flex items-center gap-4 text-xs">
                <span>
                  {t.finance.debit}:{' '}
                  <ObjectNumber value={formatCurrency(ledgerCheck.totalDebit, organization.currency, language)} size="sm" />
                </span>
                <span>
                  {t.finance.credit}:{' '}
                  <ObjectNumber value={formatCurrency(ledgerCheck.totalCredit, organization.currency, language)} size="sm" />
                </span>
              </div>
            }
          >
            {isAr ? 'التحقق التلقائي من توازن القيود المزدوجة في دفتر الأستاذ.' : 'Automated double-entry ledger integrity verification.'}
          </MessageStrip>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[720px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">#</th>
                  <th className="px-4 py-2.5 text-start font-medium">{t.date}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'البيان' : 'Description'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{t.finance.debit}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{t.finance.credit}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {scopedJournal.map((entry) => (
                  <tr key={entry.id}>
                    <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{entry.entryNo}</td>
                    <td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{entry.entryDate}</td>
                    <td className="px-4 py-3">{isAr ? entry.descriptionAr : entry.descriptionEn}</td>
                    <td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{entry.debitAccount}</td>
                    <td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{entry.creditAccount}</td>
                    <td className="px-4 py-3 text-end font-medium tabular-nums">{formatCurrency(entry.amount, organization.currency, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="accounts">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'رقم الحساب' : 'Code'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'اسم الحساب' : 'Account Name'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{t.finance.balance}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {liveTrialBalance.rows.map((acc) => {
                  const netBal = acc.closingDebit > 0 ? acc.closingDebit : acc.closingCredit;
                  return (
                    <tr key={acc.code}>
                      <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{acc.code}</td>
                      <td className="px-4 py-3 font-medium">{isAr ? acc.nameAr : acc.nameEn}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground uppercase">{acc.type}</td>
                      <td className="px-4 py-3 text-end font-medium tabular-nums">{formatCurrency(netBal, organization.currency, language)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="vouchers">
          <VouchersAndGlTab />
        </TabsContent>

        <TabsContent value="taxClosing">
          <TaxDiscountClosingTab />
        </TabsContent>
      </Tabs>

      {/* Invoice Installments & Payment Receipts Detail Dialog */}
      <Dialog open={Boolean(detailInv)} onOpenChange={(o) => !o && setDetailInvId(null)}>
        <DialogContent
          title={detailInv ? `${detailInv.invoiceNo} — ${isAr ? detailInv.studentNameAr : detailInv.studentNameEn}` : ''}
          description={detailInv ? `${t.finance.categories[detailInv.category]} · ${detailInv.term}` : ''}
          className="max-w-2xl"
        >
          {detailInv ? (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">{t.total}</div>
                  <div className="text-base font-semibold tabular-nums mt-0.5">{formatCurrency(calculateInvoiceNetAmount(detailInv), organization.currency, language)}</div>
                </div>
                <div className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">{t.finance.paid}</div>
                  <div className="text-base font-semibold tabular-nums text-[var(--success)] mt-0.5">{formatCurrency(detailInv.paidAmount, organization.currency, language)}</div>
                </div>
                <div className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">{t.finance.balance}</div>
                  <div className="text-base font-semibold tabular-nums text-[var(--warning)] mt-0.5">{formatCurrency(calculateInvoiceBalance(detailInv), organization.currency, language)}</div>
                </div>
              </div>

              <ObjectPageRelatedRecords
                records={detailRelatedRecords}
                language={language}
                title={isAr ? 'السجلات المرتبطة بالفاتورة' : 'Invoice Related Records'}
                emptyLabel={isAr ? 'لا توجد سجلات مرتبطة متاحة.' : 'No linked records are available.'}
              />

              <div className="space-y-2">
                <div className="text-xs font-semibold text-foreground">
                  {isAr ? 'جدول الأقساط المستحقة' : 'Installment Schedule'}
                </div>
                <div className="rounded-md border border-border overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-muted/40 border-b border-border text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-start font-medium">{isAr ? 'القسط' : 'Installment'}</th>
                        <th className="px-3 py-2 text-start font-medium">{t.finance.dueDate}</th>
                        <th className="px-3 py-2 text-end font-medium">{t.amount}</th>
                        <th className="px-3 py-2 text-end font-medium">{t.finance.paid}</th>
                        <th className="px-3 py-2 text-start font-medium">{t.status}</th>
                        <th className="px-3 py-2 text-end font-medium">{t.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(detailInv.installments ?? []).map((inst) => {
                        const rem = Math.max(0, Math.round((inst.amount - inst.paidAmount) * 100) / 100);
                        return (
                          <tr key={inst.id}>
                            <td className="px-3 py-2.5 font-medium">{isAr ? inst.labelAr : inst.labelEn}</td>
                            <td dir="ltr" className="px-3 py-2.5 tabular-nums text-start">{inst.dueDate}</td>
                            <td className="px-3 py-2.5 text-end tabular-nums">{formatCurrency(inst.amount, organization.currency, language)}</td>
                            <td className="px-3 py-2.5 text-end tabular-nums text-[var(--success)]">{formatCurrency(inst.paidAmount, organization.currency, language)}</td>
                            <td className="px-3 py-2.5">
                              <StatusText
                                tone={inst.status === 'paid' ? 'success' : inst.status === 'overdue' ? 'danger' : 'warning'}
                                label={t.finance.statuses[inst.status]}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-end">
                              {rem > 0 ? (
                                <Button size="sm" variant="outline" onClick={() => openPayDialog(detailInv, rem)}>
                                  {isAr ? 'سداد القسط' : 'Pay'}
                                </Button>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5 text-primary" />
                  <span>{isAr ? 'سندات القبض الصادرة' : 'Issued Payment Receipts'}</span>
                </div>
                {detailReceipts.length === 0 ? (
                  <p className="text-xs text-muted-foreground rounded-md border border-dashed border-border p-4 text-center">
                    {isAr ? 'لا توجد دفعات مسجلة لهذه الفاتورة بعد.' : 'No payment receipts recorded for this invoice yet.'}
                  </p>
                ) : (
                  <div className="rounded-md border border-border divide-y divide-border text-xs">
                    {detailReceipts.map((rcp) => (
                      <div key={rcp.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="font-mono font-semibold text-foreground whitespace-nowrap">{rcp.receiptNo}</span>
                          <span className="text-muted-foreground">
                            {isAr ? PAYMENT_METHOD_LABELS[rcp.method].ar : PAYMENT_METHOD_LABELS[rcp.method].en}
                          </span>
                          <span dir="ltr" className="text-muted-foreground font-mono whitespace-nowrap">· {rcp.reference}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span dir="ltr" className="text-muted-foreground tabular-nums whitespace-nowrap">{rcp.paidAt}</span>
                          <span className="font-semibold tabular-nums text-[var(--success)] whitespace-nowrap">
                            {formatCurrency(rcp.amount, organization.currency, language)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPrintInv(detailInv)}>
                  <Printer className="h-4 w-4" />
                  <span>{t.print}</span>
                </Button>
                <Button variant="outline" onClick={() => setDetailInvId(null)}>{t.close}</Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Invoice Create/Edit */}
      <Dialog open={newInvOpen} onOpenChange={setNewInvOpen}>
        <DialogContent title={editingInv ? (isAr ? 'تعديل الفاتورة' : 'Edit Invoice') : t.finance.newInvoice}>
          <form onSubmit={(e) => void handleSaveInvoice(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!editingInv ? (
                <>
                  <div className="sm:col-span-2">
                    <Label>{t.students.name}</Label>
                    <NativeSelect value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}>
                      {students.map((s) => (
                        <option key={s.id} value={s.id}>{isAr ? s.nameAr : s.nameEn} ({s.studentNo})</option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="sm:col-span-2">
                    <Label>{isAr ? 'تطبيق قالب من خطط الرسوم (اختياري)' : 'Apply Fee Plan Template (Optional)'}</Label>
                    <NativeSelect
                      value=""
                      onChange={(e) => {
                        const plan = feePlans.find((fp) => fp.id === e.target.value);
                        if (!plan) return;
                        setInvForm((prev) => ({
                          ...prev,
                          category: plan.category,
                          amount: String(plan.annualAmount),
                          installmentsCount: String(plan.installmentsCount),
                        }));
                      }}
                    >
                      <option value="">{isAr ? '— إدخال مخصص —' : '— Custom Amount —'}</option>
                      {feePlans.filter((fp) => fp.active).map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.code} — {isAr ? fp.nameAr : fp.nameEn} ({fp.annualAmount} {organization.currency})
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </>
              ) : null}
              <div>
                <Label>{isAr ? 'البند' : 'Category'}</Label>
                <NativeSelect value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value as Invoice['category'] })}>
                  <option value="tuition">{t.finance.categories.tuition}</option>
                  <option value="transport">{t.finance.categories.transport}</option>
                  <option value="books">{t.finance.categories.books}</option>
                  <option value="activity">{t.finance.categories.activity}</option>
                  <option value="registration">{t.finance.categories.registration}</option>
                </NativeSelect>
              </div>
              <div>
                <Label>{t.finance.dueDate}</Label>
                <Input dir="ltr" type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} required />
              </div>
              <div>
                <Label>{t.amount}</Label>
                <Input dir="ltr" type="number" min={1} value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} required />
              </div>
              <div>
                <Label>{isAr ? 'الخصم' : 'Discount'}</Label>
                <Input dir="ltr" type="number" min={0} value={invForm.discount} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })} />
              </div>
              {!editingInv ? (
                <div className="sm:col-span-2">
                  <Label>{isAr ? 'عدد الأقساط' : 'Number of Installments'}</Label>
                  <NativeSelect value={invForm.installmentsCount} onChange={(e) => setInvForm({ ...invForm, installmentsCount: e.target.value })}>
                    <option value="1">{isAr ? 'دفعة واحدة (1)' : 'Full Payment (1)'}</option>
                    <option value="2">{isAr ? 'قسطان (2)' : '2 Installments'}</option>
                    <option value="3">{isAr ? '3 أقساط' : '3 Installments'}</option>
                    <option value="4">{isAr ? '4 أقساط' : '4 Installments'}</option>
                  </NativeSelect>
                </div>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setNewInvOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{editingInv ? t.save : t.create}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Journal Entry / Expense Voucher */}
      <Dialog open={journalOpen} onOpenChange={setJournalOpen}>
        <DialogContent title={isAr ? 'تسجيل قيد يومية أو سند صرف' : 'Manual Journal Entry / Expense Voucher'}>
          <form onSubmit={(e) => void handlePostJournal(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.branch}</Label><NativeSelect value={jeForm.branchId} onChange={(e) => setJeForm({ ...jeForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{isAr ? 'المرجع' : 'Reference'}</Label><Input dir="ltr" value={jeForm.reference} onChange={(e) => setJeForm({ ...jeForm, reference: e.target.value })} required /></div>
              <div><Label>{t.finance.debit}</Label><NativeSelect value={jeForm.debitAccount} onChange={(e) => setJeForm({ ...jeForm, debitAccount: e.target.value })}>{accountOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}</NativeSelect></div>
              <div><Label>{t.finance.credit}</Label><NativeSelect value={jeForm.creditAccount} onChange={(e) => setJeForm({ ...jeForm, creditAccount: e.target.value })}>{accountOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}</NativeSelect></div>
              <div><Label>{t.amount} ({organization.currency})</Label><Input dir="ltr" type="number" min={1} value={jeForm.amount} onChange={(e) => setJeForm({ ...jeForm, amount: e.target.value })} required /></div>
              <div><Label>{t.date}</Label><Input dir="ltr" type="date" value={jeForm.entryDate} onChange={(e) => setJeForm({ ...jeForm, entryDate: e.target.value })} required /></div>
              <div className="sm:col-span-2"><Label>{isAr ? 'البيان بالعربية' : 'Description (Arabic)'}</Label><Input value={jeForm.descriptionAr} onChange={(e) => setJeForm({ ...jeForm, descriptionAr: e.target.value })} required /></div>
              <div className="sm:col-span-2"><Label>{isAr ? 'البيان بالإنجليزية' : 'Description (English)'}</Label><Input dir="ltr" value={jeForm.descriptionEn} onChange={(e) => setJeForm({ ...jeForm, descriptionEn: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setJournalOpen(false)}>{t.cancel}</Button><Button type="submit">{isAr ? 'ترحيل القيد' : 'Post Entry'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Bilingual Invoice / Receipt */}
      <Dialog open={Boolean(printInv)} onOpenChange={(o) => !o && setPrintInv(null)}>
        <DialogContent title={isAr ? 'فاتورة رسوم / إيصال سداد' : 'Tuition Invoice / Payment Receipt'} className="max-w-2xl">
          {printInv ? (
            <div className="space-y-5 print-area">
              <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-11 w-11 rounded-md object-cover border border-border" />
                  <div>
                    <div className="font-semibold text-sm">{organization.nameAr}</div>
                    <div className="text-xs text-muted-foreground">{organization.nameEn} · Tax ID: <span dir="ltr">{organization.taxNumber}</span></div>
                  </div>
                </div>
                <div className="text-end">
                  <div dir="ltr" className="font-mono text-sm font-semibold">{printInv.invoiceNo}</div>
                  <div className="text-xs text-muted-foreground">{t.finance.statuses[printInv.status]}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><div className="text-xs text-muted-foreground">{t.students.name}</div><div className="font-semibold">{printInv.studentNameAr} / {printInv.studentNameEn}</div></div>
                <div><div className="text-xs text-muted-foreground">{t.finance.dueDate}</div><div dir="ltr" className="tabular-nums text-start">{printInv.dueDate}</div></div>
              </div>
              <table className="w-full text-sm border border-border rounded-md overflow-hidden">
                <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-4 py-2 text-start font-medium">{isAr ? 'البند / Item' : 'Item / البند'}</th><th className="px-4 py-2 text-end font-medium">{t.amount}</th></tr></thead>
                <tbody className="divide-y divide-border">
                  <tr><td className="px-4 py-2.5">{t.finance.categories[printInv.category]} ({printInv.term})</td><td className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(printInv.amount, organization.currency, language)}</td></tr>
                  <tr><td className="px-4 py-2.5 text-muted-foreground">{isAr ? 'الخصم / Discount' : 'Discount / الخصم'}{printInv.discountReason ? ` (${printInv.discountReason})` : ''}</td><td className="px-4 py-2.5 text-end tabular-nums">-{formatCurrency(printInv.discount, organization.currency, language)}</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">{isAr ? 'المدفوع / Paid' : 'Paid / المدفوع'}</td><td className="px-4 py-2.5 text-end tabular-nums text-[var(--success)]">{formatCurrency(printInv.paidAmount, organization.currency, language)}</td></tr>
                  <tr className="bg-muted/30"><td className="px-4 py-2.5 font-semibold">{isAr ? 'المتبقي / Balance Due' : 'Balance Due / المتبقي'}</td><td className="px-4 py-2.5 text-end font-semibold tabular-nums">{formatCurrency(calculateInvoiceBalance(printInv), organization.currency, language)}</td></tr>
                </tbody>
              </table>
              {(printInv.installments ?? []).length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-muted-foreground">{isAr ? 'الأقساط / Installments' : 'Installments / الأقساط'}</div>
                  <div className="rounded-md border border-border divide-y divide-border text-xs">
                    {(printInv.installments ?? []).map((inst) => (
                      <div key={inst.id} className="flex items-center justify-between px-3 py-1.5">
                        <span>{inst.labelAr} / {inst.labelEn} (<span dir="ltr">{inst.dueDate}</span>)</span>
                        <span className="tabular-nums font-medium">{formatCurrency(inst.paidAmount, organization.currency, language)} / {formatCurrency(inst.amount, organization.currency, language)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="flex justify-end gap-2 no-print pt-2">
                <Button variant="outline" onClick={() => setPrintInv(null)}>{t.close}</Button>
                <Button onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.print}</span></Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog with Payment Method & Reference */}
      <Dialog open={Boolean(payInvoice)} onOpenChange={(open) => !open && setPayInvoice(null)}>
        <DialogContent title={t.finance.recordPayment} description={payInvoice?.invoiceNo}>
          <form onSubmit={(e) => void handleRecordPayment(e)} className="space-y-4">
            <div>
              <Label>{t.amount} ({organization.currency})</Label>
              <Input
                dir="ltr"
                type="number"
                min={1}
                max={payInvoice ? calculateInvoiceBalance(payInvoice) : undefined}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{isAr ? 'طريقة السداد' : 'Payment Method'}</Label>
                <NativeSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentReceipt['method'])}>
                  <option value="mada">{isAr ? PAYMENT_METHOD_LABELS.mada.ar : PAYMENT_METHOD_LABELS.mada.en}</option>
                  <option value="bank_transfer">{isAr ? PAYMENT_METHOD_LABELS.bank_transfer.ar : PAYMENT_METHOD_LABELS.bank_transfer.en}</option>
                  <option value="card">{isAr ? PAYMENT_METHOD_LABELS.card.ar : PAYMENT_METHOD_LABELS.card.en}</option>
                  <option value="cash">{isAr ? PAYMENT_METHOD_LABELS.cash.ar : PAYMENT_METHOD_LABELS.cash.en}</option>
                </NativeSelect>
              </div>
              <div>
                <Label>{isAr ? 'رقم المرجع / الإيصال' : 'Bank / POS Reference'}</Label>
                <Input dir="ltr" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="SADAD / MADA ref" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" onClick={() => setPayInvoice(null)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingInv)}
        onOpenChange={(o) => !o && setDeletingInv(null)}
        title={isAr ? 'حذف الفاتورة' : 'Delete Invoice'}
        description={deletingInv ? deletingInv.invoiceNo : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deletingInv && deleteInvoice(deletingInv.id)}
      />
    </DynamicPage>
  );
}
