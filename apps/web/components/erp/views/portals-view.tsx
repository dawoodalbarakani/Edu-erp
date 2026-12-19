'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { calculateGradeTotal, calculateInvoiceBalance, calculateWeightedGpa, formatCurrency, formatNumber } from '@/lib/erp/domain';
import { useErp } from '../store';

export function PortalsView() {
  const { language, t, organization, students, grades, invoices, timetable, announcements } = useErp();
  const sampleStudent = students[0];
  const studentGrades = sampleStudent ? grades.filter((g) => g.studentId === sampleStudent.id) : [];
  const studentInvoices = sampleStudent ? invoices.filter((i) => i.studentId === sampleStudent.id) : [];
  const gpa = calculateWeightedGpa(studentGrades);

  return (
    <div className="space-y-6">
      <PageHeader title={t.portals.title} subtitle={t.portals.subtitle} />
      <Tabs defaultValue="teacher">
        <TabsList><TabsTrigger value="teacher">{t.portals.teacher}</TabsTrigger><TabsTrigger value="parent">{t.portals.parent}</TabsTrigger><TabsTrigger value="student">{t.portals.student}</TabsTrigger></TabsList>
        <TabsContent value="teacher" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4"><CardContent className="p-5 flex items-center gap-3.5"><img src="/images/avatar-principal.jpg" alt="Dr. Huda Al-Farsi" className="h-14 w-14 rounded-full object-cover border border-border" /><div><div className="font-semibold">{language === 'ar' ? 'د. هدى الفارسي' : 'Dr. Huda Al-Farsi'}</div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'رئيسة قسم الرياضيات · الرياض' : 'Head of Mathematics · Riyadh'}</div></div></CardContent></Card>
          <Card className="lg:col-span-8"><CardHeader><CardTitle>{language === 'ar' ? 'الحصص المجدولة هذا الأسبوع' : 'Scheduled Classes This Week'}</CardTitle></CardHeader><CardContent className="divide-y divide-border p-0">{timetable.slice(0, 4).map((slot) => (<div key={slot.id} className="flex items-center justify-between px-5 py-3 text-sm"><div><div className="font-medium">{language === 'ar' ? slot.subjectAr : slot.subjectEn}</div><div dir="ltr" className="text-xs text-muted-foreground text-start">{slot.day} · {slot.classLabel} · {slot.room}</div></div><span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">{slot.timeRange}</span></div>))}</CardContent></Card>
        </TabsContent>
        <TabsContent value="parent" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5"><CardHeader><CardTitle>{language === 'ar' ? 'ملف الأبناء' : 'Child Overview'}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">{sampleStudent ? (<><div className="font-semibold text-base">{language === 'ar' ? sampleStudent.nameAr : sampleStudent.nameEn}</div><div dir="ltr" className="text-xs text-muted-foreground text-start">{sampleStudent.studentNo} · {sampleStudent.gradeLevel} · {sampleStudent.section}</div><div className="grid grid-cols-2 gap-3 pt-2"><div className="rounded-md border border-border p-3"><div className="text-xs text-muted-foreground">{t.students.gpa}</div><div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(gpa, language, 2)}</div></div><div className="rounded-md border border-border p-3"><div className="text-xs text-muted-foreground">{t.students.attendance}</div><div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(sampleStudent.attendanceRate, language, 1)}%</div></div></div></>) : null}</CardContent></Card>
          <Card className="lg:col-span-7"><CardHeader><CardTitle>{t.finance.tabInvoices}</CardTitle></CardHeader><CardContent className="divide-y divide-border p-0">{studentInvoices.map((inv) => (<div key={inv.id} className="flex items-center justify-between px-5 py-3 text-sm"><div><div dir="ltr" className="font-mono text-xs text-muted-foreground text-start">{inv.invoiceNo}</div><div className="font-medium">{t.finance.categories[inv.category]}</div></div><div className="text-end space-y-0.5"><div className="tabular-nums font-medium">{formatCurrency(calculateInvoiceBalance(inv), organization.currency, language)}</div><StatusText tone={inv.status === 'paid' ? 'success' : 'warning'} label={t.finance.statuses[inv.status]} /></div></div>))}</CardContent></Card>
        </TabsContent>
        <TabsContent value="student" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7"><CardHeader><CardTitle>{language === 'ar' ? 'درجاتي الحالية' : 'Current Term Grades'}</CardTitle></CardHeader><CardContent className="divide-y divide-border p-0">{studentGrades.map((g) => (<div key={g.id} className="flex items-center justify-between px-5 py-3 text-sm"><span className="font-medium">{language === 'ar' ? g.subjectAr : g.subjectEn}</span><span className="font-semibold tabular-nums">{formatNumber(calculateGradeTotal(g), language, 1)} / 100</span></div>))}</CardContent></Card>
          <Card className="lg:col-span-5"><CardHeader><CardTitle>{t.communication.tabAnnouncements}</CardTitle></CardHeader><CardContent className="divide-y divide-border p-0">{announcements.map((a) => (<div key={a.id} className="px-5 py-3 space-y-1"><div className="text-sm font-medium">{language === 'ar' ? a.titleAr : a.titleEn}</div><div dir="ltr" className="text-[11px] text-muted-foreground tabular-nums text-start">{a.publishedDate}</div></div>))}</CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
