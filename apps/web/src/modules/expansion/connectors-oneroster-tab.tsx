'use client';

import * as React from 'react';
import { Download, FileSpreadsheet, FileText, Fingerprint, KeyRound, MessageSquare, PlugZap, ShieldOff } from 'lucide-react';
import {
  buildMessageLogsCsv,
  buildPunchLogsCsv,
  matchesOneRosterFilter,
  parseOneRosterFilter,
  type ExpansionApiClient,
  type ExpansionBatchJob,
  type ExpansionMessageLog,
  type ExpansionPunchLog,
} from '@manara/domain';
import { Button, Input, Label, NativeSelect, StatusText } from '@/components/ui/primitives';
import { toast } from 'sonner';
import { downloadUtf8Csv, exportStructuredTablePdf } from './tabular-report-export';

interface ConnectorsOneRosterTabProps {
  language: 'ar' | 'en';
  messageLogs: ExpansionMessageLog[];
  punchLogs: ExpansionPunchLog[];
  apiClients: ExpansionApiClient[];
  batchJobs: ExpansionBatchJob[];
  onSendWhatsAppTest: (templateCode: string, recipientRef: string, bodyPreview: string) => void;
  onSimulatePunch: (deviceCode: string, externalUserCode: string, direction: 'check_in' | 'check_out') => void;
  onCreateClient: (name: string, scopes: string[]) => { clientId: string; clientSecret: string };
  onRevokeClient: (clientId: string) => void;
  onTriggerBatch: (dataset: ExpansionBatchJob['dataset'], format: 'csv' | 'json') => void;
}

const ONEROSTER_SAMPLE: Record<string, Array<Record<string, unknown>>> = {
  orgs: [
    { sourcedId: 'branch-riyadh', status: 'active', dateLastModified: '2026-12-22T06:00:00Z', name: 'Riyadh Main Campus', type: 'school', identifier: 'RYD-01' },
    { sourcedId: 'branch-jeddah', status: 'active', dateLastModified: '2026-12-20T09:00:00Z', name: 'Jeddah International Branch', type: 'school', identifier: 'JED-02' },
  ],
  users: [
    { sourcedId: 'stu-101', status: 'active', role: 'student', dateLastModified: '2026-12-22T07:00:00Z', givenName: 'Omar', familyName: 'Al-Harbi', enabledUser: true },
    { sourcedId: 'tch-2', status: 'active', role: 'teacher', dateLastModified: '2026-12-21T11:30:00Z', givenName: 'Noura', familyName: 'Al-Shehri', enabledUser: true },
  ],
  classes: [
    { sourcedId: 'sec-10a', status: 'active', classType: 'homeroom', dateLastModified: '2026-12-19T08:00:00Z', title: 'Grade 10 - A' },
  ],
  enrollments: [
    { sourcedId: 'enr-101', status: 'active', role: 'student', dateLastModified: '2026-12-19T08:05:00Z', user: 'stu-101', class: 'sec-10a' },
  ],
  lineItems: [
    { sourcedId: 'asm-math-t1', status: 'active', dateLastModified: '2026-12-21T14:00:00Z', title: 'Calculus Midterm', resultValueMax: 100 },
  ],
  results: [
    { sourcedId: 'res-101', status: 'active', dateLastModified: '2026-12-22T08:00:00Z', lineItem: 'asm-math-t1', student: 'stu-101', score: 86 },
  ],
};

export function ConnectorsOneRosterTab({
  language,
  messageLogs,
  punchLogs,
  apiClients,
  batchJobs,
  onSendWhatsAppTest,
  onSimulatePunch,
  onCreateClient,
  onRevokeClient,
  onTriggerBatch,
}: ConnectorsOneRosterTabProps) {
  const isAr = language === 'ar';
  const [waTemplate, setWaTemplate] = React.useState('attendance_absent_daily');
  const [waRecipient, setWaRecipient] = React.useState('+966 5X XXX 2040');
  const DEFAULT_WA_AR = 'تنبيه: تم تسجيل غياب الطالب في الحصة الأولى اليوم.';
  const DEFAULT_WA_EN = 'Alert: Student marked absent for Period 1 today.';
  const [waBodyDraft, setWaBodyDraft] = React.useState<string | null>(null);
  const waBody = waBodyDraft ?? (isAr ? DEFAULT_WA_AR : DEFAULT_WA_EN);

  const PUNCH_STATUS_LABEL: Record<string, { ar: string; en: string }> = {
    matched_student: { ar: 'مطابق (طالب)', en: 'Matched Student' },
    matched_employee: { ar: 'مطابق (موظف)', en: 'Matched Staff' },
    unmatched: { ar: 'غير مطابق', en: 'Unmatched' },
    duplicate: { ar: 'مكرر (تم تجاهله)', en: 'Duplicate' },
  };
  const JOB_STATUS_LABEL: Record<string, { ar: string; en: string }> = {
    completed: { ar: 'مكتمل', en: 'Completed' },
    running: { ar: 'جارٍ التنفيذ', en: 'Running' },
    queued: { ar: 'في الانتظار', en: 'Queued' },
    failed: { ar: 'فشل', en: 'Failed' },
  };
  const [punchDevice, setPunchDevice] = React.useState('GATE-NORTH-RFID-01');
  const [punchCode, setPunchCode] = React.useState('STU-2026-0102');
  const [punchDir, setPunchDir] = React.useState<'check_in' | 'check_out'>('check_in');
  const [newClientName, setNewClientName] = React.useState('');
  const [newScope, setNewScope] = React.useState('rostering.read,gradebook.read');
  const [createdSecret, setCreatedSecret] = React.useState<{ clientId: string; clientSecret: string } | null>(null);
  const [batchDataset, setBatchDataset] = React.useState<ExpansionBatchJob['dataset']>('oneroster_bundle');
  const [batchFormat, setBatchFormat] = React.useState<'csv' | 'json'>('csv');
  const [orResource, setOrResource] = React.useState<keyof typeof ONEROSTER_SAMPLE>('users');
  const [orFilter, setOrFilter] = React.useState("status='active'");

  const explorerResult = React.useMemo(() => {
    try {
      const parsed = parseOneRosterFilter(orFilter);
      const rows = (ONEROSTER_SAMPLE[orResource] || []).filter((r) => matchesOneRosterFilter(r, parsed));
      return { error: null, payload: { [orResource]: rows } };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Invalid filter', payload: null };
    }
  }, [orFilter, orResource]);

  return (
    <div className="space-y-8">
      {/* Row 1: WhatsApp & Biometric Sandbox Adapters */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              {isAr ? 'بوابة واتساب للأعمال (Sandbox)' : 'WhatsApp Business Adapter (Sandbox)'}
            </h3>
            <StatusText tone="primary" label={isAr ? 'وضع تجريبي' : 'Sandbox'} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wa-tpl">{isAr ? 'القالب' : 'Template'}</Label>
              <NativeSelect id="wa-tpl" value={waTemplate} onChange={(e) => setWaTemplate(e.target.value)} className="mt-1">
                <option value="attendance_absent_daily">attendance_absent_daily</option>
                <option value="bus_boarding_alert">bus_boarding_alert</option>
                <option value="fee_due_reminder">fee_due_reminder</option>
                <option value="announcement_reminder">announcement_reminder</option>
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="wa-rec">{isAr ? 'المستلم' : 'Recipient'}</Label>
              <Input id="wa-rec" value={waRecipient} onChange={(e) => setWaRecipient(e.target.value)} className="mt-1 font-mono" />
            </div>
          </div>
          <div>
            <Label htmlFor="wa-body">{isAr ? 'نص الرسالة' : 'Message Preview'}</Label>
            <Input id="wa-body" value={waBody} onChange={(e) => setWaBodyDraft(e.target.value)} className="mt-1" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!waRecipient.trim() || !waBody.trim()}
              onClick={() => onSendWhatsAppTest(waTemplate, waRecipient.trim(), waBody.trim())}
            >
              <span>{isAr ? 'إرسال تجريبي عبر المنفذ' : 'Send Sandbox Alert'}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadUtf8Csv(
                  `whatsapp-logs-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildMessageLogsCsv(messageLogs, language)
                );
                toast.success(isAr ? 'تم تصدير سجل واتساب (CSV).' : 'Exported WhatsApp logs to CSV.');
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportStructuredTablePdf({
                  filename: `whatsapp-logs-${new Date().toISOString().slice(0, 10)}.pdf`,
                  language,
                  orientation: isAr ? 'portrait' : 'landscape',
                  titleAr: 'سجل إرسال رسائل واتساب',
                  titleEn: 'Manara ERP — WhatsApp Dispatch Log',
                  subtitleAr: `إجمالي الرسائل: ${messageLogs.length}`,
                  subtitleEn: `Total dispatches: ${messageLogs.length}`,
                  columns: [
                    { labelAr: 'الوقت', labelEn: 'Timestamp', widthWeight: 18 },
                    { labelAr: 'القالب', labelEn: 'Template', widthWeight: 18 },
                    { labelAr: 'المستلم', labelEn: 'Recipient', widthWeight: 20 },
                    { labelAr: 'المحتوى', labelEn: 'Preview', widthWeight: 32 },
                    { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 12 },
                  ],
                  rows: messageLogs.map((m) => [
                    m.createdAt.replace('T', ' ').slice(0, 19),
                    m.templateCode,
                    m.recipientLabel,
                    m.bodyPreview,
                    m.status,
                  ]),
                });
                toast.success(isAr ? 'تم تنزيل تقرير واتساب (PDF).' : 'Downloaded WhatsApp logs PDF.');
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF</span>
            </Button>
          </div>
          <div className="divide-y divide-border border-t border-border pt-2 max-h-44 overflow-y-auto">
            {messageLogs.slice(0, 6).map((m) => (
              <div key={m.id} className="py-2 text-xs">
                <p className="font-mono text-foreground">{m.templateCode} · {m.recipientLabel}</p>
                <p className="mt-0.5 text-muted-foreground truncate">{m.bodyPreview}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Fingerprint className="h-4 w-4 text-primary" />
              {isAr ? 'استيعاب البصمة وRFID' : 'Biometric / RFID Webhook Simulator'}
            </h3>
            <StatusText tone="success" label={isAr ? 'مانع التكرار مفعل' : 'Deduplication active'} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="bio-dev">{isAr ? 'الجهاز' : 'Device'}</Label>
              <Input id="bio-dev" value={punchDevice} onChange={(e) => setPunchDevice(e.target.value)} className="mt-1 font-mono text-xs" />
            </div>
            <div>
              <Label htmlFor="bio-code">{isAr ? 'رقم البطاقة / الهوية' : 'Badge / User Code'}</Label>
              <Input id="bio-code" value={punchCode} onChange={(e) => setPunchCode(e.target.value)} className="mt-1 font-mono text-xs" />
            </div>
            <div>
              <Label htmlFor="bio-dir">{isAr ? 'الاتجاه' : 'Direction'}</Label>
              <NativeSelect id="bio-dir" value={punchDir} onChange={(e) => setPunchDir(e.target.value as 'check_in' | 'check_out')} className="mt-1">
                <option value="check_in">{isAr ? 'دخول' : 'Check-in'}</option>
                <option value="check_out">{isAr ? 'خروج' : 'Check-out'}</option>
              </NativeSelect>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={!punchDevice.trim() || !punchCode.trim()}
              onClick={() => onSimulatePunch(punchDevice.trim(), punchCode.trim(), punchDir)}
            >
              <span>{isAr ? 'تسجيل بصمة تجريبية' : 'Ingest Test Punch'}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                downloadUtf8Csv(
                  `biometric-punches-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildPunchLogsCsv(punchLogs, language)
                );
                toast.success(isAr ? 'تم تصدير سجل البصمة (CSV).' : 'Exported biometric punch logs to CSV.');
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportStructuredTablePdf({
                  filename: `biometric-punches-${new Date().toISOString().slice(0, 10)}.pdf`,
                  language,
                  orientation: isAr ? 'portrait' : 'landscape',
                  titleAr: 'سجل بصمات الحضور وRFID',
                  titleEn: 'Manara ERP — Biometric & RFID Punch Log',
                  subtitleAr: `إجمالي السجلات: ${punchLogs.length}`,
                  subtitleEn: `Total punches: ${punchLogs.length}`,
                  columns: [
                    { labelAr: 'الوقت', labelEn: 'Punched At', widthWeight: 20 },
                    { labelAr: 'الجهاز', labelEn: 'Device', widthWeight: 20 },
                    { labelAr: 'الرمز', labelEn: 'Badge Code', widthWeight: 18 },
                    { labelAr: 'الاسم', labelEn: 'Resolved Name', widthWeight: 20 },
                    { labelAr: 'الاتجاه', labelEn: 'Direction', widthWeight: 10 },
                    { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 12 },
                  ],
                  rows: punchLogs.map((p) => [
                    p.punchedAt.replace('T', ' ').slice(0, 19),
                    p.deviceCode,
                    p.externalUserCode,
                    p.resolvedName || '—',
                    p.direction,
                    p.resolutionStatus,
                  ]),
                });
                toast.success(isAr ? 'تم تنزيل تقرير البصمة (PDF).' : 'Downloaded biometric punch logs PDF.');
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF</span>
            </Button>
          </div>
          <div className="divide-y divide-border border-t border-border pt-2 max-h-44 overflow-y-auto">
            {punchLogs.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <p className="font-mono text-foreground">{p.externalUserCode} · {p.deviceCode}</p>
                  <p className="text-muted-foreground">{p.resolvedName || (isAr ? 'غير مطابق' : 'Unmatched badge')}</p>
                </div>
                <StatusText
                  tone={p.resolutionStatus.startsWith('matched') ? 'success' : p.resolutionStatus === 'duplicate' ? 'neutral' : 'warning'}
                  label={
                    PUNCH_STATUS_LABEL[p.resolutionStatus]
                      ? isAr
                        ? PUNCH_STATUS_LABEL[p.resolutionStatus].ar
                        : PUNCH_STATUS_LABEL[p.resolutionStatus].en
                      : p.resolutionStatus
                  }
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: OAuth 2.0 API Clients & Batch Export Jobs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              {isAr ? 'عملاء API (OAuth 2.0)' : 'OAuth 2.0 Integration Clients'}
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="cli-name">{isAr ? 'اسم التكامل' : 'Client Name'}</Label>
              <Input id="cli-name" value={newClientName} onChange={(e) => setNewClientName(e.target.value)} placeholder="MS Teams Sync" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="cli-scopes">{isAr ? 'الصلاحيات (Scopes)' : 'Scopes'}</Label>
              <NativeSelect id="cli-scopes" value={newScope} onChange={(e) => setNewScope(e.target.value)} className="mt-1">
                <option value="rostering.read,gradebook.read">rostering.read + gradebook.read</option>
                <option value="rostering.read">rostering.read</option>
                <option value="rostering.read,gradebook.read,gradebook.write,batch.export">All OneRoster + Batch</option>
              </NativeSelect>
            </div>
          </div>
          <Button
            size="sm"
            disabled={newClientName.trim().length < 2}
            onClick={() => {
              const res = onCreateClient(newClientName.trim(), newScope.split(','));
              setCreatedSecret(res);
              setNewClientName('');
            }}
          >
            <span>{isAr ? 'إصدار مفتاح عميل' : 'Create API Client'}</span>
          </Button>
          {createdSecret ? (
            <div className="rounded-lg border border-warning/40 bg-[var(--warning-surface)] p-3 text-xs space-y-1">
              <p className="font-medium text-foreground">
                {isAr ? 'انسخ المفتاح السري الآن — لن يظهر مجدداً:' : 'Copy this secret now — it will not be shown again:'}
              </p>
              <p className="font-mono break-all text-foreground">{createdSecret.clientId}</p>
              <p className="font-mono break-all text-foreground">{createdSecret.clientSecret}</p>
            </div>
          ) : null}
          <div className="divide-y divide-border border-t border-border">
            {apiClients.map((client) => (
              <div key={client.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{client.name}</p>
                  <p className="font-mono text-muted-foreground truncate">{client.clientId} · {client.scopes.join(', ')}</p>
                </div>
                {client.status === 'active' ? (
                  <Button size="sm" variant="outline" onClick={() => onRevokeClient(client.id)}>
                    <ShieldOff className="h-3.5 w-3.5" />
                    <span>{isAr ? 'إلغاء' : 'Revoke'}</span>
                  </Button>
                ) : (
                  <StatusText tone="danger" label={isAr ? 'ملغى' : 'Revoked'} />
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" />
              {isAr ? 'مهام التصدير الجماعي (Batch API)' : 'Scheduled Batch Export Jobs'}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="bat-ds">{isAr ? 'البيانات' : 'Dataset'}</Label>
              <NativeSelect id="bat-ds" value={batchDataset} onChange={(e) => setBatchDataset(e.target.value as ExpansionBatchJob['dataset'])} className="mt-1">
                <option value="oneroster_bundle">oneroster_bundle</option>
                <option value="students">students</option>
                <option value="attendance">attendance</option>
                <option value="grades">grades</option>
              </NativeSelect>
            </div>
            <div>
              <Label htmlFor="bat-fmt">{isAr ? 'الصيغة' : 'Format'}</Label>
              <NativeSelect id="bat-fmt" value={batchFormat} onChange={(e) => setBatchFormat(e.target.value as 'csv' | 'json')} className="mt-1">
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </NativeSelect>
            </div>
          </div>
          <Button size="sm" onClick={() => onTriggerBatch(batchDataset, batchFormat)}>
            <span>{isAr ? 'تشغيل تصدير جديد' : 'Run Batch Export'}</span>
          </Button>
          <div className="divide-y divide-border border-t border-border max-h-52 overflow-y-auto">
            {batchJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <p className="font-mono text-foreground">{job.dataset} ({job.format.toUpperCase()})</p>
                  <p className="font-mono text-muted-foreground tabular-nums">{job.rowCount} rows</p>
                </div>
                <StatusText
                  tone={job.status === 'completed' ? 'success' : 'primary'}
                  label={
                    JOB_STATUS_LABEL[job.status]
                      ? isAr
                        ? JOB_STATUS_LABEL[job.status].ar
                        : JOB_STATUS_LABEL[job.status].en
                      : job.status
                  }
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 3: OneRoster v1.2 Interactive Explorer */}
      <section className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="border-b border-border pb-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <PlugZap className="h-4 w-4 text-primary" />
            {isAr ? 'مستكشف OneRoster v1.2 التفاعلي' : 'OneRoster v1.2 API Explorer'}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            /api/v1/ims/oneroster/{orResource === 'lineItems' || orResource === 'results' ? 'gradebook' : 'rostering'}/v1p2/{orResource}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <Label htmlFor="or-res">{isAr ? 'المورد' : 'Resource'}</Label>
            <NativeSelect id="or-res" value={orResource} onChange={(e) => setOrResource(e.target.value as keyof typeof ONEROSTER_SAMPLE)} className="mt-1 font-mono text-xs">
              <option value="orgs">GET /orgs</option>
              <option value="users">GET /users</option>
              <option value="classes">GET /classes</option>
              <option value="enrollments">GET /enrollments</option>
              <option value="lineItems">GET /lineItems</option>
              <option value="results">GET /results</option>
            </NativeSelect>
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="or-filter">{isAr ? 'مرشّح OneRoster الآمن (filter)' : 'Allowlisted filter expression'}</Label>
            <Input
              id="or-filter"
              value={orFilter}
              onChange={(e) => setOrFilter(e.target.value)}
              className="mt-1 font-mono text-xs"
              placeholder="status='active' AND dateLastModified>'2026-01-01T00:00:00Z'"
            />
          </div>
        </div>
        {explorerResult.error ? (
          <div className="rounded-md border border-danger/40 bg-[var(--danger-surface)] px-3 py-2 text-xs text-danger">
            {explorerResult.error}
          </div>
        ) : (
          <pre className="max-h-60 overflow-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground" dir="ltr">
            {JSON.stringify(explorerResult.payload, null, 2)}
          </pre>
        )}
      </section>
    </div>
  );
}
