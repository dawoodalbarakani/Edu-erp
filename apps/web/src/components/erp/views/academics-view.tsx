'use client';

import * as React from 'react';
import { AlertTriangle, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { LovField } from '@manara/ui';
import { apiRequest } from '@manara/api-client';
import { Button, Card, CardContent, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { detectTimetableConflict, filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { ClassSection, SubjectItem, TimetableSlot } from '@/lib/erp/types';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { AcademicsSmartTab } from '@/modules/smart-school/academics-smart-tab';

const DAYS: Array<'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu'> = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const DAY_LABELS_AR: Record<(typeof DAYS)[number], string> = { Sun: 'الأحد', Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس' };
const PERIODS = [1, 2, 3, 4, 5];
const PERIOD_TIMES: Record<number, string> = { 1: '07:45 – 08:30', 2: '08:35 – 09:20', 3: '09:40 – 10:25', 4: '10:30 – 11:15', 5: '11:20 – 12:05' };

export function AcademicsView() {
  const {
    language, t, branches, classes, subjects, staff, timetable, selectedBranchId,
    addClassSection, updateClassSection, deleteClassSection,
    addSubject, updateSubject, deleteSubject,
    addTimetableSlot, updateTimetableSlot, deleteTimetableSlot,
  } = useErp();
  const { confirmOperation } = useOperationConfirm();

  const scopedClasses = React.useMemo(() => filterByBranch(classes, selectedBranchId), [classes, selectedBranchId]);
  const scopedTimetable = React.useMemo(() => filterByBranch(timetable, selectedBranchId), [selectedBranchId, timetable]);
  const [apiTeacherWorkload, setApiTeacherWorkload] = React.useState<Array<{ id: string; employeeNo: string; branchId: string; nameEn: string; nameAr: string; departmentEn: string; departmentAr: string; weeklyPeriods: number; maxWeeklyLoad: number; loadExceeded: boolean }> | null>(null);
  const [editingTeacherLoadId, setEditingTeacherLoadId] = React.useState<string | null>(null);
  const [teacherLoadDraft, setTeacherLoadDraft] = React.useState('24');
  const [teacherLoadError, setTeacherLoadError] = React.useState<string | null>(null);
  const [teacherLoadSaving, setTeacherLoadSaving] = React.useState(false);
  React.useEffect(() => {
    let active = true;
    const branchQuery = selectedBranchId !== 'all' ? `?branchId=${encodeURIComponent(selectedBranchId)}` : '';
    void apiRequest<Array<{ id: string; employeeNo: string; branchId: string; nameEn: string; nameAr: string; departmentEn: string; departmentAr: string; weeklyPeriods: number; maxWeeklyLoad: number; loadExceeded: boolean }>>(`/academics/teacher-workload${branchQuery}`)
      .then((response) => { if (active) setApiTeacherWorkload(response.data); })
      .catch(() => { if (active) setApiTeacherWorkload(null); });
    return () => { active = false; };
  }, [selectedBranchId]);
  const saveTeacherWorkload = async (teacherId: string) => {
    const maxWeeklyLoad = Number(teacherLoadDraft);
    if (!Number.isInteger(maxWeeklyLoad) || maxWeeklyLoad < 1 || maxWeeklyLoad > 60) {
      setTeacherLoadError(language === 'ar' ? 'أدخل نصاباً صحيحاً بين 1 و60.' : 'Enter a whole-number load between 1 and 60.');
      return;
    }
    setTeacherLoadSaving(true);
    setTeacherLoadError(null);
    try {
      const response = await apiRequest<{ id: string; maxWeeklyLoad: number }>(`/academics/teachers/${encodeURIComponent(teacherId)}/workload`, {
        method: 'PATCH',
        body: JSON.stringify({ maxWeeklyLoad }),
      });
      const savedLoad = response.data?.maxWeeklyLoad ?? maxWeeklyLoad;
      setApiTeacherWorkload((current) => current?.map((teacher) => teacher.id === teacherId
        ? { ...teacher, maxWeeklyLoad: savedLoad, loadExceeded: teacher.weeklyPeriods > savedLoad }
        : teacher) ?? null);
      setEditingTeacherLoadId(null);
    } catch {
      setTeacherLoadError(language === 'ar' ? 'تعذر حفظ النصاب. تحقق من الصلاحيات والاتصال ثم أعد المحاولة.' : 'Could not save the load. Check permissions and connection, then retry.');
    } finally {
      setTeacherLoadSaving(false);
    }
  };
  const teacherWorkload = React.useMemo(() => apiTeacherWorkload ?? staff
    .filter((member) => member.status === 'active' && (selectedBranchId === 'all' || member.branchId === selectedBranchId) && /teacher|educator|معلم|معلمة|مدرس|رئيسة قسم|head of department/i.test(`${member.roleTitleEn} ${member.roleTitleAr}`))
    .map((member) => {
      const assignedSlots = scopedTimetable.filter((slot) => slot.branchId === member.branchId && (slot.teacherEn === member.nameEn || slot.teacherAr === member.nameAr));
      return { ...member, weeklyPeriods: assignedSlots.length, maxWeeklyLoad: 24, loadExceeded: assignedSlots.length > 24, subjects: [...new Set(assignedSlots.map((slot) => language === 'ar' ? slot.subjectAr : slot.subjectEn).filter(Boolean))] };
    })
    .sort((a, b) => b.weeklyPeriods - a.weeklyPeriods || a.nameEn.localeCompare(b.nameEn)),
  [apiTeacherWorkload, language, scopedTimetable, selectedBranchId, staff]);
  const branchOptions = React.useMemo(
    () => branches.map((branch) => ({ id: branch.id, label: language === 'ar' ? branch.nameAr : branch.nameEn })),
    [branches, language]
  );


  // Class CRUD state
  const [classOpen, setClassOpen] = React.useState(false);
  const [editingClass, setEditingClass] = React.useState<ClassSection | null>(null);
  const [deletingClass, setDeletingClass] = React.useState<ClassSection | null>(null);
  const [clsForm, setClsForm] = React.useState({ branchId: branches[0]?.id || 'br-riyadh', stageAr: 'المرحلة الثانوية', stageEn: 'High School', gradeLevel: 'Grade 10', section: '10-B', homeroomTeacherAr: '', homeroomTeacherEn: '', room: 'B-205', capacity: '28', enrolled: '0' });

  // Subject CRUD state
  const [subOpen, setSubOpen] = React.useState(false);
  const [editingSub, setEditingSub] = React.useState<SubjectItem | null>(null);
  const [deletingSub, setDeletingSub] = React.useState<SubjectItem | null>(null);
  const [subForm, setSubForm] = React.useState({ code: '', nameAr: '', nameEn: '', departmentAr: '', departmentEn: '', creditHours: '3', grades: '10–12', weeklyPeriods: '4' });

  // Timetable Builder state
  const [slotOpen, setSlotOpen] = React.useState(false);
  const [editingSlot, setEditingSlot] = React.useState<TimetableSlot | null>(null);
  const [deletingSlot, setDeletingSlot] = React.useState<TimetableSlot | null>(null);
  const [slotForm, setSlotForm] = React.useState<{
    branchId: string; classLabel: string; day: TimetableSlot['day']; period: number;
    timeRange: string; subjectAr: string; subjectEn: string; teacherAr: string; teacherEn: string; room: string;
  }>({
    branchId: branches[0]?.id || 'br-riyadh', classLabel: '10-A', day: 'Sun', period: 1,
    timeRange: PERIOD_TIMES[1], subjectAr: 'الرياضيات', subjectEn: 'Mathematics', teacherAr: 'د. هدى الفارسي', teacherEn: 'Dr. Huda Al-Farsi', room: 'B-204',
  });

  const classStageOptions = React.useMemo(() => {
    const stages = new Map<string, { id: string; label: string }>();
    classes.filter((item) => item.branchId === clsForm.branchId).forEach((item) => {
      stages.set(item.stageEn, { id: item.stageEn, label: language === 'ar' ? item.stageAr : item.stageEn });
    });
    if (clsForm.stageEn && !stages.has(clsForm.stageEn)) stages.set(clsForm.stageEn, { id: clsForm.stageEn, label: language === 'ar' ? clsForm.stageAr : clsForm.stageEn });
    return [...stages.values()];
  }, [classes, clsForm.branchId, clsForm.stageAr, clsForm.stageEn, language]);
  const classGradeOptions = React.useMemo(() => {
    const grades = [...new Set(classes.filter((item) => item.branchId === clsForm.branchId && item.stageEn === clsForm.stageEn).map((item) => item.gradeLevel))];
    if (clsForm.gradeLevel && !grades.includes(clsForm.gradeLevel)) grades.push(clsForm.gradeLevel);
    return grades.map((grade) => ({ id: grade, label: grade }));
  }, [classes, clsForm.branchId, clsForm.gradeLevel, clsForm.stageEn]);

  const homeroomTeacherOptions = React.useMemo(() => {
    const options = staff.filter((member) => member.branchId === clsForm.branchId && member.status === 'active' && /teacher|educator|معلم|معلمة|مدرس|رئيسة قسم|head of department/i.test(`${member.roleTitleEn} ${member.roleTitleAr}`)).map((member) => ({
      id: member.id,
      label: language === 'ar' ? member.nameAr : member.nameEn,
      description: `${member.employeeNo} · ${language === 'ar' ? member.roleTitleAr || member.departmentAr : member.roleTitleEn || member.departmentEn}`,
      keywords: [member.employeeNo, member.nameAr, member.nameEn, member.departmentAr, member.departmentEn, member.roleTitleAr, member.roleTitleEn],
    }));
    const current = staff.find((member) => member.nameAr === clsForm.homeroomTeacherAr && member.nameEn === clsForm.homeroomTeacherEn);
    if (current && !options.some((option) => option.id === current.id)) options.push({ id: current.id, label: language === 'ar' ? current.nameAr : current.nameEn, description: current.employeeNo, keywords: [current.employeeNo, current.nameAr, current.nameEn] });
    else if (!current && clsForm.homeroomTeacherEn && !options.some((option) => option.label === clsForm.homeroomTeacherEn)) options.push({ id: '__legacy_homeroom__', label: language === 'ar' ? clsForm.homeroomTeacherAr || clsForm.homeroomTeacherEn : clsForm.homeroomTeacherEn, description: language === 'ar' ? 'معلم فصل محفوظ سابقاً' : 'Existing homeroom teacher', keywords: [clsForm.homeroomTeacherAr, clsForm.homeroomTeacherEn].filter(Boolean) });
    return options;
  }, [clsForm.branchId, clsForm.homeroomTeacherAr, clsForm.homeroomTeacherEn, language, staff]);
  const selectedHomeroomTeacher = React.useMemo(() => {
    const member = staff.find((item) => item.nameAr === clsForm.homeroomTeacherAr && item.nameEn === clsForm.homeroomTeacherEn);
    return member?.id ?? (clsForm.homeroomTeacherEn ? '__legacy_homeroom__' : '');
  }, [clsForm.homeroomTeacherAr, clsForm.homeroomTeacherEn, staff]);
  const subjectGradeOptions = React.useMemo(() => {
    const values = [...new Set(classes.map((item) => item.gradeLevel.trim()).filter(Boolean))];
    return values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [classes]);
  const selectedSubjectGrades = React.useMemo(() => {
    const tokens = subForm.grades.split(',').map((value) => value.trim()).filter(Boolean);
    const selected = new Set<string>();
    for (const token of tokens) {
      const range = token.match(/^(?:Grade\s*)?(\d+)\s*[–—-]\s*(?:Grade\s*)?(\d+)$/i);
      if (range) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        const matching = subjectGradeOptions.filter((grade) => {
          const number = grade.match(/\d+/)?.[0];
          return number !== undefined && Number(number) >= Math.min(start, end) && Number(number) <= Math.max(start, end);
        });
        if (matching.length) matching.forEach((grade) => selected.add(grade));
        else selected.add(token);
      } else {
        const match = subjectGradeOptions.find((grade) => grade.toLocaleLowerCase() === token.toLocaleLowerCase());
        selected.add(match ?? token);
      }
    }
    return [...selected];
  }, [subForm.grades, subjectGradeOptions]);
  const subjectGradeChoices = React.useMemo(
    () => [...subjectGradeOptions, ...selectedSubjectGrades.filter((grade) => !subjectGradeOptions.includes(grade))],
    [selectedSubjectGrades, subjectGradeOptions]
  );
  const toggleSubjectGrade = (grade: string, checked: boolean) => {
    const next = checked ? [...selectedSubjectGrades, grade] : selectedSubjectGrades.filter((item) => item !== grade);
    setSubForm((current) => ({ ...current, grades: next.join(', ') }));
  };

  const timetableClassOptions = React.useMemo(() => {
    const bySection = new Map<string, { id: string; label: string; description?: string }>();
    classes.filter((item) => item.branchId === slotForm.branchId).forEach((item) => {
      bySection.set(item.section, { id: item.section, label: item.section, description: item.gradeLevel });
    });
    if (slotForm.classLabel && !bySection.has(slotForm.classLabel)) bySection.set(slotForm.classLabel, { id: slotForm.classLabel, label: slotForm.classLabel });
    return [...bySection.values()];
  }, [classes, slotForm.branchId, slotForm.classLabel]);

  const timetableSubjectOptions = React.useMemo(() => {
    const selectedClass = classes.find((item) => item.branchId === slotForm.branchId && item.section === slotForm.classLabel);
    const gradeNumber = selectedClass?.gradeLevel.match(/\d+/)?.[0];
    const matchesGrade = (grades: string) => {
      if (!gradeNumber) return true;
      const target = Number(gradeNumber);
      return grades.split(',').some((part) => {
        const token = part.trim();
        const range = token.match(/(?:Grade\s*)?(\d+)\s*[–—-]\s*(?:Grade\s*)?(\d+)/i);
        if (range) return target >= Math.min(Number(range[1]), Number(range[2])) && target <= Math.max(Number(range[1]), Number(range[2]));
        const number = token.match(/\d+/)?.[0];
        return number ? Number(number) === target : token.toLocaleLowerCase() === selectedClass?.gradeLevel.toLocaleLowerCase();
      });
    };
    const options = subjects.filter((subject) => matchesGrade(subject.grades)).map((subject) => ({
      id: subject.id,
      label: language === 'ar' ? subject.nameAr : subject.nameEn,
      description: subject.code,
      keywords: [subject.code, subject.departmentEn, subject.departmentAr],
    }));
    const current = subjects.find((subject) => subject.nameAr === slotForm.subjectAr && subject.nameEn === slotForm.subjectEn);
    if (current && !options.some((option) => option.id === current.id)) {
      options.push({ id: current.id, label: language === 'ar' ? current.nameAr : current.nameEn, description: current.code, keywords: [current.code, current.departmentEn, current.departmentAr] });
    } else if (!current && slotForm.subjectEn && !options.some((option) => option.label === slotForm.subjectEn)) {
      options.push({ id: '__legacy__', label: language === 'ar' ? slotForm.subjectAr || slotForm.subjectEn : slotForm.subjectEn, description: language === 'ar' ? 'مقرر محفوظ سابقاً' : 'Existing timetable subject', keywords: [slotForm.subjectAr, slotForm.subjectEn].filter(Boolean) });
    }
    return options;
  }, [classes, language, slotForm.branchId, slotForm.classLabel, slotForm.subjectAr, slotForm.subjectEn, subjects]);
  const selectedTimetableSubject = React.useMemo(() => {
    const subject = subjects.find((item) => item.nameAr === slotForm.subjectAr && item.nameEn === slotForm.subjectEn);
    return subject?.id ?? (slotForm.subjectEn ? '__legacy__' : '');
  }, [slotForm.subjectAr, slotForm.subjectEn, subjects]);

  const timetableTeacherOptions = React.useMemo(() => {
    const options = staff.filter((member) => member.branchId === slotForm.branchId && member.status === 'active' && /teacher|educator|معلم|معلمة|مدرس|رئيسة قسم|head of department/i.test(`${member.roleTitleEn} ${member.roleTitleAr}`)).map((member) => ({
      id: member.id,
      label: language === 'ar' ? member.nameAr : member.nameEn,
      description: `${member.employeeNo} · ${language === 'ar' ? member.roleTitleAr || member.departmentAr : member.roleTitleEn || member.departmentEn}`,
      keywords: [member.employeeNo, member.nameAr, member.nameEn, member.departmentAr, member.departmentEn, member.roleTitleAr, member.roleTitleEn],
    }));
    const current = staff.find((member) => member.nameAr === slotForm.teacherAr && member.nameEn === slotForm.teacherEn);
    if (current && !options.some((option) => option.id === current.id)) options.push({ id: current.id, label: language === 'ar' ? current.nameAr : current.nameEn, description: current.employeeNo, keywords: [current.employeeNo, current.nameAr, current.nameEn] });
    else if (!current && slotForm.teacherEn && !options.some((option) => option.label === slotForm.teacherEn)) options.push({ id: '__legacy_teacher__', label: language === 'ar' ? slotForm.teacherAr || slotForm.teacherEn : slotForm.teacherEn, description: language === 'ar' ? 'معلم محفوظ سابقاً' : 'Existing timetable teacher', keywords: [slotForm.teacherAr, slotForm.teacherEn].filter(Boolean) });
    return options;
  }, [language, slotForm.branchId, slotForm.teacherAr, slotForm.teacherEn, staff]);
  const selectedTimetableTeacher = React.useMemo(() => {
    const member = staff.find((item) => item.nameAr === slotForm.teacherAr && item.nameEn === slotForm.teacherEn);
    return member?.id ?? (slotForm.teacherEn ? '__legacy_teacher__' : '');
  }, [slotForm.teacherAr, slotForm.teacherEn, staff]);

  const liveConflict = React.useMemo(
    () => (slotOpen ? detectTimetableConflict(timetable, slotForm, editingSlot?.id) : { hasConflict: false, reasons: [] }),
    [editingSlot?.id, slotForm, slotOpen, timetable]
  );

  const openNewClass = () => {
    setEditingClass(null);
    const branchId = selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId;
    const firstClass = classes.find((item) => item.branchId === branchId);
    setClsForm({ branchId, stageAr: firstClass?.stageAr ?? 'المرحلة الثانوية', stageEn: firstClass?.stageEn ?? 'High School', gradeLevel: firstClass?.gradeLevel ?? 'Grade 10', section: '', homeroomTeacherAr: '', homeroomTeacherEn: '', room: '', capacity: '28', enrolled: '0' });
    setClassOpen(true);
  };

  const openEditClass = (c: ClassSection) => {
    setEditingClass(c);
    setClsForm({ branchId: c.branchId, stageAr: c.stageAr, stageEn: c.stageEn, gradeLevel: c.gradeLevel, section: c.section, homeroomTeacherAr: c.homeroomTeacherAr, homeroomTeacherEn: c.homeroomTeacherEn, room: c.room, capacity: String(c.capacity), enrolled: String(c.enrolled) });
    setClassOpen(true);
  };

  const submitClass = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...clsForm, capacity: Math.max(1, Number(clsForm.capacity) || 25), enrolled: Math.max(0, Number(clsForm.enrolled) || 0) };
    confirmOperation({
      title: editingClass
        ? (language === 'ar' ? 'تأكيد تعديل الشعبة' : 'Confirm Section Update')
        : (language === 'ar' ? 'تأكيد إضافة شعبة' : 'Confirm New Section'),
      description: language === 'ar'
        ? `${editingClass ? 'حفظ تعديلات' : 'إضافة'} الشعبة ${payload.gradeLevel} · ${payload.section}؟`
        : `${editingClass ? 'Save changes to' : 'Add'} section ${payload.gradeLevel} · ${payload.section}?`,
      confirmLabel: editingClass ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingClass) await updateClassSection(editingClass.id, payload);
        else await addClassSection(payload);
        setClassOpen(false);
      },
    });
  };

  const openNewSub = () => {
    setEditingSub(null);
    setSubForm({ code: '', nameAr: '', nameEn: '', departmentAr: '', departmentEn: '', creditHours: '3', grades: '10–12', weeklyPeriods: '4' });
    setSubOpen(true);
  };

  const openEditSub = (s: SubjectItem) => {
    setEditingSub(s);
    setSubForm({ code: s.code, nameAr: s.nameAr, nameEn: s.nameEn, departmentAr: s.departmentAr, departmentEn: s.departmentEn, creditHours: String(s.creditHours), grades: s.grades, weeklyPeriods: String(s.weeklyPeriods) });
    setSubOpen(true);
  };

  const submitSub = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...subForm, creditHours: Math.max(1, Number(subForm.creditHours) || 3), weeklyPeriods: Math.max(1, Number(subForm.weeklyPeriods) || 4) };
    confirmOperation({
      title: editingSub
        ? (language === 'ar' ? 'تأكيد تعديل المقرر' : 'Confirm Subject Update')
        : (language === 'ar' ? 'تأكيد إضافة مقرر' : 'Confirm New Subject'),
      description: language === 'ar'
        ? `${editingSub ? 'حفظ تعديلات' : 'إضافة'} المقرر "${payload.nameAr}" (${payload.code})؟`
        : `${editingSub ? 'Save changes to' : 'Add'} subject "${payload.nameEn}" (${payload.code})?`,
      confirmLabel: editingSub ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingSub) await updateSubject(editingSub.id, payload);
        else await addSubject(payload);
        setSubOpen(false);
      },
    });
  };

  const openNewSlot = (day: TimetableSlot['day'] = 'Sun', period = 1) => {
    setEditingSlot(null);
    const branchId = selectedBranchId === 'all' ? (branches[0]?.id || 'br-riyadh') : selectedBranchId;
    const firstClass = classes.find((item) => item.branchId === branchId);
    setSlotForm({
      branchId,
      classLabel: firstClass?.section ?? '', day, period, timeRange: PERIOD_TIMES[period] || '08:00 – 08:45',
      subjectAr: '', subjectEn: '', teacherAr: '', teacherEn: '', room: '',
    });
    setSlotOpen(true);
  };

  const openEditSlot = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setSlotForm({
      branchId: slot.branchId, classLabel: slot.classLabel, day: slot.day, period: slot.period,
      timeRange: slot.timeRange, subjectAr: slot.subjectAr, subjectEn: slot.subjectEn,
      teacherAr: slot.teacherAr, teacherEn: slot.teacherEn, room: slot.room,
    });
    setSlotOpen(true);
  };

  const submitSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...slotForm };
    confirmOperation({
      title: editingSlot
        ? (language === 'ar' ? 'تأكيد تعديل الحصة' : 'Confirm Timetable Update')
        : (language === 'ar' ? 'تأكيد جدولة الحصة' : 'Confirm Timetable Slot'),
      description: language === 'ar'
        ? `${editingSlot ? 'تحديث' : 'جدولة'} حصة "${payload.subjectAr}" (${payload.classLabel} · ${DAY_LABELS_AR[payload.day]} #${payload.period})؟`
        : `${editingSlot ? 'Update' : 'Schedule'} "${payload.subjectEn}" (${payload.classLabel} · ${payload.day} #${payload.period})?`,
      confirmLabel: editingSlot ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        const res = editingSlot ? await updateTimetableSlot(editingSlot.id, payload) : await addTimetableSlot(payload);
        if (res.ok) setSlotOpen(false);
      },
    });
  };

  const conflictLabel = (reason: 'room' | 'teacher' | 'class') => {
    if (language === 'ar') return reason === 'room' ? 'تعارض قاعة' : reason === 'teacher' ? 'تعارض معلم' : 'تعارض فصل';
    return reason === 'room' ? 'Room occupied' : reason === 'teacher' ? 'Teacher busy' : 'Class already scheduled';
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.academics.title} subtitle={t.academics.subtitle} />
      <Tabs defaultValue="classes">
        <TabsList>
          <TabsTrigger value="classes">{t.academics.tabClasses}</TabsTrigger>
          <TabsTrigger value="subjects">{t.academics.tabSubjects}</TabsTrigger>
          <TabsTrigger value="timetable">{t.academics.tabTimetable}</TabsTrigger>
          <TabsTrigger value="smartAdmin">{language === 'ar' ? 'الإدارة المدرسية المتقدمة' : 'Advanced Admin'}</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={openNewClass}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة شعبة' : 'Add Section'}</span></Button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scopedClasses.map((cls) => {
              const fill = Math.min(100, Math.round((cls.enrolled / Math.max(1, cls.capacity)) * 100));
              return (
                <Card key={cls.id}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-base font-semibold text-foreground" dir="ltr">{cls.gradeLevel} · {cls.section}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{language === 'ar' ? cls.stageAr : cls.stageEn}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <span dir="ltr" className="text-xs font-mono text-muted-foreground me-1">{cls.room}</span>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditClass(cls)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingClass(cls)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">{t.academics.homeroom}: <span className="text-foreground font-medium">{language === 'ar' ? cls.homeroomTeacherAr : cls.homeroomTeacherEn}</span></div>
                    <div><div className="flex justify-between text-xs mb-1.5 tabular-nums"><span className="text-muted-foreground">{t.academics.capacity}</span><span>{formatNumber(cls.enrolled, language)} / {formatNumber(cls.capacity, language)} ({formatNumber(fill, language)}%)</span></div><div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${fill}%` }} /></div></div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="subjects" className="space-y-4">
          <div className="flex justify-end"><Button size="sm" onClick={openNewSub}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة مقرر' : 'Add Subject'}</span></Button></div>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المقرر الدراسي' : 'Subject'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'القسم' : 'Department'}</th><th className="px-4 py-2.5 text-end font-medium">{t.academics.creditHours}</th><th className="px-4 py-2.5 text-end font-medium">{t.academics.weeklyPeriods}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead>
              <tbody className="divide-y divide-border">{subjects.map((sub) => (
                <tr key={sub.id}>
                  <td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{sub.code}</td>
                  <td className="px-4 py-3 font-medium">{language === 'ar' ? sub.nameAr : sub.nameEn}</td>
                  <td className="px-4 py-3 text-muted-foreground">{language === 'ar' ? sub.departmentAr : sub.departmentEn}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatNumber(sub.creditHours, language)}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatNumber(sub.weeklyPeriods, language)}</td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex items-center gap-0.5">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditSub(sub)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingSub(sub)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="timetable" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {language === 'ar' ? 'انقر على أي خانة لإضافة أو تعديل حصة مع التحقق التلقائي من تعارض القاعة والمعلم والفصل.' : 'Click any cell to schedule or edit a class with automatic room, teacher, and class conflict checking.'}
            </p>
            <Button size="sm" onClick={() => openNewSlot('Sun', 1)}><Plus className="h-3.5 w-3.5" /><span>{language === 'ar' ? 'إضافة حصة' : 'Add Slot'}</span></Button>
          </div>
          <section role="region" aria-label={language === 'ar' ? 'عبء المعلمين الأسبوعي' : 'Teacher weekly workload'} className="rounded-lg border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{language === 'ar' ? 'عبء المعلمين الأسبوعي' : 'Teacher weekly workload'}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{language === 'ar' ? 'عدد الحصص المجدولة لكل معلم في الفرع المحدد' : 'Scheduled periods per teacher in the selected branch'}</p>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(teacherWorkload.reduce((sum, teacher) => sum + teacher.weeklyPeriods, 0), language)} {language === 'ar' ? 'حصة' : 'periods'}</span>
            </div>
            {teacherWorkload.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="bg-muted/30 text-xs text-muted-foreground"><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'المعلم' : 'Teacher'}</th><th className="px-4 py-2 text-start font-medium">{language === 'ar' ? 'القسم' : 'Department'}</th><th className="px-4 py-2 text-end font-medium">{language === 'ar' ? 'الحصص / النصاب' : 'Periods / load'}</th></tr></thead>
                  <tbody className="divide-y divide-border">{teacherWorkload.map((teacher) => (
                    <tr key={teacher.id}>
                      <td className="px-4 py-2.5"><div className="font-medium text-foreground">{language === 'ar' ? teacher.nameAr : teacher.nameEn}</div><div className="text-[11px] text-muted-foreground">{teacher.employeeNo}</div></td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{language === 'ar' ? teacher.departmentAr : teacher.departmentEn}</td>
                      <td className="px-4 py-2.5 text-end">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {editingTeacherLoadId === teacher.id ? (
                            <>
                              <input aria-label={language === 'ar' ? 'النصاب الأسبوعي الأقصى' : 'Maximum weekly load'} type="number" min={1} max={60} step={1} value={teacherLoadDraft} onChange={(event) => setTeacherLoadDraft(event.target.value)} className="h-8 w-16 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums" />
                              <button type="button" disabled={teacherLoadSaving} onClick={() => void saveTeacherWorkload(teacher.id)} aria-label={language === 'ar' ? 'حفظ النصاب' : 'Save workload'} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary hover:bg-muted disabled:opacity-50"><Check className="h-3.5 w-3.5" /></button>
                              <button type="button" disabled={teacherLoadSaving} onClick={() => { setEditingTeacherLoadId(null); setTeacherLoadError(null); }} aria-label={language === 'ar' ? 'إلغاء تعديل النصاب' : 'Cancel workload edit'} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-50"><X className="h-3.5 w-3.5" /></button>
                            </>
                          ) : (
                            <>
                              <span className={`inline-flex min-w-8 justify-center rounded-md px-2 py-1 font-semibold tabular-nums ${teacher.loadExceeded ? 'bg-destructive/10 text-destructive' : 'bg-muted'}`}>{formatNumber(teacher.weeklyPeriods, language)} / {formatNumber(teacher.maxWeeklyLoad, language)}</span>
                              {apiTeacherWorkload ? <button type="button" onClick={() => { setEditingTeacherLoadId(teacher.id); setTeacherLoadDraft(String(teacher.maxWeeklyLoad)); setTeacherLoadError(null); }} aria-label={language === 'ar' ? `تعديل نصاب ${teacher.nameAr}` : `Edit workload for ${teacher.nameEn}`} className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"><Pencil className="h-3.5 w-3.5" /></button> : null}
                            </>
                          )}
                        </div>
                        {editingTeacherLoadId === teacher.id && teacherLoadError ? <p role="alert" className="mt-1 text-xs text-destructive">{teacherLoadError}</p> : null}
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="px-4 py-5 text-sm text-muted-foreground">{language === 'ar' ? 'لا يوجد معلمون نشطون في هذا الفرع' : 'No active teachers in this branch.'}</p>}
          </section>
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[780px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium w-28">{language === 'ar' ? 'الحصة' : 'Period'}</th>{DAYS.map((day) => <th key={day} className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? DAY_LABELS_AR[day] : day}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">{PERIODS.map((period) => (
                <tr key={period}>
                  <td className="px-4 py-3 align-top"><div className="font-medium text-foreground tabular-nums">#{formatNumber(period, language)}</div><div dir="ltr" className="text-[10px] font-mono text-muted-foreground mt-0.5 text-start">{PERIOD_TIMES[period]}</div></td>
                  {DAYS.map((day) => {
                    const cellSlots = scopedTimetable.filter((item) => item.day === day && item.period === period);
                    return (
                      <td key={day} className="px-2.5 py-2.5 align-top">
                        <div className="space-y-1.5">
                          {cellSlots.map((slot) => (
                            <div key={slot.id} className="group rounded-md border border-border bg-muted/35 p-2.5 hover:border-primary/40 transition-colors">
                              <div className="flex items-start justify-between gap-1">
                                <div className="text-xs font-semibold text-foreground">{language === 'ar' ? slot.subjectAr : slot.subjectEn}</div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button type="button" onClick={() => openEditSlot(slot)} className="p-0.5 text-muted-foreground hover:text-primary cursor-pointer" aria-label={t.edit}><Pencil className="h-3 w-3" /></button>
                                  <button type="button" onClick={() => setDeletingSlot(slot)} className="p-0.5 text-muted-foreground hover:text-destructive cursor-pointer" aria-label={t.delete}><Trash2 className="h-3 w-3" /></button>
                                </div>
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5">{language === 'ar' ? slot.teacherAr : slot.teacherEn}</div>
                              <div dir="ltr" className="text-[10px] font-mono text-muted-foreground mt-1 text-start">{slot.classLabel} · {slot.room}</div>
                            </div>
                          ))}
                          <button type="button" onClick={() => openNewSlot(day, period)} className="w-full rounded-md border border-dashed border-border py-1.5 text-[11px] text-muted-foreground hover:border-primary hover:text-primary transition-colors cursor-pointer">
                            + {language === 'ar' ? 'جدولة' : 'Schedule'}
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="smartAdmin">
          <AcademicsSmartTab />
        </TabsContent>
      </Tabs>

      {/* Class Dialog */}
      <Dialog open={classOpen} onOpenChange={setClassOpen}>
        <DialogContent title={editingClass ? (language === 'ar' ? 'تعديل الشعبة' : 'Edit Section') : (language === 'ar' ? 'إضافة شعبة دراسية' : 'Add Class Section')}>
          <form onSubmit={(e) => void submitClass(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LovField value={clsForm.branchId} options={branchOptions} label={t.branch} placeholder={language === 'ar' ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={language === 'ar' ? 'ابحث عن فرع' : 'Search branches'} emptyMessage={language === 'ar' ? 'لا توجد فروع مطابقة' : 'No matching branches'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                if (!option) return;
                const nextStage = classes.find((item) => item.branchId === option.id);
                setClsForm((current) => ({ ...current, branchId: option.id, stageAr: nextStage?.stageAr ?? current.stageAr, stageEn: nextStage?.stageEn ?? current.stageEn, gradeLevel: nextStage?.gradeLevel ?? current.gradeLevel, section: '' }));
              }} />
              <div><Label>{t.academics.room}</Label><Input dir="ltr" value={clsForm.room} onChange={(e) => setClsForm({ ...clsForm, room: e.target.value })} required /></div>
              <LovField value={clsForm.stageEn} selectedLabel={language === 'ar' ? clsForm.stageAr : clsForm.stageEn} options={classStageOptions} label={language === 'ar' ? 'المرحلة الدراسية' : 'Academic Stage'} placeholder={language === 'ar' ? 'اختر المرحلة' : 'Select stage'} searchPlaceholder={language === 'ar' ? 'ابحث عن مرحلة' : 'Search stages'} emptyMessage={language === 'ar' ? 'لا توجد مراحل لهذا الفرع' : 'No stages for this branch'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                if (!option) return;
                const stage = classes.find((item) => item.branchId === clsForm.branchId && item.stageEn === option.id);
                const nextGrade = classes.find((item) => item.branchId === clsForm.branchId && item.stageEn === option.id);
                setClsForm((current) => ({ ...current, stageEn: option.id, stageAr: stage?.stageAr ?? option.label, gradeLevel: nextGrade?.gradeLevel ?? '', section: '' }));
              }} />
              <LovField value={clsForm.gradeLevel} options={classGradeOptions} label={t.students.grade} placeholder={language === 'ar' ? 'اختر الصف' : 'Select grade'} searchPlaceholder={language === 'ar' ? 'ابحث عن صف' : 'Search grades'} emptyMessage={language === 'ar' ? 'لا توجد صفوف لهذه المرحلة' : 'No grades for this stage'} dir="ltr" required onValueChange={(option) => option && setClsForm((current) => ({ ...current, gradeLevel: option.id, section: '' }))} />
              <div><Label>{t.students.section}</Label><Input dir="ltr" value={clsForm.section} onChange={(e) => setClsForm({ ...clsForm, section: e.target.value })} required /></div>
              <div className="sm:col-span-2">
                <LovField value={selectedHomeroomTeacher} options={homeroomTeacherOptions} label={t.academics.homeroom} placeholder={language === 'ar' ? 'اختر معلم الفصل' : 'Select homeroom teacher'} searchPlaceholder={language === 'ar' ? 'ابحث بالاسم أو الرقم الوظيفي' : 'Search by name or employee number'} emptyMessage={language === 'ar' ? 'لا يوجد معلمون نشطون في هذا الفرع' : 'No active teachers in this branch'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                  if (!option || option.id === '__legacy_homeroom__') return;
                  const member = staff.find((item) => item.id === option.id);
                  if (member) setClsForm((current) => ({ ...current, homeroomTeacherAr: member.nameAr, homeroomTeacherEn: member.nameEn }));
                }} />
              </div>
              <div><Label>{t.academics.capacity}</Label><Input dir="ltr" type="number" min={1} value={clsForm.capacity} onChange={(e) => setClsForm({ ...clsForm, capacity: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'الطلاب المسجلون' : 'Enrolled'}</Label><Input dir="ltr" type="number" min={0} value={clsForm.enrolled} onChange={(e) => setClsForm({ ...clsForm, enrolled: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setClassOpen(false)}>{t.cancel}</Button><Button type="submit">{editingClass ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Subject Dialog */}
      <Dialog open={subOpen} onOpenChange={setSubOpen}>
        <DialogContent title={editingSub ? (language === 'ar' ? 'تعديل المقرر' : 'Edit Subject') : (language === 'ar' ? 'إضافة مقرر دراسي' : 'Add Subject')}>
          <form onSubmit={(e) => void submitSub(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'رمز المقرر' : 'Code'}</Label><Input dir="ltr" value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value.toUpperCase() })} required /></div>
              <div className="sm:col-span-2 space-y-2">
                <Label>{language === 'ar' ? 'الصفوف المستهدفة' : 'Applicable Grades'}</Label>
                {subjectGradeChoices.length ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-md border border-border p-3" aria-label={language === 'ar' ? 'اختيار الصفوف' : 'Select grades'}>
                    {subjectGradeChoices.map((grade) => (
                      <label key={grade} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={selectedSubjectGrades.includes(grade)} onChange={(event) => toggleSubjectGrade(grade, event.target.checked)} className="h-4 w-4 accent-primary" />
                        <span dir="auto">{grade}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <Input dir="ltr" value={subForm.grades} onChange={(e) => setSubForm({ ...subForm, grades: e.target.value })} required placeholder="Grade 10, Grade 11" />
                )}
                <p className="text-xs text-muted-foreground">{language === 'ar' ? 'يتم حفظ الاختيارات بصيغة متوافقة مع البيانات الحالية.' : 'Selections are saved in the existing compatible data format.'}</p>
              </div>
              <div><Label>{t.students.nameAr}</Label><Input value={subForm.nameAr} onChange={(e) => setSubForm({ ...subForm, nameAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={subForm.nameEn} onChange={(e) => setSubForm({ ...subForm, nameEn: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'القسم (AR)' : 'Department (AR)'}</Label><Input value={subForm.departmentAr} onChange={(e) => setSubForm({ ...subForm, departmentAr: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'القسم (EN)' : 'Department (EN)'}</Label><Input dir="ltr" value={subForm.departmentEn} onChange={(e) => setSubForm({ ...subForm, departmentEn: e.target.value })} required /></div>
              <div><Label>{t.academics.creditHours}</Label><Input dir="ltr" type="number" min={1} max={12} value={subForm.creditHours} onChange={(e) => setSubForm({ ...subForm, creditHours: e.target.value })} required /></div>
              <div><Label>{t.academics.weeklyPeriods}</Label><Input dir="ltr" type="number" min={1} max={20} value={subForm.weeklyPeriods} onChange={(e) => setSubForm({ ...subForm, weeklyPeriods: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setSubOpen(false)}>{t.cancel}</Button><Button type="submit">{editingSub ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Timetable Slot Dialog with live conflict detection */}
      <Dialog open={slotOpen} onOpenChange={setSlotOpen}>
        <DialogContent title={editingSlot ? (language === 'ar' ? 'تعديل الحصة الدراسية' : 'Edit Timetable Slot') : (language === 'ar' ? 'إضافة حصة دراسية' : 'Schedule Class Slot')}>
          <form onSubmit={(e) => void submitSlot(e)} className="space-y-4">
            {liveConflict.hasConflict ? (
              <div className="flex items-start gap-2.5 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs text-[var(--danger)]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">{language === 'ar' ? 'تحذير: يوجد تعارض في الجدول الزمني' : 'Schedule Conflict Detected'}</div>
                  <div className="mt-0.5">{liveConflict.reasons.map(conflictLabel).join(' · ')}</div>
                </div>
              </div>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LovField value={slotForm.branchId} options={branchOptions} label={t.branch} placeholder={language === 'ar' ? 'اختر الفرع' : 'Select branch'} searchPlaceholder={language === 'ar' ? 'ابحث عن فرع' : 'Search branches'} emptyMessage={language === 'ar' ? 'لا توجد فروع مطابقة' : 'No matching branches'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                if (!option) return;
                const firstClass = classes.find((item) => item.branchId === option.id);
                setSlotForm((current) => ({ ...current, branchId: option.id, classLabel: firstClass?.section ?? '' }));
              }} />
              <LovField value={slotForm.classLabel} options={timetableClassOptions} label={t.students.section} placeholder={language === 'ar' ? 'اختر الشعبة' : 'Select section'} searchPlaceholder={language === 'ar' ? 'ابحث عن شعبة' : 'Search sections'} emptyMessage={language === 'ar' ? 'لا توجد شعب لهذا الفرع' : 'No sections for this branch'} dir="ltr" required onValueChange={(option) => option && setSlotForm((current) => ({ ...current, classLabel: option.id }))} />
              <div><Label>{language === 'ar' ? 'اليوم' : 'Day'}</Label><NativeSelect value={slotForm.day} onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value as TimetableSlot['day'] })}>{DAYS.map((d) => <option key={d} value={d}>{language === 'ar' ? DAY_LABELS_AR[d] : d}</option>)}</NativeSelect></div>
              <div><Label>{language === 'ar' ? 'الحصة' : 'Period'}</Label><NativeSelect value={String(slotForm.period)} onChange={(e) => { const p = Number(e.target.value); setSlotForm({ ...slotForm, period: p, timeRange: PERIOD_TIMES[p] || slotForm.timeRange }); }}>{PERIODS.map((p) => <option key={p} value={p}>#{p} ({PERIOD_TIMES[p]})</option>)}</NativeSelect></div>
              <div className="sm:col-span-2">
                <LovField value={selectedTimetableSubject} options={timetableSubjectOptions} label={language === 'ar' ? 'المقرر الدراسي' : 'Subject'} placeholder={language === 'ar' ? 'اختر المقرر' : 'Select subject'} searchPlaceholder={language === 'ar' ? 'ابحث بالاسم أو الرمز' : 'Search by name or code'} emptyMessage={language === 'ar' ? 'لا توجد مقررات لهذا الصف' : 'No subjects available for this grade'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                  if (!option || option.id === '__legacy__') return;
                  const subject = subjects.find((item) => item.id === option.id);
                  if (subject) setSlotForm((current) => ({ ...current, subjectAr: subject.nameAr, subjectEn: subject.nameEn }));
                }} />
                <p className="mt-1 text-xs text-muted-foreground">{language === 'ar' ? 'تتغير قائمة المقررات حسب الصف المحدد، وتُعبأ الأسماء تلقائياً.' : 'Subjects are filtered by the selected grade; names are filled automatically.'}</p>
              </div>
              <div className="sm:col-span-2">
                <LovField value={selectedTimetableTeacher} options={timetableTeacherOptions} label={language === 'ar' ? 'المعلم' : 'Teacher'} placeholder={language === 'ar' ? 'اختر المعلم من سجل الموظفين' : 'Select teacher from staff'} searchPlaceholder={language === 'ar' ? 'ابحث بالاسم أو الرقم الوظيفي' : 'Search by name or employee number'} emptyMessage={language === 'ar' ? 'لا يوجد موظفون نشطون في هذا الفرع' : 'No active staff in this branch'} dir={language === 'ar' ? 'rtl' : 'ltr'} required onValueChange={(option) => {
                  if (!option || option.id === '__legacy_teacher__') return;
                  const member = staff.find((item) => item.id === option.id);
                  if (member) setSlotForm((current) => ({ ...current, teacherAr: member.nameAr, teacherEn: member.nameEn }));
                }} />
                <p className="mt-1 text-xs text-muted-foreground">{language === 'ar' ? 'تُعرض أسماء الموظفين النشطين في الفرع المحدد، وتُحفظ الأسماء الحالية للتوافق مع البيانات السابقة.' : 'Active staff are scoped to the selected branch; existing legacy names remain editable.'}</p>
              </div>
              <div className="sm:col-span-2"><Label>{t.academics.room}</Label><Input dir="ltr" value={slotForm.room} onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" type="button" onClick={() => setSlotOpen(false)}>{t.cancel}</Button>
              <Button type="submit" disabled={liveConflict.hasConflict}>{editingSlot ? t.save : t.create}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(deletingClass)} onOpenChange={(o) => !o && setDeletingClass(null)} title={language === 'ar' ? 'حذف الشعبة' : 'Delete Section'} description={deletingClass ? `${deletingClass.gradeLevel} · ${deletingClass.section}` : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingClass && deleteClassSection(deletingClass.id)} />
      <ConfirmDialog open={Boolean(deletingSub)} onOpenChange={(o) => !o && setDeletingSub(null)} title={language === 'ar' ? 'حذف المقرر' : 'Delete Subject'} description={deletingSub ? (language === 'ar' ? deletingSub.nameAr : deletingSub.nameEn) : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingSub && deleteSubject(deletingSub.id)} />
      <ConfirmDialog open={Boolean(deletingSlot)} onOpenChange={(o) => !o && setDeletingSlot(null)} title={language === 'ar' ? 'حذف الحصة' : 'Delete Slot'} description={deletingSlot ? `${deletingSlot.subjectEn} · ${deletingSlot.day} #${deletingSlot.period}` : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => deletingSlot && deleteTimetableSlot(deletingSlot.id)} />
    </div>
  );
}
