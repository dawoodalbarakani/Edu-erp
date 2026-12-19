'use client';

import * as React from 'react';
import { Award, KeyRound, Printer, ShieldAlert, Users } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  StatusText,
} from '@/components/ui/primitives';
import { formatNumber } from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useSmartSchool } from './use-smart-school-store';

type ControlSection = 'committees' | 'seating' | 'attendance' | 'promotions';

export function ControlRoomTab() {
  const { language, students, staff } = useErp();
  const isAr = language === 'ar';
  const { confirmOperation } = useOperationConfirm();
  const {
    state,
    addAcademicMonth,
    autoGenerateCommittees,
    generateSeatingAndSecrets,
    addInvigilator,
    setCommitteeAttendanceStatus,
    addUnregisteredStudent,
    updateUnregisteredDecision,
    logPromotionBatch,
  } = useSmartSchool();

  const [section, setSection] = React.useState<ControlSection>('committees');
  const [maxCapacity, setMaxCapacity] = React.useState('3');
  const [seatMode, setSeatMode] = React.useState<'auto' | 'manual'>('manual');
  const [seatStart, setSeatStart] = React.useState('10001');
  const [isMinisterial, setIsMinisterial] = React.useState(false);
  const [monthNameAr, setMonthNameAr] = React.useState('');
  const [monthFrom, setMonthFrom] = React.useState('2026-12-01');
  const [monthTo, setMonthTo] = React.useState('2026-12-31');

  const [invCommittee, setInvCommittee] = React.useState('1');
  const [invSubject, setInvSubject] = React.useState('الرياضيات');
  const [invName, setInvName] = React.useState(staff[0]?.nameAr || 'أ. فيصل الدوسري');

  const [unregStudentId, setUnregStudentId] = React.useState(students[0]?.id || 'stu-001');
  const [unregReason, setUnregReason] = React.useState('');

  const [promoType, setPromoType] = React.useState<'promote' | 'graduate'>('promote');
  const [promoFrom, setPromoFrom] = React.useState('Grade 10');
  const [promoTo, setPromoTo] = React.useState('Grade 11');

  const handleGenerateCommittees = () => {
    const cap = Math.max(1, Number(maxCapacity) || 15);
    confirmOperation({
      title: isAr ? 'توزيع اللجان تلقائياً' : 'Auto-Generate Exam Committees',
      description: isAr
        ? `سيتم توزيع ${students.length} طالباً على لجان بحد أقصى ${cap} طالب لكل لجنة.`
        : `Distribute ${students.length} students into committees of up to ${cap} students each.`,
      confirmLabel: isAr ? 'توليد اللجان' : 'Generate',
      destructive: false,
      onConfirm: () => {
        autoGenerateCommittees(
          students.map((s) => ({ id: s.id, gradeLevel: s.gradeLevel })),
          cap
        );
      },
    });
  };

  const handleGenerateSeats = (withSecrets: boolean) => {
    confirmOperation({
      title: isAr ? 'توليد أرقام الجلوس والأرقام السرية' : 'Generate Seating & Secret Codes',
      description: isAr
        ? `إصدار أرقام الجلوس (${seatMode === 'auto' ? 'تلقائي' : `بدءاً من ${seatStart}`}) ${withSecrets ? 'مع أرقام سرية عمياء للتصحيح الحيادي' : ''}.`
        : `Generate seating numbers (${seatMode === 'auto' ? 'Auto' : `starting at ${seatStart}`}) ${withSecrets ? 'with blind secret codes.' : ''}`,
      confirmLabel: isAr ? 'إصدار' : 'Generate',
      destructive: false,
      onConfirm: () => {
        generateSeatingAndSecrets(
          students.map((s) => ({
            id: s.id,
            studentNo: s.studentNo,
            nameAr: s.nameAr,
            nameEn: s.nameEn,
            gradeLevel: s.gradeLevel,
            section: s.section,
          })),
          seatMode,
          Math.max(1, Number(seatStart) || 10001),
          isMinisterial,
          withSecrets
        );
      },
    });
  };

  const handlePromotion = () => {
    const count = students.filter((s) => s.gradeLevel === promoFrom).length || 3;
    confirmOperation({
      title: promoType === 'promote' ? (isAr ? 'تأكيد ترفيع الطلاب' : 'Confirm Student Promotion') : (isAr ? 'تأكيد تخريج الدفعة' : 'Confirm Graduation Batch'),
      description: isAr
        ? promoType === 'promote'
          ? `ترفيع ${count} طالباً ناجحاً من ${promoFrom} إلى ${promoTo}؟`
          : `اعتماد تخريج ${count} طالباً من ${promoFrom}؟`
        : promoType === 'promote'
          ? `Promote ${count} passing students from ${promoFrom} to ${promoTo}?`
          : `Graduate ${count} students from ${promoFrom}?`,
      confirmLabel: isAr ? 'اعتماد التنفيذ' : 'Execute Batch',
      destructive: true,
      onConfirm: () => {
        logPromotionBatch({
          type: promoType,
          fromGrade: promoFrom,
          toGrade: promoType === 'promote' ? promoTo : 'Alumni',
          studentCount: count,
          passedOnly: true,
        });
      },
    });
  };

  const sections: Array<{ id: ControlSection; labelAr: string; labelEn: string }> = [
    { id: 'committees', labelAr: 'الشهور واللجان والمراقبون', labelEn: 'Months, Committees & Invigilators' },
    { id: 'seating', labelAr: 'أرقام الجلوس والأرقام السرية', labelEn: 'Seating & Blind Secret Codes' },
    { id: 'attendance', labelAr: 'حضور اللجان وغير المسجلين', labelEn: 'Committee Attendance & Unregistered' },
    { id: 'promotions', labelAr: 'سجل تعديل الدرجات والترقيات', labelEn: 'Grade Audit & Promotions' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-print">
        {sections.map((tab) => (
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

      {section === 'committees' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="inline-flex items-center gap-2 text-sm">
                  <Users className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'مولّد لجان الاختبار التلقائي' : 'Auto Exam Committee Generator'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="w-40">
                    <Label>{isAr ? 'الحد الأقصى للجنة' : 'Max per Committee'}</Label>
                    <Input dir="ltr" type="number" min={1} max={100} value={maxCapacity} onChange={(e) => setMaxCapacity(e.target.value)} />
                  </div>
                  <Button size="sm" onClick={handleGenerateCommittees}>{isAr ? 'توزيع تلقائي' : 'Auto Distribute'}</Button>
                </div>
                <div className="divide-y divide-border text-sm">
                  {state.committees.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{isAr ? `لجنة ${c.committeeNo}` : `Committee #${c.committeeNo}`}</span>
                        <span className="text-xs text-muted-foreground" dir="ltr">{c.room}</span>
                      </div>
                      <span className="text-xs tabular-nums font-mono text-muted-foreground" dir="ltr">
                        {formatNumber(c.studentIds.length, language)} / {formatNumber(c.maxCapacity, language)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">{isAr ? 'الشهور الدراسية للكنترول' : 'Academic Control Months'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="divide-y divide-border text-sm">
                  {state.academicMonths.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-2">
                      <span className="font-medium">{isAr ? m.nameAr : m.nameEn}</span>
                      <span dir="ltr" className="text-xs font-mono text-muted-foreground">{m.fromDate} → {m.toDate}</span>
                    </div>
                  ))}
                </div>
                <form
                  className="flex flex-wrap gap-2 pt-3 border-t border-border items-end"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!monthNameAr.trim()) return;
                    addAcademicMonth({ termName: 'Term 1', nameAr: monthNameAr.trim(), nameEn: monthNameAr.trim(), fromDate: monthFrom, toDate: monthTo });
                    setMonthNameAr('');
                  }}
                >
                  <div className="flex-1 min-w-[120px]"><Label>{isAr ? 'الشهر' : 'Month'}</Label><Input value={monthNameAr} onChange={(e) => setMonthNameAr(e.target.value)} placeholder={isAr ? 'ديسمبر 2026' : 'December 2026'} /></div>
                  <div className="w-[140px]"><Label>{isAr ? 'من تاريخ' : 'From'}</Label><Input dir="ltr" type="date" value={monthFrom} onChange={(e) => setMonthFrom(e.target.value)} /></div>
                  <div className="w-[140px]"><Label>{isAr ? 'إلى' : 'To'}</Label><Input dir="ltr" type="date" value={monthTo} onChange={(e) => setMonthTo(e.target.value)} /></div>
                  <Button type="submit" size="sm" className="shrink-0">{isAr ? 'إضافة' : 'Add'}</Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'توزيع مراقبي اللجان' : 'Committee Invigilators'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="py-2 text-start font-medium">{isAr ? 'اللجنة' : 'Committee'}</th>
                      <th className="py-2 text-start font-medium">{isAr ? 'المادة' : 'Subject'}</th>
                      <th className="py-2 text-start font-medium">{isAr ? 'المراقب' : 'Invigilator'}</th>
                      <th className="py-2 text-start font-medium">{isAr ? 'التاريخ والوقت' : 'Date & Time'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {state.invigilators.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 font-mono text-xs text-start"><span dir="ltr">{inv.committeeNo}</span></td>
                        <td className="py-2.5">{isAr ? inv.subjectAr : inv.subjectEn}</td>
                        <td className="py-2.5 font-medium">{isAr ? inv.invigilatorAr : inv.invigilatorEn}</td>
                        <td dir="ltr" className="py-2.5 text-xs font-mono text-muted-foreground text-start">{inv.date} · {inv.startTime}–{inv.endTime}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <form
                className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  addInvigilator({
                    committeeNo: Math.max(1, Number(invCommittee) || 1),
                    examTitle: 'اختبار نهاية الفصل الأول',
                    subjectAr: invSubject,
                    subjectEn: invSubject,
                    invigilatorAr: invName,
                    invigilatorEn: invName,
                    date: '2027-01-19',
                    startTime: '08:00',
                    endTime: '10:00',
                  });
                }}
              >
                <div className="w-24"><Label>{isAr ? 'اللجنة' : 'Cmte'}</Label><Input dir="ltr" type="number" min={1} value={invCommittee} onChange={(e) => setInvCommittee(e.target.value)} /></div>
                <div className="w-40"><Label>{isAr ? 'المادة' : 'Subject'}</Label><Input value={invSubject} onChange={(e) => setInvSubject(e.target.value)} /></div>
                <div className="flex-1 min-w-[180px]"><Label>{isAr ? 'المراقب' : 'Invigilator'}</Label><Input value={invName} onChange={(e) => setInvName(e.target.value)} /></div>
                <Button type="submit" size="sm">{isAr ? 'تعيين مراقب' : 'Assign'}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'seating' ? (
        <div className="space-y-5">
          <Card className="no-print">
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <KeyRound className="h-4 w-4 text-primary" />
                <span>{isAr ? 'إصدار أرقام الجلوس والأرقام السرية العمياء' : 'Seating Numbers & Blind Secret Codes'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="w-40">
                <Label>{isAr ? 'الوضع' : 'Mode'}</Label>
                <NativeSelect value={seatMode} onChange={(e) => setSeatMode(e.target.value as 'auto' | 'manual')}>
                  <option value="auto">{isAr ? 'تلقائي (رقم الطالب)' : 'Auto (Student No)'}</option>
                  <option value="manual">{isAr ? 'تسلسل مخصص' : 'Sequential Start'}</option>
                </NativeSelect>
              </div>
              {seatMode === 'manual' ? (
                <div className="w-36">
                  <Label>{isAr ? 'يبدأ من' : 'Start From'}</Label>
                  <Input dir="ltr" type="number" value={seatStart} onChange={(e) => setSeatStart(e.target.value)} />
                </div>
              ) : null}
              <label className="inline-flex items-center gap-2 text-xs text-foreground h-9 cursor-pointer">
                <input type="checkbox" checked={isMinisterial} onChange={(e) => setIsMinisterial(e.target.checked)} className="rounded border-border" />
                <span>{isAr ? 'اختبار وزاري' : 'Ministerial Exam'}</span>
              </label>
              <Button size="sm" onClick={() => handleGenerateSeats(true)}>{isAr ? 'توليد أرقام جلوس + سرية' : 'Generate Seats + Secrets'}</Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" />
                <span>{isAr ? 'طباعة بطاقات الجلوس' : 'Print Desk Sheets'}</span>
              </Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden print-area">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب' : 'Student'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الصف / الشعبة' : 'Grade / Section'}</th>
                    <th className="px-4 py-2.5 text-center font-medium">{isAr ? 'اللجنة' : 'Committee'}</th>
                    <th className="px-4 py-2.5 text-center font-medium">{isAr ? 'رقم الجلوس' : 'Seat No'}</th>
                    <th className="px-4 py-2.5 text-center font-medium">{isAr ? 'الرقم السري (للتصحيح)' : 'Secret Code'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {state.seatingAssignments.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5 font-medium">{isAr ? row.studentNameAr : row.studentNameEn}</td>
                      <td dir="ltr" className="px-4 py-2.5 text-xs text-muted-foreground text-start">{row.gradeLevel} · {row.section}</td>
                      <td dir="ltr" className="px-4 py-2.5 text-center font-mono text-xs">#{row.committeeNo}</td>
                      <td dir="ltr" className="px-4 py-2.5 text-center font-mono font-semibold">{row.seatNo}</td>
                      <td dir="ltr" className="px-4 py-2.5 text-center font-mono text-primary font-semibold">{row.secretCode || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {section === 'attendance' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'مواظبة طلاب اللجان' : 'Committee Attendance Sheet'}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border">
              {state.committeeAttendance.map((row) => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <div className="font-medium">{isAr ? row.studentNameAr : row.studentNameEn}</div>
                    <div dir="ltr" className="text-xs font-mono text-muted-foreground">Seat {row.seatNo} · #{row.committeeNo}</div>
                  </div>
                  <NativeSelect
                    className="w-36 h-8 text-xs"
                    value={row.status}
                    onChange={(e) => setCommitteeAttendanceStatus(row.id, e.target.value as typeof row.status)}
                  >
                    <option value="present">{isAr ? 'حاضر' : 'Present'}</option>
                    <option value="absent">{isAr ? 'غائب' : 'Absent'}</option>
                    <option value="late">{isAr ? 'متأخر' : 'Late'}</option>
                    <option value="excused">{isAr ? 'متأخر بعذر' : 'Excused'}</option>
                    <option value="early_leave">{isAr ? 'انصراف مبكر' : 'Early Leave'}</option>
                  </NativeSelect>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <ShieldAlert className="h-4 w-4 text-[var(--warning)]" />
                <span>{isAr ? 'الطلاب غير المسجلين للاختبار' : 'Unregistered Exam Students'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-border text-sm">
                {state.unregisteredStudents.map((u) => (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <div className="font-medium">{isAr ? u.studentNameAr : u.studentNameEn}</div>
                      <div className="text-xs text-muted-foreground">{u.reason}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText
                        tone={u.decision === 'approved' ? 'success' : u.decision === 'rejected' ? 'danger' : 'warning'}
                        label={u.decision === 'approved' ? (isAr ? 'مسموح' : 'Approved') : u.decision === 'rejected' ? (isAr ? 'مرفوض' : 'Rejected') : (isAr ? 'قيد القرار' : 'Pending')}
                      />
                      <NativeSelect className="w-28 h-8 text-xs" value={u.decision} onChange={(e) => updateUnregisteredDecision(u.id, e.target.value as typeof u.decision)}>
                        <option value="pending">{isAr ? 'معلّق' : 'Pending'}</option>
                        <option value="approved">{isAr ? 'موافقة' : 'Approve'}</option>
                        <option value="rejected">{isAr ? 'رفض' : 'Reject'}</option>
                      </NativeSelect>
                    </div>
                  </div>
                ))}
              </div>
              <form
                className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  const st = students.find((s) => s.id === unregStudentId);
                  if (!st || !unregReason.trim()) return;
                  addUnregisteredStudent({
                    studentId: st.id,
                    studentNameAr: st.nameAr,
                    studentNameEn: st.nameEn,
                    gradeLevel: st.gradeLevel,
                    termName: 'Term 1',
                    reason: unregReason.trim(),
                    decision: 'pending',
                    notes: '',
                  });
                  setUnregReason('');
                }}
              >
                <div className="flex-1 min-w-[140px]">
                  <Label>{isAr ? 'الطالب' : 'Student'}</Label>
                  <NativeSelect value={unregStudentId} onChange={(e) => setUnregStudentId(e.target.value)}>
                    {students.map((s) => <option key={s.id} value={s.id}>{isAr ? s.nameAr : s.nameEn}</option>)}
                  </NativeSelect>
                </div>
                <div className="flex-1 min-w-[150px]"><Label>{isAr ? 'السبب' : 'Reason'}</Label><Input value={unregReason} onChange={(e) => setUnregReason(e.target.value)} /></div>
                <Button type="submit" size="sm">{isAr ? 'تسجيل' : 'Log'}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'promotions' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <Award className="h-4 w-4 text-primary" />
                <span>{isAr ? 'معالج الترقية للعام الجديد وتخريج الدفعات' : 'Student Promotion & Graduation Wizard'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3">
              <div className="w-40">
                <Label>{isAr ? 'الإجراء' : 'Action'}</Label>
                <NativeSelect value={promoType} onChange={(e) => setPromoType(e.target.value as 'promote' | 'graduate')}>
                  <option value="promote">{isAr ? 'ترفيع لصف أعلى' : 'Promote Grade'}</option>
                  <option value="graduate">{isAr ? 'تخريج نهائي' : 'Graduate Batch'}</option>
                </NativeSelect>
              </div>
              <div className="w-36">
                <Label>{isAr ? 'من صف' : 'From Grade'}</Label>
                <Input dir="ltr" value={promoFrom} onChange={(e) => setPromoFrom(e.target.value)} />
              </div>
              {promoType === 'promote' ? (
                <div className="w-36">
                  <Label>{isAr ? 'إلى صف' : 'To Grade'}</Label>
                  <Input dir="ltr" value={promoTo} onChange={(e) => setPromoTo(e.target.value)} />
                </div>
              ) : null}
              <Button size="sm" onClick={handlePromotion}>{isAr ? 'معاينة واعتماد الدفعة' : 'Run Batch'}</Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-sm">{isAr ? 'سجل تدقيق تعديلات الدرجات' : 'Grade Change Audit Log'}</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التوقيت' : 'Timestamp'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب / المادة' : 'Student / Subject'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المستخدم' : 'Actor'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'السابقة' : 'Prev'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الجديدة' : 'New'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {state.gradeAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td dir="ltr" className="px-4 py-2.5 text-xs font-mono text-muted-foreground text-start">{log.timestamp}</td>
                      <td className="px-4 py-2.5"><span className="font-medium">{log.studentNameAr}</span> · <span className="text-xs text-muted-foreground">{log.subjectAr}</span></td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{log.actorName}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums font-mono text-xs">{formatNumber(log.previousScore, language)}</td>
                      <td className="px-4 py-2.5 text-end tabular-nums font-mono text-xs font-semibold text-primary">{formatNumber(log.newScore, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {state.promotionLogs.length > 0 ? (
            <Card>
              <CardHeader><CardTitle className="text-sm">{isAr ? 'دفعات الترقية والتخريج المنفذة' : 'Executed Promotion Batches'}</CardTitle></CardHeader>
              <CardContent className="p-0 divide-y divide-border text-sm">
                {state.promotionLogs.map((b) => (
                  <div key={b.id} className="flex items-center justify-between px-4 py-2.5">
                    <span>{b.type === 'promote' ? (isAr ? `ترفيع ${b.fromGrade} ← ${b.toGrade}` : `Promote ${b.fromGrade} → ${b.toGrade}`) : (isAr ? `تخريج ${b.fromGrade}` : `Graduate ${b.fromGrade}`)}</span>
                    <span dir="ltr" className="text-xs font-mono text-muted-foreground">{b.date} · {b.studentCount} students</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
