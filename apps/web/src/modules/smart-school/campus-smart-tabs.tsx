'use client';

import * as React from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Library,
  MessageSquare,
  Newspaper,
  Plus,
  ShieldAlert,
  Vote,
} from 'lucide-react';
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
  Textarea,
} from '@/components/ui/primitives';
import { formatNumber } from '@manara/domain';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useSmartSchool } from './use-smart-school-store';

export function HousingAndLibraryTab() {
  const { language, library } = useErp();
  const isAr = language === 'ar';
  const { confirmOperation } = useOperationConfirm();
  const {
    state,
    addDormitory,
    addDormResident,
    addLibrarySubscription,
    addLibraryBorrow,
    returnLibraryBorrow,
    checkBookDeletable,
  } = useSmartSchool();

  // Dorm form
  const [dName, setDName] = React.useState('');
  const [dType, setDType] = React.useState<'boys' | 'girls' | 'mixed'>('boys');
  const [dCap, setDCap] = React.useState('30');
  const [residentDraft, setResidentDraft] = React.useState<Record<string, string>>({});

  // Library subscription form
  const [mNo, setMNo] = React.useState('');
  const [mName, setMName] = React.useState('');
  const [mRole, setMRole] = React.useState<'student' | 'teacher' | 'staff'>('student');

  // Borrow form
  const [bBookId, setBBookId] = React.useState(library[0]?.id || 'bk-1');
  const [bMemberNo, setBMemberNo] = React.useState(state.librarySubscriptions[0]?.memberNo || '');
  const [bDue, setBDue] = React.useState('2027-01-05');

  return (
    <div className="space-y-5">
      {/* Dormitories */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm inline-flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <span>{isAr ? 'السكن الطلابي الداخلي وتوزيع المقيمين' : 'Student Dormitories & Residents'}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!dName.trim()) return;
              addDormitory({
                nameAr: dName.trim(),
                nameEn: dName.trim(),
                type: dType,
                address: isAr ? 'الحرم المدرسي الرئيسي' : 'Main Campus',
                supervisorAr: isAr ? 'مشرف السكن' : 'Dorm Supervisor',
                capacity: Math.max(1, Number(dCap) || 20),
                residentNames: [],
              });
              setDName('');
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <Input value={dName} onChange={(e) => setDName(e.target.value)} placeholder={isAr ? 'اسم السكن' : 'Dorm name'} required />
            <NativeSelect value={dType} onChange={(e) => setDType(e.target.value as 'boys' | 'girls' | 'mixed')}>
              <option value="boys">{isAr ? 'بنين' : 'Boys'}</option>
              <option value="girls">{isAr ? 'بنات' : 'Girls'}</option>
              <option value="mixed">{isAr ? 'مختلط' : 'Mixed'}</option>
            </NativeSelect>
            <Input dir="ltr" type="number" min={1} value={dCap} onChange={(e) => setDCap(e.target.value)} placeholder="Capacity" />
            <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة سكن' : 'Add Dorm'}</span></Button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.dormitories.map((d) => (
              <div key={d.id} className="rounded-md border border-border p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{isAr ? d.nameAr : d.nameEn}</div>
                    <div className="text-xs text-muted-foreground">{d.address} · {d.supervisorAr}</div>
                  </div>
                  <StatusText
                    tone="primary"
                    label={`${d.type === 'boys' ? (isAr ? 'بنين' : 'Boys') : d.type === 'girls' ? (isAr ? 'بنات' : 'Girls') : (isAr ? 'مختلط' : 'Mixed')} · ${formatNumber(d.residentNames.length, language)}/${formatNumber(d.capacity, language)}`}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {d.residentNames.length === 0 ? (
                    <span className="text-muted-foreground">{isAr ? 'لا يوجد مقيمون مسجلون' : 'No residents assigned'}</span>
                  ) : d.residentNames.map((name) => (
                    <span key={name} className="rounded bg-muted px-2 py-0.5 text-foreground">{name}</span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={residentDraft[d.id] || ''}
                    onChange={(e) => setResidentDraft({ ...residentDraft, [d.id]: e.target.value })}
                    placeholder={isAr ? 'إضافة اسم طالب مقيم...' : 'Assign resident name...'}
                    className="h-8 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const val = (residentDraft[d.id] || '').trim();
                      if (!val) return;
                      addDormResident(d.id, val);
                      setResidentDraft({ ...residentDraft, [d.id]: '' });
                    }}
                  >
                    {isAr ? 'تسكين' : 'Assign'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Library Subscriptions & Borrow/Return with Delete Safeguard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm inline-flex items-center gap-2">
              <Library className="h-4 w-4 text-primary" />
              <span>{isAr ? 'اشتراكات المكتبة (أرقام العضوية)' : 'Library Subscriptions'}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mNo.trim() || !mName.trim()) return;
                addLibrarySubscription({ memberNo: mNo.trim(), memberNameAr: mName.trim(), memberNameEn: mName.trim(), role: mRole, active: true });
                setMNo('');
                setMName('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <Input dir="ltr" value={mNo} onChange={(e) => setMNo(e.target.value)} placeholder="LIB-309" required />
              <Input value={mName} onChange={(e) => setMName(e.target.value)} placeholder={isAr ? 'اسم المشترك' : 'Member name'} required />
              <div className="flex gap-1">
                <NativeSelect value={mRole} onChange={(e) => setMRole(e.target.value as 'student' | 'teacher' | 'staff')}>
                  <option value="student">{isAr ? 'طالب' : 'Student'}</option>
                  <option value="teacher">{isAr ? 'معلم' : 'Teacher'}</option>
                  <option value="staff">{isAr ? 'موظف' : 'Staff'}</option>
                </NativeSelect>
                <Button type="submit" size="icon" className="shrink-0" aria-label={isAr ? 'إضافة مشترك' : 'Add member'}><Plus className="h-3.5 w-3.5" /></Button>
              </div>
            </form>
            <div className="divide-y divide-border rounded-md border border-border">
              {state.librarySubscriptions.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span dir="ltr" className="font-mono text-primary shrink-0">{sub.memberNo}</span>
                    <span className="font-medium truncate">{isAr ? sub.memberNameAr : sub.memberNameEn}</span>
                  </div>
                  <StatusText tone={sub.active ? 'success' : 'neutral'} label={sub.role === 'teacher' ? (isAr ? 'معلم' : 'Teacher') : sub.role === 'staff' ? (isAr ? 'موظف' : 'Staff') : (isAr ? 'طالب' : 'Student')} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{isAr ? 'سجل الإعارة والاسترجاع وضوابط الحذف' : 'Borrow / Return Log & Safeguards'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const book = library.find((b) => b.id === bBookId) || library[0];
                const sub = state.librarySubscriptions.find((s) => s.memberNo === bMemberNo) || state.librarySubscriptions[0];
                if (!book || !sub) return;
                addLibraryBorrow({
                  bookId: book.id,
                  bookTitleAr: book.titleAr,
                  memberNo: sub.memberNo,
                  memberNameAr: sub.memberNameAr,
                  borrowDate: new Date().toISOString().slice(0, 10),
                  dueDate: bDue,
                });
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <NativeSelect value={bBookId} onChange={(e) => setBBookId(e.target.value)} className="flex-1 min-w-[140px]">
                {library.map((b) => <option key={b.id} value={b.id}>{isAr ? b.titleAr : b.titleEn}</option>)}
              </NativeSelect>
              <NativeSelect value={bMemberNo} onChange={(e) => setBMemberNo(e.target.value)} className="flex-1 min-w-[140px]">
                {state.librarySubscriptions.map((s) => <option key={s.id} value={s.memberNo}>{s.memberNo} — {s.memberNameAr}</option>)}
              </NativeSelect>
              <Input dir="ltr" type="date" value={bDue} onChange={(e) => setBDue(e.target.value)} className="w-[140px]" />
              <Button type="submit" size="sm" className="shrink-0">{isAr ? 'إعارة' : 'Borrow'}</Button>
            </form>

            <div className="divide-y divide-border rounded-md border border-border">
              {state.libraryBorrows.map((br) => {
                const locked = !checkBookDeletable(br.bookId);
                return (
                  <div key={br.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div>
                      <div className="flex items-center gap-2 font-medium">
                        <span dir="ltr" className="font-mono text-muted-foreground shrink-0">{br.borrowCode}</span>
                        <span>{br.bookTitleAr}</span>
                      </div>
                      <div className="text-muted-foreground">
                        {br.memberNameAr} · <span dir="ltr">{br.borrowDate} → {br.dueDate}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!br.returnedDate ? (
                        <>
                          {locked ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--warning)]">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>{isAr ? 'محمي من الحذف' : 'Delete locked'}</span>
                            </span>
                          ) : null}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => confirmOperation({
                              title: isAr ? 'تأكيد استرجاع الكتاب' : 'Confirm Book Return',
                              description: isAr ? `توثيق إرجاع "${br.bookTitleAr}" من ${br.memberNameAr}؟` : `Mark "${br.bookTitleAr}" returned?`,
                              confirmLabel: isAr ? 'استرجاع' : 'Return',
                              destructive: false,
                              onConfirm: () => returnLibraryBorrow(br.id),
                            })}
                          >
                            {isAr ? 'استرجاع' : 'Return'}
                          </Button>
                        </>
                      ) : (
                        <StatusText tone="success" label={`${isAr ? 'مُسترجع' : 'Returned'} (${br.returnedDate})`} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

type CmsSubSection = 'polls' | 'newsEvents' | 'media' | 'termsPages' | 'inquiries';

export function PortalCmsTab() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    addNews,
    toggleNewsActive,
    addEvent,
    toggleEventActive,
    addMediaAlbum,
    setActivePoll,
    voteInPoll,
    updateSchoolTerms,
    addStaticPage,
    toggleStaticPage,
  } = useSmartSchool();

  const [section, setSection] = React.useState<CmsSubSection>('polls');
  const [selectedOption, setSelectedOption] = React.useState<Record<string, string>>({});
  const [pollComment, setPollComment] = React.useState('');

  const [newsTitle, setNewsTitle] = React.useState('');
  const [eventTitle, setEventTitle] = React.useState('');
  const [eventLoc, setEventLoc] = React.useState('');
  const [albTitle, setAlbTitle] = React.useState('');
  const [albType, setAlbType] = React.useState<'photo' | 'video' | 'youtube'>('photo');
  const [termsDraft, setTermsDraft] = React.useState(state.schoolTermsAr);
  const [termsSaved, setTermsSaved] = React.useState(false);
  const [pageTitle, setPageTitle] = React.useState('');

  const subTabs: Array<{ id: CmsSubSection; labelAr: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'polls', labelAr: 'استطلاعات الرأي', labelEn: 'Opinion Polls', icon: <Vote className="h-3.5 w-3.5" /> },
    { id: 'newsEvents', labelAr: 'الأخبار والفعاليات', labelEn: 'News & Events', icon: <Newspaper className="h-3.5 w-3.5" /> },
    { id: 'media', labelAr: 'ألبومات الوسائط', labelEn: 'Media Albums', icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'termsPages', labelAr: 'لوائح المدرسة والصفحات', labelEn: 'Terms & Static Pages', icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'inquiries', labelAr: 'رسائل التواصل', labelEn: 'Contact Inquiries', icon: <MessageSquare className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-border pb-1">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              section === t.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            {t.icon}
            <span>{isAr ? t.labelAr : t.labelEn}</span>
          </button>
        ))}
      </div>

      {section === 'polls' ? (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            {isAr
              ? 'قاعدة Smart School: يُفعّل استطلاع رأي واحد فقط في نفس الوقت على البوابة الرئيسية.'
              : 'Smart School rule: strictly one opinion poll can be active at a time.'}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.polls.map((poll) => {
              const totalVotes = poll.options.reduce((s, o) => s + o.votes, 0);
              const chosen = selectedOption[poll.id] || poll.options[0]?.id || '';
              return (
                <Card key={poll.id} data-testid={`poll-card-${poll.id}`}>
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm">{isAr ? poll.titleAr : poll.titleEn}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                        {isAr ? `إجمالي الأصوات: ${formatNumber(totalVotes, language)}` : `Total votes: ${formatNumber(totalVotes, language)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText
                        tone={poll.active ? 'success' : 'neutral'}
                        label={poll.active ? (isAr ? 'نشط الآن' : 'Active') : (isAr ? 'غير نشط' : 'Inactive')}
                      />
                      {!poll.active ? (
                        <Button size="sm" variant="outline" onClick={() => setActivePoll(poll.id)}>
                          {isAr ? 'تفعيل هذا الاستطلاع' : 'Set Active'}
                        </Button>
                      ) : null}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {poll.options.map((opt) => {
                      const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                      return (
                        <div key={opt.id} className="space-y-1">
                          <label className="flex items-center justify-between text-xs cursor-pointer">
                            <span className="inline-flex items-center gap-2">
                              <input
                                type="radio"
                                name={`poll-${poll.id}`}
                                checked={chosen === opt.id}
                                onChange={() => setSelectedOption({ ...selectedOption, [poll.id]: opt.id })}
                              />
                              <span className="font-medium">{isAr ? opt.labelAr : opt.labelEn}</span>
                            </span>
                            <span dir="ltr" className="tabular-nums text-muted-foreground">{formatNumber(opt.votes, language)} ({formatNumber(pct, language)}%)</span>
                          </label>
                          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                    {poll.active ? (
                      <div className="flex gap-2 pt-2">
                        <Input
                          value={pollComment}
                          onChange={(e) => setPollComment(e.target.value)}
                          placeholder={isAr ? 'تعليق اختياري...' : 'Optional comment...'}
                          className="h-8 text-xs"
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            if (!chosen) return;
                            voteInPoll(poll.id, chosen, pollComment);
                            setPollComment('');
                          }}
                        >
                          {isAr ? 'تصويت' : 'Vote'}
                        </Button>
                      </div>
                    ) : null}
                    {poll.comments.length > 0 ? (
                      <div className="border-t border-border pt-2 space-y-1">
                        {poll.comments.map((c, idx) => (
                          <div key={idx} className="text-xs text-muted-foreground">• {c}</div>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {section === 'newsEvents' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'إدارة الأخبار المدرسية' : 'School News'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newsTitle.trim()) return;
                  addNews({ titleAr: newsTitle.trim(), titleEn: newsTitle.trim(), audience: 'all', date: new Date().toISOString().slice(0, 10), active: true });
                  setNewsTitle('');
                }}
                className="flex gap-2"
              >
                <Input value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} placeholder={isAr ? 'عنوان الخبر...' : 'News headline...'} required />
                <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'نشر' : 'Publish'}</span></Button>
              </form>
              <div className="divide-y divide-border rounded-md border border-border">
                {state.news.map((n) => (
                  <div key={n.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <div>
                      <div className="font-medium">{isAr ? n.titleAr : n.titleEn}</div>
                      <div dir="ltr" className="text-muted-foreground text-start">{n.date} · {formatNumber(n.viewsCount, language)} views</div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => toggleNewsActive(n.id)}>
                      {n.active ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'نشر' : 'Show')}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm inline-flex items-center gap-2"><Calendar className="h-4 w-4" /><span>{isAr ? 'إدارة الأحداث والفعاليات' : 'School Events'}</span></CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!eventTitle.trim()) return;
                  addEvent({
                    titleAr: eventTitle.trim(),
                    titleEn: eventTitle.trim(),
                    locationAr: eventLoc.trim() || (isAr ? 'المسرح المدرسي' : 'Auditorium'),
                    locationEn: eventLoc.trim() || 'Auditorium',
                    audience: 'all',
                    date: new Date().toISOString().slice(0, 10),
                    active: true,
                  });
                  setEventTitle('');
                  setEventLoc('');
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                <Input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder={isAr ? 'اسم الفعالية' : 'Event title'} required />
                <Input value={eventLoc} onChange={(e) => setEventLoc(e.target.value)} placeholder={isAr ? 'الموقع' : 'Location'} />
                <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة' : 'Add'}</span></Button>
              </form>
              <div className="divide-y divide-border rounded-md border border-border">
                {state.events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                    <div>
                      <div className="font-medium">{isAr ? ev.titleAr : ev.titleEn}</div>
                      <div className="text-muted-foreground">{isAr ? ev.locationAr : ev.locationEn} · <span dir="ltr">{ev.date}</span></div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => toggleEventActive(ev.id)}>
                      {ev.active ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'تفعيل' : 'Show')}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'media' ? (
        <Card>
          <CardHeader><CardTitle className="text-sm">{isAr ? 'ألبومات الصور والفيديو' : 'Media Albums'}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!albTitle.trim()) return;
                addMediaAlbum({ titleAr: albTitle.trim(), titleEn: albTitle.trim(), description: isAr ? 'ألبوم وسائط جديد' : 'New album', itemsCount: 1, type: albType });
                setAlbTitle('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <Input value={albTitle} onChange={(e) => setAlbTitle(e.target.value)} placeholder={isAr ? 'عنوان الألبوم' : 'Album title'} required />
              <NativeSelect value={albType} onChange={(e) => setAlbType(e.target.value as 'photo' | 'video' | 'youtube')}>
                <option value="photo">{isAr ? 'صور' : 'Photos'}</option>
                <option value="video">{isAr ? 'فيديو' : 'Video'}</option>
                <option value="youtube">YouTube</option>
              </NativeSelect>
              <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة ألبوم' : 'Add Album'}</span></Button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.mediaAlbums.map((a) => (
                <div key={a.id} className="rounded-md border border-border p-4 space-y-1">
                  <div className="font-semibold text-sm">{isAr ? a.titleAr : a.titleEn}</div>
                  <div className="text-xs text-muted-foreground">{a.description}</div>
                  <div className="pt-1">
                    <StatusText tone="primary" label={`${a.type.toUpperCase()} · ${formatNumber(a.itemsCount, language)}`} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {section === 'termsPages' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'شروط ولوائح المدرسة' : 'School Terms & Policies'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea rows={6} value={termsDraft} onChange={(e) => { setTermsDraft(e.target.value); setTermsSaved(false); }} />
              <div className="flex items-center justify-between">
                {termsSaved ? (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--success)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تم حفظ الشروط بنجاح' : 'Terms saved'}</span>
                  </span>
                ) : <span />}
                <Button size="sm" onClick={() => { updateSchoolTerms(termsDraft); setTermsSaved(true); }}>
                  {isAr ? 'حفظ اللوائح' : 'Save Terms'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">{isAr ? 'الصفحات الثابتة للبوابة' : 'Static CMS Pages'}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!pageTitle.trim()) return;
                  addStaticPage({ titleAr: pageTitle.trim(), titleEn: pageTitle.trim(), bodyAr: isAr ? 'محتوى الصفحة الثابتة.' : 'Static page body.', active: true });
                  setPageTitle('');
                }}
                className="flex gap-2"
              >
                <Input value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} placeholder={isAr ? 'عنوان صفحة جديدة' : 'New page title'} required />
                <Button type="submit" size="sm"><Plus className="h-3.5 w-3.5" /><span>{isAr ? 'إضافة' : 'Add'}</span></Button>
              </form>
              <div className="divide-y divide-border rounded-md border border-border">
                {state.staticPages.map((pg) => (
                  <div key={pg.id} className="flex items-center justify-between px-3 py-2.5 text-xs">
                    <span className="font-medium">{isAr ? pg.titleAr : pg.titleEn}</span>
                    <Button size="sm" variant="outline" onClick={() => toggleStaticPage(pg.id)}>
                      {pg.active ? (isAr ? 'مفعلة' : 'Active') : (isAr ? 'معطلة' : 'Disabled')}
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {section === 'inquiries' ? (
        <div className="rounded-lg border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المرسل' : 'Sender'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التواصل' : 'Contact'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الموضوع والرسالة' : 'Subject & Message'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التاريخ' : 'Date'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {state.contactInquiries.map((inq) => (
                <tr key={inq.id}>
                  <td className="px-4 py-3 font-medium">{inq.name}</td>
                  <td dir="ltr" className="px-4 py-3 text-xs font-mono text-muted-foreground text-start">
                    <div>{inq.email}</div>
                    <div>{inq.phone}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-xs">{inq.subject}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{inq.message}</div>
                  </td>
                  <td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-start">{inq.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
