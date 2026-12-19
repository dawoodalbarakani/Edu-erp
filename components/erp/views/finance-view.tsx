'use client';

import * as React from 'react';
import { Banknote, CheckCircle2, Plus } from 'lucide-react';
import { Button, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateInvoiceBalance, calculateInvoiceNetAmount, filterByBranch, formatCurrency, validateDoubleEntryBalance } from '@/lib/erp/domain';
import type { Invoice } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';

export function FinanceView() {
  const { language, t, organization, students, invoices, accounts, journal, selectedBranchId, addInvoice, recordInvoicePayment } = useErp();
  const [newInvOpen, setNewInvOpen] = React.useState(false);
  const [payInvoice, setPayInvoice] = React.useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [invForm, setInvForm] = React.useState({ studentId: students[0]?.id || 'stu-001', category: 'tuition' as Invoice['category'], amount: '25000', discount: '0', dueDate: '2027-01-31' });

  const scopedInvoices = React.useMemo(() => filterByBranch(invoices, selectedBranchId), [invoices, selectedBranchId]);
  const scopedJournal = React.useMemo(() => filterByBranch(journal, selectedBranchId), [journal, selectedBranchId]);
  const ledgerCheck = React.useMemo(() => validateDoubleEntryBalance(scopedJournal), [scopedJournal]);

  const columns: DataColumn<Invoice>[] = React.useMemo(() => [
    { id: 'invoiceNo', header: t.finance.invoiceNo, accessor: (r) => r.invoiceNo, sortable: true, cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.invoiceNo}</span> },
    { id: 'student', header: t.students.name, accessor: (r) => (language === 'ar' ? r.studentNameAr : r.studentNameEn), sortable: true, cell: (r) => <div><div className="font-medium text-foreground">{language === 'ar' ? r.studentNameAr : r.studentNameEn}</div><div className="text-xs text-muted-foreground">{t.finance.categories[r.category]}</div></div> },
    { id: 'net', header: t.total, accessor: (r) => calculateInvoiceNetAmount(r), sortable: true, align: 'end', cell: (r) => <span className="tabular-nums">{formatCurrency(calculateInvoiceNetAmount(r), organization.currency, language)}</span> },
    { id: 'paid', header: t.finance.paid, accessor: (r) => r.paidAmount, sortable: true, align: 'end', cell: (r) => <span className="tabular-nums text-[var(--success)]">{formatCurrency(r.paidAmount, organization.currency, language)}</span> },
    { id: 'balance', header: t.finance.balance, accessor: (r) => calculateInvoiceBalance(r), sortable: true, align: 'end', cell: (r) => { const bal = calculateInvoiceBalance(r); return <span className={bal > 0 ? 'font-medium tabular-nums text-[var(--warning)]' : 'tabular-nums text-muted-foreground'}>{formatCurrency(bal, organization.currency, language)}</span>; } },
    { id: 'dueDate', header: t.finance.dueDate, accessor: (r) => r.dueDate, sortable: true, cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.dueDate}</span> },
    { id: 'status', header: t.status, accessor: (r) => r.status, cell: (r) => <StatusText tone={r.status === 'paid' ? 'success' : r.status === 'overdue' ? 'danger' : 'warning'} label={t.finance.statuses[r.status]} /> },
    { id: 'actions', header: t.actions, align: 'end', cell: (r) => { const bal = calculateInvoiceBalance(r); return bal > 0 ? <Button variant="outline" size="sm" onClick={() => { setPayInvoice(r); setPayAmount(String(bal)); }}><Banknote className="h-3.5 w-3.5" /><span>{t.finance.recordPayment}</span></Button> : null; } },
  ], [language, organization.currency, t]);

  const handleIssueInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(invForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    await addInvoice({ studentId: invForm.studentId, category: invForm.category, amount, discount: Math.max(0, Number(invForm.discount) || 0), dueDate: invForm.dueDate });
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

  return (
    <div className="space-y-6">
      <PageHeader title={t.finance.title} subtitle={t.finance.subtitle} actions={<Button onClick={() => setNewInvOpen(true)}><Plus className="h-4 w-4" /><span>{t.finance.newInvoice}</span></Button>} />
      <Tabs defaultValue="invoices">
        <TabsList><TabsTrigger value="invoices">{t.finance.tabInvoices}</TabsTrigger><TabsTrigger value="journal">{t.finance.tabJournal}</TabsTrigger><TabsTrigger value="accounts">{t.finance.tabAccounts}</TabsTrigger></TabsList>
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
      <Dialog open={newInvOpen} onOpenChange={setNewInvOpen}>
        <DialogContent title={t.finance.newInvoice}>
          <form onSubmit={(e) => void handleIssueInvoice(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2"><Label>{t.students.name}</Label><NativeSelect value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}>{students.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}</NativeSelect></div>
              <div><Label>{language === 'ar' ? 'البند' : 'Category'}</Label><NativeSelect value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value as Invoice['category'] })}><option value="tuition">{t.finance.categories.tuition}</option><option value="transport">{t.finance.categories.transport}</option><option value="books">{t.finance.categories.books}</option><option value="activity">{t.finance.categories.activity}</option><option value="registration">{t.finance.categories.registration}</option></NativeSelect></div>
              <div><Label>{t.finance.dueDate}</Label><Input dir="ltr" type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} required /></div>
              <div><Label>{t.amount}</Label><Input dir="ltr" type="number" min={1} value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'الخصم' : 'Discount'}</Label><Input dir="ltr" type="number" min={0} value={invForm.discount} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setNewInvOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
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
    </div>
  );
}
