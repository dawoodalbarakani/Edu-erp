'use client';

import * as React from 'react';
import {
  Activity,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  KeyRound,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  PlugZap,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShieldOff,
  Webhook,
} from 'lucide-react';
import {
  buildMessageLogsCsv,
  buildPunchLogsCsv,
  buildWebhookDeliveriesCsv,
  buildWebhookPayloadEnvelope,
  computeWebhookHealthSummary,
  computeWhatsAppHealthSummary,
  getWhatsAppTemplateMeta,
  matchesOneRosterFilter,
  parseOneRosterFilter,
  WHATSAPP_TEMPLATE_CATALOG,
  type ExpansionApiClient,
  type ExpansionBatchJob,
  type ExpansionMessageLog,
  type ExpansionPunchLog,
  type ExpansionWebhookDelivery,
  type WebhookDeliveryStatus,
  type WebhookEndpointConfig,
  type WebhookEventType,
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

type SimulatedFailureHttpStatus = 429 | 500 | 502 | 503 | 504;

interface ConnectorsOneRosterTabProps {
  language: 'ar' | 'en';
  messageLogs: ExpansionMessageLog[];
  punchLogs: ExpansionPunchLog[];
  apiClients: ExpansionApiClient[];
  batchJobs: ExpansionBatchJob[];
  webhookDeliveries?: ExpansionWebhookDelivery[];
  webhookSubscriptions?: WebhookEndpointConfig[];
  whatsappProviderMode?: 'sandbox' | 'live';
  onSendWhatsAppTest: (
    templateCode: string,
    recipientRef: string,
    bodyPreview: string,
    options?: { simulateFailure?: boolean }
  ) => void;
  onTransitionWhatsAppStatus?: (
    messageId: string,
    targetStatus: 'delivered_sandbox' | 'read' | 'failed'
  ) => void;
  onSimulatePunch: (deviceCode: string, externalUserCode: string, direction: 'check_in' | 'check_out') => void;
  onCreateClient: (name: string, scopes: string[]) => { clientId: string; clientSecret: string };
  onRevokeClient: (clientId: string) => void;
  onTriggerBatch: (dataset: ExpansionBatchJob['dataset'], format: 'csv' | 'json') => void;
  onToggleWebhookSubscription?: (subscriptionId: string) => void;
  onRetryWebhook?: (
    deliveryId: string,
    options?: { forceFail?: boolean; simulatedHttpStatus?: SimulatedFailureHttpStatus }
  ) => void;
  onRetryAllFailedWebhooks?: () => void;
  onSimulateWebhookDispatch?: (params: {
    eventType: WebhookEventType;
    forceFail: boolean;
    simulatedHttpStatus?: SimulatedFailureHttpStatus;
  }) => void;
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
  webhookDeliveries = [],
  webhookSubscriptions = [],
  whatsappProviderMode = 'sandbox',
  onSendWhatsAppTest,
  onTransitionWhatsAppStatus,
  onSimulatePunch,
  onCreateClient,
  onRevokeClient,
  onTriggerBatch,
  onToggleWebhookSubscription,
  onRetryWebhook,
  onRetryAllFailedWebhooks,
  onSimulateWebhookDispatch,
}: ConnectorsOneRosterTabProps) {
  const isAr = language === 'ar';
  const [waTemplate, setWaTemplate] = React.useState('attendance_absent_daily');
  const [waRecipient, setWaRecipient] = React.useState('+966 5X XXX 2040');
  const [waBodyDraft, setWaBodyDraft] = React.useState<string | null>(null);
  const selectedWaMeta = React.useMemo(() => getWhatsAppTemplateMeta(waTemplate), [waTemplate]);
  const waBody = waBodyDraft ?? (
    isAr
      ? (selectedWaMeta?.sampleBodyAr ?? 'تنبيه: تم تسجيل غياب الطالب في الحصة الأولى اليوم.')
      : (selectedWaMeta?.sampleBodyEn ?? 'Alert: Student marked absent for Period 1 today.')
  );
  const whatsappHealth = React.useMemo(
    () => computeWhatsAppHealthSummary(messageLogs),
    [messageLogs]
  );
  const WA_STATUS_LABEL: Record<ExpansionMessageLog['status'], { ar: string; en: string; tone: 'success' | 'primary' | 'danger' | 'neutral' }> = {
    delivered_sandbox: { ar: 'تم التسليم', en: 'Delivered', tone: 'success' },
    read: { ar: 'مقروء', en: 'Read', tone: 'primary' },
    queued: { ar: 'في الانتظار', en: 'Queued', tone: 'neutral' },
    failed: { ar: 'تعثر التسليم', en: 'Failed', tone: 'danger' },
  };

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
  const [whFilter, setWhFilter] = React.useState<'all' | WebhookDeliveryStatus>('all');
  const [whSearch, setWhSearch] = React.useState('');
  const [whSimEvent, setWhSimEvent] = React.useState<WebhookEventType>('finance.invoice_posted');
  const [whSimStatus, setWhSimStatus] = React.useState<SimulatedFailureHttpStatus>(503);
  const [inspectedWebhookId, setInspectedWebhookId] = React.useState<string | null>(null);

  const webhookHealth = React.useMemo(
    () => computeWebhookHealthSummary(webhookDeliveries),
    [webhookDeliveries]
  );

  const filteredWebhooks = React.useMemo(() => {
    const q = whSearch.trim().toLowerCase();
    return webhookDeliveries.filter((w) => {
      if (whFilter !== 'all' && w.status !== whFilter) return false;
      if (!q) return true;
      return (
        w.eventType.toLowerCase().includes(q) ||
        w.endpointUrl.toLowerCase().includes(q) ||
        w.payloadSummary.toLowerCase().includes(q) ||
        (w.integrationName ?? '').toLowerCase().includes(q)
      );
    });
  }, [webhookDeliveries, whFilter, whSearch]);

  const inspectedWebhook = React.useMemo(
    () => webhookDeliveries.find((w) => w.id === inspectedWebhookId) ?? null,
    [webhookDeliveries, inspectedWebhookId]
  );

  const inspectedPayloadJson = React.useMemo(() => {
    if (!inspectedWebhook) return null;
    return (
      inspectedWebhook.payloadJson ??
      buildWebhookPayloadEnvelope({
        deliveryId: inspectedWebhook.id,
        eventType: inspectedWebhook.eventType,
        summary: inspectedWebhook.payloadSummary,
        timestampIso: inspectedWebhook.lastAttemptAt,
      })
    );
  }, [inspectedWebhook]);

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
            <StatusText
              tone={whatsappProviderMode === 'live' ? 'success' : 'primary'}
              label={
                whatsappProviderMode === 'live'
                  ? (isAr ? 'متصل مباشر' : 'Meta Live')
                  : (isAr ? 'وضع تجريبي' : 'Sandbox')
              }
            />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-md border border-border bg-muted/30 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">{isAr ? 'الإجمالي' : 'Total'}</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{whatsappHealth.total}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">{isAr ? 'تم التسليم' : 'Delivered'}</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-success">{whatsappHealth.delivered}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">{isAr ? 'مقروء' : 'Read'}</p>
              <p className="font-mono text-sm font-semibold tabular-nums text-primary">{whatsappHealth.read}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">{isAr ? 'متعثر' : 'Failed'}</p>
              <p className={cn('font-mono text-sm font-semibold tabular-nums', whatsappHealth.failed > 0 ? 'text-danger' : 'text-foreground')}>
                {whatsappHealth.failed}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="wa-tpl">{isAr ? 'القالب المعتمد' : 'Template'}</Label>
              <NativeSelect
                id="wa-tpl"
                value={waTemplate}
                onChange={(e) => {
                  const nextCode = e.target.value;
                  setWaTemplate(nextCode);
                  setWaBodyDraft(null);
                }}
                className="mt-1 font-mono text-xs"
              >
                {WHATSAPP_TEMPLATE_CATALOG.map((tpl) => (
                  <option key={tpl.code} value={tpl.code}>
                    {tpl.code} — {isAr ? tpl.labelAr : tpl.labelEn}
                  </option>
                ))}
              </NativeSelect>
              {selectedWaMeta ? (
                <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                  {isAr ? 'المُشغّل الآلي: ' : 'Auto-trigger: '}
                  <span dir="ltr" className="inline-block">{selectedWaMeta.triggerEvent}</span>
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="wa-rec">{isAr ? 'المستلم' : 'Recipient'}</Label>
              <Input id="wa-rec" dir="ltr" value={waRecipient} onChange={(e) => setWaRecipient(e.target.value)} className="mt-1 font-mono" />
            </div>
          </div>
          <div>
            <Label htmlFor="wa-body">{isAr ? 'نص الرسالة' : 'Message Preview'}</Label>
            <Input id="wa-body" value={waBody} onChange={(e) => setWaBodyDraft(e.target.value)} className="mt-1" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!waRecipient.trim() || !waBody.trim()}
              onClick={() => onSendWhatsAppTest(waTemplate, waRecipient.trim(), waBody.trim(), { simulateFailure: false })}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isAr ? 'إرسال تجريبي عبر المنفذ' : 'Send Sandbox Alert'}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!waRecipient.trim() || !waBody.trim()}
              onClick={() => onSendWhatsAppTest(waTemplate, waRecipient.trim(), waBody.trim(), { simulateFailure: true })}
            >
              <Activity className="h-3.5 w-3.5 text-danger" />
              <span>{isAr ? 'محاكاة فشل' : 'Simulate Fail'}</span>
            </Button>
            <Button
              type="button"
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
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                exportStructuredTablePdf({
                  filename: `whatsapp-logs-${new Date().toISOString().slice(0, 10)}.pdf`,
                  language,
                  orientation: isAr ? 'portrait' : 'landscape',
                  titleAr: 'سجل إرسال رسائل واتساب',
                  titleEn: 'Manara ERP — WhatsApp Dispatch Log',
                  subtitleAr: `إجمالي الرسائل: ${messageLogs.length} · نسبة التسليم: ${whatsappHealth.deliveryRatePct}%`,
                  subtitleEn: `Total dispatches: ${messageLogs.length} | Delivery rate: ${whatsappHealth.deliveryRatePct}%`,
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
          <div className="divide-y divide-border border-t border-border pt-2 max-h-56 overflow-y-auto">
            {messageLogs.slice(0, 8).map((m) => {
              const statusMeta = WA_STATUS_LABEL[m.status] ?? { ar: m.status, en: m.status, tone: 'neutral' as const };
              return (
                <div key={m.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p dir="ltr" className="font-mono text-foreground">{m.templateCode} · {m.recipientLabel}</p>
                      <StatusText tone={statusMeta.tone} label={isAr ? statusMeta.ar : statusMeta.en} />
                    </div>
                    <p dir="auto" className="mt-0.5 text-muted-foreground truncate">{m.bodyPreview}</p>
                    {m.lastError ? (
                      <p dir="auto" className="mt-0.5 text-[11px] text-danger">{m.lastError}</p>
                    ) : null}
                  </div>
                  {onTransitionWhatsAppStatus ? (
                    <div className="flex items-center gap-1 shrink-0">
                      {m.status === 'failed' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onTransitionWhatsAppStatus(m.id, 'delivered_sandbox')}
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>{isAr ? 'إعادة' : 'Retry'}</span>
                        </Button>
                      ) : null}
                      {m.status === 'delivered_sandbox' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onTransitionWhatsAppStatus(m.id, 'read')}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{isAr ? 'مقروء' : 'Read'}</span>
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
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

      {/* Row 4: Webhook Delivery Logs & Retry Simulator */}
      <section className="rounded-lg border border-border bg-card p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Webhook className="h-4 w-4 text-primary" />
              {isAr
                ? 'سجل تسليم Webhooks ومحاكاة إعادة المحاولة للتكاملات الخارجية'
                : 'External ERP Webhook Delivery Logs & Retry Simulator'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isAr
                ? 'إدارة نقاط نهاية التكامل الخارجية الموقعة بـ HMAC-SHA256، محاكاة الأعطال، ومراجعة سجل المحاولات التصاعدية.'
                : 'Manage HMAC-SHA256 signed partner endpoints, simulate HTTP outages, inspect JSON payloads, and run exponential backoff retries.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRetryAllFailedWebhooks ? (
              <Button
                type="button"
                size="sm"
                disabled={webhookHealth.failed + webhookHealth.retrying === 0}
                onClick={onRetryAllFailedWebhooks}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? `إعادة إرسال المتعثرة (${webhookHealth.failed + webhookHealth.retrying})`
                    : `Retry All Failed (${webhookHealth.failed + webhookHealth.retrying})`}
                </span>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={filteredWebhooks.length === 0}
              onClick={() => {
                downloadUtf8Csv(
                  `webhook-deliveries-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildWebhookDeliveriesCsv(filteredWebhooks, language)
                );
                toast.success(isAr ? 'تم تصدير سجل Webhooks (CSV).' : 'Exported webhook deliveries to CSV.');
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>CSV</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={filteredWebhooks.length === 0}
              onClick={() => {
                exportStructuredTablePdf({
                  filename: `webhook-deliveries-${new Date().toISOString().slice(0, 10)}.pdf`,
                  language,
                  orientation: isAr ? 'portrait' : 'landscape',
                  titleAr: 'سجل تسليم أحداث Webhooks للتكاملات',
                  titleEn: 'Manara ERP — Webhook Delivery & Retry Audit',
                  subtitleAr: `نسبة النجاح: ${webhookHealth.successRatePct}% · متوسط الزمن: ${webhookHealth.avgLatencyMs}ms · الإجمالي: ${webhookHealth.total}`,
                  subtitleEn: `Success rate: ${webhookHealth.successRatePct}% | Avg latency: ${webhookHealth.avgLatencyMs}ms | Total: ${webhookHealth.total}`,
                  kpis: [
                    { labelAr: 'الإجمالي', labelEn: 'Total', value: String(webhookHealth.total) },
                    { labelAr: 'تم التسليم', labelEn: 'Delivered', value: String(webhookHealth.delivered) },
                    { labelAr: 'متعثرة / إعادة', labelEn: 'Failed / Retrying', value: String(webhookHealth.failed + webhookHealth.retrying) },
                    { labelAr: 'نسبة النجاح', labelEn: 'Success Rate', value: `${webhookHealth.successRatePct}%` },
                  ],
                  columns: [
                    { labelAr: 'التكامل والحدث', labelEn: 'Integration / Event', widthWeight: 22 },
                    { labelAr: 'نقطة النهاية', labelEn: 'Endpoint', widthWeight: 24 },
                    { labelAr: 'الملخص', labelEn: 'Payload', widthWeight: 22 },
                    { labelAr: 'HTTP', labelEn: 'HTTP', widthWeight: 8, align: 'end' },
                    { labelAr: 'المحاولات', labelEn: 'Attempts', widthWeight: 10, align: 'end' },
                    { labelAr: 'الحالة', labelEn: 'Status', widthWeight: 14 },
                  ],
                  rows: filteredWebhooks.map((w) => [
                    w.integrationName ? `${w.integrationName} (${w.eventType})` : w.eventType,
                    w.endpointUrl.replace(/^https?:\/\//, ''),
                    w.payloadSummary,
                    String(w.httpStatus),
                    `${w.attemptCount}/${w.maxAttempts}`,
                    w.status,
                  ]),
                });
                toast.success(isAr ? 'تم تنزيل تقرير Webhooks (PDF).' : 'Downloaded webhook delivery report PDF.');
              }}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>PDF</span>
            </Button>
          </div>
        </div>

        {/* External ERP Endpoint Subscriptions */}
        {webhookSubscriptions.length > 0 ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>{isAr ? 'نقاط نهاية التكاملات الخارجية الموقّعة (HMAC-SHA256)' : 'Configured External ERP Webhook Endpoints'}</span>
              </p>
              <span dir="ltr" className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground font-mono tabular-nums">
                {webhookSubscriptions.filter((s) => s.active).length}/{webhookSubscriptions.length}{' '}
                {isAr ? 'نشط' : 'active'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {webhookSubscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className={cn(
                    'rounded-lg border p-3.5 transition-colors space-y-2',
                    sub.active
                      ? 'border-border bg-muted/20'
                      : 'border-warning/40 bg-[var(--warning-surface)]/40'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold text-foreground truncate">{sub.integrationName}</p>
                        <StatusText
                          tone={sub.active ? 'success' : 'warning'}
                          label={sub.active ? (isAr ? 'مفعّل' : 'Active') : isAr ? 'متوقف مؤقتاً' : 'Paused'}
                        />
                      </div>
                      <p dir="ltr" className="mt-0.5 font-mono text-[11px] text-muted-foreground truncate">
                        {sub.endpointUrl}
                      </p>
                    </div>
                    {onToggleWebhookSubscription ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onToggleWebhookSubscription(sub.id)}
                      >
                        {sub.active ? (
                          <PauseCircle className="h-3.5 w-3.5 text-warning" />
                        ) : (
                          <PlayCircle className="h-3.5 w-3.5 text-success" />
                        )}
                        <span>{sub.active ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Resume'}</span>
                      </Button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <div className="flex flex-wrap items-center gap-1" dir="ltr">
                      {sub.subscribedEvents.map((ev) => (
                        <span
                          key={ev}
                          className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                    <span dir="ltr" className="font-mono text-[10px] text-muted-foreground">
                      {sub.secretHint}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Configurable Dispatch & Failure Simulator Bar */}
        {onSimulateWebhookDispatch ? (
          <div className="rounded-lg border border-border bg-muted/30 p-3.5 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Label htmlFor="wh-sim-event" className="text-[11px]">
                  {isAr ? 'الحدث الخارجي للاختبار' : 'Dispatch Event Type'}
                </Label>
                <NativeSelect
                  id="wh-sim-event"
                  aria-label={isAr ? 'نوع حدث الاختبار' : 'Webhook event type'}
                  value={whSimEvent}
                  onChange={(e) => setWhSimEvent(e.target.value as WebhookEventType)}
                  className="mt-1 h-8 w-56 sm:w-60 font-mono text-xs"
                >
                  <option value="finance.invoice_posted">finance.invoice_posted</option>
                  <option value="oneroster.batch_completed">oneroster.batch_completed</option>
                  <option value="student.enrolled">student.enrolled</option>
                  <option value="transport.boarding">transport.boarding</option>
                  <option value="transport.delay">transport.delay</option>
                  <option value="cover.assigned">cover.assigned</option>
                  <option value="attendance.punch">attendance.punch</option>
                  <option value="announcement.reminder">announcement.reminder</option>
                  <option value="early_warning.triggered">early_warning.triggered</option>
                  <option value="portal.excuse_submitted">portal.excuse_submitted</option>
                  <option value="portal.excuse_reviewed">portal.excuse_reviewed</option>
                </NativeSelect>
              </div>

              <div>
                <Label htmlFor="wh-sim-status" className="text-[11px]">
                  {isAr ? 'رمز العطل المحاكى' : 'Simulated Failure HTTP'}
                </Label>
                <NativeSelect
                  id="wh-sim-status"
                  aria-label={isAr ? 'رمز HTTP للفشل' : 'Simulated HTTP failure code'}
                  value={String(whSimStatus)}
                  onChange={(e) => setWhSimStatus(Number(e.target.value) as SimulatedFailureHttpStatus)}
                  className="mt-1 h-8 w-52 sm:w-56 font-mono text-xs"
                >
                  <option value="503">503 Service Unavailable</option>
                  <option value="502">502 Bad Gateway</option>
                  <option value="429">429 Rate Limit</option>
                  <option value="504">504 Gateway Timeout</option>
                  <option value="500">500 Internal Error</option>
                </NativeSelect>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onSimulateWebhookDispatch({
                    eventType: whSimEvent,
                    forceFail: false,
                  })
                }
              >
                <Send className="h-3.5 w-3.5 text-success" />
                <span>{isAr ? 'إرسال اختبار 200' : 'Test 200 Dispatch'}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  onSimulateWebhookDispatch({
                    eventType: whSimEvent,
                    forceFail: true,
                    simulatedHttpStatus: whSimStatus,
                  })
                }
              >
                <Activity className="h-3.5 w-3.5 text-danger" />
                <span>{isAr ? `محاكاة فشل (${whSimStatus})` : `Simulate Fail (${whSimStatus})`}</span>
              </Button>
            </div>
          </div>
        ) : null}

        {/* Webhook Health KPI Strip + Search & Status Filter */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{isAr ? 'إجمالي الإرسالات' : 'Total Dispatches'}</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">{webhookHealth.total}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{isAr ? 'مسلّمة بنجاح' : 'Delivered'}</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-success">{webhookHealth.delivered}</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{isAr ? 'فاشلة / قيد الإعادة' : 'Failed / Retrying'}</p>
              <p
                className={cn(
                  'font-mono text-lg font-semibold tabular-nums',
                  webhookHealth.failed + webhookHealth.retrying > 0 ? 'text-warning' : 'text-foreground'
                )}
              >
                {webhookHealth.failed + webhookHealth.retrying}
              </p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{isAr ? 'نسبة التسليم' : 'Success Rate'}</p>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">{webhookHealth.successRatePct}%</p>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{isAr ? 'متوسط الاستجابة' : 'Avg Latency'}</p>
              <p dir="ltr" className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {webhookHealth.avgLatencyMs}ms
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={whSearch}
                onChange={(e) => setWhSearch(e.target.value)}
                placeholder={isAr ? 'بحث بالتكامل أو الحدث أو المسار...' : 'Search integration, event, or endpoint...'}
                className="ps-8 h-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label={isAr ? 'تصفية Webhooks' : 'Filter webhooks'}>
              {(['all', 'delivered', 'failed', 'retrying'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setWhFilter(st)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                    whFilter === st ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {st === 'all'
                    ? isAr ? 'الكل' : 'All'
                    : st === 'delivered'
                      ? isAr ? 'مسلّمة' : 'Delivered'
                      : st === 'failed'
                        ? isAr ? 'فاشلة' : 'Failed'
                        : isAr ? 'قيد الإعادة' : 'Retrying'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Webhook Delivery Table */}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[860px] text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التكامل والحدث' : 'Integration & Event'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحمولة / التفاصيل' : 'Payload Summary'}</th>
                <th className="px-4 py-2.5 text-end font-medium">HTTP</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المحاولات' : 'Attempts'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredWebhooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    {isAr ? 'لا توجد سجلات مطابقة للتصفية الحالية.' : 'No webhook deliveries match the selected filter.'}
                  </td>
                </tr>
              ) : (
                filteredWebhooks.map((w) => (
                  <tr key={w.id} className="hover:bg-muted/25 transition-colors">
                    <td className="px-4 py-3">
                      {w.integrationName ? (
                        <p className="font-medium text-foreground">{w.integrationName}</p>
                      ) : null}
                      <p dir="ltr" className="font-mono font-semibold text-primary">
                        {w.eventType}
                      </p>
                      <p dir="ltr" className="font-mono text-[11px] text-muted-foreground truncate max-w-[260px]">
                        {w.endpointUrl}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{w.payloadSummary}</p>
                      {w.errorMessage ? (
                        <p className="mt-0.5 text-[11px] text-danger">{w.errorMessage}</p>
                      ) : null}
                      {w.nextRetryAt ? (
                        <p dir="ltr" className="mt-0.5 font-mono text-[11px] text-warning">
                          Next retry: {w.nextRetryAt.replace('T', ' ').slice(0, 19)}
                        </p>
                      ) : !w.errorMessage ? (
                        <p dir="ltr" className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {w.lastAttemptAt.replace('T', ' ').slice(0, 19)} · {w.latencyMs}ms
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-end font-mono tabular-nums text-foreground">
                      <span dir="ltr">{w.httpStatus}</span>
                    </td>
                    <td className="px-4 py-3 text-end font-mono tabular-nums text-muted-foreground">
                      <span dir="ltr">{w.attemptCount}/{w.maxAttempts}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusText
                        tone={w.status === 'delivered' ? 'success' : w.status === 'retrying' ? 'warning' : 'danger'}
                        label={
                          w.status === 'delivered'
                            ? isAr ? 'مسلّم' : 'Delivered'
                            : w.status === 'retrying'
                              ? isAr ? 'إعادة مجدولة' : 'Retrying'
                              : isAr ? 'فشل' : 'Failed'
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setInspectedWebhookId(w.id)}
                        >
                          <Code2 className="h-3 w-3" />
                          <span>{isAr ? 'فحص' : 'Inspect'}</span>
                        </Button>
                        {onRetryWebhook ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant={w.status === 'delivered' ? 'outline' : 'default'}
                              onClick={() => onRetryWebhook(w.id, { forceFail: false })}
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>{isAr ? 'إعادة الآن' : 'Retry Now'}</span>
                            </Button>
                            {w.status === 'delivered' ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  onRetryWebhook(w.id, {
                                    forceFail: true,
                                    simulatedHttpStatus: whSimStatus,
                                  })
                                }
                              >
                                <span>{isAr ? 'محاكاة تعثر' : 'Force Fail'}</span>
                              </Button>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Signed Payload & Retry Attempt Inspector Dialog */}
      <Dialog
        open={Boolean(inspectedWebhook)}
        onOpenChange={(open) => {
          if (!open) setInspectedWebhookId(null);
        }}
      >
        <DialogContent
          className="max-w-2xl"
          title={
            inspectedWebhook
              ? isAr
                ? `فحص تسليم Webhook · ${inspectedWebhook.eventType}`
                : `Webhook Payload & Attempt Inspector · ${inspectedWebhook.eventType}`
              : ''
          }
          description={inspectedWebhook?.endpointUrl ?? ''}
        >
          {inspectedWebhook ? (
            <div className="space-y-4 text-xs">
              {/* Summary Badges */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 rounded-lg border border-border bg-muted/30 p-3">
                <div className="col-span-2 sm:col-span-2 min-w-0">
                  <p className="text-[11px] text-muted-foreground">{isAr ? 'التكامل' : 'Integration'}</p>
                  <p className="font-medium text-foreground">
                    {inspectedWebhook.integrationName ?? 'External ERP'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">HTTP</p>
                  <p className="font-mono font-semibold text-foreground tabular-nums text-start">
                    <span dir="ltr">{inspectedWebhook.httpStatus}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">{isAr ? 'المحاولات' : 'Attempts'}</p>
                  <p className="font-mono font-semibold text-foreground tabular-nums text-start">
                    <span dir="ltr">{inspectedWebhook.attemptCount}/{inspectedWebhook.maxAttempts}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">{isAr ? 'زمن الاستجابة' : 'Latency'}</p>
                  <p className="font-mono font-semibold text-foreground tabular-nums text-start">
                    <span dir="ltr">{inspectedWebhook.latencyMs}ms</span>
                  </p>
                </div>
              </div>

              {/* HMAC Signature Header */}
              <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {isAr ? 'توقيع الأمان (X-Manara-Signature)' : 'Security Signature (X-Manara-Signature)'}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const sig = inspectedWebhook.signatureHeader ?? 'sha256=sandbox_verified';
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        void navigator.clipboard.writeText(sig);
                      }
                      toast.success(isAr ? 'تم نسخ التوقيع الرقمي.' : 'Copied HMAC signature.');
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    <span>{isAr ? 'نسخ' : 'Copy'}</span>
                  </Button>
                </div>
                <p dir="ltr" className="font-mono text-[11px] break-all text-muted-foreground text-start">
                  {inspectedWebhook.signatureHeader ?? 'sha256=9c441e82b5012a43c90e64e2f4b180e7'}
                </p>
              </div>

              {/* JSON Envelope */}
              <div className="space-y-1.5">
                <p className="font-medium text-foreground">
                  {isAr ? 'محتوى الحمولة المرسلة (Signed JSON Envelope)' : 'Signed JSON Payload Envelope'}
                </p>
                <pre
                  dir="ltr"
                  className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/50 p-3 font-mono text-[11px] text-foreground"
                >
                  {JSON.stringify(inspectedPayloadJson, null, 2)}
                </pre>
              </div>

              {/* Retry Attempt Timeline */}
              <div className="space-y-2">
                <p className="font-medium text-foreground">
                  {isAr ? 'سجل المحاولات التصاعدي (Exponential Backoff)' : 'Delivery & Exponential Backoff Timeline'}
                </p>
                <div className="divide-y divide-border rounded-lg border border-border max-h-48 overflow-y-auto">
                  {(inspectedWebhook.attemptHistory && inspectedWebhook.attemptHistory.length > 0
                    ? inspectedWebhook.attemptHistory
                    : [
                        {
                          attempt: inspectedWebhook.attemptCount,
                          httpStatus: inspectedWebhook.httpStatus,
                          status: inspectedWebhook.status,
                          latencyMs: inspectedWebhook.latencyMs,
                          timestamp: inspectedWebhook.lastAttemptAt,
                          note: inspectedWebhook.errorMessage ?? `HTTP ${inspectedWebhook.httpStatus}`,
                        },
                      ]
                  ).map((entry) => (
                    <div key={`${entry.attempt}-${entry.timestamp}`} className="flex items-start justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span dir="ltr" className="font-mono font-semibold text-foreground">
                            #{entry.attempt} · HTTP {entry.httpStatus}
                          </span>
                          <StatusText
                            tone={entry.status === 'delivered' ? 'success' : entry.status === 'retrying' ? 'warning' : 'danger'}
                            label={
                              entry.status === 'delivered'
                                ? isAr ? 'مسلّم' : 'Delivered'
                                : entry.status === 'retrying'
                                  ? isAr ? 'إعادة مجدولة' : 'Retrying'
                                  : isAr ? 'فشل' : 'Failed'
                            }
                          />
                        </div>
                        <p dir="auto" className="text-muted-foreground">{entry.note}</p>
                      </div>
                      <div className="text-end shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                        <p><span dir="ltr">{entry.latencyMs}ms</span></p>
                        <p><span dir="ltr">{entry.timestamp.replace('T', ' ').slice(0, 19)}</span></p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Inspector Actions */}
              {onRetryWebhook ? (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onRetryWebhook(inspectedWebhook.id, {
                        forceFail: true,
                        simulatedHttpStatus: whSimStatus,
                      })
                    }
                  >
                    <Activity className="h-3.5 w-3.5 text-danger" />
                    <span>{isAr ? `محاكاة فشل (${whSimStatus})` : `Simulate Failure (${whSimStatus})`}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onRetryWebhook(inspectedWebhook.id, { forceFail: false })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'إعادة التسليم الآن (200)' : 'Retry Delivery Now (200)'}</span>
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
