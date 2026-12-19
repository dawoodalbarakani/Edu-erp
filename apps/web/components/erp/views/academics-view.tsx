'use client';

import * as React from 'react';
import { Card, CardContent, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { filterByBranch, formatNumber } from '@/lib/erp/domain';
import { useErp } from '../store';

const DAYS: Array<'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu'> = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const DAY_LABELS_AR: Record<(typeof DAYS)[number], string> = { Sun: 'الأحد', Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس' };
const PERIODS = [1, 2, 3];

export function AcademicsView() {
  const { language, t, classes, subjects, timetable, selectedBranchId } = useErp();
  const scopedClasses = React.useMemo(() => filterByBranch(classes, selectedBranchId), [classes, selectedBranchId]);

  return (
    <div className="space-y-6">
      <PageHeader title={t.academics.title} subtitle={t.academics.subtitle} />
      <Tabs defaultValue="classes">
        <TabsList><TabsTrigger value="classes">{t.academics.tabClasses}</TabsTrigger><TabsTrigger value="subjects">{t.academics.tabSubjects}</TabsTrigger><TabsTrigger value="timetable">{t.academics.tabTimetable}</TabsTrigger></TabsList>
        <TabsContent value="classes">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scopedClasses.map((cls) => {
              const fill = Math.min(100, Math.round((cls.enrolled / Math.max(1, cls.capacity)) * 100));
              return (
                <Card key={cls.id}><CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2"><div><div className="text-base font-semibold text-foreground" dir="ltr">{cls.gradeLevel} · {cls.section}</div><div className="text-xs text-muted-foreground mt-0.5">{language === 'ar' ? cls.stageAr : cls.stageEn}</div></div><span dir="ltr" className="text-xs font-mono text-muted-foreground">{cls.room}</span></div>
                  <div className="text-xs text-muted-foreground">{t.academics.homeroom}: <span className="text-foreground font-medium">{language === 'ar' ? cls.homeroomTeacherAr : cls.homeroomTeacherEn}</span></div>
                  <div><div className="flex justify-between text-xs mb-1.5 tabular-nums"><span className="text-muted-foreground">{t.academics.capacity}</span><span>{formatNumber(cls.enrolled, language)} / {formatNumber(cls.capacity, language)} ({formatNumber(fill, language)}%)</span></div><div className="h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${fill}%` }} /></div></div>
                </CardContent></Card>
              );
            })}
          </div>
        </TabsContent>
        <TabsContent value="subjects">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المقرر الدراسي' : 'Subject'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'القسم' : 'Department'}</th><th className="px-4 py-2.5 text-end font-medium">{t.academics.creditHours}</th><th className="px-4 py-2.5 text-end font-medium">{t.academics.weeklyPeriods}</th></tr></thead>
              <tbody className="divide-y divide-border">{subjects.map((sub) => (<tr key={sub.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{sub.code}</td><td className="px-4 py-3 font-medium">{language === 'ar' ? sub.nameAr : sub.nameEn}</td><td className="px-4 py-3 text-muted-foreground">{language === 'ar' ? sub.departmentAr : sub.departmentEn}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(sub.creditHours, language)}</td><td className="px-4 py-3 text-end tabular-nums">{formatNumber(sub.weeklyPeriods, language)}</td></tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="timetable">
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium w-24">{language === 'ar' ? 'الحصة' : 'Period'}</th>{DAYS.map((day) => <th key={day} className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? DAY_LABELS_AR[day] : day}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">{PERIODS.map((period) => (<tr key={period}><td className="px-4 py-3 font-medium text-muted-foreground tabular-nums">#{formatNumber(period, language)}</td>{DAYS.map((day) => { const slot = timetable.find((item) => item.day === day && item.period === period); return (<td key={day} className="px-3 py-2.5 align-top">{slot ? <div className="rounded-md border border-border bg-muted/35 p-2.5"><div className="text-xs font-semibold text-foreground">{language === 'ar' ? slot.subjectAr : slot.subjectEn}</div><div className="text-[11px] text-muted-foreground mt-0.5">{language === 'ar' ? slot.teacherAr : slot.teacherEn}</div><div dir="ltr" className="text-[10px] font-mono text-muted-foreground mt-1 text-start">{slot.timeRange} · {slot.room}</div></div> : <div className="text-xs text-muted-foreground/50 px-2 py-2">—</div>}</td>); })}</tr>))}</tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
