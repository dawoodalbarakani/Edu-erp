import { jsPDF } from 'jspdf';

export function downloadUtf8Csv(filename: string, csvBody: string): void {
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface PdfTableColumn {
  labelAr: string;
  labelEn: string;
  widthWeight: number;
  align?: 'start' | 'end';
}

export interface PdfKpiItem {
  labelAr: string;
  labelEn: string;
  value: string;
}

export interface StructuredPdfConfig {
  filename: string;
  language: 'ar' | 'en';
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  footerAr?: string;
  footerEn?: string;
  emptyAr?: string;
  emptyEn?: string;
  orientation?: 'portrait' | 'landscape';
  columns: PdfTableColumn[];
  rows: string[][];
  kpis?: PdfKpiItem[];
}

function renderArabicCanvasPages(config: StructuredPdfConfig): string[] {
  const isLandscape = config.orientation === 'landscape';
  const width = isLandscape ? 1754 : 1240;
  const height = isLandscape ? 1240 : 1754;
  const margin = 64;
  const innerWidth = width - margin * 2;
  const rowHeight = 44;

  const totalWeight = Math.max(1, config.columns.reduce((sum, c) => sum + c.widthWeight, 0));
  const colWidths = config.columns.map((c) => Math.floor((c.widthWeight / totalWeight) * innerWidth));

  const kpiBlockHeight = config.kpis && config.kpis.length > 0 ? 110 : 0;
  const tableStartPage1 = 196 + kpiBlockHeight + 48;
  const tableStartOther = 176;
  const bottomReserve = 82;

  const rowsPerPage1 = Math.max(6, Math.floor((height - tableStartPage1 - bottomReserve) / rowHeight));
  const rowsPerOther = Math.max(8, Math.floor((height - tableStartOther - bottomReserve) / rowHeight));

  const rowSlices: string[][][] = [];
  if (config.rows.length === 0) {
    rowSlices.push([]);
  } else {
    rowSlices.push(config.rows.slice(0, rowsPerPage1));
    let cursor = rowsPerPage1;
    while (cursor < config.rows.length) {
      rowSlices.push(config.rows.slice(cursor, cursor + rowsPerOther));
      cursor += rowsPerOther;
    }
  }

  const totalPages = rowSlices.length;
  const issuedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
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
    ctx.fillRect(0, 0, width, 138);
    ctx.fillStyle = '#ffffff';
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = 'bold 32px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillText(config.titleAr, width - margin, 62);
    ctx.font = '19px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillStyle = '#dceafe';
    ctx.fillText(config.subtitleAr, width - margin, 104);

    let y = 178;
    ctx.fillStyle = '#475569';
    ctx.font = '16px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.fillText(`تاريخ الإصدار: ${issuedAt} UTC · إجمالي السجلات: ${config.rows.length}`, width - margin, y);
    y += 22;

    if (pIdx === 0 && config.kpis && config.kpis.length > 0) {
      const gap = 16;
      const count = config.kpis.length;
      const cardW = (innerWidth - gap * (count - 1)) / count;
      const cardY = y + 8;
      const cardH = 82;

      config.kpis.forEach((kpi, idx) => {
        const cardX = width - margin - (idx + 1) * cardW - idx * gap;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cardX, cardY, cardW, cardH);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cardX, cardY, cardW, cardH);

        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'right';
        ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
        ctx.fillText(kpi.labelAr, cardX + cardW - 16, cardY + 28);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px "IBM Plex Mono", "IBM Plex Sans Arabic", sans-serif';
        ctx.fillText(kpi.value, cardX + cardW - 16, cardY + 64);
      });
      y = cardY + cardH + 26;
    } else {
      y += 16;
    }

    // Table header
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(margin, y, innerWidth, rowHeight);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(margin, y, innerWidth, rowHeight);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    let xRight = width - margin;
    config.columns.forEach((col, i) => {
      const alignEnd = col.align === 'end';
      ctx.textAlign = alignEnd ? 'left' : 'right';
      const drawX = alignEnd ? xRight - colWidths[i] + 10 : xRight - 10;
      ctx.fillText(col.labelAr, drawX, y + 29);
      xRight -= colWidths[i];
    });
    y += rowHeight;

    const slice = rowSlices[pIdx];
    if (slice.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'center';
      ctx.font = '20px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
      ctx.fillText(config.emptyAr || 'لا توجد بيانات مطابقة للتصفية الحالية', width / 2, y + 54);
    } else {
      slice.forEach((row, rIdx) => {
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(margin, y, innerWidth, rowHeight);
        }
        ctx.strokeStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(margin, y + rowHeight);
        ctx.lineTo(width - margin, y + rowHeight);
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.font = '15px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
        let cellRight = width - margin;
        config.columns.forEach((col, cIdx) => {
          const raw = row[cIdx] ?? '—';
          const maxChars = Math.max(8, Math.floor(colWidths[cIdx] / 9.2));
          const text = raw.length > maxChars ? `${raw.slice(0, maxChars - 1)}…` : raw;
          const alignEnd = col.align === 'end';
          ctx.textAlign = alignEnd ? 'left' : 'right';
          const drawX = alignEnd ? cellRight - colWidths[cIdx] + 10 : cellRight - 10;
          ctx.fillText(text, drawX, y + 28);
          cellRight -= colWidths[cIdx];
        });
        y += rowHeight;
      });
    }

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '14px "IBM Plex Sans Arabic", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `صفحة ${pIdx + 1} من ${totalPages} — ${config.footerAr || 'نظام منارة ERP للإدارة المدرسية'}`,
      width / 2,
      height - 38
    );

    // JPEG 0.85 keeps Arabic PDFs crisp and compact (~25-70KB per page instead of multi-MB PNGs)
    pages.push(canvas.toDataURL('image/jpeg', 0.85));
  }

  return pages;
}

export function exportStructuredTablePdf(config: StructuredPdfConfig): string {
  const orientation = config.orientation ?? 'landscape';

  if (config.language === 'ar' && typeof document !== 'undefined') {
    const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const images = renderArabicCanvasPages(config);
    images.forEach((imgData, idx) => {
      if (idx > 0) doc.addPage();
      doc.addImage(imgData, 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
    });
    doc.save(config.filename);
    return config.filename;
  }

  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 34;
  const innerW = pageW - margin * 2;
  const totalWeight = Math.max(1, config.columns.reduce((sum, c) => sum + c.widthWeight, 0));
  const colWidths = config.columns.map((c) => (c.widthWeight / totalWeight) * innerW);
  const generated = new Date().toISOString().replace('T', ' ').slice(0, 19);

  const drawHeader = (pageNo: number) => {
    doc.setFillColor(10, 77, 162);
    doc.rect(0, 0, pageW, 60, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(config.titleEn, margin, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(220, 234, 254);
    doc.text(`${config.subtitleEn}   |   Generated: ${generated} UTC   |   Page ${pageNo}`, margin, 44);
  };

  const drawTableHeader = (yPos: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, yPos, innerW, 22, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, yPos, innerW, 22, 'S');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    let x = margin;
    config.columns.forEach((col, i) => {
      if (col.align === 'end') {
        doc.text(col.labelEn, x + colWidths[i] - 6, yPos + 14, { align: 'right' });
      } else {
        doc.text(col.labelEn, x + 6, yPos + 14);
      }
      x += colWidths[i];
    });
  };

  let pageNo = 1;
  drawHeader(pageNo);

  let y = 78;
  if (config.kpis && config.kpis.length > 0) {
    const gap = 10;
    const cardW = (innerW - gap * (config.kpis.length - 1)) / config.kpis.length;
    config.kpis.forEach((kpi, idx) => {
      const cardX = margin + idx * (cardW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(cardX, y, cardW, 42, 'FD');
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(kpi.labelEn, cardX + 8, y + 14);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(kpi.value, cardX + 8, y + 32);
    });
    y += 56;
  }

  drawTableHeader(y);
  y += 22;

  if (config.rows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(config.emptyEn || 'No records match the current filter.', margin + 8, y + 24);
  } else {
    config.rows.forEach((row, idx) => {
      if (y > pageH - 44) {
        doc.addPage();
        pageNo += 1;
        drawHeader(pageNo);
        y = 78;
        drawTableHeader(y);
        y += 22;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, innerW, 19, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 19, pageW - margin, y + 19);
      doc.setTextColor(30, 41, 59);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      let x = margin;
      config.columns.forEach((col, cIdx) => {
        const raw = row[cIdx] ?? '-';
        const maxLen = Math.max(8, Math.floor(colWidths[cIdx] / 4.6));
        const clipped = raw.length > maxLen ? `${raw.slice(0, maxLen - 1)}...` : raw;
        if (col.align === 'end') {
          doc.text(clipped, x + colWidths[cIdx] - 6, y + 12.5, { align: 'right' });
        } else {
          doc.text(clipped, x + 6, y + 12.5);
        }
        x += colWidths[cIdx];
      });
      y += 19;
    });
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(config.footerEn || 'Confidential — Manara School ERP Enterprise Suite', margin, pageH - 18);
  doc.text(`${config.rows.length} record(s)`, pageW - margin, pageH - 18, { align: 'right' });

  doc.save(config.filename);
  return config.filename;
}
