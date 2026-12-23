'use client';

import * as React from 'react';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  MailCheck,
  Plus,
  Search,
  Send,
  Users,
} from 'lucide-react';
import {
  buildReadReceiptsCsv,
  computeAggregateReceiptsSummary,
  computeAnnouncementChannelBreakdown,
  summarizeAnnouncementReceipts,
  type ExpansionAnnouncementReach,
} from '@manara/domain';
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  StatusText,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { downloadUtf8Csv, exportStructuredTablePdf } from './tabular-report-export';

export interface ReadReceiptsTabProps {
  language: 'ar' | 'en';
  announcements: ExpansionAnnouncementReach[];
  onMarkRead: (announcementId: string, userId: string, acknowledge?: boolean) => void;
  onRemindUnread: (announcementId: string, unreadCount: number) => void;
  onRemindSingle?: (announcementId: string, userId: string, nameLabel: string) => void;
  onScheduleReminder?: (announcementId: string, scheduledAt: string) => void;
  onCreateAnnouncement?: (payload: {
    titleEn: string;
    titleAr: string;
    audience: 'all' | 'parents' | 'students' | 'teachers';
  }) => void;
}

const AUDIENCE_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'الجميع', en: 'All' },
  parents: { ar: 'أولياء الأمور', en: 'Parents' },
  students: { ar: 'الطلاب', en: 'Students' },
  teachers: { ar: 'المعلمون', en: 'Teachers' },
};

const ROLE_LABELS: Record<'parent' | 'student' | 'teacher', { ar: string; en: string }> = {
  parent: { ar: 'ولي أمر', en: 'Parent' },
  student: { ar: 'طالب', en: 'Student' },
  teacher: { ar: 'معلم', en: 'Teacher' },
};

export function ReadReceiptsTab({
  language,
  announcements,
  onMarkRead,
  onRemindUnread,
  onRemindSingle,
  onScheduleReminder,
  onCreateAnnouncement,
}: ReadReceiptsTabProps) {
  const isAr = language === 'ar';
  const [selectedId, setSelectedId] = React.useState<string>(announcements[0]?.id ?? '');
  const [audienceFilter, setAudienceFilter] = React.useState<string>('all');
  const [annSearch, setAnnSearch] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'unread' | 'read' | 'acknowledged'>('all');
  const [roleFilter, setRoleFilter] = React.useState<'all' | 'parent' | 'student' | 'teacher'>('all');
  const [recipientSearch, setRecipientSearch] = React.useState<string>('');

  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [scheduleDraft, setScheduleDraft] = React.useState('2026-12-23T08:00');
  const [newOpen, setNewOpen] = React.useState(false);
  const [newTitleEn, setNewTitleEn] = React.useState('');
  const [newTitleAr, setNewTitleAr] = React.useState('');
  const [newAudience, setNewAudience] = React.useState<'all' | 'parents' | 'students' | 'teachers'>('parents');

  const aggregate = React.useMemo(
    () => computeAggregateReceiptsSummary(announcements),
    [announcements]
  );

  const visibleAnnouncements = React.useMemo(() => {
    const q = annSearch.trim().toLowerCase();
    return announcements.filter((ann) => {
      if (audienceFilter !== 'all' && ann.audience !== audienceFilter) return false;
      if (!q) return true;
      return ann.titleEn.toLowerCase().includes(q) || ann.titleAr.includes(q);
    });
  }, [announcements, audienceFilter, annSearch]);

  const selected =
    announcements.find((a) => a.id === selectedId) ??
    visibleAnnouncements[0] ??
    announcements[0] ??
    null;

  const summary = React.useMemo(() => {
    if (!selected) return null;
    return summarizeAnnouncementReceipts(
      selected.targetRecipients.map((r) => r.userId),
      selected.receipts,
      selected.id
    );
  }, [selected]);

  const breakdown = React.useMemo(() => {
    if (!selected) return null;
    return computeAnnouncementChannelBreakdown(selected);
  }, [selected]);

  const filteredRecipients = React.useMemo(() => {
    if (!selected) return [];
    const q = recipientSearch.trim().toLowerCase();
    return selected.targetRecipients.filter((recipient) => {
      if (roleFilter !== 'all' && recipient.role !== roleFilter) return false;
      const receipt = selected.receipts.find(
        (r) => r.announcementId === selected.id && r.userId === recipient.userId
      );
      if (statusFilter === 'unread' && receipt) return false;
      if (statusFilter === 'read' && (!receipt || Boolean(receipt.acknowledgedAt))) return false;
      if (statusFilter === 'acknowledged' && !receipt?.acknowledgedAt) return false;
      if (!q) return true;
      return recipient.nameEn.toLowerCase().includes(q) || recipient.nameAr.includes(q);
    });
  }, [selected, roleFilter, statusFilter, recipientSearch]);

  if (!selected || !summary || !breakdown) return null;

  const portalPct =
    summary.readCount === 0 ? 0 : Math.round((breakdown.portalCount / summary.readCount) * 100);
  const whatsappPct =
    summary.readCount === 0 ? 0 : Math.max(0, 100 - portalPct);

  const handleExportCsv = () => {
    const csv = buildReadReceiptsCsv([selected], language);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadUtf8Csv(`read-receipts-${selected.id}-${dateStamp}.csv`, csv);
    toast.success(isAr ? 'تم تصدير تقرير إيصالات القراءة (CSV).' : 'Exported read receipts report to CSV.');
  };

  const handleExportPdf = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const rows = selected.targetRecipients.map((recipient) => {
      const receipt = selected.receipts.find(
        (r) => r.announcementId === selected.id && r.userId === recipient.userId
      );
      const status = receipt
        ? receipt.acknowledgedAt
          ? isAr ? 'قرأ وأقرّ' : 'Acknowledged'
          : isAr ? 'تمت القراءة' : 'Read'
        : isAr ? 'لم يقرأ' : 'Unread';
      const channelLabel = receipt
        ? receipt.channel === 'portal'
          ? isAr ? 'البوابة' : 'Portal'
          : 'WhatsApp'
        : '—';
      return [
        isAr ? recipient.nameAr : recipient.nameEn,
        isAr ? ROLE_LABELS[recipient.role].ar : ROLE_LABELS[recipient.role].en,
        status,
        channelLabel,
        receipt ? receipt.readAt.replace('T', ' ').slice(0, 16) : '—',
        receipt?.acknowledgedAt ? receipt.acknowledgedAt.replace('T', ' ').slice(0, 16) : '—',
      ];
    });

    const filename = exportStructuredTablePdf({
      filename: `read-receipts-${selected.id}-${dateStamp}.pdf`,
      language,
      orientation: isAr ? 'portrait' : 'landscape',
      titleAr: 'تقرير إيصالات قراءة الإعلانات',
      titleEn: 'Manara ERP — Announcement Read Receipts',
      subtitleAr: `${selected.titleAr} · نسبة الوصول: ${summary.reachPct}%`,
      subtitleEn: `${selected.titleEn} | Reach: ${summary.reachPct}%`,
      footerAr: 'نظام منارة للتواصل المدرسي وإيصالات القراءة',
      footerEn: 'Confidential — Manara School ERP Communications',
      kpis: [
        { labelAr: 'المستهدفون', labelEn: 'Target Recipients', value: String(summary.totalRecipients) },
        { labelAr: 'تمت القراءة', labelEn: 'Read', value: String(summary.readCount) },
        { labelAr: 'الإقرار', labelEn: 'Acknowledged', value: String(summary.acknowledgedCount) },
        { labelAr: 'نسبة الوصول', labelEn: 'Reach Rate', value: `${summary.reachPct}%` },
      ],
      columns: [
        { labelAr: 'المستلم', labelEn: 'Recipient', widthWeight: 25 },
        { labelAr: 'الدور', labelEn: 'Role', widthWeight: 12 },
        { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 16 },
        { labelAr: 'القناة', labelEn: 'Channel', widthWeight: 13 },
        { labelAr: 'وقت القراءة', labelEn: 'Read At (UTC)', widthWeight: 17 },
        { labelAr: 'وقت الإقرار', labelEn: 'Acknowledged At', widthWeight: 17 },
      ],
      rows,
    });
    toast.success(isAr ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`);
  };

  return (
    <div className="space-y-6">
      {/* Global header + actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            <MailCheck className="h-4 w-4 text-primary" />
            {isAr ? 'إيصالات قراءة الإعلانات والتذكيرات' : 'Announcement Read Receipts & Follow-Up'}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isAr
              ? 'متابعة الوصول حسب القناة والدور، إقرار الاستلام، جدولة التذكيرات، وتصدير تقارير الامتثال.'
              : 'Track channel and role reach, acknowledgements, reminder schedules, and compliance exports.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onCreateAnnouncement ? (
            <Button
              size="sm"
              onClick={() => {
                setNewTitleEn('');
                setNewTitleAr('');
                setNewAudience('parents');
                setNewOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? 'إعلان جديد' : 'New Announcement'}</span>
            </Button>
          ) : null}
          <Button size="sm" variant="outline" onClick={handleExportCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPdf}>
            <FileText className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير PDF' : 'Export PDF'}</span>
          </Button>
        </div>
      </div>

      {/* Aggregate KPI strip across all announcements */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'متوسط الوصول العام' : 'Overall Reach'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {aggregate.overallReachPct}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {isAr
              ? `${aggregate.totalRead} من ${aggregate.totalTargets} مستلم`
              : `${aggregate.totalRead} of ${aggregate.totalTargets} reached`}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'إجمالي الإقرارات' : 'Acknowledged'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-success">
            {aggregate.totalAcknowledged}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {isAr ? `عبر ${aggregate.announcementCount} إعلانات` : `Across ${aggregate.announcementCount} notices`}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'بانتظار القراءة' : 'Pending Unread'}</p>
          <p className={cn('mt-1 font-mono text-2xl font-semibold tabular-nums', aggregate.totalUnread > 0 ? 'text-warning' : 'text-success')}>
            {aggregate.totalUnread}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {aggregate.totalUnread > 0
              ? isAr ? 'جاهز لإرسال تذكير' : 'Eligible for reminder'
              : isAr ? 'اكتملت القراءة' : 'All recipients reached'}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'التذكيرات المرسلة' : 'Reminders Sent'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-primary">
            {aggregate.totalRemindersSent}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {breakdown.avgReadMinutes !== null
              ? breakdown.avgReadMinutes >= 120
                ? isAr
                  ? `متوسط القراءة: ${Math.floor(breakdown.avgReadMinutes / 60)} س ${breakdown.avgReadMinutes % 60} د`
                  : `Avg read time: ${Math.floor(breakdown.avgReadMinutes / 60)}h ${breakdown.avgReadMinutes % 60}m`
                : isAr
                  ? `متوسط القراءة: ${breakdown.avgReadMinutes} د`
                  : `Avg read time: ${breakdown.avgReadMinutes}m`
              : isAr ? 'لا توجد قراءات بعد' : 'No reads yet'}
          </p>
        </div>
      </div>

      {/* Main split: Announcement selector rail + selected announcement detail */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Announcement Selector */}
        <div className="space-y-3 lg:col-span-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={annSearch}
                onChange={(e) => setAnnSearch(e.target.value)}
                placeholder={isAr ? 'بحث في الإعلانات...' : 'Search announcements...'}
                className="h-9 ps-8 text-xs"
              />
            </div>
            <div className="w-32 shrink-0">
              <NativeSelect
                aria-label={isAr ? 'تصفية الجمهور' : 'Filter audience'}
                value={audienceFilter}
                onChange={(e) => setAudienceFilter(e.target.value)}
                className="h-9 text-xs"
              >
                <option value="all">{isAr ? 'الكل' : 'All'}</option>
                <option value="parents">{isAr ? 'أولياء الأمور' : 'Parents'}</option>
                <option value="students">{isAr ? 'الطلاب' : 'Students'}</option>
                <option value="teachers">{isAr ? 'المعلمون' : 'Teachers'}</option>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-2.5">
            {visibleAnnouncements.length === 0 ? (
              <div className="rounded-lg border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                {isAr ? 'لا توجد إعلانات مطابقة.' : 'No matching announcements.'}
              </div>
            ) : (
              visibleAnnouncements.map((ann) => {
                const s = summarizeAnnouncementReceipts(
                  ann.targetRecipients.map((r) => r.userId),
                  ann.receipts,
                  ann.id
                );
                const active = ann.id === selected.id;
                const aud = AUDIENCE_LABELS[ann.audience] ?? { ar: ann.audience, en: ann.audience };
                return (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => setSelectedId(ann.id)}
                    className={cn(
                      'w-full rounded-lg border p-3.5 text-start transition-colors cursor-pointer',
                      active
                        ? 'border-primary bg-accent/50 shadow-[var(--shadow-surface)]'
                        : 'border-border bg-card hover:bg-muted/40'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold leading-snug text-foreground">
                        {isAr ? ann.titleAr : ann.titleEn}
                      </p>
                      <span className="font-mono text-xs font-semibold tabular-nums text-primary shrink-0">
                        {s.reachPct}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full transition-transform duration-200 ltr:origin-left rtl:origin-right',
                          s.reachPct >= 75 ? 'bg-success' : s.reachPct >= 40 ? 'bg-primary' : 'bg-warning'
                        )}
                        style={{ transform: `scaleX(${s.reachPct / 100})` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {isAr ? aud.ar : aud.en}
                      </span>
                      <span dir="ltr" className="font-mono tabular-nums">
                        {s.readCount}/{s.totalRecipients} · {ann.publishedAt.slice(0, 10)}
                      </span>
                    </div>
                    {ann.scheduledReminderAt ? (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-primary">
                        <CalendarClock className="h-3 w-3" />
                        <span dir="ltr" className="font-mono tabular-nums">
                          {ann.scheduledReminderAt.replace('T', ' ').slice(0, 16)}
                        </span>
                      </p>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Announcement Detail */}
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-foreground">
                  {isAr ? selected.titleAr : selected.titleEn}
                </h4>
                <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    {isAr
                      ? (AUDIENCE_LABELS[selected.audience]?.ar ?? selected.audience)
                      : (AUDIENCE_LABELS[selected.audience]?.en ?? selected.audience)}
                  </span>
                  <span dir="ltr" className="font-mono tabular-nums">
                    {selected.publishedAt.replace('T', ' ').slice(0, 16)} UTC
                  </span>
                  {selected.scheduledReminderAt ? (
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Clock className="h-3 w-3" />
                      {isAr ? 'تذكير مجدول:' : 'Scheduled:'}{' '}
                      <span dir="ltr" className="font-mono tabular-nums">
                        {selected.scheduledReminderAt.replace('T', ' ').slice(0, 16)}
                      </span>
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onScheduleReminder ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={summary.unreadCount === 0}
                    onClick={() => {
                      setScheduleDraft(selected.scheduledReminderAt || '2026-12-23T08:00');
                      setScheduleOpen(true);
                    }}
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>{isAr ? 'جدولة تذكير' : 'Schedule Reminder'}</span>
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  disabled={summary.unreadCount === 0}
                  onClick={() => onRemindUnread(selected.id, summary.unreadCount)}
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>
                    {isAr
                      ? `تذكير غير القارئين (${summary.unreadCount})`
                      : `Remind Unread (${summary.unreadCount})`}
                  </span>
                </Button>
              </div>
            </div>

            {/* Channel & Role Breakdown */}
            <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-foreground">
                  {isAr ? 'التوزيع حسب قناة القراءة' : 'Read Channel Breakdown'}
                </p>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted flex">
                  {portalPct > 0 ? (
                    <div
                      className="h-full bg-primary transition-all duration-200"
                      style={{ width: `${Math.round((breakdown.portalCount / Math.max(1, summary.totalRecipients)) * 100)}%` }}
                    />
                  ) : null}
                  {whatsappPct > 0 ? (
                    <div
                      className="h-full bg-success transition-all duration-200"
                      style={{ width: `${Math.round((breakdown.whatsappCount / Math.max(1, summary.totalRecipients)) * 100)}%` }}
                    />
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    {isAr ? 'البوابة' : 'Portal'}: <strong className="font-mono text-foreground">{breakdown.portalCount}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-success" />
                    WhatsApp: <strong className="font-mono text-foreground">{breakdown.whatsappCount}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/40" />
                    {isAr ? 'لم يقرأ' : 'Unread'}: <strong className="font-mono text-foreground">{breakdown.unreadCount}</strong>
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-foreground">
                  {isAr ? 'نسبة الوصول حسب الفئة' : 'Reach by Role'}
                </p>
                <div className={cn(
                  'grid gap-2',
                  breakdown.byRole.length === 1
                    ? 'grid-cols-1'
                    : breakdown.byRole.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                )}>
                  {breakdown.byRole.map((entry) => (
                    <div key={entry.role} className="rounded-md border border-border bg-muted/30 px-3 py-1.5 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted-foreground">
                        {isAr ? ROLE_LABELS[entry.role].ar : ROLE_LABELS[entry.role].en}
                      </p>
                      <p className="font-mono text-xs font-semibold tabular-nums text-foreground">
                        {entry.read}/{entry.total}{' '}
                        <span className="text-muted-foreground font-normal">({entry.reachPct}%)</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Filter bar for recipients */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1 overflow-x-auto" role="group" aria-label={isAr ? 'تصفية الحالة' : 'Filter recipient status'}>
              {(['all', 'unread', 'read', 'acknowledged'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    statusFilter === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {key === 'all'
                    ? isAr ? 'الكل' : 'All'
                    : key === 'unread'
                      ? isAr ? 'غير مقروء' : 'Unread'
                      : key === 'read'
                        ? isAr ? 'مقروء' : 'Read'
                        : isAr ? 'مقرّ به' : 'Ack.'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <NativeSelect
                aria-label={isAr ? 'تصفية الدور' : 'Filter role'}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | 'parent' | 'student' | 'teacher')}
                className="h-9 w-32 text-xs"
              >
                <option value="all">{isAr ? 'كل الأدوار' : 'All Roles'}</option>
                <option value="parent">{isAr ? 'أولياء أمور' : 'Parents'}</option>
                <option value="student">{isAr ? 'طلاب' : 'Students'}</option>
                <option value="teacher">{isAr ? 'معلمون' : 'Teachers'}</option>
              </NativeSelect>
              <div className="relative w-44">
                <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  placeholder={isAr ? 'بحث بالاسم...' : 'Search recipient...'}
                  className="h-9 ps-8 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Recipients table */}
          <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المستلم' : 'Recipient'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الدور' : 'Role'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'حالة القراءة' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'القناة / الوقت' : 'Channel / Time'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRecipients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-xs text-muted-foreground">
                      {isAr ? 'لا يوجد مستلمون مطابقون للتصفية الحالية.' : 'No recipients match the active filter.'}
                    </td>
                  </tr>
                ) : (
                  filteredRecipients.map((recipient) => {
                    const receipt = selected.receipts.find(
                      (r) => r.announcementId === selected.id && r.userId === recipient.userId
                    );
                    const nameLabel = isAr ? recipient.nameAr : recipient.nameEn;
                    return (
                      <tr key={recipient.userId} className="hover:bg-muted/25 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{nameLabel}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {isAr ? ROLE_LABELS[recipient.role].ar : ROLE_LABELS[recipient.role].en}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            tone={receipt ? (receipt.acknowledgedAt ? 'success' : 'primary') : 'warning'}
                            label={
                              receipt
                                ? receipt.acknowledgedAt
                                  ? isAr ? 'قرأ وأقرّ' : 'Acknowledged'
                                  : isAr ? 'تمت القراءة' : 'Read'
                                : isAr ? 'لم يقرأ بعد' : 'Unread'
                            }
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                          {receipt ? (
                            <span dir="ltr">
                              {receipt.channel === 'portal' ? 'portal' : 'whatsapp'} · {receipt.readAt.slice(11, 16)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!receipt ? (
                              <>
                                {onRemindSingle ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => onRemindSingle(selected.id, recipient.userId, nameLabel)}
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    <span>{isAr ? 'تذكير' : 'Remind'}</span>
                                  </Button>
                                ) : null}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => onMarkRead(selected.id, recipient.userId, false)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>{isAr ? 'تسجيل قراءة' : 'Mark Read'}</span>
                                </Button>
                              </>
                            ) : !receipt.acknowledgedAt ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onMarkRead(selected.id, recipient.userId, true)}
                              >
                                <CheckCheck className="h-3.5 w-3.5" />
                                <span>{isAr ? 'تأكيد الإقرار' : 'Acknowledge'}</span>
                              </Button>
                            ) : (
                              <span dir="ltr" className="font-mono text-xs text-muted-foreground tabular-nums">
                                {receipt.acknowledgedAt.slice(11, 16)}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Schedule Reminder Modal */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent
          className="max-w-md"
          title={isAr ? 'جدولة تذكير تلقائي' : 'Schedule Automated Reminder'}
          description={isAr ? selected.titleAr : selected.titleEn}
        >
          <div className="space-y-4">
            <div>
              <Label htmlFor="reminder-datetime">{isAr ? 'موعد الإرسال' : 'Dispatch Date & Time'}</Label>
              <Input
                id="reminder-datetime"
                type="datetime-local"
                value={scheduleDraft}
                onChange={(e) => setScheduleDraft(e.target.value)}
                className="mt-1 font-mono"
                dir="ltr"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {isAr
                ? `سيتم جدولة رسالة تذكير عبر واتساب لـ ${summary.unreadCount} مستلم غير قارئ.`
                : `A WhatsApp reminder will be scheduled for ${summary.unreadCount} unread recipient(s).`}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setScheduleOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                disabled={!scheduleDraft}
                onClick={() => {
                  onScheduleReminder?.(selected.id, scheduleDraft);
                  setScheduleOpen(false);
                }}
              >
                {isAr ? 'حفظ الجدولة' : 'Save Schedule'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Announcement Modal */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent
          className="max-w-md"
          title={isAr ? 'نشر إعلان مع تتبع القراءة' : 'Publish Announcement with Read Tracking'}
        >
          <div className="space-y-4">
            <div>
              <Label htmlFor="ann-title-ar">{isAr ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label>
              <Input
                id="ann-title-ar"
                value={newTitleAr}
                onChange={(e) => setNewTitleAr(e.target.value)}
                placeholder="مثال: موعد اجتماع أولياء الأمور"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="ann-title-en">{isAr ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label>
              <Input
                id="ann-title-en"
                value={newTitleEn}
                onChange={(e) => setNewTitleEn(e.target.value)}
                placeholder="e.g. Parent-Teacher Conference Schedule"
                className="mt-1"
                dir="ltr"
              />
            </div>
            <div>
              <Label htmlFor="ann-audience">{isAr ? 'الجمهور المستهدف' : 'Target Audience'}</Label>
              <NativeSelect
                id="ann-audience"
                value={newAudience}
                onChange={(e) => setNewAudience(e.target.value as 'all' | 'parents' | 'students' | 'teachers')}
                className="mt-1"
              >
                <option value="parents">{isAr ? 'أولياء الأمور' : 'Parents'}</option>
                <option value="students">{isAr ? 'الطلاب' : 'Students'}</option>
                <option value="teachers">{isAr ? 'المعلمون' : 'Teachers'}</option>
                <option value="all">{isAr ? 'الجميع' : 'All Recipients'}</option>
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNewOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                disabled={newTitleEn.trim().length < 3 && newTitleAr.trim().length < 3}
                onClick={() => {
                  const titleAr = newTitleAr.trim() || newTitleEn.trim();
                  const titleEn = newTitleEn.trim() || newTitleAr.trim();
                  onCreateAnnouncement?.({ titleAr, titleEn, audience: newAudience });
                  setNewOpen(false);
                }}
              >
                {isAr ? 'نشر وتتبع' : 'Publish & Track'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
