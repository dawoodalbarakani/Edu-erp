'use client';

import * as React from 'react';
import { Banknote, CheckCircle2, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateInvoiceBalance, calculateInvoiceNetAmount, filterByBranch, formatCurrency, validateDoubleEntryBalance } from '@/lib/erp/domain';
import type { Invoice } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';

export function FinanceView() {
  const {
    language, t, organization, branches, students, invoices, accounts, journal, selectedBranchId,
    addInvoice, updateInvoice, deleteInvoice, recordInvoicePayment, addManualJournalEntry,
  } = useErp();
  const [newInvOpen, setNewInvOpen] = React.useState(false);
  const [editingInv, setEditingInv] = React.useState<Invoice | null>(null);
  const [deletingInv, setDeletingInv] = React.useState<Invoice | null>(null);
  const [printInv, setPrintInv] = React.useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = React.useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [invForm, setInvForm] = React.useState({ studentId: students[0]?.id || 'stu-001', category: 'tuition' as Invoice['category'], amount: '25000', discount: '0', dueDate: '2027-01-31' });

  const [journalOpen, setJournalOpen] = React.useState(false);
  const [jeForm, setJeForm] = React.useState({
    branchId: branches[0]?.id || 'br-riyadh', reference: 'VCH-2026-01', descriptionAr: '', descriptionEn: '',
    debitAccount: '5040 Facilities & Utilities', creditAccount: '1010 Bank', amount: '4500', entryDate: new Date().toISOString().slice(0, 10),
  });

  const scopedInvoices = React.useMemo(() => filterByBranch(invoices, selectedBranchId), [invoices, selectedBranchId]);
  const scopedJournal = React.useMemo(() => filterByBranch(journal, selectedBranchId), [journal, selectedBranchId]);
  const ledgerCheck = React.useMemo(() => validateDoubleEntryBalance(scopedJournal), [scopedJournal]);

  const openNewInv = () => {
    setEditingInv(null);
    setInvForm({ studentId: students[0]?.id || 'stu-001', category: 'tuition', amount: '25000', discount: '0', dueDate: '2027-01-31' });
    setNewInvOpen(true);
  };

  const openEditInv = (inv: Invoice) => {
    setEditingInv(inv);
    setInvForm({ studentId: inv.studentId, category: inv.category, amount: String(inv.amount), discount: String(inv.discount), dueDate: inv.dueDate });
    setNewInvOpen(true);
  };

  const columns: DataColumn<Invoice>[] = React.useMemo(() => [
    { id: 'invoiceNo', header: t.finance.invoiceNo, accessor: (r) => r.invoiceNo, sortable: true, cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.invoiceNo}</span> },
    { id: 'student', header: t.students.name, accessor: (r) => (language === 'ar' ? r.studentNameAr : r.studentNameEn), sortable: true, cell: (r) => <div><div className="font-medium text-foreground">{language === 'ar' ? r.studentNameAr : r.studentNameEn}</div><div className="text-xs text-muted-foreground">{t.finance.categories[r.category]}</div></div> },
    { id: 'net', header: t.total, accessor: (r) => calculateInvoiceNetAmount(r), sortable: true, align: 'end', cell: (r) => <span className="tabular-nums">{formatCurrency(calculateInvoiceNetAmount(r), organization.currency, language)}</span> },
    { id: 'paid', header: t.finance.paid, accessor: (r) => r.paidAmount, sortable: true, align: 'end', cell: (r) => <span className="tabular-nums text-[var(--success)]">{formatCurrency(r.paidAmount, organization.currency, language)}</span> },
    { id: 'balance', header: t.finance.balance, accessor: (r) => calculateInvoiceBalance(r), sortable: true, align: 'end', cell: (r) => { const bal = calculateInvoiceBalance(r); return <span className={bal > 0 ? 'font-medium tabular-nums text-[var(--warning)]' : 'tabular-nums text-muted-foreground'}>{formatCurrency(bal, organization.currency, language)}</span>; } },
    { id: 'dueDate', header: t.finance.dueDate, accessor: (r) => r.dueDate, sortable: true, cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.dueDate}</span> },
    { id: 'status', header: t.status, accessor: (r) => r.status, cell: (r) => <StatusText tone={r.status === 'paid' ? 'success' : r.status === 'overdue' ? 'danger' : 'warning'} label={t.finance.statuses[r.status]} /> },
    {
      id: 'actions', header: t.actions, align: 'end',
      cell: (r) => {
        const bal = calculateInvoiceBalance(r);
        return (
          <div className="inline-flex items-center gap-0.5">
            {bal > 0 ? <Button variant="outline" size="sm" onClick={() => { setPayInvoice(r); setPayAmount(String(bal)); }}><Banknote className="h-3.5 w-3.5" /><span>{t.finance.recordPayment}</span></Button> : null}
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPrintInv(r)} aria-label={t.print}><Printer className="h-3.5 w-3.5" /></Button>
            {r.status !== 'paid' ? <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditInv(r)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button> : null}
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingInv(r)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        );
      },
    },
  ], [language, organization.currency, t]);

  const handleSaveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(invForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const discount = Math.max(0, Number(invForm.discount) || 0);
    if (editingInv) await updateInvoice(editingInv.id, { category: invForm.category, amount, discount, dueDate: invForm.dueDate });
    else await addInvoice({ studentId: invForm.studentId, category: invForm.category, amount, discount, dueDate: invForm.dueDate });
    setNewInvOpen(false);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    await recordInvoicePayment(payInvoice.id, amt);
    setPayInvoice(null); setPayAmount('');
  };

  const handlePostJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addManualJournalEntry({ ...jeForm, amount: Number(jeForm.amount) });
    if (ok) {
      setJeForm({ ...jeForm, descriptionAr: '', descriptionEn: '' });
      setJournalOpen(false);
    }
  };

  const accountOptions = accounts.map((a) => `${a.code} ${a.nameEn}`);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.finance.title} subtitle={t.finance.subtitle}
        actions={
          <>
            <Button variant="outline" onClick={() => setJournalOpen(true)}><Plus className="h-4 w-4" /><span>{language === 'ar' ? 'قيد يومية / سند صرف' : 'Journal / Expense'}</span></Button>
            <Button onClick={openNewInv}><Plus className="h-4 w-4" /><span>{t.finance.newInvoice}</span></Button>
          </>
        }
      />
      <Tabs defaultValue="invoices">
        <TabsList className="no-print"><TabsTrigger value="invoices">{t.finance.tabInvoices}</TabsTrigger><TabsTrigger value="journal">{t.finance.tabJournal}</TabsTrigger><TabsTrigger value="accounts">{t.finance.tabAccounts}</TabsTrigger></TabsList>
        <TabsContent value="invoices"><DataTable data={scopedInvoices} columns={columns} searchPlaceholder={t.students.search} searchAccessor={(r) => `${r.invoiceNo} ${r.studentNameAr} ${r.studentNameEn}`} exportFilename="manara-invoices" /></TabsContent>
        <TabsContent value="journal" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 py-3.5 text-sm">
            <div className="inline-flex items-center gap-2 text-[var(--success)] font-medium"><CheckCircle2 className="h-4 w-4" /><span>{t.finance.balanced}</span></div>
            <div className="flex items-center gap-6 tabular-nums text-xs">
              <span>{t.finance.debit}: <strong className="text-foreground">{formatCurrency(ledgerCheck.totalDebit, organization.currency, language)}</strong></span>
              <span>{t.finance.credit}: <strong className="text-foreground">{formatCurrency(ledgerCheck.totalCredit, organization.currency, language)}</strong></span>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[720px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">#</th><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'البيان' : 'Description'}</th><th className="px-4 py-2.5 text-start font-medium">{t.finance.debit}</th><th className="px-4 py-2.5 text-start font-medium">{t.finance.credit}</th><th className="px-4 py-2.5 text-end font-medium">{t.amount}</th></tr></thead>
              <tbody className="divide-y divide-border">{scopedJournal.map((entry) => (<tr key={entry.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{entry.entryNo}</td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{entry.entryDate}</td><td className="px-4 py-3">{language === 'ar' ? entry.descriptionAr : entry.descriptionEn}</td><td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{entry.debitAccount}</td><td dir="ltr" className="px-4 py-3 text-xs text-muted-foreground text-start">{entry.creditAccount}</td><td className="px-4 py-3 text-end font-medium tabular-nums">{formatCurrency(entry.amount, organization.currency, language)}</td></tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="accounts">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[600px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'رقم الحساب' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'اسم الحساب' : 'Account Name'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النوع' : 'Type'}</th><th className="px-4 py-2.5 text-end font-medium">{t.finance.balance}</th></tr></thead>
              <tbody className="divide-y divide-border">{accounts.map((acc) => (<tr key={acc.code}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{acc.code}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? acc.nameAr : acc.nameEn}</td><td className="px-4 py-3 text-xs text-muted-foreground uppercase">{acc.type}</td><td className="px-4 py-3 text-end font-medium tabular-nums">{formatCurrency(acc.balance, organization.currency, language)}</td></tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Invoice Create/Edit */}
      <Dialog open={newInvOpen} onOpenChange={setNewInvOpen}>
        <DialogContent title={editingInv ? (language === 'ar' ? 'تعديل الفاتورة' : 'Edit Invoice') : t.finance.newInvoice}>
          <form onSubmit={(e) => void handleSaveInvoice(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!editingInv ? <div className="sm:col-span-2"><Label>{t.students.name}</Label><NativeSelect value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}>{students.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}</NativeSelect></div> : null}
              <div><Label>{language === 'ar' ? 'البند' : 'Category'}</Label><NativeSelect value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value as Invoice['category'] })}><option value="tuition">{t.finance.categories.tuition}</option><option value="transport">{t.finance.categories.transport}</option><option value="books">{t.finance.categories.books}</option><option value="activity">{t.finance.categories.activity}</option><option value="registration">{t.finance.categories.registration}</option></NativeSelect></div>
              <div><Label>{t.finance.dueDate}</Label><Input dir="ltr" type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} required /></div>
              <div><Label>{t.amount}</Label><Input dir="ltr" type="number" min={1} value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'الخصم' : 'Discount'}</Label><Input dir="ltr" type="number" min={0} value={invForm.discount} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setNewInvOpen(false)}>{t.cancel}</Button><Button type="submit">{editingInv ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Journal Entry / Expense Voucher */}
      <Dialog open={journalOpen} onOpenChange={setJournalOpen}>
        <DialogContent title={language === 'ar' ? 'تسجيل قيد يومية أو سند صرف' : 'Manual Journal Entry / Expense Voucher'}>
          <form onSubmit={(e) => void handlePostJournal(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.branch}</Label><NativeSelect value={jeForm.branchId} onChange={(e) => setJeForm({ ...jeForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{language === 'ar' ? 'المرجع' : 'Reference'}</Label><Input dir="ltr" value={jeForm.reference} onChange={(e) => setJeForm({ ...jeForm, reference: e.target.value })} required /></div>
              <div><Label>{t.finance.debit}</Label><NativeSelect value={jeForm.debitAccount} onChange={(e) => setJeForm({ ...jeForm, debitAccount: e.target.value })}>{accountOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}</NativeSelect></div>
              <div><Label>{t.finance.credit}</Label><NativeSelect value={jeForm.creditAccount} onChange={(e) => setJeForm({ ...jeForm, creditAccount: e.target.value })}>{accountOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}</NativeSelect></div>
              <div><Label>{t.amount} ({organization.currency})</Label><Input dir="ltr" type="number" min={1} value={jeForm.amount} onChange={(e) => setJeForm({ ...jeForm, amount: e.target.value })} required /></div>
              <div><Label>{t.date}</Label><Input dir="ltr" type="date" value={jeForm.entryDate} onChange={(e) => setJeForm({ ...jeForm, entryDate: e.target.value })} required /></div>
              <div className="sm:col-span-2"><Label>{language === 'ar' ? 'البيان بالعربية' : 'Description (Arabic)'}</Label><Input value={jeForm.descriptionAr} onChange={(e) => setJeForm({ ...jeForm, descriptionAr: e.target.value })} required /></div>
              <div className="sm:col-span-2"><Label>{language === 'ar' ? 'البيان بالإنجليزية' : 'Description (English)'}</Label><Input dir="ltr" value={jeForm.descriptionEn} onChange={(e) => setJeForm({ ...jeForm, descriptionEn: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setJournalOpen(false)}>{t.cancel}</Button><Button type="submit">{language === 'ar' ? 'ترحيل القيد' : 'Post Entry'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Bilingual Invoice / Receipt */}
      <Dialog open={Boolean(printInv)} onOpenChange={(o) => !o && setPrintInv(null)}>
        <DialogContent title={language === 'ar' ? 'فاتورة رسوم / إيصال سداد' : 'Tuition Invoice / Payment Receipt'} className="max-w-2xl">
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
                <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'البند / Item' : 'Item / البند'}</th><th className="px-4 py-2 text-end font-medium">{t.amount}</th></tr></thead>
                <tbody className="divide-y divide-border">
                  <tr><td className="px-4 py-2.5">{t.finance.categories[printInv.category]} ({printInv.term})</td><td className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(printInv.amount, organization.currency, language)}</td></tr>
                  <tr><td className="px-4 py-2.5 text-muted-foreground">{language === 'ar' ? 'الخصم / Discount' : 'Discount / الخصم'}</td><td className="px-4 py-2.5 text-end tabular-nums">-{formatCurrency(printInv.discount, organization.currency, language)}</td></tr>
                  <tr><td className="px-4 py-2.5 font-medium">{language === 'ar' ? 'المدفوع / Paid' : 'Paid / المدفوع'}</td><td className="px-4 py-2.5 text-end tabular-nums text-[var(--success)]">{formatCurrency(printInv.paidAmount, organization.currency, language)}</td></tr>
                  <tr className="bg-muted/30"><td className="px-4 py-2.5 font-semibold">{language === 'ar' ? 'المتبقي / Balance Due' : 'Balance Due / المتبقي'}</td><td className="px-4 py-2.5 text-end font-semibold tabular-nums">{formatCurrency(calculateInvoiceBalance(printInv), organization.currency, language)}</td></tr>
                </tbody>
              </table>
              <div className="flex justify-end gap-2 no-print pt-2">
                <Button variant="outline" onClick={() => setPrintInv(null)}>{t.close}</Button>
                <Button onClick={() => window.print()}><Printer className="h-4 w-4" /><span>{t.print}</span></Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(payInvoice)} onOpenChange={(open) => !open && setPayInvoice(null)}>
        <DialogContent title={t.finance.recordPayment} description={payInvoice?.invoiceNo}>
          <form onSubmit={(e) => void handleRecordPayment(e)} className="space-y-4">
            <div><Label>{t.amount} ({organization.currency})</Label><Input dir="ltr" type="number" min={1} max={payInvoice ? calculateInvoiceBalance(payInvoice) : undefined} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required /></div>
            <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setPayInvoice(null)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deletingInv)} onOpenChange={(o) => !o && setDeletingInv(null)} title={language === 'ar' ? 'حذف الفاتورة' : 'Delete Invoice'} description={deletingInv ? deletingInv.invoiceNo : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingInv && deleteInvoice(deletingInv.id)} />
    </div>
  );
}
