'use client';

import * as React from 'react';
import { BookOpen, CheckSquare, ClipboardList, Play, Video } from 'lucide-react';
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
import { formatNumber, type OnlineExam } from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useSmartSchool } from './use-smart-school-store';

type LmsSection = 'lessons' | 'homeworks' | 'exams' | 'supervision';

export function LmsTab() {
  const { language, students } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    addLesson,
    incrementLessonView,
    addHomework,
    toggleHomeworkVerification,
    submitOnlineExamAttempt,
    addSupervisorEvaluation,
    addVirtualSession,
  } = useSmartSchool();

  const [section, setSection] = React.useState<LmsSection>('lessons');
  const [lessonTitle, setLessonTitle] = React.useState('');
  const [lessonKind, setLessonKind] = React.useState<'lesson' | 'reference'>('lesson');

  // Homework form with Smart School date ordering validation
  const [hwTitle, setHwTitle] = React.useState('');
  const [hwMode, setHwMode] = React.useState<'online' | 'offline'>('online');
  const [hwPublish, setHwPublish] = React.useState('2026-12-20');
  const [hwDue, setHwDue] = React.useState('2026-12-25');
  const [hwGrade, setHwGrade] = React.useState('2026-12-27');
  const [hwReveal, setHwReveal] = React.useState('2026-12-28');
  const [hwError, setHwError] = React.useState<string | null>(null);

  // Interactive Quiz Runner dialog state
  const [activeExam, setActiveExam] = React.useState<OnlineExam | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, string | string[]>>({});
  const [quizResult, setQuizResult] = React.useState<{ autoScore: number; manualPendingMarks: number; totalPossible: number } | null>(null);

  // Virtual session & supervision quick forms
  const [vsTitle, setVsTitle] = React.useState('');
  const [vsProvider, setVsProvider] = React.useState<'zoom' | 'bigbluebutton'>('zoom');
  const [supTitle, setSupTitle] = React.useState('');

  const handleAddHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    const res = addHomework({
      titleAr: hwTitle.trim(),
      titleEn: hwTitle.trim(),
      description: isAr ? 'واجب دراسي مضاف عبر منصة التعلم الإلكتروني.' : 'Homework added via LMS workspace.',
      gradeLevel: 'Grade 10',
      section: '10-A',
      subjectAr: 'الرياضيات',
      mode: hwMode,
      publishDate: hwPublish,
      dueDate: hwDue,
      gradingDate: hwGrade,
      answerRevealDate: hwReveal,
    });
    if (!res.ok) {
      const msgMap: Record<string, string> = {
        publish_after_due: isAr ? 'تاريخ النشر يجب أن يسبق أو يساوي موعد التسليم.' : 'Publish date must be on or before due date.',
        grading_before_due: isAr ? 'تاريخ التقييم يجب أن يكون بعد أو يساوي موعد التسليم.' : 'Grading date must be on or after due date.',
        answer_before_due: isAr ? 'تاريخ إظهار الحل النموذجي يجب أن يكون بعد موعد التسليم.' : 'Answer reveal date must be on or after due date.',
      };
      setHwError(msgMap[res.error || ''] || (isAr ? 'تسلسل التواريخ غير صحيح.' : 'Invalid date ordering.'));
      return;
    }
    setHwError(null);
    setHwTitle('');
  };

  const openQuizRunner = (exam: OnlineExam) => {
    setActiveExam(exam);
    setAnswers({});
    setQuizResult(null);
  };

  const handleSubmitQuiz = () => {
    if (!activeExam) return;
    const graded = submitOnlineExamAttempt(activeExam.id, answers);
    setQuizResult(graded);
  };

  const sections: Array<{ id: LmsSection; labelAr: string; labelEn: string }> = [
    { id: 'lessons', labelAr: 'الدروس والمراجع والمذكرات', labelEn: 'Lessons, References & Memos' },
    { id: 'homeworks', labelAr: 'الواجبات والمهام والتسليم', labelEn: 'Homework & Tasks' },
    { id: 'exams', labelAr: 'الاختبارات الإلكترونية والقصيرة', labelEn: 'Online Exams & Quizzes' },
    { id: 'supervision', labelAr: 'تحضير المعلم والإشراف والفصول الافتراضية', labelEn: 'Prep, Supervision & Live Classes' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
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

      {section === 'lessons' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <BookOpen className="h-4 w-4 text-primary" />
                <span>{isAr ? 'الدروس والمراجع الدراسية المجدولة' : 'Scheduled Lessons & References'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                className="flex flex-wrap items-end gap-2 pb-3 border-b border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!lessonTitle.trim()) return;
                  addLesson({
                    kind: lessonKind,
                    gradeLevel: 'Grade 10',
                    section: '10-A',
                    subjectAr: 'الرياضيات',
                    subjectEn: 'Mathematics',
                    titleAr: lessonTitle.trim(),
                    titleEn: lessonTitle.trim(),
                    description: isAr ? 'محتوى رقمي مضاف للفصل الدراسي الأول.' : 'Digital content scheduled for Term 1.',
                    publishDate: new Date().toISOString().slice(0, 10),
                  });
                  setLessonTitle('');
                }}
              >
                <div className="w-36">
                  <Label>{isAr ? 'النوع' : 'Kind'}</Label>
                  <NativeSelect value={lessonKind} onChange={(e) => setLessonKind(e.target.value as 'lesson' | 'reference')}>
                    <option value="lesson">{isAr ? 'درس' : 'Lesson'}</option>
                    <option value="reference">{isAr ? 'مرجع' : 'Reference'}</option>
                  </NativeSelect>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <Label>{isAr ? 'عنوان المحتوى' : 'Title'}</Label>
                  <Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} placeholder={isAr ? 'مثال: شرح المتباينات الخطية' : 'e.g. Linear Inequalities'} />
                </div>
                <Button type="submit" size="sm">{isAr ? 'إضافة ونشر' : 'Publish'}</Button>
              </form>
              <div className="divide-y divide-border">
                {state.lessons.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-foreground">{isAr ? l.titleAr : l.titleEn}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {l.kind === 'lesson' ? (isAr ? 'درس' : 'Lesson') : (isAr ? 'مرجع' : 'Reference')} · {l.subjectAr} · <span dir="ltr" className="font-mono">{l.publishDate}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs tabular-nums text-muted-foreground" dir="ltr">{formatNumber(l.viewsCount, language)} views</span>
                      <Button size="sm" variant="outline" onClick={() => incrementLessonView(l.id)}>{isAr ? 'عرض' : 'Open'}</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'المذكرات الدراسية' : 'Study Memos'}</CardTitle></CardHeader>
            <CardContent className="p-0 divide-y divide-border text-sm">
              {state.memos.map((m) => (
                <div key={m.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="font-medium">{isAr ? m.titleAr : m.titleEn}</div>
                    <div dir="ltr" className="text-xs font-mono text-muted-foreground">{m.fileName} · {m.date}</div>
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground" dir="ltr">{formatNumber(m.viewsCount, language)} views</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'homeworks' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <CheckSquare className="h-4 w-4 text-primary" />
                <span>{isAr ? 'إضافة واجب مدرسي (مع التحقق من تسلسل التواريخ)' : 'Create Homework (Date-Order Validated)'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddHomework} className="space-y-3">
                {hwError ? (
                  <p role="alert" className="text-xs font-medium text-[var(--danger)] border border-[var(--danger)]/30 bg-[var(--danger)]/10 rounded-md px-3 py-2">
                    {hwError}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <Label>{isAr ? 'عنوان الواجب' : 'Homework Title'}</Label>
                    <Input value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} required />
                  </div>
                  <div>
                    <Label>{isAr ? 'نمط التسليم' : 'Mode'}</Label>
                    <NativeSelect value={hwMode} onChange={(e) => setHwMode(e.target.value as 'online' | 'offline')}>
                      <option value="online">{isAr ? 'إلكتروني (رفع ملف)' : 'Online Submission'}</option>
                      <option value="offline">{isAr ? 'داخل المدرسة (ورقي)' : 'Offline (In-Class)'}</option>
                    </NativeSelect>
                  </div>
                  <div><Label>{isAr ? 'تاريخ الظهور' : 'Publish Date'}</Label><Input dir="ltr" type="date" value={hwPublish} onChange={(e) => setHwPublish(e.target.value)} required /></div>
                  <div><Label>{isAr ? 'تاريخ التسليم' : 'Due Date'}</Label><Input dir="ltr" type="date" value={hwDue} onChange={(e) => setHwDue(e.target.value)} required /></div>
                  <div><Label>{isAr ? 'تاريخ التقييم' : 'Grading Date'}</Label><Input dir="ltr" type="date" value={hwGrade} onChange={(e) => setHwGrade(e.target.value)} required /></div>
                  <div><Label>{isAr ? 'إظهار الحل النموذجي' : 'Answer Reveal'}</Label><Input dir="ltr" type="date" value={hwReveal} onChange={(e) => setHwReveal(e.target.value)} required /></div>
                </div>
                <div className="flex justify-end"><Button type="submit" size="sm">{isAr ? 'حفظ الواجب' : 'Save Homework'}</Button></div>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {state.homeworks.map((hw) => (
              <Card key={hw.id}>
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">{isAr ? hw.titleAr : hw.titleEn}</CardTitle>
                    <div dir="ltr" className="text-xs font-mono text-muted-foreground mt-0.5">{hw.publishDate} → {hw.dueDate}</div>
                  </div>
                  <StatusText tone={hw.mode === 'online' ? 'primary' : 'neutral'} label={hw.mode === 'online' ? (isAr ? 'إلكتروني' : 'Online') : (isAr ? 'حضوري' : 'Offline')} />
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-xs font-semibold text-muted-foreground">{isAr ? 'تأكيد استلام تسليمات الطلاب' : 'Submission Verification'}</div>
                  <div className="divide-y divide-border text-sm">
                    {students.slice(0, 3).map((st) => {
                      const verified = hw.verifiedStudentIds.includes(st.id);
                      return (
                        <div key={st.id} className="flex items-center justify-between py-2">
                          <span>{isAr ? st.nameAr : st.nameEn}</span>
                          <Button size="sm" variant={verified ? 'default' : 'outline'} onClick={() => toggleHomeworkVerification(hw.id, st.id)}>
                            {verified ? (isAr ? 'تم التحقق' : 'Verified') : (isAr ? 'تأكيد الاستلام' : 'Verify')}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'المهام والمشاريع الطلابية' : 'Student Tasks & Projects'}</CardTitle></CardHeader>
            <CardContent className="p-0 divide-y divide-border text-sm">
              {state.tasks.map((tsk) => (
                <div key={tsk.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="font-medium">{isAr ? tsk.titleAr : tsk.titleEn}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{tsk.details}</div>
                  </div>
                  <span dir="ltr" className="text-xs font-mono text-muted-foreground shrink-0">{tsk.dueDate} · {tsk.submissionsCount} submitted</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'exams' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.onlineExams.map((ex) => (
              <Card key={ex.id}>
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="inline-flex items-center gap-2 text-sm">
                      <ClipboardList className="h-4 w-4 text-primary" />
                      <span>{isAr ? ex.titleAr : ex.titleEn}</span>
                    </CardTitle>
                    <p dir="ltr" className="text-xs font-mono text-muted-foreground mt-1">{ex.durationMinutes} min · {ex.questions.length} Q · Max {ex.totalScore}</p>
                  </div>
                  <Button size="sm" onClick={() => openQuizRunner(ex)}>
                    <Play className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تشغيل الاختبار' : 'Run Quiz'}</span>
                  </Button>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs text-muted-foreground pt-0">
                  <span>{isAr ? `عدد المحاولات: ${formatNumber(ex.attemptsCount, language)}` : `Attempts: ${ex.attemptsCount}`}</span>
                  {typeof ex.lastScore === 'number' ? (
                    <span className="font-semibold text-foreground tabular-nums" dir="ltr">Last Score: {ex.lastScore} / {ex.totalScore}</span>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'الاختبارات القصيرة الورقية والشفوية' : 'Manual & Oral Quizzes'}</CardTitle></CardHeader>
            <CardContent className="p-0 divide-y divide-border text-sm">
              {state.manualQuizzes.map((q) => (
                <div key={q.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="font-medium">{isAr ? q.titleAr : q.titleEn}</div>
                    <div dir="ltr" className="text-xs font-mono text-muted-foreground">{q.date} · {q.subjectAr}</div>
                  </div>
                  <StatusText tone={q.scoresEntered ? 'success' : 'warning'} label={q.scoresEntered ? (isAr ? 'الدرجات مرصودة' : 'Graded') : (isAr ? 'بانتظار الرصد' : 'Pending')} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'supervision' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="inline-flex items-center gap-2 text-sm">
                <Video className="h-4 w-4 text-primary" />
                <span>{isAr ? 'الفصول الافتراضية (Zoom / BigBlueButton)' : 'Virtual Classrooms'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-border text-sm">
                {state.virtualSessions.map((vs) => (
                  <div key={vs.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{vs.titleAr}</div>
                      <div dir="ltr" className="text-xs font-mono text-muted-foreground">{vs.provider.toUpperCase()} · {vs.scheduledAt}</div>
                    </div>
                    <span dir="ltr" className="text-xs font-medium text-primary shrink-0">{vs.gradeLevel}</span>
                  </div>
                ))}
              </div>
              <form
                className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!vsTitle.trim()) return;
                  addVirtualSession({
                    provider: vsProvider,
                    titleAr: vsTitle.trim(),
                    subjectAr: 'الرياضيات',
                    gradeLevel: 'Grade 10',
                    section: '10-A',
                    scheduledAt: '2026-12-23 18:00',
                    joinUrl: vsProvider === 'zoom' ? 'https://zoom.example.edu/live' : 'https://bbb.example.edu/live',
                  });
                  setVsTitle('');
                }}
              >
                <div className="w-36">
                  <Label>{isAr ? 'المنصة' : 'Provider'}</Label>
                  <NativeSelect value={vsProvider} onChange={(e) => setVsProvider(e.target.value as 'zoom' | 'bigbluebutton')}>
                    <option value="zoom">Zoom</option>
                    <option value="bigbluebutton">BigBlueButton</option>
                  </NativeSelect>
                </div>
                <div className="flex-1 min-w-[160px]"><Label>{isAr ? 'عنوان الجلسة' : 'Session Title'}</Label><Input value={vsTitle} onChange={(e) => setVsTitle(e.target.value)} /></div>
                <Button type="submit" size="sm">{isAr ? 'جدولة' : 'Schedule'}</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'تحضير المعلم وتقييمات المشرف الوزاري' : 'Lesson Prep & Supervisor Evaluations'}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-border text-sm">
                {state.supervisorEvaluations.map((ev) => (
                  <div key={ev.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{ev.titleAr}</span>
                      <StatusText tone="success" label={ev.rating === 'excellent' ? (isAr ? 'ممتاز' : 'Excellent') : ev.rating} />
                    </div>
                    <div className="text-xs text-muted-foreground">{ev.description}</div>
                    <div dir="ltr" className="text-[11px] font-mono text-muted-foreground">{ev.date} · {isAr ? ev.supervisorNameAr : ev.supervisorNameEn}</div>
                  </div>
                ))}
              </div>
              <form
                className="flex flex-wrap items-end gap-2 pt-3 border-t border-border"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!supTitle.trim()) return;
                  addSupervisorEvaluation({
                    supervisorNameAr: 'د. عبدالله السديري',
                    supervisorNameEn: 'Dr. Abdullah Al-Sudairi',
                    teacherNameAr: 'د. هدى الفارسي',
                    teacherNameEn: 'Dr. Huda Al-Farsi',
                    date: new Date().toISOString().slice(0, 10),
                    titleAr: supTitle.trim(),
                    description: isAr ? 'زيارة إشرافية موثّقة.' : 'Documented supervisory review.',
                    rating: 'excellent',
                  });
                  setSupTitle('');
                }}
              >
                <div className="flex-1 min-w-[180px]"><Label>{isAr ? 'عنوان التقييم الوزاري' : 'Evaluation Title'}</Label><Input value={supTitle} onChange={(e) => setSupTitle(e.target.value)} /></div>
                <Button type="submit" size="sm">{isAr ? 'توثيق تقييم' : 'Log Review'}</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Dialog open={Boolean(activeExam)} onOpenChange={(o) => !o && setActiveExam(null)}>
        <DialogContent title={activeExam ? (isAr ? activeExam.titleAr : activeExam.titleEn) : ''} className="max-w-xl">
          {activeExam ? (
            <div className="space-y-4">
              {quizResult ? (
                <div className="rounded-md border border-[var(--success)]/35 bg-[var(--success)]/10 p-4 text-sm space-y-1">
                  <div className="font-semibold text-[var(--success)]">{isAr ? 'تم التصحيح التلقائي بنجاح' : 'Auto-Graded Successfully'}</div>
                  <div className="tabular-nums font-mono" dir="ltr">
                    Score: {quizResult.autoScore} / {quizResult.totalPossible}
                    {quizResult.manualPendingMarks > 0 ? ` (${quizResult.manualPendingMarks} manual pending)` : ''}
                  </div>
                </div>
              ) : null}
              <div className="space-y-4">
                {activeExam.questions.map((q, idx) => (
                  <div key={q.id} className="rounded-md border border-border p-3.5 space-y-2.5">
                    <div className="text-sm font-medium">
                      <span dir="ltr" className="font-mono text-xs text-muted-foreground me-2">Q{idx + 1} ({q.marks})</span>
                      {isAr ? q.promptAr : q.promptEn}
                    </div>
                    {q.kind === 'single_choice' && q.options ? (
                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map((opt) => (
                          <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              checked={answers[q.id] === opt}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            />
                            <span dir="ltr">{opt}</span>
                          </label>
                        ))}
                      </div>
                    ) : q.kind === 'multi_choice' && q.options ? (
                      <div className="grid grid-cols-2 gap-2">
                        {q.options.map((opt) => {
                          const current = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                          const checked = current.includes(opt);
                          return (
                            <label key={opt} className="flex items-center gap-2 text-sm cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked ? current.filter((x) => x !== opt) : [...current, opt];
                                  setAnswers((prev) => ({ ...prev, [q.id]: next }));
                                }}
                              />
                              <span dir="ltr">{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <Input
                        value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={isAr ? 'اكتب الإجابة...' : 'Enter answer...'}
                      />
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setActiveExam(null)}>{isAr ? 'إغلاق' : 'Close'}</Button>
                <Button onClick={handleSubmitQuiz}>{isAr ? 'تسليم وتصحيح تلقائي' : 'Submit & Auto-Grade'}</Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
