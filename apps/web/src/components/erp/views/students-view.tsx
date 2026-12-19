'use client';

import * as React from 'react';
import { ArrowRightLeft, ArrowUpCircle, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText } from '@/components/ui/primitives';
import { filterByBranch, formatNumber, getNextGradeLevel } from '@/lib/erp/domain';
import type { Student } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useOperationConfirm } from '../operation-confirm-context';
import { useErp } from '../store';
import { SisSubnav } from '@/modules/sis/components/sis-subnav';
import { Student360Page } from '@/modules/sis/components/student-360-page';

export function StudentsView() {
  const {
    language, t, branches, students, selectedBranchId, selectedStudent360Id, setSelectedStudent360Id, openStudent360,
    addStudent, updateStudent, transferStudent, promoteActiveStudentsInBranch, deleteStudent,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();

  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingStudent, setEditingStudent] = React.useState<Student | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<Student | null>(null);
  const [transferForm, setTransferForm] = React.useState({ branchId: branches[0]?.id || 'br-riyadh', section: '10-A' });
  const [deleteTarget, setDeleteTarget] = React.useState<Student | null>(null);
  const [bulkPromoteOpen, setBulkPromoteOpen] = React.useState(false);

  const [form, setForm] = React.useState({
    nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', gradeLevel: 'Grade 10', section: '10-A',
    guardianNameAr: '', guardianNameEn: '', guardianPhone: '', guardianEmail: '',
    gender: 'male' as 'male' | 'female', status: 'active' as Student['status'], autoGenerateInvoices: true,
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
      guardianPhone: '', guardianEmail: '', gender: 'male', status: 'active', autoGenerateInvoices: true,
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingStudent(s);
    setForm({
      nameAr: s.nameAr, nameEn: s.nameEn, branchId: s.branchId, gradeLevel: s.gradeLevel, section: s.section,
      guardianNameAr: s.guardianNameAr, guardianNameEn: s.guardianNameEn, guardianPhone: s.guardianPhone,
      guardianEmail: s.guardianEmail, gender: s.gender, status: s.status, autoGenerateInvoices: false,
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
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openStudent360(r.id)} aria-label={t.students.viewProfile}><Eye className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setTransferTarget(r); setTransferForm({ branchId: branches.find((b) => b.id !== r.branchId)?.id || r.branchId, section: r.section }); }} aria-label={language === 'ar' ? 'نقل فرع' : 'Transfer'}><ArrowRightLeft className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(r)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ], [branchName, branches, language, openStudent360, t]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim() || !form.nameEn.trim() || !form.guardianNameAr.trim()) return;
    const payload = {
      nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), branchId: form.branchId, gradeLevel: form.gradeLevel,
      section: form.section.trim() || '10-A', guardianNameAr: form.guardianNameAr.trim(),
      guardianNameEn: form.guardianNameEn.trim() || form.guardianNameAr.trim(),
      guardianPhone: form.guardianPhone.trim() || '+966 50 000 0000', guardianEmail: form.guardianEmail.trim() || 'guardian@manara.edu.sa',
      gender: form.gender, dob: editingStudent?.dob || '2011-05-15', status: form.status,
    };
    confirmOperation({
      title: editingStudent
        ? (language === 'ar' ? 'تأكيد تعديل بيانات الطالب' : 'Confirm Student Update')
        : (language === 'ar' ? 'تأكيد تسجيل طالب جديد' : 'Confirm Student Registration'),
      description: editingStudent
        ? (language === 'ar' ? `هل تريد حفظ التعديلات على ملف "${payload.nameAr}"؟` : `Save changes to "${payload.nameEn}"?`)
        : (language === 'ar' ? `سيتم إنشاء ملف الطالب "${payload.nameAr}" في ${payload.gradeLevel}.` : `Create student record "${payload.nameEn}" in ${payload.gradeLevel}?`),
      confirmLabel: editingStudent ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingStudent) await updateStudent(editingStudent.id, payload);
        else await addStudent(payload, { autoGenerateInvoices: form.autoGenerateInvoices });
        setFormOpen(false);
      },
    });
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    const targetBranchName = branchName(transferForm.branchId);
    confirmOperation({
      title: language === 'ar' ? 'تأكيد نقل الطالب' : 'Confirm Branch Transfer',
      description: language === 'ar'
        ? `نقل الطالب "${transferTarget.nameAr}" إلى فرع "${targetBranchName}" (شعبة ${transferForm.section.trim() || transferTarget.section})؟`
        : `Transfer "${transferTarget.nameEn}" to "${targetBranchName}" (section ${transferForm.section.trim() || transferTarget.section})?`,
      confirmLabel: language === 'ar' ? 'تأكيد النقل' : 'Confirm Transfer',
      destructive: false,
      onConfirm: async () => {
        await transferStudent(transferTarget.id, transferForm.branchId, transferForm.section.trim() || transferTarget.section);
        setTransferTarget(null);
      },
    });
  };

  if (selectedStudent360Id) {
    return (
      <div className="space-y-6">
        <SisSubnav />
        <Student360Page
          studentId={selectedStudent360Id}
          onBack={() => setSelectedStudent360Id(null)}
          onSelectStudent={(id) => openStudent360(id)}
        />
      </div>
    );
  }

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
      <SisSubnav />
      <DataTable
        data={scoped} columns={columns} searchPlaceholder={t.students.search}
        searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.studentNo} ${r.guardianNameAr} ${r.guardianNameEn}`}
        onRowClick={(r) => openStudent360(r.id)} exportFilename="manara-students"
        toolbarRight={<div className="w-36"><NativeSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 text-xs"><option value="all">{t.filterAll}</option><option value="active">{t.students.active}</option><option value="graduated">{t.students.graduated}</option><option value="transferred">{t.students.transferred}</option><option value="inactive">{t.students.inactive}</option></NativeSelect></div>}
      />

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
            {!editingStudent ? (
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.autoGenerateInvoices}
                  onChange={(e) => setForm({ ...form, autoGenerateInvoices: e.target.checked })}
                />
                <span>
                  {language === 'ar'
                    ? 'إصدار فواتير الرسوم والأقساط تلقائياً حسب خطة الصف والفرع (مع تطبيق خصم الإخوة إن وجد)'
                    : 'Auto-generate term fee invoice & installments for this branch/grade (with sibling discount)'}
                </span>
              </label>
            ) : null}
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
