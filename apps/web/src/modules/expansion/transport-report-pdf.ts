import type { DriverStatusEvent, ExpansionTrip, TripPingRecord } from '@manara/domain';
import { downloadUtf8Csv, exportStructuredTablePdf } from './tabular-report-export';

export { downloadUtf8Csv };

interface PdfExportPayload {
  language: 'ar' | 'en';
  dataset: 'logs' | 'pings';
  routeFilterLabel: string;
  trips: readonly ExpansionTrip[];
  events: readonly DriverStatusEvent[];
  pings: readonly TripPingRecord[];
}

export function exportTransportReportPdf(payload: PdfExportPayload): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename =
    payload.dataset === 'logs'
      ? `driver-trip-logs-${dateStamp}.pdf`
      : `bus-gps-pings-${dateStamp}.pdf`;

  const tripMap = new Map(payload.trips.map((t) => [t.id, t]));
  const activeCount = payload.trips.filter((t) => t.status === 'active').length;
  const completedCount = payload.trips.filter((t) => t.status === 'completed').length;

  const isAr = payload.language === 'ar';

  if (payload.dataset === 'logs') {
    const rows = [...payload.events]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((ev) => {
        const t = tripMap.get(ev.tripId);
        return isAr
          ? [
              ev.createdAt.replace('T', ' ').slice(0, 19),
              ev.routeCode,
              ev.driverNameAr,
              ev.eventType,
              ev.messageAr,
              ev.speedKph !== undefined ? `${ev.speedKph} km/h` : '—',
            ]
          : [
              ev.createdAt.replace('T', ' ').slice(0, 19),
              ev.routeCode,
              t?.vehiclePlate ?? '-',
              ev.driverNameEn,
              ev.eventType,
              ev.messageEn,
              ev.speedKph !== undefined ? `${ev.speedKph} km/h` : '-',
            ];
      });

    return exportStructuredTablePdf({
      filename,
      language: payload.language,
      orientation: isAr ? 'portrait' : 'landscape',
      titleAr: 'تقرير سجل رحلات الحافلات والسائقين',
      titleEn: 'Manara ERP — Driver Trip Status Logs',
      subtitleAr: `النطاق: ${payload.routeFilterLabel} · نشط: ${activeCount} · مكتمل: ${completedCount}`,
      subtitleEn: `Scope: ${payload.routeFilterLabel} | Active: ${activeCount} | Completed: ${completedCount}`,
      footerAr: 'نظام منارة لإدارة النقل المدرسي',
      footerEn: 'Confidential — Manara School ERP Transport Operations',
      kpis: [
        { labelAr: 'إجمالي الأحداث', labelEn: 'Total Events', value: String(rows.length) },
        { labelAr: 'الرحلات النشطة', labelEn: 'Active Trips', value: String(activeCount) },
        { labelAr: 'الرحلات المكتملة', labelEn: 'Completed Trips', value: String(completedCount) },
      ],
      columns: isAr
        ? [
            { labelAr: 'الوقت', labelEn: 'Time', widthWeight: 19 },
            { labelAr: 'المسار', labelEn: 'Route', widthWeight: 9 },
            { labelAr: 'السائق', labelEn: 'Driver', widthWeight: 18 },
            { labelAr: 'الحدث', labelEn: 'Event', widthWeight: 14 },
            { labelAr: 'التفاصيل', labelEn: 'Details', widthWeight: 30 },
            { labelAr: 'السرعة', labelEn: 'Speed', widthWeight: 10, align: 'end' },
          ]
        : [
            { labelAr: 'الوقت', labelEn: 'Timestamp (UTC)', widthWeight: 16 },
            { labelAr: 'المسار', labelEn: 'Route', widthWeight: 7 },
            { labelAr: 'المركبة', labelEn: 'Plate', widthWeight: 10 },
            { labelAr: 'السائق', labelEn: 'Driver', widthWeight: 16 },
            { labelAr: 'الحدث', labelEn: 'Event Type', widthWeight: 12 },
            { labelAr: 'التفاصيل', labelEn: 'Details', widthWeight: 30 },
            { labelAr: 'السرعة', labelEn: 'Speed', widthWeight: 9, align: 'end' },
          ],
      rows,
    });
  }

  const rows = [...payload.pings]
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .map((p) => {
      const t = tripMap.get(p.tripId);
      return isAr
        ? [
            p.recordedAt.replace('T', ' ').slice(0, 19),
            p.routeCode,
            t?.vehiclePlate ?? '—',
            `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`,
            `${p.speedKph} km/h`,
            `${p.heading}°`,
          ]
        : [
            p.recordedAt.replace('T', ' ').slice(0, 19),
            p.routeCode,
            t?.vehiclePlate ?? '-',
            t?.driverNameEn ?? '-',
            p.lat.toFixed(6),
            p.lng.toFixed(6),
            `${p.speedKph} km/h`,
            `${p.heading} deg`,
            p.stopSeq !== null && p.stopSeq !== undefined ? `#${p.stopSeq}` : '-',
          ];
    });

  return exportStructuredTablePdf({
    filename,
    language: payload.language,
    orientation: isAr ? 'portrait' : 'landscape',
    titleAr: 'تقرير إشارات تحديد المواقع (GPS)',
    titleEn: 'Manara ERP — Bus GPS Telemetry Pings',
    subtitleAr: `النطاق: ${payload.routeFilterLabel} · نشط: ${activeCount} · مكتمل: ${completedCount}`,
    subtitleEn: `Scope: ${payload.routeFilterLabel} | Active: ${activeCount} | Completed: ${completedCount}`,
    footerAr: 'نظام منارة لإدارة النقل المدرسي',
    footerEn: 'Confidential — Manara School ERP Transport Operations',
    kpis: [
      { labelAr: 'عدد الإشارات', labelEn: 'GPS Pings', value: String(rows.length) },
      { labelAr: 'الرحلات النشطة', labelEn: 'Active Trips', value: String(activeCount) },
      { labelAr: 'المركبات المشمولة', labelEn: 'Vehicles', value: String(payload.trips.length) },
    ],
    columns: isAr
      ? [
          { labelAr: 'الوقت', labelEn: 'Time', widthWeight: 20 },
          { labelAr: 'المسار', labelEn: 'Route', widthWeight: 10 },
          { labelAr: 'المركبة', labelEn: 'Plate', widthWeight: 16 },
          { labelAr: 'الإحداثيات', labelEn: 'Coordinates', widthWeight: 30 },
          { labelAr: 'السرعة', labelEn: 'Speed', widthWeight: 12, align: 'end' },
          { labelAr: 'الاتجاه', labelEn: 'Heading', widthWeight: 12, align: 'end' },
        ]
      : [
          { labelAr: 'الوقت', labelEn: 'Recorded At (UTC)', widthWeight: 17 },
          { labelAr: 'المسار', labelEn: 'Route', widthWeight: 7 },
          { labelAr: 'المركبة', labelEn: 'Plate', widthWeight: 11 },
          { labelAr: 'السائق', labelEn: 'Driver', widthWeight: 17 },
          { labelAr: 'عرض', labelEn: 'Latitude', widthWeight: 11 },
          { labelAr: 'طول', labelEn: 'Longitude', widthWeight: 11 },
          { labelAr: 'السرعة', labelEn: 'Speed', widthWeight: 9, align: 'end' },
          { labelAr: 'الاتجاه', labelEn: 'Heading', widthWeight: 9, align: 'end' },
          { labelAr: 'المحطة', labelEn: 'Stop', widthWeight: 8, align: 'end' },
        ],
    rows,
  });
}
