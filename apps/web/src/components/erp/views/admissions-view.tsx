'use client';

import * as React from 'react';
import { Eye, FileCheck2, Pencil, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  FilterBar,
  type FilterVariantRecord,
  Input,
  Label,
  ListReportFloorplan,
  LovField,
  MessageStrip,
  NativeSelect,
  ObjectStatus,
  Textarea,
  VariantManager,
  countActiveFilters,
} from '@manara/ui';
import { computeAdmissionChecklist, filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { Admission, AdmissionStage, GuardianRelationship } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { StudentAvatar } from '../student-avatar';
import { StudentPhotoField } from '../student-photo-studio';
import { PIPELINE_STAGES } from './admissions/admission-labels';
import { AdmissionReviewDrawer } from './admissions/admission-review-drawer';
import { AdmissionWizardDialog } from './admissions/admission-wizard-dialog';
import {
  clearWizardDraft,
  formatDraftTime,
  loadWizardDraft,
  type AdmissionWizardDraftState,
} from './admissions/admission-wizard-draft';

export function AdmissionsView() {
  const {
    language,
    t,
    theme,
    updateTheme,
    branches,
    classes,
    admissions,
    selectedBranchId,
    setActiveSection,
    updateAdmission,
    deleteAdmission,
  } = useErp();

  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';
  const [stageFilter, setStageFilter] = React.useState<AdmissionStage | 'all'>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeVariantId, setActiveVariantId] = React.useState('all');
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [savedDraft, setSavedDraft] = React.useState<AdmissionWizardDraftState | null>(() =>
    loadWizardDraft()
  );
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
    photoUrl: undefined as string | undefined,
  });

  const branchOptions = React.useMemo(() => branches.map((branch) => ({ id: branch.id, label: isAr ? branch.nameAr : branch.nameEn })), [branches, isAr]);
  const gradeOptions = React.useMemo(() => {
    const catalogGrades = [...new Set(classes.filter((item) => item.branchId === form.branchId).map((item) => item.gradeLevel))];
    if (form.targetGrade && !catalogGrades.includes(form.targetGrade)) catalogGrades.push(form.targetGrade);
    return catalogGrades.map((grade) => ({ id: grade, label: grade }));
  }, [classes, form.branchId, form.targetGrade]);

  const branchScoped = React.useMemo(() => filterByBranch(admissions, selectedBranchId), [admissions, selectedBranchId]);
  const scoped = React.useMemo(
    () => (stageFilter === 'all' ? branchScoped : branchScoped.filter((a) => a.stage === stageFilter)),
    [branchScoped, stageFilter]
  );

  const activeReviewAdmission = React.useMemo(
    () => admissions.find((a) => a.id === reviewingId) || null,
    [admissions, reviewingId]
  );

  const builtInVariants = React.useMemo<Array<FilterVariantRecord<{ stage: string; query: string }>>>(
    () => [
      {
        id: 'all',
        name: isAr ? 'جميع طلبات القبول' : 'All Applicants',
        filters: { stage: 'all', query: '' },
        isBuiltIn: true,
        isDefault: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'ready_enroll',
        name: isAr ? 'مقبول وجاهز للقيد' : 'Ready to Enroll',
        filters: { stage: 'approved', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'interview_stage',
        name: isAr ? 'مرحلة المقابلة' : 'Interview Queue',
        filters: { stage: 'interview', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'assessment_stage',
        name: isAr ? 'قيد التقييم' : 'In Assessment',
        filters: { stage: 'assessment', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
    ],
    [isAr]
  );

  const currentFilters = React.useMemo(
    () => ({ stage: stageFilter, query: searchQuery }),
    [searchQuery, stageFilter]
  );
  const activeFilterCount = countActiveFilters(currentFilters, { stage: 'all', query: '' });

  const openNew = () => {
    setWizardOpen(true);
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
      photoUrl: adm.photoUrl,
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
          <div className="flex items-center gap-2.5 min-w-0">
            <StudentAvatar name={isAr ? r.nameAr : r.nameEn} photoUrl={r.photoUrl} size="xs" />
            <div className="min-w-0">
              <div className="font-medium text-foreground truncate">{isAr ? r.nameAr : r.nameEn}</div>
              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                <span className="truncate">{isAr ? r.guardianNameAr : r.guardianNameEn}</span>
                {gCount > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-primary shrink-0">
                    <Users className="h-3 w-3" />
                    <span className="tabular-nums">{formatNumber(gCount, language)}</span>
                  </span>
                ) : null}
              </div>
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
        <ObjectStatus
          inverted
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !form.nameAr.trim() || !form.nameEn.trim()) return;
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
      photoUrl: form.photoUrl,
    };
    confirmOperation({
      title: isAr ? 'تأكيد تعديل طلب القبول' : 'Confirm Application Update',
      description: isAr
        ? `حفظ تعديلات طلب القبول للمتقدم "${payload.nameAr}"؟`
        : `Save updates to admission application for "${payload.nameEn}"?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        await updateAdmission(editing.id, payload);
        setOpen(false);
      },
    });
  };

  const rejectedCount = branchScoped.filter((a) => a.stage === 'rejected').length;

  return (
    <ListReportFloorplan
      language={language}
      breadcrumbs={[
        { label: t.navGroups.sis },
        { label: t.admissions.title },
      ]}
      title={t.admissions.title}
      subtitle={t.admissions.subtitle}
      actions={
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          <span>{t.admissions.newApplicant}</span>
        </Button>
      }
      kpiStrip={
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse divide-border/80">
          {PIPELINE_STAGES.map((stage) => {
            const active = stageFilter === stage;
            const count = branchScoped.filter((a) => a.stage === stage).length;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(active ? 'all' : stage)}
                className={`px-4 py-3 text-start transition-colors cursor-pointer ${
                  active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted/45'
                }`}
              >
                <div className="text-[11px] font-medium text-muted-foreground">{t.admissions.stages[stage]}</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{formatNumber(count, language)}</div>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setStageFilter(stageFilter === 'rejected' ? 'all' : 'rejected')}
            className={`px-4 py-3 text-start transition-colors cursor-pointer ${
              stageFilter === 'rejected' ? 'bg-[var(--danger-surface)]' : 'hover:bg-muted/45'
            }`}
          >
            <div className="text-[11px] font-medium text-muted-foreground">{t.admissions.stages.rejected}</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--danger)]">{formatNumber(rejectedCount, language)}</div>
          </button>
        </div>
      }
      messageStrip={
        savedDraft ? (
          <MessageStrip
            tone="info"
            title={isAr ? 'توجد مسودة طلب قبول غير مكتملة' : 'Unfinished admission draft saved'}
            action={
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    clearWizardDraft();
                    setSavedDraft(null);
                  }}
                >
                  {isAr ? 'مسح المسودة' : 'Discard Draft'}
                </Button>
                <Button type="button" size="sm" onClick={() => setWizardOpen(true)}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isAr ? 'استكمال المسودة' : 'Resume Draft'}</span>
                </Button>
              </>
            }
          >
            {(isAr ? savedDraft.nameAr : savedDraft.nameEn) ? (
              <span className="me-1.5 font-medium text-foreground">
                {isAr ? savedDraft.nameAr || savedDraft.nameEn : savedDraft.nameEn || savedDraft.nameAr} ·
              </span>
            ) : null}
            <span className="tabular-nums">
              {isAr
                ? `الخطوة ${savedDraft.step} من 4 · آخر حفظ ${formatDraftTime(savedDraft.savedAt, language)}`
                : `Step ${savedDraft.step} of 4 · Last saved ${formatDraftTime(savedDraft.savedAt, language)}`}
            </span>
          </MessageStrip>
        ) : undefined
      }
      filterBar={
        <FilterBar
          language={language}
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={t.students.search}
          activeFilterCount={activeFilterCount}
          onResetFilters={() => {
            setStageFilter('all');
            setSearchQuery('');
            setActiveVariantId('all');
          }}
          density={theme.density}
          onDensityToggle={() => updateTheme({ density: theme.density === 'compact' ? 'comfortable' : 'compact' })}
          variantManager={
            <VariantManager
              language={language}
              scopeKey="admissions"
              builtInVariants={builtInVariants}
              activeVariantId={activeVariantId}
              currentFilters={currentFilters}
              onSelectVariant={(variant) => {
                setActiveVariantId(variant.id);
                setStageFilter((variant.filters.stage as AdmissionStage | 'all') || 'all');
                setSearchQuery(variant.filters.query ?? '');
              }}
            />
          }
        >
          <div className="w-full sm:w-44">
            <NativeSelect
              aria-label={t.admissions.stage}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as AdmissionStage | 'all')}
              className="h-8 text-xs"
            >
              <option value="all">{isAr ? 'جميع المراحل' : 'All Stages'}</option>
              {PIPELINE_STAGES.map((st) => (
                <option key={st} value={st}>{t.admissions.stages[st]}</option>
              ))}
              <option value="rejected">{t.admissions.stages.rejected}</option>
            </NativeSelect>
          </div>
        </FilterBar>
      }
    >
      <DataTable
        data={scoped}
        columns={columns}
        searchPlaceholder={t.students.search}
        searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.applicantNo} ${r.guardianNameAr} ${r.guardianNameEn}`}
        externalQuery={searchQuery}
        onExternalQueryChange={setSearchQuery}
        hideSearchInput
        onRowClick={(r) => openReview(r, 'overview')}
        exportFilename="manara-admissions"
        pdfTitleAr="سجل طلبات القبول والتسجيل"
        pdfTitleEn="Manara School ERP — Admissions Pipeline"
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

      {/* Multi-Step Student Admission Wizard */}
      <AdmissionWizardDialog
        open={wizardOpen}
        onOpenChange={(nextOpen) => {
          setWizardOpen(nextOpen);
          if (!nextOpen) {
            window.setTimeout(() => setSavedDraft(loadWizardDraft()), 0);
          }
        }}
        defaultBranchId={selectedBranchId}
        onDraftChange={setSavedDraft}
        onCreated={(createdId) => {
          setReviewDefaultTab('overview');
          setReviewingId(createdId);
        }}
      />

      {/* Edit Application Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={isAr ? 'تعديل طلب القبول' : 'Edit Application'}
          className="max-w-2xl"
        >
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-primary">
                {isAr ? '1. بيانات المتقدم' : '1. Applicant Information'}
              </div>
              <StudentPhotoField
                name={isAr ? form.nameAr || form.nameEn : form.nameEn || form.nameAr}
                gender={form.gender}
                photoUrl={form.photoUrl}
                language={language}
                onChange={(nextUrl) => setForm((prev) => ({ ...prev, photoUrl: nextUrl }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
                <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
                <LovField value={form.branchId} options={branchOptions} label={t.branch} placeholder={isAr ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={isAr ? 'ابحث عن فرع' : 'Search branches'} emptyMessage={isAr ? 'لا توجد فروع مطابقة' : 'No matching branches'} dir={isAr ? 'rtl' : 'ltr'} onValueChange={(option) => setForm((current) => ({ ...current, branchId: option?.id ?? current.branchId }))} />
                <LovField value={form.targetGrade} options={gradeOptions} label={t.admissions.targetGrade} placeholder={isAr ? 'اختر الصف' : 'Select grade'} searchPlaceholder={isAr ? 'ابحث عن صف' : 'Search grades'} emptyMessage={isAr ? 'لا توجد صفوف لهذا الفرع' : 'No grades for this branch'} dir="ltr" onValueChange={(option) => setForm((current) => ({ ...current, targetGrade: option?.id ?? current.targetGrade }))} />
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
                {isAr ? '2. بيانات ولي الأمر الرئيسي' : '2. Primary Guardian Details'}
              </div>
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
              <Button type="submit">{t.save}</Button>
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
    </ListReportFloorplan>
  );
}
