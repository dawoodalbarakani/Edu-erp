'use client';

import * as React from 'react';
import { Award, CheckCircle2, Eye, Lock, Plus, ShieldAlert, UserCheck } from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, Input,
  KpiTile, Label, NativeSelect, PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger, Textarea,
} from '@/components/ui/primitives';
import { filterByBranch } from '@manara/domain';
import {
  canViewCounselorNotes,
  computeBehaviorSummary,
  filterVisibleCounselorNotes,
  type StudentBehaviorRecord,
} from '@manara/sis';
import { DataTable, type DataColumn } from '@/components/erp/data-table';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { useSis } from '../hooks/use-sis-store';
import { SisSubnav } from './sis-subnav';

export function BehaviorPage() {
  const { language, t, students, selectedBranchId, activeRole, openStudent360 } = useErp();
  const { behaviorRecords, counselorNotes, recordBehavior, updateBehaviorStatus, addCounselorNote } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const [kindFilter, setKindFilter] = React.useState<'all' | 'merit' | 'incident' | 'open'>('all');
  const [behaviorOpen, setBehaviorOpen] = React.useState(false);
  const [counselorOpen, setCounselorOpen] = React.useState(false);

  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const studentMap = React.useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const [behForm, setBehForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    kind: 'incident' as 'merit' | 'incident',
    category: 'disruption' as StudentBehaviorRecord['category'],
    titleAr: '',
    titleEn: '',
    description: '',
    points: 5,
    severity: 'medium' as 'low' | 'medium' | 'high',
    actionTaken: '',
    parentNotified: true,
  });

  const [cnsForm, setCnsForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    category: 'academic_guidance' as 'academic_guidance' | 'behavioral_plan' | 'wellbeing' | 'family_meeting',
    titleAr: '',
    titleEn: '',
    summary: '',
    followUpDate: '2027-01-15',
    confidential: true,
  });

  const scopedRecords = React.useMemo(() => {
    const byBranch = filterByBranch(behaviorRecords, selectedBranchId);
    if (kindFilter === 'merit') return byBranch.filter((r) => r.kind === 'merit');
    if (kindFilter === 'incident') return byBranch.filter((r) => r.kind === 'incident');
    if (kindFilter === 'open') return byBranch.filter((r) => r.kind === 'incident' && r.status !== 'resolved');
    return byBranch;
  }, [behaviorRecords, kindFilter, selectedBranchId]);

  const allScoped = React.useMemo(() => filterByBranch(behaviorRecords, selectedBranchId), [behaviorRecords, selectedBranchId]);
  const summary = React.useMemo(() => computeBehaviorSummary(allScoped), [allScoped]);
  const highSeverityOpenCount = React.useMemo(
    () => allScoped.filter((r) => r.kind === 'incident' && r.status !== 'resolved' && r.severity === 'high').length,
    [allScoped]
  );

  const canSeeCounselor = canViewCounselorNotes(activeRole);
  const visibleCounselorNotes = React.useMemo(
    () => filterVisibleCounselorNotes(filterByBranch(counselorNotes, selectedBranchId), activeRole),
    [activeRole, counselorNotes, selectedBranchId]
  );

  const columns: DataColumn<StudentBehaviorRecord>[] = React.useMemo(() => [
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => {
        const s = studentMap.get(r.studentId);
        return s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId;
      },
      sortable: true,
      cell: (r) => {
        const s = studentMap.get(r.studentId);
        return (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openStudent360(r.studentId);
              }}
              className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
            >
              {s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId}
            </button>
            <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
              {s ? `${s.studentNo} · ${s.gradeLevel}` : r.branchId}
            </div>
          </div>
        );
      },
    },
    {
      id: 'kind',
      header: language === 'ar' ? 'التصنيف' : 'Type',
      accessor: (r) => r.kind,
      cell: (r) => (
        <StatusText
          tone={r.kind === 'merit' ? 'success' : r.severity === 'high' ? 'danger' : 'warning'}
          label={r.kind === 'merit' ? (language === 'ar' ? 'نقطة تميز' : 'Merit') : (language === 'ar' ? 'مخالفة سلوكية' : 'Incident')}
        />
      ),
    },
    {
      id: 'title',
      header: language === 'ar' ? 'التفاصيل والإجراء' : 'Record & Action',
      accessor: (r) => (language === 'ar' ? r.titleAr : r.titleEn),
      cell: (r) => (
        <div className="max-w-md">
          <div className="font-medium text-foreground">{language === 'ar' ? r.titleAr : r.titleEn}</div>
          <div className="text-xs text-muted-foreground truncate">{r.actionTaken || r.description}</div>
        </div>
      ),
    },
    {
      id: 'points',
      header: language === 'ar' ? 'النقاط' : 'Points',
      accessor: (r) => r.points,
      align: 'end',
      sortable: true,
      cell: (r) => (
        <span dir="ltr" className={r.kind === 'merit' ? 'font-mono font-semibold tabular-nums text-[var(--success)]' : 'font-mono font-semibold tabular-nums text-[var(--danger)]'}>
          {r.kind === 'merit' ? `+${Math.abs(r.points)}` : `-${Math.abs(r.points)}`}
        </span>
      ),
    },
    {
      id: 'date',
      header: t.date,
      accessor: (r) => r.recordedDate,
      sortable: true,
      cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.recordedDate}</span>,
    },
    {
      id: 'status',
      header: t.status,
      accessor: (r) => r.status,
      cell: (r) => (
        <StatusText
          tone={r.status === 'resolved' ? 'success' : r.status === 'under_review' ? 'warning' : 'danger'}
          label={
            r.status === 'resolved'
              ? (language === 'ar' ? 'مغلق / معالج' : 'Resolved')
              : r.status === 'under_review'
                ? (language === 'ar' ? 'قيد المتابعة' : 'Under Review')
                : (language === 'ar' ? 'مفتوح' : 'Open')
          }
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {r.kind === 'incident' && r.status !== 'resolved' ? (
            <Button
              variant="outline"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={() => confirmOperation({
                title: language === 'ar' ? 'تأكيد إغلاق الحالة السلوكية' : 'Confirm Resolve Incident',
                description: language === 'ar'
                  ? `هل تريد إغلاق المخالفة "${r.titleAr}" ووسمها كمعالجة؟`
                  : `Mark incident "${r.titleEn}" as resolved?`,
                confirmLabel: language === 'ar' ? 'إغلاق الحالة' : 'Resolve',
                destructive: false,
                onConfirm: () => updateBehaviorStatus(r.id, 'resolved'),
              })}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'إغلاق' : 'Resolve'}</span>
            </Button>
          ) : null}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openStudent360(r.studentId)} aria-label="Open Student 360">
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [confirmOperation, language, openStudent360, studentMap, t, updateBehaviorStatus]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={language === 'ar' ? 'السلوك والمواظبة والإرشاد الطلابي' : 'Student Behavior, Merits & Counseling'}
        subtitle={language === 'ar' ? 'متابعة نقاط التميز والمخالفات السلوكية وملاحظات المرشد الطلابي المقيّدة بالصلاحيات' : 'Track behavioral incidents, student commendations, interventions, and role-gated counselor guidance notes'}
        actions={
          <>
            {canSeeCounselor ? (
              <Button variant="outline" onClick={() => { setCnsForm((p) => ({ ...p, studentId: scopedStudents[0]?.id || p.studentId })); setCounselorOpen(true); }}>
                <Plus className="h-4 w-4" />
                <span>{language === 'ar' ? 'ملاحظة مرشد طلابي' : 'Add Counselor Note'}</span>
              </Button>
            ) : null}
            <Button onClick={() => { setBehForm((p) => ({ ...p, studentId: scopedStudents[0]?.id || p.studentId })); setBehaviorOpen(true); }}>
              <ShieldAlert className="h-4 w-4" />
              <span>{language === 'ar' ? 'تسجيل سلوك / تميز' : 'Log Behavior Record'}</span>
            </Button>
          </>
        }
      />

      <SisSubnav />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          label={language === 'ar' ? 'نقاط التميز والمكافآت' : 'Student Merits'}
          value={String(summary.meritsCount)}
          meta={language === 'ar' ? 'إجمالي شهادات السلوك الإيجابي' : 'Positive commendations'}
          icon={Award}
          tone="success"
        />
        <KpiTile
          label={language === 'ar' ? 'المخالفات قيد المتابعة' : 'Open Incidents'}
          value={String(summary.unresolvedIncidents)}
          meta={language === 'ar' ? `من أصل ${summary.incidentsCount} مخالفة` : `Out of ${summary.incidentsCount} logged`}
          icon={ShieldAlert}
          tone={summary.unresolvedIncidents > 0 ? 'warning' : 'success'}
        />
        <KpiTile
          label={language === 'ar' ? 'حالات عالية الخطورة' : 'High-Severity Open'}
          value={String(highSeverityOpenCount)}
          meta={language === 'ar' ? 'تتطلب متابعة فورية' : 'Requires urgent follow-up'}
          icon={ShieldAlert}
          tone={highSeverityOpenCount > 0 ? 'danger' : 'default'}
        />
        <KpiTile
          label={language === 'ar' ? 'ملاحظات الإرشاد المرئية' : 'Counselor Notes'}
          value={canSeeCounselor ? String(visibleCounselorNotes.length) : '—'}
          meta={canSeeCounselor ? (language === 'ar' ? 'مصرح بالاطلاع حسب الدور' : 'Authorized for current role') : (language === 'ar' ? 'مقيد حسب الصلاحية' : 'Restricted by RBAC')}
          icon={UserCheck}
        />
      </div>

      <Tabs defaultValue="records">
        <TabsList>
          <TabsTrigger value="records">{language === 'ar' ? 'سجل السلوك والتميز' : 'Behavior & Merit Register'}</TabsTrigger>
          <TabsTrigger value="counselor">{language === 'ar' ? 'ملاحظات المرشد الطلابي' : 'Counselor Guidance Notes'}</TabsTrigger>
        </TabsList>

        <TabsContent value="records">
          <DataTable
            data={scopedRecords}
            columns={columns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو وصف الحالة...' : 'Search by student name or behavior title...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${r.titleAr} ${r.titleEn} ${r.actionTaken}`;
            }}
            onRowClick={(r) => openStudent360(r.studentId)}
            exportFilename="manara-behavior-records"
            toolbarRight={
              <div className="w-44">
                <NativeSelect value={kindFilter} onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)} className="h-8 text-xs">
                  <option value="all">{t.filterAll}</option>
                  <option value="merit">{language === 'ar' ? 'نقاط التميز فقط' : 'Merits Only'}</option>
                  <option value="incident">{language === 'ar' ? 'المخالفات السلوكية' : 'Incidents Only'}</option>
                  <option value="open">{language === 'ar' ? 'الحالات المفتوحة' : 'Open Incidents'}</option>
                </NativeSelect>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="counselor">
          {!canSeeCounselor ? (
            <Card>
              <CardContent className="p-8 text-center space-y-2.5">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="text-sm font-semibold text-foreground">
                  {language === 'ar' ? 'ملاحظات الإرشاد الطلابي محمية بصلاحية الدور' : 'Confidential Counselor Notes Restricted'}
                </div>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {language === 'ar'
                    ? 'يقتصر الاطلاع على ملفات الإرشاد النفسي والسلوكي السرية على الإدارة العليا ومديري الفروع والهيئة التعليمية المعتمدة.'
                    : 'Access to confidential guidance and counseling notes is restricted to executive administration, branch principals, academic directors, and faculty.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <CardTitle>{language === 'ar' ? 'جلسات الإرشاد وخطط المتابعة' : 'Counseling Sessions & Follow-Up Plans'}</CardTitle>
                <Button size="sm" onClick={() => setCounselorOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'إضافة ملاحظة' : 'New Note'}</span>
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {visibleCounselorNotes.length === 0 ? (
                  <p className="p-8 text-center text-sm text-muted-foreground">{t.noData}</p>
                ) : (
                  <div className="divide-y divide-border">
                    {visibleCounselorNotes.map((note) => {
                      const stu = studentMap.get(note.studentId);
                      return (
                        <div key={note.id} className="p-4 sm:px-5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <button
                                type="button"
                                onClick={() => openStudent360(note.studentId)}
                                className="font-semibold text-foreground hover:text-primary hover:underline cursor-pointer"
                              >
                                {stu ? (language === 'ar' ? stu.nameAr : stu.nameEn) : note.studentId}
                              </button>
                              <span className="text-muted-foreground">·</span>
                              <span className="font-medium text-foreground">{language === 'ar' ? note.titleAr : note.titleEn}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs">
                              <StatusText
                                tone={note.confidential ? 'warning' : 'primary'}
                                label={note.confidential ? (language === 'ar' ? 'سري' : 'Confidential') : (language === 'ar' ? 'إرشاد عام' : 'Advisory')}
                              />
                              <span dir="ltr" className="tabular-nums text-muted-foreground">{note.createdAt}</span>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground">{note.summary}</p>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                            <span>{language === 'ar' ? 'المرشد:' : 'Author:'} {note.authorName}</span>
                            {note.followUpDate ? (
                              <>
                                <span>·</span>
                                <span dir="ltr">{language === 'ar' ? 'متابعة:' : 'Follow-up:'} {note.followUpDate}</span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={behaviorOpen} onOpenChange={setBehaviorOpen}>
        <DialogContent title={language === 'ar' ? 'تسجيل سلوك أو تميز طلابي' : 'Record Behavior / Merit Entry'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(behForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل السلوك / التميز' : 'Confirm Behavior Entry',
                description: language === 'ar'
                  ? `سيتم تسجيل "${behForm.titleAr || behForm.titleEn}" في ملف الطالب "${stu.nameAr}".`
                  : `Record "${behForm.titleEn}" on "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: behForm.kind === 'incident' && behForm.severity === 'high',
                onConfirm: async () => {
                  await recordBehavior({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    kind: behForm.kind,
                    category: behForm.category,
                    titleEn: behForm.titleEn,
                    titleAr: behForm.titleAr || behForm.titleEn,
                    description: behForm.description,
                    points: behForm.points,
                    severity: behForm.severity,
                    actionTaken: behForm.actionTaken,
                    parentNotified: behForm.parentNotified,
                    recordedBy: language === 'ar' ? 'شؤون الطلاب' : 'Student Affairs',
                    recordedDate: new Date().toISOString().slice(0, 10),
                    status: behForm.kind === 'merit' ? 'resolved' : 'open',
                  });
                  setBehaviorOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect value={behForm.studentId} onChange={(e) => setBehForm((p) => ({ ...p, studentId: e.target.value }))}>
                {scopedStudents.map((s) => (
                  <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{language === 'ar' ? 'النوع' : 'Record Kind'}</Label>
                <NativeSelect value={behForm.kind} onChange={(e) => setBehForm((p) => ({ ...p, kind: e.target.value as 'merit' | 'incident' }))}>
                  <option value="merit">{language === 'ar' ? 'تميز ومكافأة' : 'Merit / Commendation'}</option>
                  <option value="incident">{language === 'ar' ? 'مخالفة سلوكية' : 'Behavioral Incident'}</option>
                </NativeSelect>
              </div>
              <div>
                <Label>{language === 'ar' ? 'النقاط' : 'Points'}</Label>
                <Input type="number" min={1} max={50} value={behForm.points} onChange={(e) => setBehForm((p) => ({ ...p, points: Number(e.target.value) || 5 }))} />
              </div>
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={behForm.titleAr} onChange={(e) => setBehForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={behForm.titleEn} onChange={(e) => setBehForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
              <div>
                <Label>{language === 'ar' ? 'الخطورة' : 'Severity'}</Label>
                <NativeSelect value={behForm.severity} onChange={(e) => setBehForm((p) => ({ ...p, severity: e.target.value as 'low' | 'medium' | 'high' }))}>
                  <option value="low">{language === 'ar' ? 'منخفضة' : 'Low'}</option>
                  <option value="medium">{language === 'ar' ? 'متوسطة' : 'Medium'}</option>
                  <option value="high">{language === 'ar' ? 'عالية' : 'High'}</option>
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'الإجراء المتخذ' : 'Action Taken'}</Label><Input value={behForm.actionTaken} onChange={(e) => setBehForm((p) => ({ ...p, actionTaken: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBehaviorOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={counselorOpen} onOpenChange={setCounselorOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة ملاحظة مرشد طلابي' : 'Add Counselor Guidance Note'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(cnsForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد إضافة ملاحظة الإرشاد' : 'Confirm Counselor Note',
                description: language === 'ar'
                  ? `هل تريد حفظ ملاحظة الإرشاد "${cnsForm.titleAr || cnsForm.titleEn}" في ملف "${stu.nameAr}"؟`
                  : `Save counselor note "${cnsForm.titleEn}" for "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addCounselorNote({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    category: cnsForm.category,
                    titleEn: cnsForm.titleEn,
                    titleAr: cnsForm.titleAr || cnsForm.titleEn,
                    summary: cnsForm.summary,
                    followUpDate: cnsForm.followUpDate,
                    confidential: cnsForm.confidential,
                  });
                  setCounselorOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect value={cnsForm.studentId} onChange={(e) => setCnsForm((p) => ({ ...p, studentId: e.target.value }))}>
                {scopedStudents.map((s) => (
                  <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={cnsForm.titleAr} onChange={(e) => setCnsForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={cnsForm.titleEn} onChange={(e) => setCnsForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
            </div>
            <div><Label>{language === 'ar' ? 'ملخص الجلسة والخطة' : 'Session Summary & Action Plan'}</Label><Textarea value={cnsForm.summary} onChange={(e) => setCnsForm((p) => ({ ...p, summary: e.target.value }))} required /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCounselorOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
