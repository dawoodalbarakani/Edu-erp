'use client';

import * as React from 'react';
import { ArrowRightLeft, ArrowUpCircle, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Dialog, DialogContent, Drawer, Input, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateGradeTotal, calculateInvoiceBalance, filterByBranch, formatCurrency, formatNumber, getNextGradeLevel } from '@/lib/erp/domain';
import type { Student } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';

export function StudentsView() {
  const {
    language, t, organization, branches, students, grades, invoices, selectedBranchId,
    addStudent, updateStudent, transferStudent, promoteStudent, promoteActiveStudentsInBranch, deleteStudent,
  } = useErp();

  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [selectedStudent, setSelectedStudent] = React.useState<Student | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingStudent, setEditingStudent] = React.useState<Student | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<Student | null>(null);
  const [transferForm, setTransferForm] = React.useState({ branchId: branches[0]?.id || 'br-riyadh', section: '10-A' });
  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [bulkPromoteOpen, setBulkPromoteOpen] = React.useState(false);

  const [form, setForm] = React.useState({
    nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', gradeLevel: 'Grade 10', section: '10-A',
    guardianNameAr: '', guardianNameEn: '', guardianPhone: '', guardianEmail: '',
    gender: 'male' as 'male' | 'female', status: 'active' as Student['status'],
  });

  const scoped = React.useMemo(() => {
    const byBranch = filterByBranch(students, selectedBranchId);
    return statusFilter === 'all' ? byBranch : byBranch.filter((s) => s.status === statusFilter);
  }, [selectedBranchId, statusFilter, students]);

  const branchName = React.useCallback((branchId: string) => {
    const b = branches.find((item) => item.id === branchId);
    return b ? (language === 'ar' ? b.nameAr : b.nameEn) : branchId;
  }, [branches, language]);

  const openAdd = () => {
    setEditingStudent(null);
    setForm({
      nameAr: '', nameEn: '', branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId,
      gradeLevel: 'Grade 10', section: '10-A', guardianNameAr: '', guardianNameEn: '',
      guardianPhone: '', guardianEmail: '', gender: 'male', status: 'active',
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingStudent(s);
    setForm({
      nameAr: s.nameAr, nameEn: s.nameEn, branchId: s.branchId, gradeLevel: s.gradeLevel, section: s.section,
      guardianNameAr: s.guardianNameAr, guardianNameEn: s.guardianNameEn, guardianPhone: s.guardianPhone,
      guardianEmail: s.guardianEmail, gender: s.gender, status: s.status,
    });
    setFormOpen(true);
  };

  const columns: DataColumn<Student>[] = React.useMemo(() => [
    { id: 'studentNo', header: t.students.studentNo, accessor: (r) => r.studentNo, sortable: true, cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.studentNo}</span> },
    { id: 'name', header: t.students.name, accessor: (r) => (language === 'ar' ? r.nameAr : r.nameEn), sortable: true, cell: (r) => <div><div className="font-medium text-foreground">{language === 'ar' ? r.nameAr : r.nameEn}</div><div className="text-xs text-muted-foreground">{branchName(r.branchId)}</div></div> },
    { id: 'grade', header: t.students.grade, accessor: (r) => `${r.gradeLevel} ${r.section}`, sortable: true, cell: (r) => <span dir="ltr" className="text-xs tabular-nums">{r.gradeLevel} · {r.section}</span> },
    { id: 'guardian', header: t.students.guardian, accessor: (r) => (language === 'ar' ? r.guardianNameAr : r.guardianNameEn), cell: (r) => <div><div className="text-xs text-foreground">{language === 'ar' ? r.guardianNameAr : r.guardianNameEn}</div><div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">{r.guardianPhone}</div></div> },
    { id: 'gpa', header: t.students.gpa, accessor: (r) => r.gpa, sortable: true, align: 'end', cell: (r) => <span className="font-medium tabular-nums">{formatNumber(r.gpa, language, 2)}</span> },
    { id: 'attendance', header: t.students.attendance, accessor: (r) => r.attendanceRate, sortable: true, align: 'end', cell: (r) => <span className={r.attendanceRate < 90 ? 'tabular-nums font-semibold text-[var(--danger)]' : 'tabular-nums'}>{formatNumber(r.attendanceRate, language, 1)}%</span> },
    { id: 'status', header: t.status, accessor: (r) => r.status, cell: (r) => <StatusText tone={r.status === 'active' ? 'success' : r.status === 'graduated' ? 'primary' : 'warning'} label={t.students[r.status]} /> },
    {
      id: 'actions', header: t.actions, align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedStudent(r)} aria-label={t.students.viewProfile}><Eye className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setTransferTarget(r); setTransferForm({ branchId: branches.find((b) => b.id !== r.branchId)?.id || r.branchId, section: r.section }); }} aria-label={language === 'ar' ? 'نقل فرع' : 'Transfer'}><ArrowRightLeft className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(r)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ], [branchName, branches, language, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim() || !form.nameEn.trim() || !form.guardianNameAr.trim()) return;
    const payload = {
      nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), branchId: form.branchId, gradeLevel: form.gradeLevel,
      section: form.section.trim() || '10-A', guardianNameAr: form.guardianNameAr.trim(),
      guardianNameEn: form.guardianNameEn.trim() || form.guardianNameAr.trim(),
      guardianPhone: form.guardianPhone.trim() || '+966 50 000 0000', guardianEmail: form.guardianEmail.trim() || 'guardian@manara.edu.sa',
      gender: form.gender, dob: editingStudent?.dob || '2011-05-15', status: form.status,
    };
    if (editingStudent) await updateStudent(editingStudent.id, payload);
    else await addStudent(payload);
    setFormOpen(false);
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    await transferStudent(transferTarget.id, transferForm.branchId, transferForm.section.trim() || transferTarget.section);
    setTransferTarget(null);
  };

  const studentGrades = selectedStudent ? grades.filter((g) => g.studentId === selectedStudent.id) : [];
  const studentInvoices = selectedStudent ? invoices.filter((i) => i.studentId === selectedStudent.id) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.students.title}
        subtitle={t.students.subtitle}
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkPromoteOpen(true)}><ArrowUpCircle className="h-4 w-4" /><span>{language === 'ar' ? 'ترفيع الطلاب' : 'Promote Cohort'}</span></Button>
            <Button onClick={openAdd}><Plus className="h-4 w-4" /><span>{t.students.addBtn}</span></Button>
          </>
        }
      />
      <DataTable
        data={scoped} columns={columns} searchPlaceholder={t.students.search}
        searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.studentNo} ${r.guardianNameAr} ${r.guardianNameEn}`}
        onRowClick={(r) => setSelectedStudent(r)} exportFilename="manara-students"
        toolbarRight={<div className="w-36"><NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 text-xs"><option value="all">{t.filterAll}</option><option value="active">{t.students.active}</option><option value="graduated">{t.students.graduated}</option><option value="transferred">{t.students.transferred}</option><option value="inactive">{t.students.inactive}</option></NativeSelect></div>}
      />
      <Drawer open={Boolean(selectedStudent)} onOpenChange={(open) => !open && setSelectedStudent(null)} title={selectedStudent ? (language === 'ar' ? selectedStudent.nameAr : selectedStudent.nameEn) : ''} description={selectedStudent ? `${selectedStudent.studentNo} · ${selectedStudent.gradeLevel}` : ''}>
        {selectedStudent ? (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => openEdit(selectedStudent)}><Pencil className="h-3.5 w-3.5" /><span>{t.edit}</span></Button>
              <Button variant="outline" size="sm" onClick={() => { setTransferTarget(selectedStudent); setTransferForm({ branchId: branches.find((b) => b.id !== selectedStudent.branchId)?.id || selectedStudent.branchId, section: selectedStudent.section }); }}><ArrowRightLeft className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'نقل لفرع آخر' : 'Transfer Branch'}</span></Button>
              {selectedStudent.status === 'active' ? (
                <Button variant="outline" size="sm" onClick={() => { void promoteStudent(selectedStudent.id); setSelectedStudent(null); }}>
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? `ترفيع (${getNextGradeLevel(selectedStudent.gradeLevel)})` : `Promote → ${getNextGradeLevel(selectedStudent.gradeLevel)}`}</span>
                </Button>
              ) : null}
            </div>
            <Tabs defaultValue="overview">
              <TabsList><TabsTrigger value="overview">{t.students.tabsOverview}</TabsTrigger><TabsTrigger value="academic">{t.students.tabsAcademic}</TabsTrigger><TabsTrigger value="finance">{t.students.tabsFinance}</TabsTrigger></TabsList>
              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="rounded-md border border-border p-3.5"><div className="text-xs text-muted-foreground">{t.students.gpa}</div><div className="text-xl font-semibold tabular-nums mt-0.5">{formatNumber(selectedStudent.gpa, language, 2)}</div></div>
                  <div className="rounded-md border border-border p-3.5"><div className="text-xs text-muted-foreground">{t.students.attendance}</div><div className="text-xl font-semibold tabular-nums mt-0.5">{formatNumber(selectedStudent.attendanceRate, language, 1)}%</div></div>
                </div>
                <div className="rounded-md border border-border divide-y divide-border text-sm">
                  <div className="flex justify-between px-4 py-2.5"><span className="text-muted-foreground">{t.branch}</span><span className="font-medium">{branchName(selectedStudent.branchId)}</span></div>
                  <div className="flex justify-between px-4 py-2.5"><span className="text-muted-foreground">{t.students.guardian}</span><span className="font-medium">{language === 'ar' ? selectedStudent.guardianNameAr : selectedStudent.guardianNameEn}</span></div>
                  <div className="flex justify-between px-4 py-2.5"><span className="text-muted-foreground">{t.students.phone}</span><span dir="ltr" className="tabular-nums">{selectedStudent.guardianPhone}</span></div>
                  <div className="flex justify-between px-4 py-2.5"><span className="text-muted-foreground">{t.students.email}</span><span dir="ltr">{selectedStudent.guardianEmail}</span></div>
                </div>
              </TabsContent>
              <TabsContent value="academic">
                {studentGrades.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{t.noData}</p> : (
                  <div className="rounded-md border border-border overflow-hidden">
                    <table className="w-full text-sm"><thead className="bg-muted/40 border-b border-border text-xs text-muted-foreground"><tr><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'المقرر' : 'Subject'}</th><th className="px-4 py-2 text-end font-medium">{t.exams.totalScore}</th></tr></thead><tbody className="divide-y divide-border">{studentGrades.map((g) => (<tr key={g.id}><td className="px-4 py-2.5">{language === 'ar' ? g.subjectAr : g.subjectEn}</td><td className="px-4 py-2.5 text-end font-medium tabular-nums">{formatNumber(calculateGradeTotal(g), language, 1)} / 100</td></tr>))}</tbody></table>
                  </div>
                )}
              </TabsContent>
              <TabsContent value="finance">
                {studentInvoices.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">{t.noData}</p> : (
                  <div className="rounded-md border border-border overflow-hidden">
                    <table className="w-full text-sm"><thead className="bg-muted/40 border-b border-border text-xs text-muted-foreground"><tr><th className="px-4 py-2 text-start font-medium">{t.finance.invoiceNo}</th><th className="px-4 py-2 text-end font-medium">{t.finance.balance}</th><th className="px-4 py-2 text-start font-medium">{t.status}</th></tr></thead><tbody className="divide-y divide-border">{studentInvoices.map((inv) => (<tr key={inv.id}><td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-start">{inv.invoiceNo}</td><td className="px-4 py-2.5 text-end tabular-nums">{formatCurrency(calculateInvoiceBalance(inv), organization.currency, language)}</td><td className="px-4 py-2.5"><StatusText tone={inv.status === 'paid' ? 'success' : inv.status === 'overdue' ? 'danger' : 'warning'} label={t.finance.statuses[inv.status]} /></td></tr>))}</tbody></table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        ) : null}
      </Drawer>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent title={editingStudent ? (language === 'ar' ? 'تعديل بيانات الطالب' : 'Edit Student Record') : t.students.formTitle}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
              <div><Label>{t.branch}</Label><NativeSelect value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{t.status}</Label><NativeSelect value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Student['status'] })}><option value="active">{t.students.active}</option><option value="inactive">{t.students.inactive}</option><option value="graduated">{t.students.graduated}</option><option value="transferred">{t.students.transferred}</option></NativeSelect></div>
              <div><Label>{t.students.grade}</Label><Input dir="ltr" value={form.gradeLevel} onChange={(e) => setForm({ ...form, gradeLevel: e.target.value })} required /></div>
              <div><Label>{t.students.section}</Label><Input dir="ltr" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} required /></div>
              <div><Label>{t.students.guardianAr}</Label><Input value={form.guardianNameAr} onChange={(e) => setForm({ ...form, guardianNameAr: e.target.value })} required /></div>
              <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={form.guardianNameEn} onChange={(e) => setForm({ ...form, guardianNameEn: e.target.value })} /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></div>
              <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setFormOpen(false)}>{t.cancel}</Button><Button type="submit">{editingStudent ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(transferTarget)} onOpenChange={(open) => !open && setTransferTarget(null)}>
        <DialogContent title={language === 'ar' ? 'نقل الطالب إلى فرع آخر' : 'Transfer Student to Branch'} description={transferTarget ? `${language === 'ar' ? transferTarget.nameAr : transferTarget.nameEn} (${transferTarget.studentNo})` : ''}>
          <form onSubmit={(e) => void handleTransfer(e)} className="space-y-4">
            <div><Label>{language === 'ar' ? 'الفرع الجديد' : 'Target Branch'}</Label><NativeSelect value={transferForm.branchId} onChange={(e) => setTransferForm({ ...transferForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
            <div><Label>{language === 'ar' ? 'الشعبة الجديدة' : 'New Section'}</Label><Input dir="ltr" value={transferForm.section} onChange={(e) => setTransferForm({ ...transferForm, section: e.target.value })} required /></div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setTransferTarget(null)}>{t.cancel}</Button><Button type="submit">{language === 'ar' ? 'تأكيد النقل' : 'Confirm Transfer'}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={bulkPromoteOpen}
        onOpenChange={setBulkPromoteOpen}
        destructive={false}
        title={language === 'ar' ? 'ترفيع جميع الطلاب المنتظمين' : 'Promote Active Cohort'}
        description={language === 'ar' ? 'سيتم ترفيع كل طالب منتظم في النطاق المحدد إلى الصف الدراسي التالي (وتخريج طلاب الصف الثاني عشر).' : 'Every active student in the selected branch scope will advance to the next grade level (Grade 12 students graduate).'}
        confirmLabel={language === 'ar' ? 'تأكيد الترفيع' : 'Promote Now'}
        cancelLabel={t.cancel}
        onConfirm={() => promoteActiveStudentsInBranch(selectedBranchId)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={language === 'ar' ? 'حذف ملف الطالب' : 'Delete Student Record'}
        description={deleteTarget ? (language === 'ar' ? `هل أنت متأكد من حذف سجل "${deleteTarget.nameAr}" نهائياً؟` : `Permanently delete "${deleteTarget.nameEn}"?`) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deleteTarget && deleteStudent(deleteTarget.id)}
      />
    </div>
  );
}
