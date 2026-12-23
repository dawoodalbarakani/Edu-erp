'use client';

import * as React from 'react';
import {
  Bus,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Megaphone,
  MessageSquare,
  Navigation,
  Plus,
  Send,
  XCircle,
} from 'lucide-react';
import {
  buildPortalExcusesCsv,
  calculateStopEtas,
  computeTripProgressPct,
  type ExpansionTrip,
  type PortalExcuseRequest,
  type PortalExcuseType,
} from '@manara/domain';
import type { Announcement, Language } from '@/lib/erp/types';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, StatusText } from '@/components/ui/primitives';
import { downloadUtf8Csv, exportStructuredTablePdf } from '@/lib/tabular-report-export';
import { toast } from 'sonner';

const EXCUSE_TYPE_LABELS: Record<PortalExcuseType, { ar: string; en: string }> = {
  medical: { ar: 'عذر طبي', en: 'Medical' },
  family_emergency: { ar: 'ظرف عائلي طارئ', en: 'Family Emergency' },
  official_event: { ar: 'مشاركة رسمية', en: 'Official Event' },
  early_pickup: { ar: 'انصراف مبكر', en: 'Early Pickup' },
};

const EXCUSE_STATUS_LABELS: Record<PortalExcuseRequest['status'], { ar: string; en: string }> = {
  pending: { ar: 'قيد المراجعة', en: 'Pending Review' },
  approved: { ar: 'معتمد', en: 'Approved' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
};

export function PortalLiveBusCard({
  language,
  studentName,
  busRoute,
  trips,
  onSendBusAlert,
}: {
  language: Language;
  studentName: string;
  busRoute?: string;
  trips: ExpansionTrip[];
  onSendBusAlert: (trip: ExpansionTrip | null, note: string) => void;
}) {
  const isAr = language === 'ar';
  const [pickupNote, setPickupNote] = React.useState('');

  const matchedTrip = React.useMemo(() => {
    if (!busRoute) return null;
    const normalized = busRoute.trim().toLowerCase();
    return (
      trips.find((tr) => tr.routeCode.toLowerCase() === normalized) ||
      trips.find((tr) => tr.status === 'active') ||
      null
    );
  }, [busRoute, trips]);

  const progressPct = matchedTrip
    ? computeTripProgressPct(matchedTrip.stops.length, matchedTrip.currentStopSeq, matchedTrip.status)
    : 0;
  const stopEtas = React.useMemo(() => {
    if (!matchedTrip) return [];
    return calculateStopEtas({
      stops: matchedTrip.stops,
      currentStopSeq: matchedTrip.currentStopSeq,
      currentLat: matchedTrip.currentLat,
      currentLng: matchedTrip.currentLng,
      speedKph: matchedTrip.speedKph,
    });
  }, [matchedTrip]);
  const nextStopEta = stopEtas.find((s) => s.status !== 'passed') || stopEtas[stopEtas.length - 1];
  const nextStopCoord =
    matchedTrip && nextStopEta
      ? matchedTrip.stops.find((s) => s.id === nextStopEta.stopId) || matchedTrip.stops[matchedTrip.stops.length - 1]
      : null;

  const defaultNote = isAr
    ? `تأكيد استلام / جاهزية الطالب ${studentName} عند محطة الباص.`
    : `Confirm pickup readiness for ${studentName} at scheduled bus stop.`;

  const tripStatusLabel = matchedTrip
    ? matchedTrip.status === 'active'
      ? isAr ? 'في المسار الآن' : 'En Route Live'
      : matchedTrip.status === 'completed'
        ? isAr ? 'مكتملة' : 'Completed'
        : isAr ? 'مجدولة' : 'Scheduled'
    : isAr ? 'غير مسند' : 'Not Assigned';

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="inline-flex items-center gap-2">
          <Bus className="h-4 w-4 text-primary shrink-0" />
          <span>{isAr ? 'حالة الحافلة المدرسية المباشرة' : 'Live School Bus & Stop ETA'}</span>
        </CardTitle>
        <div className="flex items-center gap-2">
          {busRoute ? (
            <span
              dir="ltr"
              className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-xs text-foreground"
            >
              {busRoute}
            </span>
          ) : null}
          <StatusText
            tone={
              matchedTrip?.status === 'active'
                ? 'success'
                : matchedTrip?.status === 'completed'
                  ? 'primary'
                  : 'neutral'
            }
            label={tripStatusLabel}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {!busRoute || !matchedTrip ? (
          <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-xs text-muted-foreground">
            {isAr
              ? 'لا يوجد مسار حافلة نشط مرتبط بهذا الطالب حالياً. يمكنك التواصل مع مكتب النقل لتفعيل الاشتراك.'
              : 'No active shuttle route is assigned to this student profile yet. Contact school transport to enroll.'}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-md border border-border bg-muted/25 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {isAr ? 'المسار والمركبة' : 'Route & Vehicle'}
                </div>
                <div className="mt-0.5 font-semibold text-foreground truncate">
                  {isAr ? matchedTrip.routeNameAr : matchedTrip.routeNameEn}
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">
                  {matchedTrip.routeCode} · {matchedTrip.vehiclePlate}
                </div>
              </div>
              <div className="rounded-md border border-border bg-muted/25 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {isAr ? 'السائق والسرعة' : 'Driver & Telemetry'}
                </div>
                <div className="mt-0.5 font-semibold text-foreground truncate">
                  {isAr ? matchedTrip.driverNameAr : matchedTrip.driverNameEn}
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums text-start">
                  {matchedTrip.speedKph} km/h · {progressPct}%
                </div>
              </div>
              <div className="rounded-md border border-border bg-muted/25 p-3">
                <div className="text-[11px] text-muted-foreground">
                  {isAr ? 'المحطة التالية والوقت المتوقع' : 'Next Stop & ETA'}
                </div>
                <div className="mt-0.5 font-semibold text-foreground truncate">
                  {nextStopCoord ? (isAr ? nextStopCoord.nameAr : nextStopCoord.nameEn) : '—'}
                </div>
                <div className="text-[11px] font-mono text-primary tabular-nums flex items-center gap-1.5">
                  <Navigation className="h-3 w-3 shrink-0" />
                  {nextStopCoord && nextStopEta ? (
                    <>
                      <span dir="ltr">{nextStopCoord.scheduledTime}</span>
                      <span className="font-sans">
                        {nextStopEta.status === 'passed'
                          ? isAr ? '(تم الوصول)' : '(Arrived)'
                          : `(~${nextStopEta.etaMinutes} ${isAr ? 'د' : 'min'})`}
                      </span>
                    </>
                  ) : (
                    <span>—</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{isAr ? 'تقدم مسار الرحلة' : 'Route Trip Progress'}</span>
                <span dir="ltr" className="font-mono tabular-nums font-medium text-foreground">
                  {progressPct}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
              <Input
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder={isAr ? 'ملاحظة سريعة للسائق أو المشرف (واتساب)...' : 'Quick WhatsApp note to driver or gate...'}
                className="flex-1 min-w-[200px] h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const msg = pickupNote.trim() || defaultNote;
                  onSendBusAlert(matchedTrip, msg);
                  setPickupNote('');
                }}
              >
                <MessageSquare className="h-3.5 w-3.5 text-primary" />
                <span>{isAr ? 'إرسال تنبيه نقل (واتساب)' : 'Send Bus Alert (WhatsApp)'}</span>
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function PortalExcusesCard({
  language,
  titleAr,
  titleEn,
  excuses,
  canReview,
  onOpenSubmit,
  onReview,
}: {
  language: Language;
  titleAr: string;
  titleEn: string;
  excuses: PortalExcuseRequest[];
  canReview: boolean;
  onOpenSubmit: () => void;
  onReview: (id: string, decision: 'approved' | 'rejected') => void;
}) {
  const isAr = language === 'ar';

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="inline-flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-primary shrink-0" />
          <span>{isAr ? titleAr : titleEn}</span>
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={excuses.length === 0}
            onClick={() => {
              downloadUtf8Csv(
                `portal-excuses-${new Date().toISOString().slice(0, 10)}.csv`,
                buildPortalExcusesCsv(excuses, language)
              );
              toast.success(isAr ? 'تم تصدير سجل الأعذار (CSV).' : 'Exported excuse requests to CSV.');
            }}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={excuses.length === 0}
            onClick={() => {
              exportStructuredTablePdf({
                filename: `portal-excuses-${new Date().toISOString().slice(0, 10)}.pdf`,
                language,
                orientation: isAr ? 'portrait' : 'landscape',
                titleAr: 'سجل أعذار الغياب وطلبات الانصراف المبكر',
                titleEn: 'Manara ERP — Attendance Excuses & Early Pickup Log',
                subtitleAr: `إجمالي الطلبات: ${excuses.length}`,
                subtitleEn: `Total requests: ${excuses.length}`,
                columns: [
                  { labelAr: 'الطالب', labelEn: 'Student', widthWeight: 22 },
                  { labelAr: 'النوع', labelEn: 'Type', widthWeight: 16 },
                  { labelAr: 'التاريخ', labelEn: 'Date', widthWeight: 14 },
                  { labelAr: 'السبب', labelEn: 'Reason', widthWeight: 32 },
                  { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 16 },
                ],
                rows: excuses.map((e) => [
                  isAr ? e.studentNameAr : e.studentNameEn,
                  isAr ? EXCUSE_TYPE_LABELS[e.type].ar : EXCUSE_TYPE_LABELS[e.type].en,
                  e.pickupTime ? `${e.targetDate} (${e.pickupTime})` : e.targetDate,
                  e.reason,
                  isAr ? EXCUSE_STATUS_LABELS[e.status].ar : EXCUSE_STATUS_LABELS[e.status].en,
                ]),
              });
              toast.success(isAr ? 'تم تنزيل سجل الأعذار (PDF).' : 'Downloaded excuse log PDF.');
            }}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>PDF</span>
          </Button>
          <Button type="button" size="sm" onClick={onOpenSubmit}>
            <Plus className="h-3.5 w-3.5" />
            <span>{isAr ? 'تقديم عذر / خروج مبكر' : 'Submit Excuse / Pickup'}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0 divide-y divide-border">
        {excuses.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            {isAr ? 'لا توجد طلبات أعذار مسجلة حتى الآن.' : 'No attendance excuse or early pickup requests submitted yet.'}
          </div>
        ) : (
          excuses.map((exc) => (
            <div key={exc.id} className="px-5 py-3.5 flex flex-wrap items-start justify-between gap-3 text-xs">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">
                    {isAr ? exc.studentNameAr : exc.studentNameEn}
                  </span>
                  <span className="rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[11px] text-foreground">
                    {isAr ? EXCUSE_TYPE_LABELS[exc.type].ar : EXCUSE_TYPE_LABELS[exc.type].en}
                  </span>
                  <span dir="ltr" className="font-mono text-muted-foreground tabular-nums inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>
                      {exc.targetDate}
                      {exc.pickupTime ? ` · ${exc.pickupTime}` : ''}
                    </span>
                  </span>
                </div>
                <p className="text-foreground/90">{exc.reason}</p>
                {exc.reviewerNote ? (
                  <p className="text-[11px] text-muted-foreground">
                    {isAr ? 'ملاحظة الإدارة:' : 'School Note:'} {exc.reviewerNote}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <StatusText
                  tone={exc.status === 'approved' ? 'success' : exc.status === 'rejected' ? 'danger' : 'warning'}
                  label={isAr ? EXCUSE_STATUS_LABELS[exc.status].ar : EXCUSE_STATUS_LABELS[exc.status].en}
                />
                {canReview && exc.status === 'pending' ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`${isAr ? 'اعتماد' : 'Approve'} ${exc.id}`}
                      onClick={() => onReview(exc.id, 'approved')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                      <span>{isAr ? 'اعتماد' : 'Approve'}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`${isAr ? 'رفض' : 'Reject'} ${exc.id}`}
                      onClick={() => onReview(exc.id, 'rejected')}
                    >
                      <XCircle className="h-3.5 w-3.5 text-[var(--danger)]" />
                      <span>{isAr ? 'رفض' : 'Reject'}</span>
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

export function PortalAnnouncementsCard({
  language,
  title,
  announcements,
  acknowledgedMap,
  onAcknowledge,
}: {
  language: Language;
  title: string;
  announcements: Announcement[];
  acknowledgedMap: Record<string, string>;
  onAcknowledge: (ann: Announcement) => void;
}) {
  const isAr = language === 'ar';

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="inline-flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-primary shrink-0" />
          <span>{title}</span>
        </CardTitle>
        <span dir="ltr" className="text-xs font-mono text-muted-foreground tabular-nums">
          {announcements.filter((a) => Boolean(acknowledgedMap[a.id])).length}/{announcements.length}
        </span>
      </CardHeader>
      <CardContent className="p-0 divide-y divide-border">
        {announcements.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            {isAr ? 'لا توجد تعميمات موجهة حالياً.' : 'No announcements published for this portal yet.'}
          </div>
        ) : (
          announcements.map((ann) => {
            const ackAt = acknowledgedMap[ann.id];
            return (
              <div key={ann.id} className="px-5 py-3.5 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm font-semibold text-foreground">
                      {isAr ? ann.titleAr : ann.titleEn}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {isAr ? ann.bodyAr : ann.bodyEn}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{isAr ? ann.authorAr : ann.authorEn}</span>
                      <span>·</span>
                      <span dir="ltr" className="font-mono tabular-nums">{ann.publishedDate}</span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {ackAt ? (
                      <div className="flex flex-col items-end gap-0.5">
                        <StatusText
                          tone="success"
                          label={isAr ? 'تم الاطلاع والإقرار' : 'Read & Acknowledged'}
                        />
                        <span dir="ltr" className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          {ackAt.replace('T', ' ').slice(0, 16)}
                        </span>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onAcknowledge(ann)}
                      >
                        <Send className="h-3.5 w-3.5 text-primary" />
                        <span>{isAr ? 'تأكيد القراءة والإقرار' : 'Confirm Read'}</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
