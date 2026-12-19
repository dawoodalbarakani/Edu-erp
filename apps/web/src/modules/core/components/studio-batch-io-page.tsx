'use client';

import * as React from 'react';
import { Download, Eye, FileSpreadsheet, FileText, Printer, QrCode, ShieldCheck, Upload } from 'lucide-react';
import { sanitizeBatchExportCell, type BatchIoJobRecord, type CsvDryRunResult, type PrintDocumentType, type PrintTemplateDef } from '@manara/core';
import type { DocumentItem } from '@manara/domain';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { DynamicDataTable, MetricStrip, SlideOverDrawer, type DynamicTableColumn } from '@manara/ui';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useCore } from '../hooks/use-core-store';
import { CoreSubnav } from './core-subnav';

const ENTITY_SCHEMAS: Record<BatchIoJobRecord['entityType'], { required: string[]; unique: string; sampleCsv: string }> = {
  students: {
    required: ['studentNo', 'nameAr', 'nameEn', 'gradeLevel'],
    unique: 'studentNo',
    sampleCsv: [
      'studentNo,nameAr,nameEn,gradeLevel,branchCode',
      'MNR-26-2001,زياد الحربي,Ziyad Al-Harbi,Grade 9,RYD',
      'MNR-26-2002,ريم العلي,Reem Al-Ali,Grade 10,JED',
      ',بيان ناقص,Missing Student No,Grade 8,RYD',
      'MNR-26-2001,مكرر,Duplicate Key Row,Grade 9,RYD',
    ].join('\n'),
  },
  guardians: {
    required: ['nationalId', 'fullNameAr', 'phone'],
    unique: 'nationalId',
    sampleCsv: [
      'nationalId,fullNameAr,fullNameEn,phone,email',
      '1099283746,سعد الشهراني,Saad Al-Shahrani,+966501112233,saad@example.sa',
      '1099283747,منيرة البقمي,Muneera Al-Buqami,+966552223344,muneera@example.sa',
    ].join('\n'),
  },
  invoices: {
    required: ['invoiceNo', 'studentNo', 'amount'],
    unique: 'invoiceNo',
    sampleCsv: [
      'invoiceNo,studentNo,amount,dueDate',
      'INV-2026-991,MNR-26-1001,18500,2027-01-15',
      'INV-2026-992,MNR-26-1002,18500,2027-01-15',
    ].join('\n'),
  },
  staff: {
    required: ['employeeNo', 'nameAr', 'roleTitleEn'],
    unique: 'employeeNo',
    sampleCsv: [
      'employeeNo,nameAr,nameEn,roleTitleEn,baseSalary',
      'EMP-209,عبدالله التميمي,Abdullah Al-Tamimi,Physics Teacher,14000',
    ].join('\n'),
  },
};

export function StudioBatchIoPage() {
  const { language, organization, theme, documents, branches } = useErp();
  const { printTemplates, batchJobs, updatePrintTemplate, runBatchCsvDryRun } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  const [activeDocType, setActiveDocType] = React.useState<PrintDocumentType>('transcript');
  const [ioEntity, setIoEntity] = React.useState<BatchIoJobRecord['entityType']>('students');
  const [csvText, setCsvText] = React.useState<string>(ENTITY_SCHEMAS.students.sampleCsv);
  const [csvFilename, setCsvFilename] = React.useState<string>('students_intake_batch.csv');
  const [dryRunResult, setDryRunResult] = React.useState<CsvDryRunResult | null>(null);
  const [previewDoc, setPreviewDoc] = React.useState<DocumentItem | null>(null);

  const selectedTemplate: PrintTemplateDef = React.useMemo(
    () => printTemplates.find((p) => p.code === activeDocType) ?? printTemplates[0],
    [activeDocType, printTemplates]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setDryRunResult(null);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadSanitizedTemplate = () => {
    const lines = ENTITY_SCHEMAS[ioEntity].sampleCsv
      .split('\n')
      .map((line) => line.split(',').map((cell) => sanitizeBatchExportCell(cell)).join(','));
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `manara-${ioEntity}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const docColumns: DynamicTableColumn<DocumentItem>[] = React.useMemo(
    () => [
      {
        id: 'code',
        header: language === 'ar' ? 'الرمز' : 'Doc Code',
        sortable: true,
        accessor: (d) => d.code,
        cell: (d) => <span dir="ltr" className="font-mono text-xs font-medium text-foreground">{d.code}</span>,
      },
      {
        id: 'title',
        header: language === 'ar' ? 'اسم الوثيقة' : 'Document Title',
        sortable: true,
        accessor: (d) => (language === 'ar' ? d.titleAr : d.titleEn),
        cell: (d) => <span className="font-medium text-foreground">{language === 'ar' ? d.titleAr : d.titleEn}</span>,
      },
      {
        id: 'category',
        header: language === 'ar' ? 'التصنيف والنوع' : 'Category / Format',
        accessor: (d) => `${d.category} ${d.fileType}`,
        cell: (d) => (
          <span className="text-xs text-muted-foreground capitalize">
            {d.category} · <span dir="ltr" className="font-mono">{d.fileType} ({d.sizeKb} KB)</span>
          </span>
        ),
      },
      {
        id: 'updated',
        header: language === 'ar' ? 'تاريخ التحديث' : 'Updated',
        accessor: (d) => d.updatedDate,
        cell: (d) => <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">{d.updatedDate}</span>,
      },
      {
        id: 'preview',
        header: language === 'ar' ? 'معاينة' : 'Preview',
        cell: (d) => (
          <Button variant="outline" size="sm" onClick={() => setPreviewDoc(d)}>
            <Eye className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'معاينة الوثيقة' : 'Preview'}</span>
          </Button>
        ),
      },
    ],
    [language]
  );

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'استوديو الطباعة، الاستيراد الجماعي، ومعاينة الوثائق' : 'Print Studio, Batch CSV IO & Document Preview'}
        subtitle={
          language === 'ar'
            ? 'تخصيص قوالب الطباعة الرسمية (مرتبطة حياً بكشوف الدرجات والبطاقات)، فحص واستيراد ملفات CSV، ومعاينة المستندات'
            : 'Configure report & ID card print templates (live-wired to SIS printables), validate CSV imports with dry-run diagnostics, and preview documents'
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'قوالب الطباعة' : 'Print Templates', value: printTemplates.length, tone: 'primary' },
          { label: language === 'ar' ? 'عمليات الاستيراد/التصدير' : 'Batch IO Jobs', value: batchJobs.length },
          { label: language === 'ar' ? 'الوثائق المؤرشفة' : 'Controlled Documents', value: documents.length, tone: 'success' },
          {
            label: language === 'ar' ? 'الاستعلام الآمن CSV' : 'CSV Formula Guard',
            value: language === 'ar' ? 'مفعّل' : 'Active',
            tone: 'success',
          },
        ]}
      />

      <Tabs defaultValue="print">
        <TabsList>
          <TabsTrigger value="print">{language === 'ar' ? 'استوديو الطباعة والتقارير' : 'Print Studio'}</TabsTrigger>
          <TabsTrigger value="batch-io">{language === 'ar' ? 'الاستيراد والتصدير الجماعي (CSV)' : 'Batch CSV Import & Export'}</TabsTrigger>
          <TabsTrigger value="documents">{language === 'ar' ? 'معاينة الوثائق المركزية' : 'Document Previewer'}</TabsTrigger>
        </TabsList>

        <TabsContent value="print" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-primary" />
                <span>{language === 'ar' ? 'إعدادات القالب والمقاسات' : 'Template & Page Layout'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>{language === 'ar' ? 'القالب المستهدف' : 'Target Document Template'}</Label>
                <NativeSelect
                  value={activeDocType}
                  onChange={(e) => setActiveDocType(e.target.value as PrintDocumentType)}
                  data-testid="print-template-select"
                >
                  {printTemplates.map((tpl) => (
                    <option key={tpl.code} value={tpl.code}>
                      {language === 'ar' ? tpl.nameAr : tpl.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <Label className="text-[11px]">{language === 'ar' ? 'حجم الورق' : 'Paper Size'}</Label>
                  <NativeSelect
                    value={selectedTemplate.paperSize}
                    onChange={(e) =>
                      updatePrintTemplate(selectedTemplate.code, {
                        paperSize: e.target.value as PrintTemplateDef['paperSize'],
                      })
                    }
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="CR80">CR80 (ID)</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label className="text-[11px]">{language === 'ar' ? 'الاتجاه' : 'Orientation'}</Label>
                  <NativeSelect
                    value={selectedTemplate.orientation}
                    onChange={(e) =>
                      updatePrintTemplate(selectedTemplate.code, {
                        orientation: e.target.value as PrintTemplateDef['orientation'],
                      })
                    }
                  >
                    <option value="portrait">{language === 'ar' ? 'عمودي' : 'Portrait'}</option>
                    <option value="landscape">{language === 'ar' ? 'أفقي' : 'Landscape'}</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label className="text-[11px]">{language === 'ar' ? 'الهامش (مم)' : 'Margin (mm)'}</Label>
                  <Input
                    type="number"
                    value={selectedTemplate.marginMm}
                    onChange={(e) =>
                      updatePrintTemplate(selectedTemplate.code, { marginMm: Math.max(4, Number(e.target.value) || 8) })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                {(
                  [
                    { key: 'showOrgHeader', ar: 'إظهار ترويسة المؤسسة والشعار', en: 'Show Institution Header & Crest' },
                    { key: 'showQrVerification', ar: 'تضمين رمز التحقق الإلكتروني (QR)', en: 'Include QR Verification Stamp' },
                    { key: 'showWatermark', ar: 'تفعيل العلامة المائية في الخلفية', en: 'Enable Background Watermark' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
                    <span className="text-xs font-medium">{language === 'ar' ? item.ar : item.en}</span>
                    <Switch
                      checked={Boolean(selectedTemplate[item.key])}
                      onCheckedChange={(checked) =>
                        confirmOperation({
                          title: isAr ? 'تأكيد تعديل إعدادات الطباعة' : 'Confirm Print Template Update',
                          description: isAr
                            ? `${checked ? 'تفعيل' : 'إيقاف'} "${item.ar}" لقالب ${selectedTemplate.nameAr}؟`
                            : `${checked ? 'Enable' : 'Disable'} "${item.en}" for ${selectedTemplate.nameEn}?`,
                          destructive: false,
                          onConfirm: () => updatePrintTemplate(selectedTemplate.code, { [item.key]: checked }),
                        })
                      }
                      aria-label={language === 'ar' ? item.ar : item.en}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-[11px]">{language === 'ar' ? 'نص العلامة المائية' : 'Watermark Text'}</Label>
                  <Input
                    dir="ltr"
                    value={selectedTemplate.watermarkText}
                    onChange={(e) => updatePrintTemplate(selectedTemplate.code, { watermarkText: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px]">{language === 'ar' ? 'لون التمييز للطباعة' : 'Print Accent Color'}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedTemplate.accentHex}
                      onChange={(e) => updatePrintTemplate(selectedTemplate.code, { accentHex: e.target.value })}
                      className="h-9 w-12 rounded border border-input bg-background p-0.5 cursor-pointer"
                    />
                    <span dir="ltr" className="font-mono text-xs text-muted-foreground">{selectedTemplate.accentHex}</span>
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-[11px]">{language === 'ar' ? 'تذييل الوثيقة' : 'Footer Note'}</Label>
                <Input
                  value={language === 'ar' ? selectedTemplate.footerNoteAr : selectedTemplate.footerNoteEn}
                  onChange={(e) =>
                    updatePrintTemplate(
                      selectedTemplate.code,
                      language === 'ar' ? { footerNoteAr: e.target.value } : { footerNoteEn: e.target.value }
                    )
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>
                  {language === 'ar' ? 'المعاينة الحية للقالب المطبوع' : 'Live Print Preview'}
                </CardTitle>
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'طباعة تجريبية' : 'Print Sample'}</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div
                className="relative rounded-lg border border-border bg-white text-slate-900 overflow-hidden shadow-xs min-h-[380px] flex flex-col justify-between"
                style={{ padding: `${Math.min(32, Math.max(14, selectedTemplate.marginMm * 1.4))}px` }}
              >
                {selectedTemplate.showWatermark ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.08] -rotate-12 select-none"
                  >
                    <span className="text-3xl font-bold tracking-widest uppercase text-slate-900">
                      {selectedTemplate.watermarkText}
                    </span>
                  </div>
                ) : null}

                <div className="relative space-y-4">
                  {selectedTemplate.showOrgHeader ? (
                    <div
                      className="flex items-center justify-between gap-3 pb-3 border-b-2"
                      style={{ borderColor: selectedTemplate.accentHex }}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={theme.logoUrl || '/images/manara-emblem.jpg'}
                          alt={organization.nameEn}
                          className="h-9 w-9 rounded object-cover border border-slate-200"
                        />
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {language === 'ar' ? organization.nameAr : organization.nameEn}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {language === 'ar' ? selectedTemplate.nameAr : selectedTemplate.nameEn}
                          </div>
                        </div>
                      </div>
                      <span dir="ltr" className="font-mono text-[11px] text-slate-500">
                        {selectedTemplate.paperSize} · {selectedTemplate.orientation}
                      </span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-3 rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div>
                      <div className="text-slate-500">{language === 'ar' ? 'المرجع' : 'Reference'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-slate-900 text-start">MNR-26-1001</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{language === 'ar' ? 'العام الدراسي' : 'Academic Year'}</div>
                      <div dir="ltr" className="font-mono font-medium text-slate-900 text-start">2026-2027</div>
                    </div>
                    <div>
                      <div className="text-slate-500">{language === 'ar' ? 'الهوامش' : 'Margins'}</div>
                      <div dir="ltr" className="font-mono font-medium text-slate-900 text-start">{selectedTemplate.marginMm} mm</div>
                    </div>
                  </div>

                  <div className="border border-slate-200 rounded overflow-hidden text-xs">
                    <div className="grid grid-cols-4 bg-slate-100 px-3 py-2 font-semibold text-slate-700">
                      <span>{language === 'ar' ? 'البند' : 'Item'}</span>
                      <span>{language === 'ar' ? 'البيان' : 'Description'}</span>
                      <span className="text-end">{language === 'ar' ? 'الدرجة / القيمة' : 'Score / Value'}</span>
                      <span className="text-end">{language === 'ar' ? 'التقدير' : 'Status'}</span>
                    </div>
                    <div className="grid grid-cols-4 px-3 py-2 border-t border-slate-200">
                      <span dir="ltr" className="font-mono">MATH-101</span>
                      <span>{language === 'ar' ? 'الرياضيات المتقدمة' : 'Advanced Mathematics'}</span>
                      <span className="text-end tabular-nums">96.0</span>
                      <span className="text-end font-semibold" style={{ color: selectedTemplate.accentHex }}>A+</span>
                    </div>
                    <div className="grid grid-cols-4 px-3 py-2 border-t border-slate-200">
                      <span dir="ltr" className="font-mono">PHYS-102</span>
                      <span>{language === 'ar' ? 'الفيزياء العامة' : 'General Physics'}</span>
                      <span className="text-end tabular-nums">92.5</span>
                      <span className="text-end font-semibold" style={{ color: selectedTemplate.accentHex }}>A</span>
                    </div>
                  </div>
                </div>

                <div className="relative mt-6 flex items-end justify-between gap-4 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: selectedTemplate.accentHex }} />
                    <span>{language === 'ar' ? selectedTemplate.footerNoteAr : selectedTemplate.footerNoteEn}</span>
                  </div>
                  {selectedTemplate.showQrVerification ? (
                    <div className="flex flex-col items-center border border-slate-200 rounded p-1.5 bg-slate-50 shrink-0">
                      <QrCode className="h-7 w-7 text-slate-800" />
                      <span dir="ltr" className="font-mono text-[9px] text-slate-500">VERIFIED</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="batch-io" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-primary" />
                    <span>{language === 'ar' ? 'فحص واستيراد ملفات CSV (معاينة جافة)' : 'CSV Dry-Run Validator & Batch Importer'}</span>
                  </CardTitle>
                  <Button variant="outline" size="sm" onClick={handleDownloadSanitizedTemplate}>
                    <Download className="h-3.5 w-3.5" />
                    <span>{language === 'ar' ? 'تنزيل قالب CSV آمن' : 'Download CSV Template'}</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{language === 'ar' ? 'الكيان المستهدف' : 'Target Entity'}</Label>
                    <NativeSelect
                      value={ioEntity}
                      onChange={(e) => {
                        const next = e.target.value as BatchIoJobRecord['entityType'];
                        setIoEntity(next);
                        setCsvText(ENTITY_SCHEMAS[next].sampleCsv);
                        setCsvFilename(`${next}_batch.csv`);
                        setDryRunResult(null);
                      }}
                    >
                      <option value="students">{language === 'ar' ? 'الطلاب (Students)' : 'Students'}</option>
                      <option value="guardians">{language === 'ar' ? 'أولياء الأمور (Guardians)' : 'Guardians'}</option>
                      <option value="invoices">{language === 'ar' ? 'الفواتير (Invoices)' : 'Invoices'}</option>
                      <option value="staff">{language === 'ar' ? 'الكادر الوظيفي (Staff)' : 'Staff Members'}</option>
                    </NativeSelect>
                  </div>
                  <div>
                    <Label>{language === 'ar' ? 'رفع ملف CSV' : 'Upload .CSV File'}</Label>
                    <label className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-xs text-muted-foreground hover:bg-muted cursor-pointer">
                      <Upload className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{csvFilename}</span>
                      <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleFileUpload} />
                    </label>
                  </div>
                </div>

                <div>
                  <Label>{language === 'ar' ? 'محتوى CSV للفحص المباشر' : 'CSV Payload'}</Label>
                  <Textarea
                    dir="ltr"
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="font-mono text-xs min-h-[140px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      const schema = ENTITY_SCHEMAS[ioEntity];
                      const res = runBatchCsvDryRun({
                        entityType: ioEntity,
                        fileName: csvFilename,
                        csvText,
                        requiredFields: schema.required,
                        uniqueField: schema.unique,
                        commit: false,
                      });
                      setDryRunResult(res);
                    }}
                    data-testid="run-csv-dry-run"
                  >
                    {language === 'ar' ? 'تشغيل الفحص التجريبي (Dry-Run)' : 'Run Dry-Run Check'}
                  </Button>
                  <Button
                    onClick={() =>
                      confirmOperation({
                        title: isAr ? 'تأكيد اعتماد استيراد الدفعة' : 'Confirm Batch CSV Import',
                        description: isAr
                          ? `هل أنت متأكد من اعتماد استيراد الملف "${csvFilename}" لكيان (${ioEntity})؟`
                          : `Commit validated rows from "${csvFilename}" into "${ioEntity}"?`,
                        confirmLabel: isAr ? 'اعتماد الاستيراد' : 'Commit Batch',
                        destructive: false,
                        onConfirm: () => {
                          const schema = ENTITY_SCHEMAS[ioEntity];
                          const res = runBatchCsvDryRun({
                            entityType: ioEntity,
                            fileName: csvFilename,
                            csvText,
                            requiredFields: schema.required,
                            uniqueField: schema.unique,
                            commit: true,
                          });
                          setDryRunResult(res);
                        },
                      })
                    }
                  >
                    {language === 'ar' ? 'اعتماد الاستيراد' : 'Commit Valid Batch'}
                  </Button>
                </div>

                {dryRunResult ? (
                  <div className="rounded-lg border border-border bg-muted/25 p-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {language === 'ar' ? 'نتيجة الفحص التجريبي' : 'Validation Result'}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <StatusText tone="success" label={`${dryRunResult.validRows.length} ${language === 'ar' ? 'صف صالح' : 'valid'}`} />
                        <StatusText
                          tone={dryRunResult.errors.length > 0 ? 'danger' : 'neutral'}
                          label={`${dryRunResult.errors.length} ${language === 'ar' ? 'خطأ' : 'errors'}`}
                        />
                      </div>
                    </div>
                    {dryRunResult.errors.length > 0 ? (
                      <div className="divide-y divide-border rounded border border-border bg-card">
                        {dryRunResult.errors.map((err, idx) => (
                          <div key={idx} className="px-3 py-1.5 flex items-center justify-between gap-2">
                            <span className="text-destructive font-medium">{err.message}</span>
                            <span dir="ltr" className="font-mono text-muted-foreground tabular-nums">
                              Row {err.row} · {err.field}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>{language === 'ar' ? 'سجل مهام الاستيراد والتصدير' : 'Batch IO Job History'}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border p-0">
                {batchJobs.map((job) => (
                  <div key={job.id} className="px-5 py-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span dir="ltr" className="font-mono font-semibold text-foreground">
                        {job.jobNo} · {job.direction.toUpperCase()}
                      </span>
                      <StatusText
                        tone={job.status === 'completed' ? 'success' : job.status === 'failed' ? 'danger' : 'warning'}
                        label={job.status}
                      />
                    </div>
                    <div dir="ltr" className="font-mono text-muted-foreground truncate text-start">{job.fileName}</div>
                    <div className="text-muted-foreground tabular-nums flex items-center justify-between">
                      <span>{job.validRows}/{job.totalRows} valid · {job.errorRows} errors</span>
                      <span dir="ltr" className="font-mono">{job.createdAt}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <DynamicDataTable
            data={documents}
            columns={docColumns}
            language={language}
            searchAccessor={(d) => `${d.code} ${d.titleAr} ${d.titleEn} ${d.category}`}
            searchPlaceholder={language === 'ar' ? 'ابحث في مكتبة الوثائق...' : 'Search repository documents...'}
            exportFilename="manara-documents-catalog"
          />
        </TabsContent>
      </Tabs>

      <SlideOverDrawer
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
        title={previewDoc ? (language === 'ar' ? previewDoc.titleAr : previewDoc.titleEn) : ''}
        description={previewDoc ? `${previewDoc.code} · ${previewDoc.fileType} · ${previewDoc.sizeKb} KB` : ''}
      >
        {previewDoc ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/20 p-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'الرمز المرجعي' : 'Reference Code'}</div>
                <div dir="ltr" className="font-mono font-semibold mt-0.5 text-start">{previewDoc.code}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'الفرع' : 'Branch'}</div>
                <div className="font-medium mt-0.5">
                  {previewDoc.branchId === 'all'
                    ? language === 'ar' ? 'جميع الفروع' : 'All Branches'
                    : branches.find((b) => b.id === previewDoc.branchId)?.[language === 'ar' ? 'nameAr' : 'nameEn'] || previewDoc.branchId}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'صيغة الملف' : 'Format'}</div>
                <div dir="ltr" className="font-mono mt-0.5 text-start">{previewDoc.fileType} ({previewDoc.sizeKb} KB)</div>
              </div>
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'تاريخ الاعتماد' : 'Last Updated'}</div>
                <div dir="ltr" className="font-mono tabular-nums mt-0.5 text-start">{previewDoc.updatedDate}</div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-white text-slate-900 p-6 space-y-4 min-h-[280px]">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  <span className="text-sm font-semibold">
                    {language === 'ar' ? previewDoc.titleAr : previewDoc.titleEn}
                  </span>
                </div>
                <span dir="ltr" className="font-mono text-xs text-slate-500">{previewDoc.code}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                {language === 'ar'
                  ? `معاينة مستند مؤسسي معتمد ضمن ${organization.nameAr}. يخضع هذا الملف لسياسات الحوكمة والأرشفة وسجل التغييرات.`
                  : `Controlled institutional document preview for ${organization.nameEn}. Governed under Manara Core document policy and audit controls.`}
              </p>
              <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <div className="font-semibold">{language === 'ar' ? 'بيانات التحقق:' : 'Verification Digest:'}</div>
                <div dir="ltr" className="font-mono text-[11px] text-slate-500">
                  SHA-256 · {previewDoc.id.toUpperCase()} · {previewDoc.updatedDate}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPreviewDoc(null)}>
                {language === 'ar' ? 'إغلاق' : 'Close'}
              </Button>
              <Button onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                <span>{language === 'ar' ? 'طباعة المستند' : 'Print Document'}</span>
              </Button>
            </div>
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
