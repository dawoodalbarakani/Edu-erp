'use client';

import * as React from 'react';
import { Eye, FileCheck2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Textarea,
} from '@/components/ui/primitives';
import { computeAdmissionChecklist, filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { Admission, AdmissionStage, GuardianRelationship } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { PIPELINE_STAGES, RELATIONSHIP_LABELS } from './admissions/admission-labels';
import { AdmissionReviewDrawer } from './admissions/admission-review-drawer';

export function AdmissionsView() {
  const {
    language,
    t,
    branches,
    guardians,
    admissions,
    selectedBranchId,
    setActiveSection,
    addAdmission,
    updateAdmission,
    deleteAdmission,
  } = useErp();

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const [stageFilter, setStageFilter] = React.useState<AdmissionStage | 'all'>('all');
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Admission | null>(null);
  const [deleting, setDeleting] = React.useState<Admission | null>(null);
  const [reviewingId, setReviewingId] = React.useState<string | null>(null);
  const [reviewDefaultTab, setReviewDefaultTab] = React.useState<'overview' | 'documents' | 'guardians' | 'timeline'>('overview');

  const [form, setForm] = React.useState({
    nameAr: '',
    nameEn: '',
    branchId: branches[0]?.id || 'br-riyadh',
    targetGrade: 'Grade 10',
    gender: 'male' as 'male' | 'female',
    dob: '',
    nationality: 'Saudi',
    previousSchool: '',
    existingGuardianId: '',
    guardianRelationship: 'father' as GuardianRelationship,
    guardianNameAr: '',
    guardianNameEn: '',
    guardianPhone: '',
    guardianEmail: '',
    assessmentScore: '',
    interviewDate: '',
    notes: '',
  });

  const branchScoped = React.useMemo(() => filterByBranch(admissions, selectedBranchId), [admissions, selectedBranchId]);
  const scoped = React.useMemo(
    () => (stageFilter === 'all' ? branchScoped : branchScoped.filter((a) => a.stage === stageFilter)),
    [branchScoped, stageFilter]
  );

  const activeReviewAdmission = React.useMemo(
    () => admissions.find((a) => a.id === reviewingId) || null,
    [admissions, reviewingId]
  );

  const openNew = () => {
    setEditing(null);
    setForm({
      nameAr: '',
      nameEn: '',
      branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId,
      targetGrade: 'Grade 10',
      gender: 'male',
      dob: '',
      nationality: 'Saudi',
      previousSchool: '',
      existingGuardianId: '',
      guardianRelationship: 'father',
      guardianNameAr: '',
      guardianNameEn: '',
      guardianPhone: '',
      guardianEmail: '',
      assessmentScore: '',
      interviewDate: '',
      notes: '',
    });
    setOpen(true);
  };

  const openEdit = (adm: Admission) => {
    setEditing(adm);
    setForm({
      nameAr: adm.nameAr,
      nameEn: adm.nameEn,
      branchId: adm.branchId,
      targetGrade: adm.targetGrade,
      gender: adm.gender || 'male',
      dob: adm.dob || '',
      nationality: adm.nationality || '',
      previousSchool: adm.previousSchool || '',
      existingGuardianId: '',
      guardianRelationship: 'father',
      guardianNameAr: adm.guardianNameAr,
      guardianNameEn: adm.guardianNameEn,
      guardianPhone: adm.guardianPhone,
      guardianEmail: adm.guardianEmail || '',
      assessmentScore: adm.assessmentScore === null ? '' : String(adm.assessmentScore),
      interviewDate: adm.interviewDate || '',
      notes: adm.notes,
    });
    setOpen(true);
  };

  const openReview = (adm: Admission, tab: 'overview' | 'documents' | 'guardians' | 'timeline' = 'overview') => {
    setReviewDefaultTab(tab);
    setReviewingId(adm.id);
  };

  const columns: DataColumn<Admission>[] = React.useMemo(() => [
    {
      id: 'applicantNo',
      header: t.admissions.applicantNo,
      accessor: (r) => r.applicantNo,
      sortable: true,
      cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.applicantNo}</span>,
    },
    {
      id: 'name',
      header: t.students.name,
      accessor: (r) => (isAr ? r.nameAr : r.nameEn),
      sortable: true,
      cell: (r) => {
        const gCount = (r.linkedGuardians ?? []).length;
        return (
          <div>
            <div className="font-medium text-foreground">{isAr ? r.nameAr : r.nameEn}</div>
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <span>{isAr ? r.guardianNameAr : r.guardianNameEn}</span>
              {gCount > 0 ? (
                <span className="inline-flex items-center gap-0.5 text-[11px] text-primary">
                  <Users className="h-3 w-3" />
                  <span className="tabular-nums">{formatNumber(gCount, language)}</span>
                </span>
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      id: 'targetGrade',
      header: t.admissions.targetGrade,
      accessor: (r) => r.targetGrade,
      cell: (r) => <span dir="ltr" className="text-xs">{r.targetGrade}</span>,
    },
    {
      id: 'readiness',
      header: isAr ? 'المستندات / الجاهزية' : 'Docs & Readiness',
      accessor: (r) => computeAdmissionChecklist(r).completionPercent,
      sortable: true,
      cell: (r) => {
        const chk = computeAdmissionChecklist(r);
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openReview(r, 'documents');
            }}
            className="w-32 text-start space-y-1 group cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 text-muted-foreground group-hover:text-foreground">
                <FileCheck2 className="h-3 w-3" />
                <span className="tabular-nums">{chk.verifiedRequiredCount}/{chk.requiredTotal}</span>
              </span>
              <span className="font-medium tabular-nums">{chk.completionPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
              <div
                className={`h-full transition-all ${
                  chk.completionPercent >= 90
                    ? 'bg-[var(--success)]'
                    : chk.completionPercent >= 50
                      ? 'bg-primary'
                      : 'bg-[var(--warning)]'
                }`}
                style={{ width: `${chk.completionPercent}%` }}
              />
            </div>
          </button>
        );
      },
    },
    {
      id: 'score',
      header: t.admissions.score,
      accessor: (r) => r.assessmentScore ?? -1,
      sortable: true,
      align: 'end',
      cell: (r) => (
        <span className="tabular-nums text-xs">
          {r.assessmentScore !== null ? `${formatNumber(r.assessmentScore, language)}%` : '—'}
        </span>
      ),
    },
    {
      id: 'stage',
      header: t.admissions.stage,
      accessor: (r) => r.stage,
      cell: (r) => (
        <StatusText
          tone={
            r.stage === 'enrolled' || r.stage === 'approved'
              ? 'success'
              : r.stage === 'rejected'
                ? 'danger'
                : r.stage === 'interview'
                  ? 'primary'
                  : 'warning'
          }
          label={t.admissions.stages[r.stage]}
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => openReview(r, 'overview')}>
            <Eye className="h-3.5 w-3.5" />
            <span>{isAr ? 'مراجعة' : 'Review'}</span>
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)} aria-label={t.edit}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive"
            onClick={() => setDeleting(r)}
            aria-label={t.delete}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [isAr, language, t]);

  const handleExistingGuardianSelect = (guardianId: string) => {
    const grd = guardians.find((g) => g.id === guardianId);
    if (!grd) {
      setForm((prev) => ({ ...prev, existingGuardianId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      existingGuardianId: guardianId,
      guardianNameAr: grd.fullNameAr,
      guardianNameEn: grd.fullNameEn,
      guardianPhone: grd.phone,
      guardianEmail: grd.email,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameAr.trim() || !form.nameEn.trim()) return;
    const score =
      form.assessmentScore.trim() === ''
        ? null
        : Math.max(0, Math.min(100, Number(form.assessmentScore)));
    const payload = {
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      branchId: form.branchId,
      targetGrade: form.targetGrade.trim() || 'Grade 10',
      gender: form.gender,
      dob: form.dob || undefined,
      nationality: form.nationality.trim() || undefined,
      previousSchool: form.previousSchool.trim() || undefined,
      guardianNameAr: form.guardianNameAr.trim() || form.nameAr.trim(),
      guardianNameEn: form.guardianNameEn.trim() || form.nameEn.trim(),
      guardianPhone: form.guardianPhone.trim() || '+966 50 000 0000',
      guardianEmail: form.guardianEmail.trim() || undefined,
      assessmentScore: score !== null && Number.isFinite(score) ? score : null,
      interviewDate: form.interviewDate || undefined,
      notes: form.notes.trim(),
    };
    confirmOperation({
      title: editing
        ? (isAr ? 'تأكيد تعديل طلب القبول' : 'Confirm Application Update')
        : (isAr ? 'تأكيد إنشاء طلب قبول جديد' : 'Confirm New Application'),
      description: isAr
        ? `${editing ? 'حفظ تعديلات' : 'إنشاء'} طلب القبول للمتقدم "${payload.nameAr}"؟`
        : `${editing ? 'Save updates to' : 'Create'} admission application for "${payload.nameEn}"?`,
      confirmLabel: editing ? t.save : (isAr ? 'إنشاء الطلب' : 'Create Application'),
      destructive: false,
      onConfirm: async () => {
        if (editing) {
          await updateAdmission(editing.id, payload);
        } else {
          const createdId = await addAdmission(
            payload,
            form.existingGuardianId
              ? { guardianId: form.existingGuardianId, relationship: form.guardianRelationship }
              : undefined
          );
          setOpen(false);
          setReviewDefaultTab('documents');
          setReviewingId(createdId);
          return;
        }
        setOpen(false);
      },
    });
  };

  const rejectedCount = branchScoped.filter((a) => a.stage === 'rejected').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.admissions.title}
        subtitle={t.admissions.subtitle}
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            <span>{t.admissions.newApplicant}</span>
          </Button>
        }
      />

      {/* Interactive Stage Pipeline Filter Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {PIPELINE_STAGES.map((stage) => {
          const active = stageFilter === stage;
          const count = branchScoped.filter((a) => a.stage === stage).length;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(active ? 'all' : stage)}
              className={`rounded-lg border px-4 py-3 text-start transition-colors cursor-pointer ${
                active ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="text-xs text-muted-foreground">{t.admissions.stages[stage]}</div>
              <div className="mt-1 text-xl font-semibold tabular-nums">{formatNumber(count, language)}</div>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setStageFilter(stageFilter === 'rejected' ? 'all' : 'rejected')}
          className={`rounded-lg border px-4 py-3 text-start transition-colors cursor-pointer ${
            stageFilter === 'rejected' ? 'border-[var(--danger)] bg-[var(--danger)]/5' : 'border-border bg-card hover:bg-muted/40'
          }`}
        >
          <div className="text-xs text-muted-foreground">{t.admissions.stages.rejected}</div>
          <div className="mt-1 text-xl font-semibold tabular-nums">{formatNumber(rejectedCount, language)}</div>
        </button>
      </div>

      <DataTable
        data={scoped}
        columns={columns}
        searchPlaceholder={t.students.search}
        searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.applicantNo} ${r.guardianNameAr} ${r.guardianNameEn}`}
        onRowClick={(r) => openReview(r, 'overview')}
        exportFilename="manara-admissions"
        toolbarRight={
          stageFilter !== 'all' ? (
            <Button variant="ghost" size="sm" onClick={() => setStageFilter('all')}>
              {isAr ? 'عرض جميع المراحل' : 'Show All Stages'}
            </Button>
          ) : undefined
        }
      />

      {/* Full Review Drawer */}
      <AdmissionReviewDrawer
        admission={activeReviewAdmission}
        open={Boolean(activeReviewAdmission)}
        onOpenChange={(o) => !o && setReviewingId(null)}
        defaultTab={reviewDefaultTab}
        onOpenEnrolledStudent={() => {
          setReviewingId(null);
          setActiveSection('students');
        }}
      />

      {/* New / Edit Application Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={editing ? (isAr ? 'تعديل طلب القبول' : 'Edit Application') : t.admissions.newApplicant}
          description={
            editing
              ? undefined
              : isAr
                ? 'بعد إنشاء الطلب يمكنك رفع المستندات وربط أولياء أمور إضافيين مباشرة من نافذة المراجعة.'
                : 'After submission, you can upload documents and link additional guardians in the review drawer.'
          }
          className="max-w-2xl"
        >
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-primary">
                {isAr ? '1. بيانات المتقدم' : '1. Applicant Information'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
                <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
                <div><Label>{t.branch}</Label><NativeSelect value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
                <div><Label>{t.admissions.targetGrade}</Label><Input dir="ltr" value={form.targetGrade} onChange={(e) => setForm({ ...form, targetGrade: e.target.value })} required /></div>
                <div><Label>{isAr ? 'الجنس' : 'Gender'}</Label><NativeSelect value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'male' | 'female' })}><option value="male">{isAr ? 'ذكر' : 'Male'}</option><option value="female">{isAr ? 'أنثى' : 'Female'}</option></NativeSelect></div>
                <div><Label>{isAr ? 'تاريخ الميلاد' : 'Date of Birth'}</Label><Input dir="ltr" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></div>
                <div><Label>{isAr ? 'الجنسية' : 'Nationality'}</Label><Input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} /></div>
                <div><Label>{isAr ? 'المدرسة السابقة' : 'Previous School'}</Label><Input value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} /></div>
                <div><Label>{t.admissions.score} (0–100)</Label><Input dir="ltr" type="number" min={0} max={100} value={form.assessmentScore} onChange={(e) => setForm({ ...form, assessmentScore: e.target.value })} /></div>
                <div><Label>{isAr ? 'موعد المقابلة' : 'Interview Date'}</Label><Input dir="ltr" type="date" value={form.interviewDate} onChange={(e) => setForm({ ...form, interviewDate: e.target.value })} /></div>
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="text-xs font-semibold text-primary">
                {isAr ? '2. ولي الأمر الرئيسي (ربط أو إدخال جديد)' : '2. Primary Guardian (Link Existing or Enter New)'}
              </div>
              {!editing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <Label>{isAr ? 'اختيار ولي أمر مسجل (اختياري للإخوة)' : 'Link Existing Guardian (Optional for Siblings)'}</Label>
                    <NativeSelect value={form.existingGuardianId} onChange={(e) => handleExistingGuardianSelect(e.target.value)}>
                      <option value="">{isAr ? '— إدخال بيانات ولي أمر جديدة —' : '— Enter new guardian details —'}</option>
                      {guardians.map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr ? g.fullNameAr : g.fullNameEn} ({g.phone})
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'صلة القرابة' : 'Relationship'}</Label>
                    <NativeSelect
                      value={form.guardianRelationship}
                      onChange={(e) => setForm({ ...form, guardianRelationship: e.target.value as GuardianRelationship })}
                    >
                      {(Object.keys(RELATIONSHIP_LABELS) as GuardianRelationship[]).map((rel) => (
                        <option key={rel} value={rel}>{isAr ? RELATIONSHIP_LABELS[rel].ar : RELATIONSHIP_LABELS[rel].en}</option>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><Label>{t.students.guardianAr}</Label><Input value={form.guardianNameAr} onChange={(e) => setForm({ ...form, guardianNameAr: e.target.value })} /></div>
                <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={form.guardianNameEn} onChange={(e) => setForm({ ...form, guardianNameEn: e.target.value })} /></div>
                <div><Label>{t.students.phone}</Label><Input dir="ltr" value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></div>
                <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} /></div>
                <div className="sm:col-span-2"><Label>{isAr ? 'ملاحظات اللجنة' : 'Committee Notes'}</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{editing ? t.save : (isAr ? 'إنشاء وفتح المراجعة' : 'Create & Open Review')}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={isAr ? 'حذف طلب القبول' : 'Delete Application'}
        description={deleting ? (isAr ? `حذف طلب "${deleting.nameAr}" نهائياً؟` : `Permanently delete application for "${deleting.nameEn}"?`) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deleting && deleteAdmission(deleting.id)}
      />
    </div>
  );
}
