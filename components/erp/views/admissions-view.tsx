'use client';

import * as React from 'react';
import { ArrowRight, Pencil, Plus, Trash2, UserCheck, XCircle } from 'lucide-react';
import { Button, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText, Textarea } from '@/components/ui/primitives';
import { filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { Admission, AdmissionStage } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';

const STAGE_ORDER: AdmissionStage[] = ['inquiry', 'assessment', 'interview', 'approved', 'enrolled'];

export function AdmissionsView() {
  const { language, t, branches, admissions, selectedBranchId, addAdmission, updateAdmission, advanceAdmissionStage, convertAdmissionToStudent, deleteAdmission } = useErp();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Admission | null>(null);
  const [deleting, setDeleting] = React.useState<Admission | null>(null);
  const [form, setForm] = React.useState({
    nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', targetGrade: 'Grade 10',
    guardianNameAr: '', guardianNameEn: '', guardianPhone: '', assessmentScore: '', notes: '',
  });
  const scoped = React.useMemo(() => filterByBranch(admissions, selectedBranchId), [admissions, selectedBranchId]);

  const openNew = () => {
    setEditing(null);
    setForm({ nameAr: '', nameEn: '', branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId, targetGrade: 'Grade 10', guardianNameAr: '', guardianNameEn: '', guardianPhone: '', assessmentScore: '', notes: '' });
    setOpen(true);
  };

  const openEdit = (adm: Admission) => {
    setEditing(adm);
    setForm({
      nameAr: adm.nameAr, nameEn: adm.nameEn, branchId: adm.branchId, targetGrade: adm.targetGrade,
      guardianNameAr: adm.guardianNameAr, guardianNameEn: adm.guardianNameEn, guardianPhone: adm.guardianPhone,
      assessmentScore: adm.assessmentScore === null ? '' : String(adm.assessmentScore), notes: adm.notes,
    });
    setOpen(true);
  };

  const columns: DataColumn<Admission>[] = React.useMemo(() => [
    { id: 'applicantNo', header: t.admissions.applicantNo, accessor: (r) => r.applicantNo, sortable: true, cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.applicantNo}</span> },
    { id: 'name', header: t.students.name, accessor: (r) => (language === 'ar' ? r.nameAr : r.nameEn), sortable: true, cell: (r) => <div><div className="font-medium text-foreground">{language === 'ar' ? r.nameAr : r.nameEn}</div><div className="text-xs text-muted-foreground">{language === 'ar' ? r.guardianNameAr : r.guardianNameEn}</div></div> },
    { id: 'targetGrade', header: t.admissions.targetGrade, accessor: (r) => r.targetGrade, cell: (r) => <span dir="ltr" className="text-xs">{r.targetGrade}</span> },
    { id: 'score', header: t.admissions.score, accessor: (r) => r.assessmentScore ?? -1, sortable: true, align: 'end', cell: (r) => <span className="tabular-nums text-xs">{r.assessmentScore !== null ? `${formatNumber(r.assessmentScore, language)}%` : '—'}</span> },
    { id: 'submittedDate', header: t.date, accessor: (r) => r.submittedDate, sortable: true, cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.submittedDate}</span> },
    { id: 'stage', header: t.admissions.stage, accessor: (r) => r.stage, cell: (r) => <StatusText tone={r.stage === 'enrolled' || r.stage === 'approved' ? 'success' : r.stage === 'rejected' ? 'danger' : r.stage === 'interview' ? 'primary' : 'warning'} label={t.admissions.stages[r.stage]} /> },
    {
      id: 'actions', header: t.actions, align: 'end',
      cell: (r) => {
        const idx = STAGE_ORDER.indexOf(r.stage);
        return (
          <div className="inline-flex items-center gap-1">
            {r.stage === 'approved' ? <Button size="sm" onClick={() => void convertAdmissionToStudent(r.id)}><UserCheck className="h-3.5 w-3.5" /><span>{t.admissions.enrollAction}</span></Button> : null}
            {idx >= 0 && idx < STAGE_ORDER.length - 2 ? <Button variant="outline" size="sm" onClick={() => void advanceAdmissionStage(r.id, STAGE_ORDER[idx + 1])}><span>{t.admissions.advanceAction}</span><ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Button> : null}
            {r.stage !== 'enrolled' && r.stage !== 'rejected' ? <Button variant="ghost" size="icon" className="h-7 w-7 text-[var(--warning)]" onClick={() => void advanceAdmissionStage(r.id, 'rejected')} aria-label={t.reject}><XCircle className="h-3.5 w-3.5" /></Button> : null}
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(r)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
          </div>
        );
      },
    },
  ], [advanceAdmissionStage, convertAdmissionToStudent, language, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim() || !form.nameEn.trim()) return;
    const score = form.assessmentScore.trim() === '' ? null : Math.max(0, Math.min(100, Number(form.assessmentScore)));
    const payload = {
      nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), branchId: form.branchId, targetGrade: form.targetGrade,
      guardianNameAr: form.guardianNameAr.trim() || form.nameAr.trim(),
      guardianNameEn: form.guardianNameEn.trim() || form.nameEn.trim(),
      guardianPhone: form.guardianPhone.trim() || '+966 50 000 0000',
      assessmentScore: Number.isFinite(score) ? score : null,
      notes: form.notes.trim(),
    };
    if (editing) await updateAdmission(editing.id, payload);
    else await addAdmission(payload);
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.admissions.title} subtitle={t.admissions.subtitle} actions={<Button onClick={openNew}><Plus className="h-4 w-4" /><span>{t.admissions.newApplicant}</span></Button>} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {STAGE_ORDER.map((stage) => (<div key={stage} className="rounded-lg border border-border bg-card px-4 py-3"><div className="text-xs text-muted-foreground">{t.admissions.stages[stage]}</div><div className="mt-1 text-xl font-semibold tabular-nums">{formatNumber(scoped.filter((a) => a.stage === stage).length, language)}</div></div>))}
      </div>
      <DataTable data={scoped} columns={columns} searchPlaceholder={t.students.search} searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.applicantNo}`} exportFilename="manara-admissions" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? (language === 'ar' ? 'تعديل طلب القبول' : 'Edit Application') : t.admissions.newApplicant}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
              <div><Label>{t.branch}</Label><NativeSelect value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{t.admissions.targetGrade}</Label><Input dir="ltr" value={form.targetGrade} onChange={(e) => setForm({ ...form, targetGrade: e.target.value })} required /></div>
              <div><Label>{t.students.guardianAr}</Label><Input value={form.guardianNameAr} onChange={(e) => setForm({ ...form, guardianNameAr: e.target.value })} /></div>
              <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={form.guardianNameEn} onChange={(e) => setForm({ ...form, guardianNameEn: e.target.value })} /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></div>
              <div><Label>{t.admissions.score} (0–100)</Label><Input dir="ltr" type="number" min={0} max={100} value={form.assessmentScore} onChange={(e) => setForm({ ...form, assessmentScore: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>{language === 'ar' ? 'ملاحظات اللجنة' : 'Committee Notes'}</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit">{editing ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={language === 'ar' ? 'حذف طلب القبول' : 'Delete Application'}
        description={deleting ? (language === 'ar' ? `حذف طلب "${deleting.nameAr}" نهائياً؟` : `Permanently delete application for "${deleting.nameEn}"?`) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deleting && deleteAdmission(deleting.id)}
      />
    </div>
  );
}
