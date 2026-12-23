import { jsPDF } from 'jspdf';
import type { DriverStatusEvent, ExpansionTrip, TripPingRecord } from '@manara/domain';

export function downloadUtf8Csv(filename: string, csvBody: string): void {
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface PdfExportPayload {
  language: 'ar' | 'en';
  dataset: 'logs' | 'pings';
  routeFilterLabel: string;
  trips: readonly ExpansionTrip[];
  events: readonly DriverStatusEvent[];
  pings: readonly TripPingRecord[];
}

function renderArabicCanvasPages(payload: PdfExportPayload): string[] {
  const width = 1240;
  const height = 1754;
  const margin = 72;
  const rowHeight = 46;
  const tripMap = new Map(payload.trips.map((t) => [t.id, t]));

  const rows: string[][] =
    payload.dataset === 'logs'
      ? [...payload.events]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((ev) => [
            ev.createdAt.replace('T', ' ').slice(0, 19),
            ev.routeCode,
            ev.driverNameAr,
            ev.eventType,
            ev.messageAr,
            ev.speedKph !== undefined ? `${ev.speedKph} km/h` : '—',
          ])
      : [...payload.pings]
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
          .map((p) => {
            const trip = tripMap.get(p.tripId);
            return [
              p.recordedAt.replace('T', ' ').slice(0, 19),
              p.routeCode,
              trip?.vehiclePlate ?? '—',
              `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`,
              `${p.speedKph} km/h`,
              `${p.heading}°`,
            ];
          });

  const headers =
    payload.dataset === 'logs'
      ? ['الوقت', 'المسار', 'السائق', 'الحدث', 'التفاصيل', 'السرعة']
      : ['الوقت', 'المسار', 'المركبة', 'الإحداثيات', 'السرعة', 'الاتجاه'];
  const colWidths =
    payload.dataset === 'logs'
      ? [200, 95, 190, 150, 351, 110]
      : [215, 100, 175, 326, 145, 135];

  const rowsPerPage = 27;
  const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
  const pages: string[] = [];

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Header bar
    ctx.fillStyle = '#0a4da2';
    ctx.fillRect(0, 0, width, 148);
    ctx.fillStyle = '#ffffff';
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = 'bold 34px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillText(
      payload.dataset === 'logs'
        ? 'تقرير سجل رحلات الحافلات والسائقين'
        : 'تقرير إشارات تحديد المواقع (GPS)',
      width - margin,
      68
    );
    ctx.font = '20px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillStyle = '#dceafe';
    ctx.fillText(
      `منارة ERP · النطاق: ${payload.routeFilterLabel} · السجلات: ${rows.length}`,
      width - margin,
      110
    );

    // Summary line
    let y = 205;
    ctx.fillStyle = '#0f172a';
    ctx.font = '18px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillText(
      `تاريخ الإصدار: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`,
      width - margin,
      y
    );
    y += 38;

    // Table header
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(margin, y, width - margin * 2, rowHeight);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(margin, y, width - margin * 2, rowHeight);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 17px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    let xRight = width - margin;
    for (let i = 0; i < headers.length; i++) {
      ctx.textAlign = 'right';
      ctx.fillText(headers[i], xRight - 10, y + 30);
      xRight -= colWidths[i];
    }
    y += rowHeight;

    const slice = rows.slice(pIdx * rowsPerPage, (pIdx + 1) * rowsPerPage);
    if (slice.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.font = '20px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
      ctx.fillText('لا توجد بيانات مطابقة للتصفية الحالية', width / 2, y + 54);
    } else {
      slice.forEach((row, rIdx) => {
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(margin, y, width - margin * 2, rowHeight);
        }
        ctx.strokeStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(margin, y + rowHeight);
        ctx.lineTo(width - margin, y + rowHeight);
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
        let cellRight = width - margin;
        row.forEach((cell, cIdx) => {
          const maxChars = Math.max(8, Math.floor(colWidths[cIdx] / 9.5));
          const text = cell.length > maxChars ? `${cell.slice(0, maxChars - 1)}…` : cell;
          ctx.textAlign = 'right';
          ctx.fillText(text, cellRight - 10, y + 29);
          cellRight -= colWidths[cIdx];
        });
        y += rowHeight;
      });
    }

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`صفحة ${pIdx + 1} من ${totalPages} — نظام منارة لإدارة النقل المدرسي`, width / 2, height - 42);

    pages.push(canvas.toDataURL('image/jpeg', 0.88));
  }
  return pages;
}

export function exportTransportReportPdf(payload: PdfExportPayload): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename =
    payload.dataset === 'logs'
      ? `driver-trip-logs-${dateStamp}.pdf`
      : `bus-gps-pings-${dateStamp}.pdf`;

  if (payload.language === 'ar' && typeof document !== 'undefined') {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const images = renderArabicCanvasPages(payload);
    images.forEach((imgData, idx) => {
      if (idx > 0) doc.addPage();
      doc.addImage(imgData, 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
    });
    doc.save(filename);
    return filename;
  }

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const tripMap = new Map(payload.trips.map((t) => [t.id, t]));

  const activeCount = payload.trips.filter((t) => t.status === 'active').length;
  const completedCount = payload.trips.filter((t) => t.status === 'completed').length;

  const drawHeader = (pageNo: number) => {
    doc.setFillColor(10, 77, 162);
    doc.rect(0, 0, pageW, 64, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(
      payload.dataset === 'logs'
        ? 'Manara ERP — Driver Trip Status Logs'
        : 'Manara ERP — Bus GPS Telemetry Pings',
      margin,
      28
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(220, 234, 254);
    doc.text(
      `Scope: ${payload.routeFilterLabel}   |   Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC   |   Active Trips: ${activeCount}   |   Completed: ${completedCount}   |   Page ${pageNo}`,
      margin,
      46
    );
  };

  const cols =
    payload.dataset === 'logs'
      ? [
          { label: 'Timestamp (UTC)', w: 122 },
          { label: 'Route', w: 54 },
          { label: 'Plate', w: 80 },
          { label: 'Driver', w: 120 },
          { label: 'Event Type', w: 94 },
          { label: 'Details', w: 230 },
          { label: 'Speed', w: 70 },
        ]
      : [
          { label: 'Recorded At (UTC)', w: 132 },
          { label: 'Route', w: 58 },
          { label: 'Plate', w: 88 },
          { label: 'Driver', w: 132 },
          { label: 'Latitude', w: 88 },
          { label: 'Longitude', w: 88 },
          { label: 'Speed', w: 66 },
          { label: 'Heading', w: 64 },
          { label: 'Stop', w: 54 },
        ];

  const rows: string[][] =
    payload.dataset === 'logs'
      ? [...payload.events]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((ev) => {
            const t = tripMap.get(ev.tripId);
            return [
              ev.createdAt.replace('T', ' ').slice(0, 19),
              ev.routeCode,
              t?.vehiclePlate ?? '-',
              ev.driverNameEn,
              ev.eventType,
              ev.messageEn,
              ev.speedKph !== undefined ? `${ev.speedKph} km/h` : '-',
            ];
          })
      : [...payload.pings]
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
          .map((p) => {
            const t = tripMap.get(p.tripId);
            return [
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

  let pageNo = 1;
  drawHeader(pageNo);

  const drawTableHeader = (yPos: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, yPos, pageW - margin * 2, 22, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, yPos, pageW - margin * 2, 22, 'S');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    let x = margin + 6;
    cols.forEach((col) => {
      doc.text(col.label, x, yPos + 14);
      x += col.w;
    });
  };

  let y = 86;
  drawTableHeader(y);
  y += 22;

  if (rows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('No records match the current filter.', margin + 8, y + 24);
  } else {
    rows.forEach((row, idx) => {
      if (y > pageH - 46) {
        doc.addPage();
        pageNo += 1;
        drawHeader(pageNo);
        y = 86;
        drawTableHeader(y);
        y += 22;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, pageW - margin * 2, 19, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 19, pageW - margin, y + 19);
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      let x = margin + 6;
      row.forEach((cell, cIdx) => {
        const maxLen = Math.max(8, Math.floor(cols[cIdx].w / 4.8));
        const clipped = cell.length > maxLen ? `${cell.slice(0, maxLen - 1)}...` : cell;
        doc.text(clipped, x, y + 12.5);
        x += cols[cIdx].w;
      });
      y += 19;
    });
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Confidential — Manara School ERP Transport Operations', margin, pageH - 18);
  doc.text(`${rows.length} record(s)`, pageW - margin, pageH - 18, { align: 'right' });

  doc.save(filename);
  return filename;
}
