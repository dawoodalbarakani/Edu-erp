'use client';

import * as React from 'react';
import { ArrowRightLeft, ArrowUpCircle, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  FacetGrid,
  FilterBar,
  type FilterVariantRecord,
  Input,
  Label,
  ListReportFloorplan,
  LovField,
  NativeSelect,
  ObjectStatus,
  VariantManager,
  countActiveFilters,
} from '@manara/ui';
import { filterByBranch, formatNumber, getNextGradeLevel } from '@/lib/erp/domain';
import type { Student } from '@/lib/erp/types';
import { DataTable, type DataColumn } from '../data-table';
import { useOperationConfirm } from '../operation-confirm-context';
import { useErp } from '../store';
import { StudentAvatar } from '../student-avatar';
import { StudentPhotoField } from '../student-photo-studio';
import { SisSubnav } from '@/modules/sis/components/sis-subnav';
import { Student360Page } from '@/modules/sis/components/student-360-page';
import { useSis } from '@/modules/sis/hooks/use-sis-store';

export function StudentsView() {
  const {
    language, t, theme, updateTheme, branches, students, classes, selectedBranchId, selectedStudent360Id, setSelectedStudent360Id, openStudent360,
    addStudent, updateStudent, transferStudent, promoteActiveStudentsInBranch, deleteStudent,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const { recordTransfer } = useSis();
  const isAr = language === 'ar';

  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeVariantId, setActiveVariantId] = React.useState('all');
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
    photoUrl: undefined as string | undefined,
  });

  const branchScoped = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const scoped = React.useMemo(() => {
    if (statusFilter === 'all') return branchScoped;
    if (statusFilter === 'low_attendance') return branchScoped.filter((s) => s.attendanceRate < 92);
    if (statusFilter === 'honors') return branchScoped.filter((s) => s.gpa >= 3.75);
    return branchScoped.filter((s) => s.status === statusFilter);
  }, [branchScoped, statusFilter]);

  const builtInVariants = React.useMemo<Array<FilterVariantRecord<{ status: string; query: string }>>>(
    () => [
      {
        id: 'all',
        name: isAr ? 'جميع الطلاب' : 'All Students',
        filters: { status: 'all', query: '' },
        isBuiltIn: true,
        isDefault: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'active_only',
        name: isAr ? 'المنتظمون حالياً' : 'Active Enrollment',
        filters: { status: 'active', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'honors',
        name: isAr ? 'المتفوقون (معدل 3.75+)' : 'Honor Roll (3.75+ GPA)',
        filters: { status: 'honors', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
      {
        id: 'low_attendance',
        name: isAr ? 'بحاجة لمتابعة الحضور' : 'Attendance Watch (<92%)',
        filters: { status: 'low_attendance', query: '' },
        isBuiltIn: true,
        updatedAt: '2026-12-01',
      },
    ],
    [isAr]
  );

  const currentFilters = React.useMemo(() => ({ status: statusFilter, query: searchQuery }), [searchQuery, statusFilter]);
  const activeFilterCount = countActiveFilters(currentFilters, { status: 'all', query: '' });

  const branchOptions = React.useMemo(() => branches.map((branch) => ({
    id: branch.id,
    label: language === 'ar' ? branch.nameAr : branch.nameEn,
  })), [branches, language]);
  const gradeOptions = React.useMemo(() => Array.from(new Set(
    classes.filter((item) => item.branchId === form.branchId).map((item) => item.gradeLevel)
  )).sort().map((grade) => ({ id: grade, label: grade })).concat(
    form.gradeLevel && !classes.some((item) => item.branchId === form.branchId && item.gradeLevel === form.gradeLevel)
      ? [{ id: form.gradeLevel, label: form.gradeLevel }] : []
  ), [classes, form.branchId, form.gradeLevel]);
  const sectionOptions = React.useMemo(() => classes
    .filter((item) => item.branchId === form.branchId && item.gradeLevel === form.gradeLevel)
    .map((item) => ({ id: item.section, label: item.section, description: item.room ? `${isAr ? 'الغرفة' : 'Room'}: ${item.room}` : undefined }))
    .concat(form.section && !classes.some((item) => item.branchId === form.branchId && item.gradeLevel === form.gradeLevel && item.section === form.section)
      ? [{ id: form.section, label: form.section, description: undefined }] : []),
  [classes, form.branchId, form.gradeLevel, form.section, isAr]);
  const transferSectionOptions = React.useMemo(() => classes
    .filter((item) => item.branchId === transferForm.branchId && item.gradeLevel === (transferTarget?.gradeLevel ?? ''))
    .map((item) => ({ id: item.section, label: item.section, description: item.room ? `${isAr ? 'الغرفة' : 'Room'}: ${item.room}` : undefined }))
    .concat(transferForm.section && !classes.some((item) => item.branchId === transferForm.branchId && item.gradeLevel === (transferTarget?.gradeLevel ?? '') && item.section === transferForm.section)
      ? [{ id: transferForm.section, label: transferForm.section, description: undefined }] : []),
  [classes, isAr, transferForm.branchId, transferForm.section, transferTarget?.gradeLevel]);

  const branchName = React.useCallback((branchId: string) => {
    const b = branches.find((item) => item.id === branchId);
    return b ? (language === 'ar' ? b.nameAr : b.nameEn) : branchId;
  }, [branches, language]);

  const openAdd = () => {
    setEditingStudent(null);
    setForm({
      nameAr: '', nameEn: '', branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId,
      gradeLevel: 'Grade 10', section: '10-A', guardianNameAr: '', guardianNameEn: '',
      guardianPhone: '', guardianEmail: '', gender: 'male', status: 'active', autoGenerateInvoices: true, photoUrl: undefined,
    });
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingStudent(s);
    setForm({
      nameAr: s.nameAr, nameEn: s.nameEn, branchId: s.branchId, gradeLevel: s.gradeLevel, section: s.section,
      guardianNameAr: s.guardianNameAr, guardianNameEn: s.guardianNameEn, guardianPhone: s.guardianPhone,
      guardianEmail: s.guardianEmail, gender: s.gender, status: s.status, autoGenerateInvoices: false, photoUrl: s.photoUrl,
    });
    setFormOpen(true);
  };

  const columns: DataColumn<Student>[] = React.useMemo(() => [
    { id: 'studentNo', header: t.students.studentNo, accessor: (r) => r.studentNo, sortable: true, cell: (r) => <span dir="ltr" className="font-mono text-xs text-muted-foreground">{r.studentNo}</span> },
    {
      id: 'name', header: t.students.name, accessor: (r) => (language === 'ar' ? r.nameAr : r.nameEn), sortable: true,
      cell: (r) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <StudentAvatar name={language === 'ar' ? r.nameAr : r.nameEn} photoUrl={r.photoUrl} size="xs" />
          <div className="min-w-0">
            <div className="font-medium text-foreground truncate">{language === 'ar' ? r.nameAr : r.nameEn}</div>
            <div className="text-xs text-muted-foreground truncate">{branchName(r.branchId)}</div>
          </div>
        </div>
      ),
    },
    { id: 'grade', header: t.students.grade, accessor: (r) => `${r.gradeLevel} ${r.section}`, sortable: true, cell: (r) => <span dir="ltr" className="text-xs tabular-nums">{r.gradeLevel} · {r.section}</span> },
    { id: 'guardian', header: t.students.guardian, accessor: (r) => (language === 'ar' ? r.guardianNameAr : r.guardianNameEn), cell: (r) => <div><div className="text-xs text-foreground">{language === 'ar' ? r.guardianNameAr : r.guardianNameEn}</div><div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">{r.guardianPhone}</div></div> },
    { id: 'gpa', header: t.students.gpa, accessor: (r) => r.gpa, sortable: true, align: 'end', cell: (r) => <span className="font-medium tabular-nums">{formatNumber(r.gpa, language, 2)}</span> },
    { id: 'attendance', header: t.students.attendance, accessor: (r) => r.attendanceRate, sortable: true, align: 'end', cell: (r) => <span className={r.attendanceRate < 90 ? 'tabular-nums font-semibold text-[var(--danger)]' : 'tabular-nums'}>{formatNumber(r.attendanceRate, language, 1)}%</span> },
    { id: 'status', header: t.status, accessor: (r) => r.status, cell: (r) => <ObjectStatus inverted tone={r.status === 'active' ? 'success' : r.status === 'graduated' ? 'primary' : 'warning'} label={t.students[r.status]} /> },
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
      photoUrl: form.photoUrl,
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
        const nextSection = transferForm.section.trim() || transferTarget.section;
        await transferStudent(transferTarget.id, transferForm.branchId, nextSection);
        if (transferForm.branchId !== transferTarget.branchId || nextSection.toLowerCase() !== transferTarget.section.toLowerCase()) {
          await recordTransfer({
            studentId: transferTarget.id,
            toBranchId: transferForm.branchId,
            toSection: nextSection,
            reason: language === 'ar' ? 'نقل إداري من دليل الطلاب' : 'Administrative transfer from directory',
          });
        }
        setTransferTarget(null);
      },
    });
  };

  if (selectedStudent360Id) {
    return (
      <div className="space-y-5">
        <SisSubnav />
        <Student360Page
          studentId={selectedStudent360Id}
          onBack={() => setSelectedStudent360Id(null)}
          onSelectStudent={(id) => openStudent360(id)}
        />
      </div>
    );
  }

  const activeCount = branchScoped.filter((s) => s.status === 'active').length;
  const honorsCount = branchScoped.filter((s) => s.gpa >= 3.75).length;
  const lowAttCount = branchScoped.filter((s) => s.attendanceRate < 92).length;

  return (
    <div className="space-y-5">
      <SisSubnav />
      <ListReportFloorplan
        language={language}
        breadcrumbs={[
          { label: t.navGroups.sis },
        ]}
        title={t.students.title}
        subtitle={t.students.subtitle}
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkPromoteOpen(true)}>
              <ArrowUpCircle className="h-4 w-4" />
              <span>{language === 'ar' ? 'ترفيع الطلاب' : 'Promote Cohort'}</span>
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              <span>{t.students.addBtn}</span>
            </Button>
          </>
        }
        kpiStrip={
          <FacetGrid
            variant="inline"
            columns={4}
            className="border-t-0 bg-transparent"
            items={[
              { key: 'total', label: isAr ? 'إجمالي الطلاب' : 'Total Directory', value: formatNumber(branchScoped.length, language) },
              { key: 'active', label: t.students.active, value: formatNumber(activeCount, language), tone: 'success' },
              { key: 'honors', label: isAr ? 'قائمة التفوق (3.75+)' : 'Honor Roll (3.75+)', value: formatNumber(honorsCount, language), tone: 'primary' },
              { key: 'watch', label: isAr ? 'متابعة الحضور (<92%)' : 'Attendance Watch', value: formatNumber(lowAttCount, language), tone: lowAttCount > 0 ? 'warning' : 'success' },
            ]}
          />
        }
        filterBar={
          <FilterBar
            language={language}
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={t.students.search}
            activeFilterCount={activeFilterCount}
            onResetFilters={() => {
              setStatusFilter('all');
              setSearchQuery('');
              setActiveVariantId('all');
            }}
            density={theme.density}
            onDensityToggle={() => updateTheme({ density: theme.density === 'compact' ? 'comfortable' : 'compact' })}
            variantManager={
              <VariantManager
                language={language}
                scopeKey="students"
                builtInVariants={builtInVariants}
                activeVariantId={activeVariantId}
                currentFilters={currentFilters}
                onSelectVariant={(variant) => {
                  setActiveVariantId(variant.id);
                  setStatusFilter(variant.filters.status || 'all');
                  setSearchQuery(variant.filters.query ?? '');
                }}
              />
            }
          >
            <div className="w-full sm:w-44">
              <NativeSelect aria-label={t.status} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 text-xs">
                <option value="all">{t.filterAll}</option>
                <option value="active">{t.students.active}</option>
                <option value="honors">{isAr ? 'المتفوقون (3.75+)' : 'Honor Roll (3.75+)'}</option>
                <option value="low_attendance">{isAr ? 'بحاجة لمتابعة الحضور' : 'Attendance Watch'}</option>
                <option value="graduated">{t.students.graduated}</option>
                <option value="transferred">{t.students.transferred}</option>
                <option value="inactive">{t.students.inactive}</option>
              </NativeSelect>
            </div>
          </FilterBar>
        }
      >
        <DataTable
          data={scoped}
          columns={columns}
          searchPlaceholder={t.students.search}
          searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.studentNo} ${r.guardianNameAr} ${r.guardianNameEn}`}
          externalQuery={searchQuery}
          onExternalQueryChange={setSearchQuery}
          hideSearchInput
          onRowClick={(r) => openStudent360(r.id)}
          exportFilename="manara-students"
          pdfTitleAr="سجل الطلاب الشامل"
          pdfTitleEn="Manara School ERP — Student Directory"
        />
      </ListReportFloorplan>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent title={editingStudent ? (language === 'ar' ? 'تعديل بيانات الطالب' : 'Edit Student Record') : t.students.formTitle}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <StudentPhotoField
              name={language === 'ar' ? form.nameAr || form.nameEn : form.nameEn || form.nameAr}
              gender={form.gender}
              photoUrl={form.photoUrl}
              language={language}
              onChange={(nextUrl) => setForm((prev) => ({ ...prev, photoUrl: nextUrl }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.nameAr}</Label><Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} required /></div>
              <div><LovField label={t.branch} value={form.branchId} options={branchOptions} onValueChange={(option) => setForm((prev) => ({ ...prev, branchId: option?.id ?? '', gradeLevel: '', section: '' }))} placeholder={isAr ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={isAr ? 'ابحث عن فرع...' : 'Search branches...'} dir={isAr ? 'rtl' : 'ltr'} required /></div>
              <div><Label>{t.status}</Label><NativeSelect value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Student['status'] })}><option value="active">{t.students.active}</option><option value="inactive">{t.students.inactive}</option><option value="graduated">{t.students.graduated}</option><option value="transferred">{t.students.transferred}</option></NativeSelect></div>
              <div><LovField label={t.students.grade} value={form.gradeLevel} selectedLabel={form.gradeLevel} options={gradeOptions} onValueChange={(option) => setForm((prev) => ({ ...prev, gradeLevel: option?.id ?? '', section: '' }))} placeholder={isAr ? 'اختر الصف' : 'Select grade'} searchPlaceholder={isAr ? 'ابحث عن صف...' : 'Search grades...'} dir="ltr" required /></div>
              <div><LovField label={t.students.section} value={form.section} selectedLabel={form.section} options={sectionOptions} onValueChange={(option) => setForm((prev) => ({ ...prev, section: option?.id ?? '' }))} placeholder={isAr ? 'اختر الشعبة' : 'Select section'} searchPlaceholder={isAr ? 'ابحث عن شعبة...' : 'Search sections...'} dir="ltr" required disabled={!form.gradeLevel} /></div>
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
            <div><LovField label={language === 'ar' ? 'الفرع الجديد' : 'Target Branch'} value={transferForm.branchId} options={branchOptions} onValueChange={(option) => setTransferForm((prev) => ({ ...prev, branchId: option?.id ?? '', section: '' }))} placeholder={isAr ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={isAr ? 'ابحث عن فرع...' : 'Search branches...'} dir={isAr ? 'rtl' : 'ltr'} required /></div>
            <div><LovField label={language === 'ar' ? 'الشعبة الجديدة' : 'New Section'} value={transferForm.section} selectedLabel={transferForm.section} options={transferSectionOptions} onValueChange={(option) => setTransferForm((prev) => ({ ...prev, section: option?.id ?? '' }))} placeholder={isAr ? 'اختر الشعبة' : 'Select section'} searchPlaceholder={isAr ? 'ابحث عن شعبة...' : 'Search sections...'} dir="ltr" required disabled={!transferForm.branchId || transferForm.branchId === transferTarget?.branchId} /></div>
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
