'use client';

import * as React from 'react';
import { ArrowLeftRight, Building2, Layers, Plus, Trash2, UserCheck } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
} from '@/components/ui/primitives';
import { findAvailableSubstitutes, formatNumber } from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useSmartSchool } from './use-smart-school-store';

type SubSection = 'structure' | 'criteria' | 'coverage' | 'lookups';

const DAY_OPTS: Array<'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu'> = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const DAY_AR: Record<(typeof DAY_OPTS)[number], string> = {
  Sun: 'الأحد',
  Mon: 'الاثنين',
  Tue: 'الثلاثاء',
  Wed: 'الأربعاء',
  Thu: 'الخميس',
};

export function AcademicsSmartTab() {
  const { language, branches, staff, timetable, selectedBranchId } = useErp();
  const isAr = language === 'ar';
  const { confirmOperation } = useOperationConfirm();
  const {
    state,
    addDepartment,
    toggleDepartment,
    deleteDepartment,
    addBuilding,
    deleteBuilding,
    addSubjectCategory,
    addYearworkCriterion,
    toggleYearworkCriterion,
    addKgCriterion,
    addPeriodCoverage,
    executeTeacherReplacement,
    addRequiredLookup,
  } = useSmartSchool();

  const [section, setSection] = React.useState<SubSection>('structure');
  const [deptOpen, setDeptOpen] = React.useState(false);
  const [deptForm, setDeptForm] = React.useState({
    code: '',
    nameAr: '',
    nameEn: '',
    branchId: branches[0]?.id || 'br-riyadh',
    headNameAr: '',
    headNameEn: '',
  });

  const [bldOpen, setBldOpen] = React.useState(false);
  const [bldForm, setBldForm] = React.useState({
    nameAr: '',
    nameEn: '',
    description: '',
    branchId: branches[0]?.id || 'br-riyadh',
    floorsCount: '2',
  });

  const [catNameAr, setCatNameAr] = React.useState('');
  const [catNameEn, setCatNameEn] = React.useState('');
  const [ywNameAr, setYwNameAr] = React.useState('');
  const [ywScore, setYwScore] = React.useState('10');
  const [kgNameAr, setKgNameAr] = React.useState('');
  const [lookupNameAr, setLookupNameAr] = React.useState('');
  const [lookupKind, setLookupKind] = React.useState<'attachment_type' | 'id_type'>('attachment_type');

  // Coverage & Replacement state
  const teachers = React.useMemo(
    () => staff.filter((s) => s.roleTitleEn.toLowerCase().includes('teacher') || s.departmentAr.includes('التدريس') || s.roleTitleAr.includes('معلم')),
    [staff]
  );
  const teacherPool = React.useMemo(
    () => (teachers.length > 0 ? teachers : staff).map((s) => ({ nameAr: s.nameAr, nameEn: s.nameEn })),
    [staff, teachers]
  );

  const [covDay, setCovDay] = React.useState<'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu'>('Sun');
  const [covPeriod, setCovPeriod] = React.useState(3);
  const [covAbsent, setCovAbsent] = React.useState(teacherPool[0]?.nameEn || '');
  const [covSubstitute, setCovSubstitute] = React.useState('');
  const [covSection, setCovSection] = React.useState('10-A');
  const [covSubjectAr, setCovSubjectAr] = React.useState('الرياضيات');

  const freeSubstitutes = React.useMemo(
    () => findAvailableSubstitutes(teacherPool, timetable, covDay, covPeriod),
    [teacherPool, timetable, covDay, covPeriod]
  );

  const [repFrom, setRepFrom] = React.useState(teacherPool[0]?.nameEn || '');
  const [repTo, setRepTo] = React.useState(teacherPool[1]?.nameEn || teacherPool[0]?.nameEn || '');

  const branchName = (branchId: string) => {
    const found = branches.find((b) => b.id === branchId);
    return found ? (isAr ? found.nameAr : found.nameEn) : branchId;
  };

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.code.trim() || !deptForm.nameAr.trim()) return;
    confirmOperation({
      title: isAr ? 'تأكيد إضافة القسم التعليمي' : 'Confirm New Department',
      description: isAr ? `إضافة القسم "${deptForm.nameAr}" (${deptForm.code.toUpperCase()})؟` : `Add department "${deptForm.nameEn || deptForm.nameAr}" (${deptForm.code.toUpperCase()})?`,
      confirmLabel: isAr ? 'إضافة' : 'Add',
      destructive: false,
      onConfirm: () => {
        addDepartment({ ...deptForm, code: deptForm.code.trim().toUpperCase(), nameEn: deptForm.nameEn || deptForm.nameAr, headNameEn: deptForm.headNameEn || deptForm.headNameAr, active: true });
        setDeptForm({ code: '', nameAr: '', nameEn: '', branchId: branches[0]?.id || 'br-riyadh', headNameAr: '', headNameEn: '' });
        setDeptOpen(false);
      },
    });
  };

  const handleAddBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bldForm.nameAr.trim()) return;
    confirmOperation({
      title: isAr ? 'تأكيد إضافة المبنى' : 'Confirm New Building',
      description: isAr ? `إضافة المبنى "${bldForm.nameAr}" إلى سجل المرافق الدراسية؟` : `Add building "${bldForm.nameEn || bldForm.nameAr}"?`,
      confirmLabel: isAr ? 'حفظ' : 'Save',
      destructive: false,
      onConfirm: () => {
        addBuilding({ nameAr: bldForm.nameAr.trim(), nameEn: bldForm.nameEn.trim() || bldForm.nameAr.trim(), description: bldForm.description.trim(), branchId: bldForm.branchId, floorsCount: Math.max(1, Number(bldForm.floorsCount) || 1) });
        setBldForm({ nameAr: '', nameEn: '', description: '', branchId: branches[0]?.id || 'br-riyadh', floorsCount: '2' });
        setBldOpen(false);
      },
    });
  };

  const handleCoverage = (e: React.FormEvent) => {
    e.preventDefault();
    const absentObj = teacherPool.find((t) => t.nameEn === covAbsent) || teacherPool[0];
    const subObj = freeSubstitutes.find((t) => t.nameEn === covSubstitute) || freeSubstitutes[0];
    if (!absentObj || !subObj) return;
    confirmOperation({
      title: isAr ? 'تأكيد تغطية الحصة' : 'Confirm Period Coverage',
      description: isAr
        ? `تكليف "${subObj.nameAr}" بتغطية حصة #${covPeriod} (${DAY_AR[covDay]}) بدلاً من "${absentObj.nameAr}" وإرسال إشعار؟`
        : `Assign "${subObj.nameEn}" to cover period #${covPeriod} (${covDay}) for "${absentObj.nameEn}"?`,
      confirmLabel: isAr ? 'اعتماد التغطية' : 'Assign Cover',
      destructive: false,
      onConfirm: () => {
        addPeriodCoverage({
          branchId: selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId,
          date: new Date().toISOString().slice(0, 10),
          day: covDay,
          period: covPeriod,
          gradeLevel: 'Grade 10',
          section: covSection,
          subjectAr: covSubjectAr,
          subjectEn: covSubjectAr,
          absentTeacherAr: absentObj.nameAr,
          absentTeacherEn: absentObj.nameEn,
          substituteTeacherAr: subObj.nameAr,
          substituteTeacherEn: subObj.nameEn,
          notified: true,
        });
      },
    });
  };

  const handleTeacherReplace = () => {
    const fromObj = teacherPool.find((t) => t.nameEn === repFrom) || teacherPool[0];
    const toObj = teacherPool.find((t) => t.nameEn === repTo) || teacherPool[1] || teacherPool[0];
    if (!fromObj || !toObj || fromObj.nameEn === toObj.nameEn) return;
    const affectedSlots = timetable.filter((s) => s.teacherEn === fromObj.nameEn).length || 2;
    confirmOperation({
      title: isAr ? 'تأكيد الاستبدال الشامل للمعلم' : 'Confirm Full Teacher Replacement',
      description: isAr
        ? `نقل جميع الحصص (${affectedSlots}) والواجبات والاختبارات المرتبطة بـ "${fromObj.nameAr}" إلى المعلم البديل "${toObj.nameAr}"؟`
        : `Transfer ${affectedSlots} timetable slots, assignments, and exams from "${fromObj.nameEn}" to "${toObj.nameEn}"?`,
      confirmLabel: isAr ? 'تنفيذ الاستبدال' : 'Execute Replacement',
      destructive: true,
      onConfirm: () => {
        executeTeacherReplacement({
          fromTeacherAr: fromObj.nameAr,
          fromTeacherEn: fromObj.nameEn,
          toTeacherAr: toObj.nameAr,
          toTeacherEn: toObj.nameEn,
          classesCount: 2,
          slotsCount: affectedSlots,
        });
      },
    });
  };

  const subTabs: Array<{ id: SubSection; labelAr: string; labelEn: string }> = [
    { id: 'structure', labelAr: 'الأقسام والمباني والتصنيفات', labelEn: 'Departments, Buildings & Categories' },
    { id: 'criteria', labelAr: 'معايير أعمال السنة وKG والأوزان', labelEn: 'Year-Work, KG & Weights' },
    { id: 'coverage', labelAr: 'تغطية الحصص واستبدال المعلم', labelEn: 'Period Coverage & Replacement' },
    { id: 'lookups', labelAr: 'المرفقات وأنواع الهويات', labelEn: 'Required Attachments & IDs' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {subTabs.map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={section === tab.id ? 'default' : 'outline'}
            className="whitespace-nowrap shrink-0"
            onClick={() => setSection(tab.id)}
          >
            {isAr ? tab.labelAr : tab.labelEn}
          </Button>
        ))}
      </div>

      {section === 'structure' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle className="inline-flex items-center gap-2 text-sm">
                  <Layers className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'الأقسام التعليمية متعددة المسارات' : 'Academic Tracks & Departments'}</span>
                </CardTitle>
                <Button size="sm" variant="outline" onClick={() => setDeptOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إضافة قسم' : 'Add'}</span>
                </Button>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[460px]">
                  <thead>
                    <tr className="border-y border-border bg-muted/40 text-xs text-muted-foreground">
                      <th className="px-4 py-2 text-start font-medium">{isAr ? 'الكود' : 'Code'}</th>
                      <th className="px-4 py-2 text-start font-medium">{isAr ? 'القسم' : 'Department'}</th>
                      <th className="px-4 py-2 text-start font-medium">{isAr ? 'المدير' : 'Head'}</th>
                      <th className="px-4 py-2 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                      <th className="px-4 py-2 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.departments.map((d) => (
                      <tr key={d.id}>
                        <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-muted-foreground text-start">{d.code}</td>
                        <td className="px-4 py-2.5 font-medium">{isAr ? d.nameAr : d.nameEn}<div className="text-xs text-muted-foreground font-normal">{branchName(d.branchId)}</div></td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{isAr ? d.headNameAr : d.headNameEn}</td>
                        <td className="px-4 py-2.5">
                          <StatusText tone={d.active ? 'success' : 'neutral'} label={d.active ? (isAr ? 'فعّال' : 'Active') : (isAr ? 'متوقف' : 'Inactive')} />
                        </td>
                        <td className="px-4 py-2.5 text-end">
                          <div className="inline-flex items-center gap-1">
                            <Button size="sm" variant="ghost" onClick={() => toggleDepartment(d.id)}>{d.active ? (isAr ? 'إيقاف' : 'Disable') : (isAr ? 'تفعيل' : 'Enable')}</Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label="Delete" onClick={() => deleteDepartment(d.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle className="inline-flex items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'المباني والطوابق الدراسية' : 'School Buildings & Floors'}</span>
                </CardTitle>
                <Button size="sm" variant="outline" onClick={() => setBldOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إضافة مبنى' : 'Add'}</span>
                </Button>
              </CardHeader>
              <CardContent className="p-0 divide-y divide-border">
                {state.buildings.map((b) => (
                  <div key={b.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{isAr ? b.nameAr : b.nameEn}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{b.description || branchName(b.branchId)}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-muted-foreground" dir="ltr">{formatNumber(b.floorsCount, language)}F</span>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label="Delete" onClick={() => deleteBuilding(b.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'تصنيف المواد الدراسية' : 'Subject Categories'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {state.subjectCategories.map((c) => (
                  <div key={c.id} className="rounded-md border border-border px-3.5 py-2.5 text-sm">
                    <div className="font-medium">{isAr ? c.nameAr : c.nameEn}</div>
                    <div className="text-xs text-muted-foreground">{isAr ? c.nameEn : c.nameAr}</div>
                  </div>
                ))}
              </div>
              <form
                className="flex flex-wrap items-end gap-2 pt-2 border-t border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catNameAr.trim()) return;
                  addSubjectCategory({ nameAr: catNameAr.trim(), nameEn: catNameEn.trim() || catNameAr.trim() });
                  setCatNameAr('');
                  setCatNameEn('');
                }}
              >
                <div className="flex-1 min-w-[180px]">
                  <Label>{isAr ? 'تصنيف جديد (عربي)' : 'Category (AR)'}</Label>
                  <Input value={catNameAr} onChange={(e) => setCatNameAr(e.target.value)} placeholder={isAr ? 'مثال: المواد التقنية' : 'e.g. STEM Labs'} />
                </div>
                <div className="flex-1 min-w-[180px]">
                  <Label>{isAr ? 'الاسم بالإنجليزية' : 'Category (EN)'}</Label>
                  <Input dir="ltr" value={catNameEn} onChange={(e) => setCatNameEn(e.target.value)} placeholder="Technical Subjects" />
                </div>
                <Button type="submit" size="sm">{isAr ? 'إضافة تصنيف' : 'Add Category'}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'criteria' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{isAr ? 'معايير أعمال السنة' : 'Year-Work Criteria'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th className="py-2 text-start font-medium">#</th>
                        <th className="py-2 text-start font-medium">{isAr ? 'المعيار' : 'Criterion'}</th>
                        <th className="py-2 text-end font-medium">{isAr ? 'الدرجة' : 'Score'}</th>
                        <th className="py-2 text-end font-medium">{isAr ? 'الحالة' : 'State'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {state.yearworkCriteria.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2 tabular-nums text-xs text-muted-foreground">{formatNumber(c.sortOrder, language)}</td>
                          <td className="py-2 font-medium">{isAr ? c.nameAr : c.nameEn}</td>
                          <td className="py-2 text-end tabular-nums font-mono text-xs">{formatNumber(c.defaultScore, language)}</td>
                          <td className="py-2 text-end">
                            <button type="button" onClick={() => toggleYearworkCriterion(c.id)} className="text-xs font-medium text-primary hover:underline cursor-pointer">
                              {c.isActive ? (isAr ? 'مفعّل' : 'Active') : (isAr ? 'معطّل' : 'Disabled')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <form
                  className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!ywNameAr.trim()) return;
                    addYearworkCriterion({
                      sortOrder: state.yearworkCriteria.length + 1,
                      alias: `crit_${state.yearworkCriteria.length + 1}`,
                      nameAr: ywNameAr.trim(),
                      nameEn: ywNameAr.trim(),
                      defaultScore: Math.max(1, Number(ywScore) || 10),
                      isActive: true,
                    });
                    setYwNameAr('');
                  }}
                >
                  <div className="flex-1 min-w-[160px]"><Label>{isAr ? 'اسم المعيار' : 'Criterion Name'}</Label><Input value={ywNameAr} onChange={(e) => setYwNameAr(e.target.value)} /></div>
                  <div className="w-24"><Label>{isAr ? 'الدرجة' : 'Marks'}</Label><Input dir="ltr" type="number" value={ywScore} onChange={(e) => setYwScore(e.target.value)} /></div>
                  <Button type="submit" size="sm">{isAr ? 'إضافة' : 'Add'}</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{isAr ? 'معايير التقييم لرياض الأطفال (وصفية)' : 'KG Descriptive Criteria'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="divide-y divide-border">
                  {state.kgCriteria.map((k) => (
                    <div key={k.id} className="flex items-center justify-between py-2.5 text-sm">
                      <span>{isAr ? k.nameAr : k.nameEn}</span>
                      <span dir="ltr" className="text-xs font-mono text-muted-foreground">#{k.sortOrder} · {k.alias}</span>
                    </div>
                  ))}
                </div>
                <form
                  className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!kgNameAr.trim()) return;
                    addKgCriterion({ sortOrder: state.kgCriteria.length + 1, alias: `kg_${state.kgCriteria.length + 1}`, nameAr: kgNameAr.trim(), nameEn: kgNameAr.trim() });
                    setKgNameAr('');
                  }}
                >
                  <div className="flex-1 min-w-[180px]"><Label>{isAr ? 'معيار وصفي جديد' : 'New KG Criterion'}</Label><Input value={kgNameAr} onChange={(e) => setKgNameAr(e.target.value)} /></div>
                  <Button type="submit" size="sm">{isAr ? 'إضافة' : 'Add'}</Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'أوزان درجات المواد الدراسية (فترة / فصل دراسي)' : 'Subject Grade Weights (Period & Term)'}</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[720px]">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المادة' : 'Subject'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الصف' : 'Grade'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'ساعات/أسبوع' : 'Hrs/Wk'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'نجاح الفصل' : 'Pass'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'أعمال السنة' : 'Coursework'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'التحريري' : 'Final Exam'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'احتساب' : 'Flags'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {state.subjectWeights.map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-2.5 font-medium">{isAr ? w.subjectAr : w.subjectEn} <span dir="ltr" className="text-xs font-mono text-muted-foreground ms-1">{w.subjectCode}</span></td>
                      <td dir="ltr" className="px-4 py-2.5 text-xs text-start">{w.gradeLevel}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(w.weeklyHours, language)}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(w.termPassScore, language)}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(w.termCourseworkScore, language)}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums">{formatNumber(w.termExamScore, language)}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {w.activityOnly ? (isAr ? 'نشاط وصفي' : 'Activity') : (w.addToTotal ? (isAr ? 'تُضاف للمجموع والشهادة' : 'In Total & Cert') : (isAr ? 'اختياري' : 'Optional'))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {section === 'coverage' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="inline-flex items-center gap-2 text-sm">
                  <UserCheck className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'تغطية الحصص (عرض المعلمين المتفرغين تلقائياً)' : 'Period Coverage (Auto Free-Teacher Filter)'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCoverage} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>{isAr ? 'اليوم' : 'Day'}</Label>
                      <NativeSelect value={covDay} onChange={(e) => setCovDay(e.target.value as (typeof DAY_OPTS)[number])}>
                        {DAY_OPTS.map((d) => <option key={d} value={d}>{isAr ? DAY_AR[d] : d}</option>)}
                      </NativeSelect>
                    </div>
                    <div>
                      <Label>{isAr ? 'الحصة' : 'Period'}</Label>
                      <NativeSelect value={String(covPeriod)} onChange={(e) => setCovPeriod(Number(e.target.value))}>
                        {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>#{p}</option>)}
                      </NativeSelect>
                    </div>
                    <div>
                      <Label>{isAr ? 'الشعبة' : 'Section'}</Label>
                      <Input dir="ltr" value={covSection} onChange={(e) => setCovSection(e.target.value)} />
                    </div>
                    <div>
                      <Label>{isAr ? 'المادة' : 'Subject'}</Label>
                      <Input value={covSubjectAr} onChange={(e) => setCovSubjectAr(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <Label>{isAr ? 'المعلم الغائب' : 'Absent Teacher'}</Label>
                    <NativeSelect value={covAbsent} onChange={(e) => setCovAbsent(e.target.value)}>
                      {teacherPool.map((t) => <option key={t.nameEn} value={t.nameEn}>{isAr ? t.nameAr : t.nameEn}</option>)}
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? `المعلم البديل المتاح (${freeSubstitutes.length})` : `Available Substitutes (${freeSubstitutes.length})`}</Label>
                    <NativeSelect value={covSubstitute} onChange={(e) => setCovSubstitute(e.target.value)}>
                      {freeSubstitutes.map((t) => <option key={t.nameEn} value={t.nameEn}>{isAr ? t.nameAr : t.nameEn}</option>)}
                    </NativeSelect>
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button type="submit" size="sm" disabled={freeSubstitutes.length === 0}>{isAr ? 'تكليف وإرسال إشعار' : 'Assign & Notify'}</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="inline-flex items-center gap-2 text-sm">
                  <ArrowLeftRight className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'معالج الاستبدال الشامل للمعلم' : 'Full Teacher Replacement Wizard'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isAr
                    ? 'ينقل هذا الإجراء جميع الفصول والحصص والواجبات والاختبارات المرتبطة بالمعلم السابق إلى المعلم البديل في خطوة واحدة موثّقة.'
                    : 'Transfers all classes, timetable slots, assignments, and exams from one teacher to a replacement in a single audited action.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{isAr ? 'استبدال من' : 'Replace From'}</Label>
                    <NativeSelect value={repFrom} onChange={(e) => setRepFrom(e.target.value)}>
                      {teacherPool.map((t) => <option key={t.nameEn} value={t.nameEn}>{isAr ? t.nameAr : t.nameEn}</option>)}
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{isAr ? 'استبدال إلى' : 'Replace To'}</Label>
                    <NativeSelect value={repTo} onChange={(e) => setRepTo(e.target.value)}>
                      {teacherPool.map((t) => <option key={t.nameEn} value={t.nameEn}>{isAr ? t.nameAr : t.nameEn}</option>)}
                    </NativeSelect>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button size="sm" variant="destructive" onClick={handleTeacherReplace} disabled={repFrom === repTo}>
                    {isAr ? 'معاينة وتأكيد الاستبدال' : 'Preview & Replace'}
                  </Button>
                </div>
                {state.replacementLogs.length > 0 ? (
                  <div className="pt-3 border-t border-border space-y-1.5 text-xs">
                    <div className="font-semibold text-muted-foreground">{isAr ? 'سجل الاستبدال' : 'Replacement History'}</div>
                    {state.replacementLogs.map((log) => (
                      <div key={log.id} className="flex items-center justify-between py-1">
                        <span>{isAr ? `${log.fromTeacherAr} ← ${log.toTeacherAr}` : `${log.fromTeacherEn} → ${log.toTeacherEn}`}</span>
                        <span dir="ltr" className="font-mono text-muted-foreground">{log.date} · {log.transferredSlots} slots</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'سجل تغطية الحصص اليومية' : 'Daily Coverage Log'}</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التاريخ / اليوم' : 'Date / Day'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحصة / الشعبة' : 'Period / Section'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المعلم الغائب' : 'Absent Teacher'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'البديل المكلّف' : 'Substitute'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الإشعار' : 'Notice'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {state.periodCoverages.map((c) => (
                    <tr key={c.id}>
                      <td dir="ltr" className="px-4 py-2.5 text-xs font-mono text-start">{c.date} · {c.day}</td>
                      <td className="px-4 py-2.5 text-xs"><span dir="ltr" className="font-mono">#{c.period} · {c.section}</span> ({c.subjectAr})</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{isAr ? c.absentTeacherAr : c.absentTeacherEn}</td>
                      <td className="px-4 py-2.5 font-medium">{isAr ? c.substituteTeacherAr : c.substituteTeacherEn}</td>
                      <td className="px-4 py-2.5"><StatusText tone={c.notified ? 'success' : 'warning'} label={c.notified ? (isAr ? 'تم الإرسال' : 'Sent') : (isAr ? 'معلّق' : 'Pending')} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {section === 'lookups' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{isAr ? 'المرفقات المطلوبة وأنواع الهويات' : 'Required Student Attachments & ID Types'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y divide-border">
              {state.requiredLookups.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-medium">{isAr ? item.nameAr : item.nameEn}</span>
                    <span className="text-xs text-muted-foreground ms-2">({item.kind === 'attachment_type' ? (isAr ? 'مرفق ملف' : 'Attachment') : (isAr ? 'نوع هوية' : 'ID Type')})</span>
                  </div>
                  <StatusText tone={item.required ? 'primary' : 'neutral'} label={item.required ? (isAr ? 'إلزامي' : 'Required') : (isAr ? 'اختياري' : 'Optional')} />
                </div>
              ))}
            </div>
            <form
              className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
              onSubmit={(e) => {
                e.preventDefault();
                if (!lookupNameAr.trim()) return;
                addRequiredLookup({ kind: lookupKind, nameAr: lookupNameAr.trim(), nameEn: lookupNameAr.trim(), required: true });
                setLookupNameAr('');
              }}
            >
              <div className="w-40">
                <Label>{isAr ? 'النوع' : 'Kind'}</Label>
                <NativeSelect value={lookupKind} onChange={(e) => setLookupKind(e.target.value as 'attachment_type' | 'id_type')}>
                  <option value="attachment_type">{isAr ? 'مرفق مستند' : 'Attachment'}</option>
                  <option value="id_type">{isAr ? 'نوع هوية' : 'ID Type'}</option>
                </NativeSelect>
              </div>
              <div className="flex-1 min-w-[200px]">
                <Label>{isAr ? 'الاسم' : 'Label'}</Label>
                <Input value={lookupNameAr} onChange={(e) => setLookupNameAr(e.target.value)} placeholder={isAr ? 'مثال: شهادة حسن السيرة والسلوك' : 'e.g. Good Conduct Letter'} />
              </div>
              <Button type="submit" size="sm">{isAr ? 'إضافة' : 'Add'}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={deptOpen} onOpenChange={setDeptOpen}>
        <DialogContent title={isAr ? 'إضافة قسم تعليمي' : 'Add Academic Department'}>
          <form onSubmit={handleAddDept} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Label>{isAr ? 'كود القسم' : 'Code'}</Label><Input dir="ltr" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value.toUpperCase() })} required /></div>
              <div><Label>{isAr ? 'الفرع' : 'Branch'}</Label><NativeSelect value={deptForm.branchId} onChange={(e) => setDeptForm({ ...deptForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{isAr ? 'اسم القسم (AR)' : 'Name (AR)'}</Label><Input value={deptForm.nameAr} onChange={(e) => setDeptForm({ ...deptForm, nameAr: e.target.value })} required /></div>
              <div><Label>{isAr ? 'اسم القسم (EN)' : 'Name (EN)'}</Label><Input dir="ltr" value={deptForm.nameEn} onChange={(e) => setDeptForm({ ...deptForm, nameEn: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>{isAr ? 'مدير القسم' : 'Department Head'}</Label><Input value={deptForm.headNameAr} onChange={(e) => setDeptForm({ ...deptForm, headNameAr: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" onClick={() => setDeptOpen(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
              <Button type="submit">{isAr ? 'حفظ' : 'Save'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={bldOpen} onOpenChange={setBldOpen}>
        <DialogContent title={isAr ? 'إضافة مبنى دراسي' : 'Add School Building'}>
          <form onSubmit={handleAddBuilding} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><Label>{isAr ? 'اسم المبنى (AR)' : 'Building Name (AR)'}</Label><Input value={bldForm.nameAr} onChange={(e) => setBldForm({ ...bldForm, nameAr: e.target.value })} required /></div>
              <div><Label>{isAr ? 'عدد الطوابق' : 'Floors'}</Label><Input dir="ltr" type="number" min={1} max={10} value={bldForm.floorsCount} onChange={(e) => setBldForm({ ...bldForm, floorsCount: e.target.value })} required /></div>
              <div><Label>{isAr ? 'الفرع' : 'Branch'}</Label><NativeSelect value={bldForm.branchId} onChange={(e) => setBldForm({ ...bldForm, branchId: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{isAr ? b.nameAr : b.nameEn}</option>)}</NativeSelect></div>
              <div><Label>{isAr ? 'وصف الموقع' : 'Description'}</Label><Input value={bldForm.description} onChange={(e) => setBldForm({ ...bldForm, description: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" onClick={() => setBldOpen(false)}>{isAr ? 'إلغاء' : 'Cancel'}</Button>
              <Button type="submit">{isAr ? 'حفظ' : 'Save'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
