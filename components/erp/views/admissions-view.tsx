'use client';

import * as React from 'react';
import { ArrowRight, Plus, UserCheck } from 'lucide-react';
import { Button, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText } from '@/components/ui/primitives';
import { filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { Admission, AdmissionStage } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';

const STAGE_ORDER: AdmissionStage[] = ['inquiry', 'assessment', 'interview', 'approved', 'enrolled'];

export function AdmissionsView() {
  const { language, t, branches, admissions, selectedBranchId, addAdmission, advanceAdmissionStage, convertAdmissionToStudent } = useErp();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', targetGrade: 'Grade 10', guardianNameAr: '', guardianNameEn: '', guardianPhone: '', notes: '' });
  const scoped = React.useMemo(() => filterByBranch(admissions, selectedBranchId), [admissions, selectedBranchId]);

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
        if (r.stage === 'approved') return <Button size="sm" onClick={() => void convertAdmissionToStudent(r.id)}><UserCheck className="h-3.5 w-3.5" /><span>{t.admissions.enrollAction}</span></Button>;
        if (idx >= 0 && idx < STAGE_ORDER.length - 2) return <Button variant="outline" size="sm" onClick={() => void advanceAdmissionStage(r.id, STAGE_ORDER[idx + 1])}><span>{t.admissions.advanceAction}</span><ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" /></Button>;
        return null;
      },
    },
  ], [advanceAdmissionStage, convertAdmissionToStudent, language, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim() || !form.nameEn.trim()) return;
    await addAdmission({ nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), branchId: form.branchId, targetGrade: form.targetGrade, guardianNameAr: form.guardianNameAr.trim() || form.nameAr.trim(), guardianNameEn: form.guardianNameEn.trim() || form.nameEn.trim(), guardianPhone: form.guardianPhone.trim() || '+966 50 000 0000', assessmentScore: null, notes: form.notes.trim() });
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.admissions.title} subtitle={t.admissions.subtitle} actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /><span>{t.admissions.newApplicant}</span></Button>} />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {STAGE_ORDER.map((stage) => (<div key={stage} className="rounded-lg border border-border bg-card px-4 py-3"><div className="text-xs text-muted-foreground">{t.admissions.stages[stage]}</div><div className="mt-1 text-xl font-semibold tabular-nums">{formatNumber(scoped.filter((a) => a.stage === stage).length, language)}</div></div>))}
      </div>
      <DataTable data={scoped} columns={columns} searchPlaceholder={t.students.search} searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.applicantNo}`} exportFilename="manara-admissions" />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t.admissions.newApplicant}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
              <div><Label>{t.branch}</Label><NativeSelect value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{t.admissions.targetGrade}</Label><Input dir="ltr" value={form.targetGrade} onChange={(e) => setForm({ ...form, targetGrade: e.target.value })} required /></div>
              <div><Label>{t.students.guardianAr}</Label><Input value={form.guardianNameAr} onChange={(e) => setForm({ ...form, guardianNameAr: e.target.value })} /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
