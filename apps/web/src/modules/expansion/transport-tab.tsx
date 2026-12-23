'use client';

import * as React from 'react';
import {
  Activity,
  AlertTriangle,
  Bus,
  CheckCheck,
  Clock,
  Crosshair,
  Download,
  MapPin,
  Navigation,
  Pause,
  Play,
  Radio,
  Square,
  UserCheck,
} from 'lucide-react';
import {
  advanceTowardPoint,
  calculateStopEtas,
  canTransitionTripStatus,
  computeScheduleVarianceMinutes,
  computeTripProgressPct,
  formatProjectedArrivalClock,
  type BoardingStatus,
  type DriverStatusEvent,
  type ExpansionTrip,
  type TripPingRecord,
  type TripStatus,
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
import { LiveBusMap } from './live-bus-map';
import { TransportHistoryExport } from './transport-history-export';

interface TransportTabProps {
  language: 'ar' | 'en';
  trips: ExpansionTrip[];
  tripPings: TripPingRecord[];
  driverEvents: DriverStatusEvent[];
  streamMode: 'live' | 'sandbox';
  onTransitionStatus: (tripId: string, nextStatus: TripStatus) => void;
  onSendPing: (
    tripId: string,
    lat: number,
    lng: number,
    speedKph: number,
    advanceStopSeq?: number,
    options?: { silent?: boolean; heading?: number }
  ) => void;
  onUpdateBoarding: (tripId: string, studentId: string, status: BoardingStatus) => void;
  onBulkStopBoarding?: (tripId: string, stopSeq: number, status: BoardingStatus) => void;
  onSendDelayAlert?: (tripId: string, delayMinutes: number, reason: string) => void;
}

const STATUS_TONE: Record<TripStatus, 'neutral' | 'success' | 'primary' | 'danger'> = {
  scheduled: 'neutral',
  active: 'success',
  completed: 'primary',
  cancelled: 'danger',
};

const STATUS_LABEL: Record<TripStatus, { ar: string; en: string }> = {
  scheduled: { ar: 'مجدولة', en: 'Scheduled' },
  active: { ar: 'نشطة الآن', en: 'Active' },
  completed: { ar: 'مكتملة', en: 'Completed' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' },
};

const BOARDING_LABEL: Record<BoardingStatus, { ar: string; en: string }> = {
  pending: { ar: 'بانتظار الركوب', en: 'Pending' },
  boarded: { ar: 'صعد الحافلة', en: 'Boarded' },
  dropped: { ar: 'تم النزول', en: 'Dropped' },
  absent_no_show: { ar: 'غائب', en: 'No-show' },
};

const FEED_EVENT_META: Record<
  DriverStatusEvent['eventType'],
  { ar: string; en: string; dot: string }
> = {
  trip_started: { ar: 'بدء رحلة', en: 'Started', dot: 'bg-primary' },
  trip_completed: { ar: 'اكتملت', en: 'Completed', dot: 'bg-success' },
  trip_cancelled: { ar: 'أُلغيت', en: 'Cancelled', dot: 'bg-danger' },
  stop_arrived: { ar: 'وصول محطة', en: 'Stop', dot: 'bg-primary' },
  gps_ping: { ar: 'تحديث GPS', en: 'GPS', dot: 'bg-emerald-500' },
  student_boarded: { ar: 'صعود', en: 'Boarded', dot: 'bg-success' },
  student_dropped: { ar: 'نزول', en: 'Dropped', dot: 'bg-success' },
  student_no_show: { ar: 'غياب', en: 'No-show', dot: 'bg-warning' },
  delay_alert: { ar: 'تنبيه تأخير', en: 'Delay Alert', dot: 'bg-warning' },
};

type TransportSubView = 'live' | 'stops' | 'boarding' | 'history';

export function TransportTab({
  language,
  trips,
  tripPings,
  driverEvents,
  streamMode,
  onTransitionStatus,
  onSendPing,
  onUpdateBoarding,
  onBulkStopBoarding,
  onSendDelayAlert,
}: TransportTabProps) {
  const isAr = language === 'ar';
  const [selectedTripId, setSelectedTripId] = React.useState<string>(trips[0]?.id ?? '');
  const [selectedStopId, setSelectedStopId] = React.useState<string | null>(null);
  const [subView, setSubView] = React.useState<TransportSubView>('live');
  const [feedScope, setFeedScope] = React.useState<'all' | 'selected'>('all');
  const [isSimulating, setIsSimulating] = React.useState<boolean>(false);
  const [speedDrafts, setSpeedDrafts] = React.useState<Record<string, string>>({});
  const [boardingStopFilter, setBoardingStopFilter] = React.useState<'all' | number>('all');
  const [delayDialogOpen, setDelayDialogOpen] = React.useState<boolean>(false);
  const [delayMinutes, setDelayMinutes] = React.useState<number>(15);
  const [delayReason, setDelayReason] = React.useState<string>('');

  const tripsRef = React.useRef(trips);
  const onSendPingRef = React.useRef(onSendPing);
  React.useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);
  React.useEffect(() => {
    onSendPingRef.current = onSendPing;
  }, [onSendPing]);

  // Live GPS simulation loop: smoothly steps active buses toward their next stop every 2.2s
  React.useEffect(() => {
    if (!isSimulating) return;
    const interval = window.setInterval(() => {
      const activeTrips = tripsRef.current.filter((t) => t.status === 'active');
      if (activeTrips.length === 0) return;
      for (const trip of activeTrips) {
        const nextStop = trip.stops.find((s) => s.sequence === trip.currentStopSeq + 1);
        if (!nextStop) continue;
        const speed = Math.max(22, Math.min(58, trip.speedKph > 0 ? trip.speedKph : 34));
        const step = advanceTowardPoint({
          from: { lat: trip.currentLat, lng: trip.currentLng },
          to: { lat: nextStop.lat, lng: nextStop.lng },
          stepFraction: 0.36,
        });
        onSendPingRef.current(
          trip.id,
          Math.round(step.point.lat * 1_000_000) / 1_000_000,
          Math.round(step.point.lng * 1_000_000) / 1_000_000,
          speed,
          step.arrived ? nextStop.sequence : undefined,
          { silent: true, heading: step.heading }
        );
      }
    }, 2200);
    return () => window.clearInterval(interval);
  }, [isSimulating]);

  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0] ?? null;
  const speedInput =
    selectedTrip && speedDrafts[selectedTrip.id] !== undefined
      ? speedDrafts[selectedTrip.id]
      : String(selectedTrip && selectedTrip.speedKph > 0 ? selectedTrip.speedKph : 32);

  if (!selectedTrip) {
    return (
      <div className="rounded-lg border border-border bg-card p-10 text-center">
        <p className="text-sm text-muted-foreground">
          {isAr ? 'لا توجد رحلات حافلات مسجلة اليوم.' : 'No bus trips scheduled for today.'}
        </p>
      </div>
    );
  }

  const activeBusesCount = trips.filter((t) => t.status === 'active').length;
  const avgProgress = Math.round(
    trips.reduce((sum, t) => sum + computeTripProgressPct(t.stops.length, t.currentStopSeq, t.status), 0) /
      Math.max(1, trips.length)
  );
  const stopEtas = calculateStopEtas({
    stops: selectedTrip.stops,
    currentStopSeq: selectedTrip.currentStopSeq,
    currentLat: selectedTrip.currentLat,
    currentLng: selectedTrip.currentLng,
    speedKph: selectedTrip.speedKph,
  });
  const progressPct = computeTripProgressPct(
    selectedTrip.stops.length,
    selectedTrip.currentStopSeq,
    selectedTrip.status
  );
  const nextStop = selectedTrip.stops.find((s) => s.sequence === selectedTrip.currentStopSeq + 1) ?? null;
  const nextEta = nextStop ? stopEtas.find((e) => e.stopId === nextStop.id) ?? null : null;

  const rawClock = selectedTrip.lastUpdatedAt.slice(11, 16) || '06:27';
  const toClockMinutes = (hhmm: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const anchorClock = (() => {
    const refStop =
      nextStop ?? selectedTrip.stops[selectedTrip.stops.length - 1] ?? null;
    const refMin = refStop ? toClockMinutes(refStop.scheduledTime) : null;
    const rawMin = toClockMinutes(rawClock);
    if (refMin !== null && rawMin !== null && Math.abs(refMin - rawMin) <= 120) {
      return rawClock;
    }
    const lastPassed = [...selectedTrip.stops]
      .filter((s) => s.sequence <= selectedTrip.currentStopSeq)
      .sort((a, b) => b.sequence - a.sequence)[0];
    if (lastPassed) {
      return formatProjectedArrivalClock(lastPassed.scheduledTime, 3);
    }
    return selectedTrip.stops[0]?.scheduledTime ?? '06:25';
  })();
  const feedItems = [...driverEvents]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((ev) => (feedScope === 'selected' ? ev.tripId === selectedTrip.id : true))
    .slice(0, 18);

  const handleAdvanceStop = () => {
    if (!nextStop) return;
    const speed = Math.max(10, Math.min(90, Number(speedInput) || 32));
    onSendPing(selectedTrip.id, nextStop.lat, nextStop.lng, speed, nextStop.sequence);
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Bus className="h-4.5 w-4.5 text-primary" />
              {isAr ? 'لوحة تتبع الحافلات المباشر والرحلات' : 'Live Bus Tracking & Fleet Operations'}
            </h3>
            <StatusText
              tone={streamMode === 'live' || isSimulating ? 'success' : 'primary'}
              label={
                streamMode === 'live'
                  ? isAr ? 'بث مباشر من الخادم' : 'Live SSE stream'
                  : isSimulating
                    ? isAr ? 'بث محاكاة نشط' : 'Live GPS active'
                    : isAr ? 'وضع المحاكاة المحلي' : 'Sandbox telemetry'
              }
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAr
              ? 'خريطة تفاعلية بتحريك GPS سلس ونبض رادار، مواعيد المحطات، موجز السائقين، وتصدير السجلات CSV وPDF.'
              : 'Interactive fleet map with smooth GPS interpolation, pulsing radar markers, stop ETAs, driver status feeds, and CSV/PDF export.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={isSimulating ? 'outline' : 'default'}
            disabled={activeBusesCount === 0}
            onClick={() => setIsSimulating((v) => !v)}
          >
            {isSimulating ? <Pause className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />}
            <span>
              {isSimulating
                ? isAr ? 'إيقاف البث المباشر' : 'Pause Live GPS'
                : isAr ? 'تشغيل البث المباشر' : 'Start Live GPS'}
            </span>
          </Button>
          {onSendDelayAlert ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={selectedTrip.status === 'completed' || selectedTrip.status === 'cancelled'}
              onClick={() => {
                setDelayMinutes(15);
                setDelayReason('');
                setDelayDialogOpen(true);
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-warning" />
              <span>{isAr ? 'تنبيه تأخير' : 'Delay Alert'}</span>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setSubView('history')}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير السجلات' : 'Logs & Export'}</span>
          </Button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'حافلات نشطة الآن' : 'Active Buses'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-success">
            {activeBusesCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAr ? `من إجمالي ${trips.length} مسارات` : `Of ${trips.length} tracked routes`}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'تقدم المسار المحدد' : 'Selected Progress'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {progressPct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-transform duration-300 ltr:origin-left rtl:origin-right"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'المحطة القادمة (ETA)' : 'Next Stop ETA'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {nextStop
              ? `${nextEta?.etaMinutes ?? 0} ${isAr ? 'د' : 'min'}`
              : isAr ? 'وصل' : 'Arrived'}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {nextStop ? (isAr ? nextStop.nameAr : nextStop.nameEn) : (isAr ? `متوسط الأسطول ${avgProgress}%` : `Fleet avg ${avgProgress}%`)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
          <p className="text-xs text-muted-foreground">{isAr ? 'إشارات GPS المسجلة' : 'Recorded GPS Pings'}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {tripPings.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {isAr ? `${driverEvents.length} حدث سائق` : `${driverEvents.length} driver events`}
          </p>
        </div>
      </div>

      {/* Fleet Route Selector Strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label={isAr ? 'الرحلات' : 'Trips'}>
        {trips.map((trip) => {
          const active = trip.id === selectedTrip.id;
          const tPct = computeTripProgressPct(trip.stops.length, trip.currentStopSeq, trip.status);
          return (
            <button
              key={trip.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedTripId(trip.id);
                setSelectedStopId(null);
                setBoardingStopFilter('all');
              }}
              className={cn(
                'rounded-lg border p-3 text-start transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'border-primary bg-accent/60 shadow-[var(--shadow-surface)]'
                  : 'border-border bg-card hover:bg-muted/50'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">
                  {trip.routeCode}
                </span>
                <StatusText
                  tone={STATUS_TONE[trip.status]}
                  label={isAr ? STATUS_LABEL[trip.status].ar : STATUS_LABEL[trip.status].en}
                />
              </div>
              <p className="mt-1 truncate text-xs font-medium text-foreground">
                {isAr ? trip.routeNameAr : trip.routeNameEn}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {isAr ? trip.driverNameAr : trip.driverNameEn} ·{' '}
                <span dir="ltr" className="font-mono">{trip.vehiclePlate}</span>
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full transition-transform duration-300 ltr:origin-left rtl:origin-right',
                      trip.status === 'active' ? 'bg-success' : 'bg-primary'
                    )}
                    style={{ transform: `scaleX(${tPct / 100})` }}
                  />
                </div>
                <span dir="ltr" className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {tPct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-View Switch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-nowrap overflow-x-auto items-center gap-1 rounded-lg bg-muted p-1"
          role="group"
          aria-label={isAr ? 'أقسام تتبع النقل' : 'Transport views'}
        >
          {(
            [
              { id: 'live', ar: 'الخريطة والموجز المباشر', en: 'Live Map & Feed' },
              { id: 'stops', ar: 'المحطات وأوقات الوصول', en: 'Scheduled Stops & ETA' },
              { id: 'boarding', ar: 'كشف صعود الطلاب', en: 'Boarding Roster' },
              { id: 'history', ar: 'السجل والتصدير (CSV/PDF)', en: 'Logs & Export' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubView(item.id)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                subView === item.id
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? item.ar : item.en}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canTransitionTripStatus(selectedTrip.status, 'active') ? (
            <Button size="sm" onClick={() => onTransitionStatus(selectedTrip.id, 'active')}>
              <Play className="h-3.5 w-3.5" />
              <span>{isAr ? 'بدء الرحلة' : 'Start Trip'}</span>
            </Button>
          ) : null}
          {canTransitionTripStatus(selectedTrip.status, 'completed') ? (
            <Button size="sm" variant="outline" onClick={() => onTransitionStatus(selectedTrip.id, 'completed')}>
              <Square className="h-3.5 w-3.5" />
              <span>{isAr ? 'إنهاء الرحلة' : 'Complete Trip'}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Main Content Area by Sub-View */}
      {subView === 'live' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Live Interactive Fleet Map (8 cols) */}
            <div className="lg:col-span-8 space-y-3">
              <LiveBusMap
                language={language}
                trips={trips}
                pings={tripPings}
                selectedTripId={selectedTrip.id}
                selectedStopId={selectedStopId}
                isSimulating={isSimulating}
                onSelectTrip={(id) => {
                  setSelectedTripId(id);
                  setSelectedStopId(null);
                }}
                onSelectStop={setSelectedStopId}
              />

              {/* Driver Telemetry Check-In Bar */}
              {selectedTrip.status === 'active' && nextStop ? (
                <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-[var(--shadow-surface)]">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground">
                      {isAr ? 'تحديث السائق اليدوي للمحطة القادمة' : 'Driver manual stop check-in'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {isAr
                        ? `التالي: ${nextStop.nameAr} (يبعد ${nextEta?.distanceKm ?? 0} كم · ${nextEta?.etaMinutes ?? 0} د)`
                        : `Next: ${nextStop.nameEn} (${nextEta?.distanceKm ?? 0} km · ETA ${nextEta?.etaMinutes ?? 0} min)`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-end gap-2.5">
                    <div className="w-28">
                      <Label htmlFor="trip-speed" className="text-[11px]">
                        {isAr ? 'السرعة (كم/س)' : 'Speed (km/h)'}
                      </Label>
                      <Input
                        id="trip-speed"
                        type="number"
                        min={10}
                        max={90}
                        value={speedInput}
                        onChange={(e) =>
                          setSpeedDrafts((prev) => ({ ...prev, [selectedTrip.id]: e.target.value }))
                        }
                        className="mt-1 h-8 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <Button size="sm" onClick={handleAdvanceStop}>
                      <Navigation className="h-3.5 w-3.5" />
                      <span>
                        {isAr ? `وصول: ${nextStop.nameAr}` : `Check in: ${nextStop.nameEn}`}
                      </span>
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Live Driver Trip Status Feed (4 cols) */}
            <aside className="rounded-lg border border-border bg-card flex flex-col lg:col-span-4 shadow-[var(--shadow-surface)] overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-primary" />
                  <span>{isAr ? 'موجز حالة الرحلات والسائقين' : 'Driver Trip Status Feed'}</span>
                </h4>
                <div className="flex items-center rounded bg-muted p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setFeedScope('all')}
                    className={cn(
                      'rounded px-2 py-0.5 font-medium cursor-pointer',
                      feedScope === 'all' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    {isAr ? 'الكل' : 'All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedScope('selected')}
                    className={cn(
                      'rounded px-2 py-0.5 font-medium cursor-pointer',
                      feedScope === 'selected' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    )}
                  >
                    <span dir="ltr">{selectedTrip.routeCode}</span>
                  </button>
                </div>
              </div>

              <ol className="divide-y divide-border overflow-y-auto max-h-[465px]">
                {feedItems.length === 0 ? (
                  <li className="px-4 py-8 text-center text-xs text-muted-foreground">
                    {isAr ? 'لا توجد تحديثات مسجلة بعد.' : 'No status events recorded yet.'}
                  </li>
                ) : (
                  feedItems.map((ev) => {
                    const meta = FEED_EVENT_META[ev.eventType];
                    return (
                      <li key={ev.id} className="px-4 py-2.5 hover:bg-muted/25 transition-colors">
                        <div className="flex items-start gap-2.5">
                          <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', meta.dot)} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                                <span dir="ltr" className="font-mono text-primary">{ev.routeCode}</span>
                                <span>{isAr ? meta.ar : meta.en}</span>
                              </span>
                              <span dir="ltr" className="font-mono text-[10px] text-muted-foreground tabular-nums">
                                {ev.createdAt.slice(11, 16)}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-foreground/90 leading-snug">
                              {isAr ? ev.messageAr : ev.messageEn}
                            </p>
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              {isAr ? ev.driverNameAr : ev.driverNameEn}
                              {ev.speedKph !== undefined ? (
                                <span dir="ltr" className="ms-1.5 font-mono">
                                  · {ev.speedKph} km/h
                                </span>
                              ) : null}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })
                )}
              </ol>
            </aside>
          </div>

          {/* Quick Scheduled Stops Strip directly underneath map */}
          <section className="rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span>
                  {isAr
                    ? `جدول محطات ${selectedTrip.routeNameAr} والوصول المتوقع`
                    : `${selectedTrip.routeCode} Scheduled Stops & Live ETA`}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setSubView('stops')}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                {isAr ? 'عرض التفاصيل الكاملة' : 'Full stops view'}
              </button>
            </div>
            <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
              {selectedTrip.stops.map((stop) => {
                const eta = stopEtas.find((e) => e.stopId === stop.id);
                const projected =
                  eta?.status === 'passed'
                    ? stop.scheduledTime
                    : formatProjectedArrivalClock(anchorClock, eta?.etaMinutes ?? 0);
                return (
                  <button
                    key={stop.id}
                    type="button"
                    onClick={() => setSelectedStopId(stop.id)}
                    className={cn(
                      'px-4 py-3 text-start transition-colors hover:bg-muted/35 cursor-pointer',
                      selectedStopId === stop.id && 'bg-accent/50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono text-[11px] font-semibold text-muted-foreground">
                        #{stop.sequence} · {stop.scheduledTime}
                      </span>
                      <StatusText
                        tone={eta?.status === 'passed' ? 'success' : eta?.status === 'next' ? 'primary' : 'neutral'}
                        label={
                          eta?.status === 'passed'
                            ? isAr ? 'تمت' : 'Passed'
                            : eta?.status === 'next'
                              ? `${eta.etaMinutes} ${isAr ? 'د' : 'min'}`
                              : isAr ? 'قادمة' : 'Upcoming'
                        }
                      />
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-foreground">
                      {isAr ? stop.nameAr : stop.nameEn}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums" dir="ltr">
                      {eta?.status === 'passed'
                        ? isAr ? 'تم الوصول' : 'Arrived'
                        : `ETA ${projected} · ${eta?.distanceKm ?? 0} km`}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : subView === 'stops' ? (
        <section className="rounded-lg border border-border bg-card shadow-[var(--shadow-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <div>
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                {isAr
                  ? `قائمة المحطات المجدولة وأوقات الوصول المتوقعة — ${selectedTrip.routeCode}`
                  : `Scheduled Stops & Estimated Arrival Times — ${selectedTrip.routeCode}`}
              </h4>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isAr
                  ? 'مقارنة الوقت المجدول بالوصول الفعلي أو المتوقع حسب سرعة الحافلة الحالية.'
                  : 'Compares scheduled timetable stops against live projected clock ETAs based on current bus speed.'}
              </p>
            </div>
            <span dir="ltr" className="font-mono text-xs text-muted-foreground tabular-nums">
              {selectedTrip.speedKph} km/h · {selectedTrip.stops.length} stops
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                  <th className="px-5 py-2.5 text-start font-medium">{isAr ? 'المحطة' : 'Stop'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوقت المجدول' : 'Scheduled'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوصول المتوقع' : 'Projected ETA'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الفارق' : 'Variance'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المسافة' : 'Distance'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الطلاب' : 'Students'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الخريطة' : 'Map'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {selectedTrip.stops.map((stop) => {
                  const eta = stopEtas.find((e) => e.stopId === stop.id);
                  const stopStudents = selectedTrip.boarding.filter((b) => b.stopSeq === stop.sequence);
                  const projected =
                    eta?.status === 'passed'
                      ? stop.scheduledTime
                      : formatProjectedArrivalClock(anchorClock, eta?.etaMinutes ?? 0);
                  const variance =
                    eta?.status === 'passed'
                      ? 0
                      : computeScheduleVarianceMinutes(stop.scheduledTime, projected);

                  return (
                    <tr key={stop.id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-start gap-2.5">
                          <MapPin
                            className={cn(
                              'mt-0.5 h-3.5 w-3.5 shrink-0',
                              eta?.status === 'passed'
                                ? 'text-success'
                                : eta?.status === 'next'
                                  ? 'text-primary'
                                  : 'text-muted-foreground'
                            )}
                          />
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {stop.sequence}. {isAr ? stop.nameAr : stop.nameEn}
                            </p>
                            <p dir="ltr" className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-foreground">
                        <span dir="ltr">{stop.scheduledTime}</span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-foreground">
                        {eta?.status === 'passed' ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <span dir="ltr">
                            {projected}{' '}
                            <span className="text-muted-foreground">
                              ({eta?.etaMinutes ?? 0} {isAr ? 'د' : 'm'})
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {eta?.status === 'passed' ? (
                          <StatusText tone="success" label={isAr ? 'تم المرور' : 'Completed'} />
                        ) : variance > 2 ? (
                          <StatusText tone="warning" label={isAr ? `تأخر +${variance} د` : `+${variance} min late`} />
                        ) : variance < -2 ? (
                          <StatusText tone="primary" label={isAr ? `مبكر ${Math.abs(variance)} د` : `${Math.abs(variance)} min early`} />
                        ) : (
                          <StatusText tone="success" label={isAr ? 'في الموعد' : 'On time'} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums text-muted-foreground">
                        {eta?.status === 'passed' ? '0.00 km' : <span dir="ltr">{eta?.distanceKm ?? 0} km</span>}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums text-foreground">
                        {stopStudents.length}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText
                          tone={eta?.status === 'passed' ? 'success' : eta?.status === 'next' ? 'primary' : 'neutral'}
                          label={
                            eta?.status === 'passed'
                              ? isAr ? 'تمت' : 'Passed'
                              : eta?.status === 'next'
                                ? isAr ? 'التالية' : 'Next Stop'
                                : isAr ? 'قادمة' : 'Upcoming'
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedStopId(stop.id);
                            setSubView('live');
                          }}
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                          <span>{isAr ? 'عرض' : 'Locate'}</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : subView === 'boarding' ? (
        <section className="rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-surface)]">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                {isAr ? `كشف صعود ونزول الطلاب — ${selectedTrip.routeCode}` : `Student Boarding Roster — ${selectedTrip.routeCode}`}
              </h4>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isAr
                  ? 'تغيير حالة الطالب يُرسل إشعار واتساب تلقائياً لولي الأمر ويسجل الحدث في موجز السائق.'
                  : 'Boarding updates notify guardians via the sandbox WhatsApp adapter and log to the driver status feed.'}
              </p>
            </div>
            {(() => {
              const targetSeq =
                boardingStopFilter !== 'all'
                  ? boardingStopFilter
                  : nextStop?.sequence ?? selectedTrip.stops[0]?.sequence ?? 1;
              return onBulkStopBoarding ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onBulkStopBoarding(selectedTrip.id, targetSeq, 'boarded')}
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-success" />
                    <span>
                      {isAr ? `صعود محطة #${targetSeq}` : `Board Stop #${targetSeq}`}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onBulkStopBoarding(selectedTrip.id, targetSeq, 'dropped')}
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-primary" />
                    <span>
                      {isAr ? `نزول محطة #${targetSeq}` : `Drop Stop #${targetSeq}`}
                    </span>
                  </Button>
                </div>
              ) : null;
            })()}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 pb-2">
            <button
              type="button"
              onClick={() => setBoardingStopFilter('all')}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                boardingStopFilter === 'all'
                  ? 'border-primary bg-accent text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? `جميع المحطات (${selectedTrip.boarding.length})` : `All Stops (${selectedTrip.boarding.length})`}
            </button>
            {selectedTrip.stops.map((stop) => {
              const stopCount = selectedTrip.boarding.filter((b) => b.stopSeq === stop.sequence).length;
              if (stopCount === 0) return null;
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => setBoardingStopFilter(stop.sequence)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                    boardingStopFilter === stop.sequence
                      ? 'border-primary bg-accent text-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span dir="ltr" className="font-mono">#{stop.sequence}</span>{' '}
                  <span>{isAr ? stop.nameAr : stop.nameEn}</span>{' '}
                  <span className="font-mono text-muted-foreground">({stopCount})</span>
                </button>
              );
            })}
          </div>

          <div className="mt-1 divide-y divide-border">
            {selectedTrip.boarding
              .filter((s) => boardingStopFilter === 'all' || s.stopSeq === boardingStopFilter)
              .map((student) => (
              <div key={student.studentId} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {isAr ? student.studentNameAr : student.studentNameEn}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                    <span>{isAr ? `المحطة ${student.stopSeq}` : `Stop #${student.stopSeq}`}</span>
                    {student.updatedAt ? (
                      <span dir="ltr" className="font-mono">
                        · {student.updatedAt.slice(11, 16)}
                      </span>
                    ) : null}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusText
                    tone={
                      student.status === 'boarded' || student.status === 'dropped'
                        ? 'success'
                        : student.status === 'absent_no_show'
                          ? 'danger'
                          : 'neutral'
                    }
                    label={isAr ? BOARDING_LABEL[student.status].ar : BOARDING_LABEL[student.status].en}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(['boarded', 'dropped', 'absent_no_show'] as BoardingStatus[]).map((action) => (
                      <Button
                        key={action}
                        type="button"
                        size="sm"
                        variant={student.status === action ? 'default' : 'outline'}
                        onClick={() => onUpdateBoarding(selectedTrip.id, student.studentId, action)}
                      >
                        <span>{isAr ? BOARDING_LABEL[action].ar : BOARDING_LABEL[action].en}</span>
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <TransportHistoryExport
          language={language}
          trips={trips}
          pings={tripPings}
          events={driverEvents}
        />
      )}

      {/* Delay Alert Broadcast Dialog */}
      {onSendDelayAlert ? (
        <Dialog open={delayDialogOpen} onOpenChange={setDelayDialogOpen}>
          <DialogContent
            className="max-w-md"
            title={
              isAr
                ? `بث تنبيه تأخير — ${selectedTrip.routeCode}`
                : `Broadcast Route Delay — ${selectedTrip.routeCode}`
            }
            description={
              isAr
                ? `سيصل التنبيه لـ ${selectedTrip.boarding.length} ولي أمر عبر بوابة واتساب وسجل الرحلات.`
                : `Notifies ${selectedTrip.boarding.length} guardian(s) on this route via WhatsApp sandbox and webhook feed.`
            }
          >
            <div className="space-y-4">
              <div>
                <Label htmlFor="delay-mins">{isAr ? 'مدة التأخير المتوقعة' : 'Estimated Delay'}</Label>
                <NativeSelect
                  id="delay-mins"
                  value={String(delayMinutes)}
                  onChange={(e) => setDelayMinutes(Number(e.target.value))}
                  className="mt-1"
                >
                  <option value="10">{isAr ? '10 دقائق' : '10 minutes'}</option>
                  <option value="15">{isAr ? '15 دقيقة' : '15 minutes'}</option>
                  <option value="20">{isAr ? '20 دقيقة' : '20 minutes'}</option>
                  <option value="30">{isAr ? '30 دقيقة' : '30 minutes'}</option>
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="delay-reason">{isAr ? 'سبب التأخير' : 'Delay Reason'}</Label>
                <Input
                  id="delay-reason"
                  value={delayReason}
                  onChange={(e) => setDelayReason(e.target.value)}
                  placeholder={
                    isAr ? 'مثال: ازدحام مروري على طريق الملك فهد' : 'e.g. Heavy traffic near King Fahad Rd junction'
                  }
                  className="mt-1"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDelayDialogOpen(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  onClick={() => {
                    onSendDelayAlert(selectedTrip.id, delayMinutes, delayReason);
                    setDelayDialogOpen(false);
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إرسال التنبيه الآن' : 'Dispatch Alert'}</span>
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
