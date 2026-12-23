'use client';

import * as React from 'react';
import { Download, FileSpreadsheet, FileText, MapPin, Search } from 'lucide-react';
import {
  buildGpsPingsCsv,
  buildTripLogsCsv,
  type DriverStatusEvent,
  type ExpansionTrip,
  type TripPingRecord,
} from '@manara/domain';
import { Button, Input, NativeSelect, StatusText } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { downloadUtf8Csv, exportTransportReportPdf } from './transport-report-pdf';

interface TransportHistoryExportProps {
  language: 'ar' | 'en';
  trips: ExpansionTrip[];
  pings: TripPingRecord[];
  events: DriverStatusEvent[];
}

const EVENT_LABELS: Record<DriverStatusEvent['eventType'], { ar: string; en: string; tone: 'success' | 'primary' | 'danger' | 'warning' | 'neutral' }> = {
  trip_started: { ar: 'بدء رحلة', en: 'Trip Started', tone: 'primary' },
  trip_completed: { ar: 'اكتمال رحلة', en: 'Trip Completed', tone: 'success' },
  trip_cancelled: { ar: 'إلغاء رحلة', en: 'Trip Cancelled', tone: 'danger' },
  stop_arrived: { ar: 'وصول محطة', en: 'Stop Arrival', tone: 'primary' },
  gps_ping: { ar: 'إشارة GPS', en: 'GPS Ping', tone: 'neutral' },
  student_boarded: { ar: 'صعود طالب', en: 'Boarded', tone: 'success' },
  student_dropped: { ar: 'نزول طالب', en: 'Dropped', tone: 'success' },
  student_no_show: { ar: 'غياب طالب', en: 'No-show', tone: 'warning' },
  delay_alert: { ar: 'تنبيه تأخير', en: 'Delay Alert', tone: 'warning' },
};

export function TransportHistoryExport({
  language,
  trips,
  pings,
  events,
}: TransportHistoryExportProps) {
  const isAr = language === 'ar';
  const [dataset, setDataset] = React.useState<'logs' | 'pings'>('logs');
  const [routeFilter, setRouteFilter] = React.useState<string>('all');
  const [query, setQuery] = React.useState<string>('');

  const tripMap = React.useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips]);

  const filteredEvents = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...events]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((ev) => {
        if (routeFilter !== 'all' && ev.tripId !== routeFilter) return false;
        if (!q) return true;
        return (
          ev.routeCode.toLowerCase().includes(q) ||
          ev.driverNameEn.toLowerCase().includes(q) ||
          ev.driverNameAr.includes(q) ||
          ev.messageEn.toLowerCase().includes(q) ||
          ev.messageAr.includes(q) ||
          ev.eventType.toLowerCase().includes(q)
        );
      });
  }, [events, routeFilter, query]);

  const filteredPings = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...pings]
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .filter((p) => {
        if (routeFilter !== 'all' && p.tripId !== routeFilter) return false;
        if (!q) return true;
        const trip = tripMap.get(p.tripId);
        return (
          p.routeCode.toLowerCase().includes(q) ||
          (trip?.vehiclePlate.toLowerCase().includes(q) ?? false) ||
          (trip?.driverNameEn.toLowerCase().includes(q) ?? false) ||
          (trip?.driverNameAr.includes(q) ?? false)
        );
      });
  }, [pings, routeFilter, query, tripMap]);

  const routeFilterLabel = React.useMemo(() => {
    if (routeFilter === 'all') return isAr ? 'جميع المسارات' : 'All Routes';
    const t = tripMap.get(routeFilter);
    return t ? `${t.routeCode} (${isAr ? t.routeNameAr : t.routeNameEn})` : routeFilter;
  }, [routeFilter, tripMap, isAr]);

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (dataset === 'logs') {
      const csv = buildTripLogsCsv(trips, filteredEvents, language);
      downloadUtf8Csv(`driver-trip-logs-${dateStamp}.csv`, csv);
      toast.success(
        isAr
          ? `تم تصدير ${filteredEvents.length} سجل رحلة بصيغة CSV.`
          : `Exported ${filteredEvents.length} driver trip logs to CSV.`
      );
      return;
    }
    const csv = buildGpsPingsCsv(filteredPings, trips, language);
    downloadUtf8Csv(`bus-gps-pings-${dateStamp}.csv`, csv);
    toast.success(
      isAr
        ? `تم تصدير ${filteredPings.length} إشارة GPS بصيغة CSV.`
        : `Exported ${filteredPings.length} GPS pings to CSV.`
    );
  };

  const handleExportPdf = () => {
    const filename = exportTransportReportPdf({
      language,
      dataset,
      routeFilterLabel,
      trips: routeFilter === 'all' ? trips : trips.filter((t) => t.id === routeFilter),
      events: filteredEvents,
      pings: filteredPings,
    });
    toast.success(
      isAr ? `تم تنزيل التقرير: ${filename}` : `Downloaded PDF report: ${filename}`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-[var(--shadow-surface)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label={isAr ? 'نوع السجل' : 'Archive dataset'}>
            <button
              type="button"
              onClick={() => setDataset('logs')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                dataset === 'logs' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? `سجل الرحلات (${filteredEvents.length})` : `Trip Logs (${filteredEvents.length})`}
            </button>
            <button
              type="button"
              onClick={() => setDataset('pings')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                dataset === 'pings' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {isAr ? `إشارات GPS (${filteredPings.length})` : `GPS Pings (${filteredPings.length})`}
            </button>
          </div>

          <div className="w-48">
            <NativeSelect
              aria-label={isAr ? 'تصفية المسار' : 'Filter route'}
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
            >
              <option value="all">{isAr ? 'جميع المسارات' : 'All Routes'}</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.routeCode} · {isAr ? t.routeNameAr : t.routeNameEn}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? 'بحث بالسائق أو الحدث...' : 'Search driver, plate, event...'}
              className="ps-8 h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleExportCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
          </Button>
          <Button type="button" size="sm" onClick={handleExportPdf}>
            <FileText className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير PDF' : 'Export PDF'}</span>
          </Button>
        </div>
      </div>

      {/* Preview Table */}
      <div className="overflow-x-auto rounded-lg border border-border bg-card shadow-[var(--shadow-surface)]">
        {dataset === 'logs' ? (
          <table className="w-full min-w-[780px] text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوقت (UTC)' : 'Timestamp (UTC)'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المسار' : 'Route'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'السائق' : 'Driver'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'نوع الحدث' : 'Event'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التفاصيل' : 'Details'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'السرعة' : 'Speed'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {isAr ? 'لا توجد سجلات مطابقة للتصفية.' : 'No trip logs match the active filter.'}
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => {
                  const meta = EVENT_LABELS[ev.eventType];
                  return (
                    <tr key={ev.id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-4 py-2.5 font-mono tabular-nums text-muted-foreground">
                        <span dir="ltr">{ev.createdAt.replace('T', ' ').slice(0, 19)}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono font-medium text-foreground">
                        <span dir="ltr">{ev.routeCode}</span>
                      </td>
                      <td className="px-4 py-2.5 text-foreground">
                        {isAr ? ev.driverNameAr : ev.driverNameEn}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusText tone={meta.tone} label={isAr ? meta.ar : meta.en} />
                      </td>
                      <td className="px-4 py-2.5 text-foreground">
                        {isAr ? ev.messageAr : ev.messageEn}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums text-muted-foreground">
                        {ev.speedKph !== undefined ? (
                          <span dir="ltr">{ev.speedKph} km/h</span>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[760px] text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوقت (UTC)' : 'Recorded At (UTC)'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المسار والمركبة' : 'Route & Plate'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الإحداثيات' : 'Coordinates'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'السرعة' : 'Speed'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الاتجاه' : 'Heading'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المحطة' : 'Stop'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredPings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {isAr ? 'لا توجد إشارات GPS مطابقة للتصفية.' : 'No GPS pings match the active filter.'}
                  </td>
                </tr>
              ) : (
                filteredPings.map((p) => {
                  const trip = tripMap.get(p.tripId);
                  return (
                    <tr key={p.id} className="hover:bg-muted/25 transition-colors">
                      <td className="px-4 py-2.5 font-mono tabular-nums text-muted-foreground">
                        <span dir="ltr">{p.recordedAt.replace('T', ' ').slice(0, 19)}</span>
                      </td>
                      <td className="px-4 py-2.5 text-foreground">
                        <span dir="ltr" className="font-mono font-medium">{p.routeCode}</span>
                        {trip ? (
                          <span dir="ltr" className="ms-2 font-mono text-muted-foreground">
                            {trip.vehiclePlate}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-foreground">
                        <span dir="ltr" className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-primary" />
                          {p.lat.toFixed(6)}, {p.lng.toFixed(6)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums text-foreground">
                        <span dir="ltr">{p.speedKph} km/h</span>
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums text-muted-foreground">
                        <span dir="ltr">{p.heading}°</span>
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums text-muted-foreground">
                        {p.stopSeq !== null && p.stopSeq !== undefined ? `#${p.stopSeq}` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Download className="h-3 w-3" />
        {isAr
          ? 'يتم ترميز ملفات CSV بترميز UTF-8 مع حماية من حقن الصيغ، وتوليد تقارير PDF محلياً وفق التصفية الحالية.'
          : 'CSV exports use UTF-8 BOM with formula-injection protection; PDF reports render directly from the active filter.'}
      </p>
    </div>
  );
}
