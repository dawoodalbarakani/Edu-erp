'use client';

import * as React from 'react';
import { Activity, BellRing, FileDiff, ShieldCheck } from 'lucide-react';
import {
  computeJsonDiff,
  type AuditDiffEntry,
  type NotificationRuleDef,
  type SystemLogEntry,
} from '@manara/core';
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  Input,
  Label,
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

export function ObservabilityPage() {
  const { language } = useErp();
  const { auditDiffs, systemLogs, notificationRules, saveNotificationRule, interpolate } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  const [selectedAudit, setSelectedAudit] = React.useState<AuditDiffEntry | null>(null);
  const [logLevelFilter, setLogLevelFilter] = React.useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [editingRule, setEditingRule] = React.useState<NotificationRuleDef | null>(null);

  const filteredLogs = React.useMemo(
    () => (logLevelFilter === 'all' ? systemLogs : systemLogs.filter((l) => l.level === logLevelFilter)),
    [logLevelFilter, systemLogs]
  );

  const auditColumns: DynamicTableColumn<AuditDiffEntry>[] = React.useMemo(
    () => [
      {
        id: 'timestamp',
        header: language === 'ar' ? 'الوقت' : 'Timestamp',
        sortable: true,
        accessor: (a) => a.timestamp,
        cell: (a) => <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">{a.timestamp}</span>,
      },
      {
        id: 'actor',
        header: language === 'ar' ? 'المنفذ' : 'Actor',
        accessor: (a) => a.actorName,
        cell: (a) => (
          <div>
            <div className="text-xs font-medium text-foreground">{a.actorName}</div>
            <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">{a.actorRole}</div>
          </div>
        ),
      },
      {
        id: 'action',
        header: language === 'ar' ? 'العملية والكيان' : 'Action & Entity',
        accessor: (a) => `${a.action} ${a.entityId}`,
        cell: (a) => (
          <div>
            <div dir="ltr" className="font-mono text-xs font-semibold text-primary text-start">{a.action}</div>
            <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">
              {a.entityType} · {a.entityId}
            </div>
          </div>
        ),
      },
      {
        id: 'summary',
        header: language === 'ar' ? 'الملخص' : 'Summary',
        accessor: (a) => (language === 'ar' ? a.summaryAr : a.summaryEn),
        cell: (a) => <span className="text-xs text-foreground">{language === 'ar' ? a.summaryAr : a.summaryEn}</span>,
      },
      {
        id: 'diff',
        header: language === 'ar' ? 'المقارنة' : 'Diff',
        cell: (a) => (
          <Button variant="outline" size="sm" onClick={() => setSelectedAudit(a)} data-testid={`inspect-diff-${a.id}`}>
            <FileDiff className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'فحص التغييرات' : 'Inspect Diff'}</span>
          </Button>
        ),
      },
    ],
    [language]
  );

  const logColumns: DynamicTableColumn<SystemLogEntry>[] = React.useMemo(
    () => [
      {
        id: 'ts',
        header: language === 'ar' ? 'الوقت' : 'Timestamp',
        sortable: true,
        accessor: (l) => l.timestamp,
        cell: (l) => <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">{l.timestamp}</span>,
      },
      {
        id: 'level',
        header: language === 'ar' ? 'المستوى' : 'Level',
        accessor: (l) => l.level,
        cell: (l) => (
          <StatusText
            tone={l.level === 'error' ? 'danger' : l.level === 'warn' ? 'warning' : 'success'}
            label={l.level.toUpperCase()}
          />
        ),
      },
      {
        id: 'endpoint',
        header: language === 'ar' ? 'المسار والطلب' : 'Endpoint',
        accessor: (l) => `${l.method} ${l.path}`,
        cell: (l) => (
          <div dir="ltr" className="font-mono text-xs text-foreground text-start">
            <span className="font-semibold text-primary">{l.method}</span> {l.path}
          </div>
        ),
      },
      {
        id: 'status',
        header: language === 'ar' ? 'الحالة والزمن' : 'Status / Latency',
        sortable: true,
        accessor: (l) => l.durationMs,
        cell: (l) => (
          <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">
            {l.statusCode} · {l.durationMs}ms
          </span>
        ),
      },
      {
        id: 'msg',
        header: language === 'ar' ? 'الرسالة' : 'Message',
        accessor: (l) => l.message,
        cell: (l) => <span className="text-xs text-foreground">{l.message}</span>,
      },
    ],
    [language]
  );

  const selectedDiffRows = React.useMemo(
    () => (selectedAudit ? computeJsonDiff(selectedAudit.beforeJson, selectedAudit.afterJson) : []),
    [selectedAudit]
  );

  const activeNotifCount = notificationRules.filter((n) => n.isActive).length;
  const warnErrorCount = systemLogs.filter((l) => l.level !== 'info').length;

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'التدقيق العميق، سجلات النظام، ومحرك الإشعارات' : 'Audit Diff Inspector, System Logs & Notification Rules'}
        subtitle={
          language === 'ar'
            ? 'تتبع كل تغيير بالقبل والبعد في سجل التدقيق غير القابل للتعديل، مراقبة طلبات الخادم، وإدارة قنوات وقوالب الإشعارات'
            : 'Inspect immutable field-level before/after JSON diffs, filter structured runtime logs, and manage multi-channel notification templates'
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'سجلات التدقيق الموثقة' : 'Audit Diff Records', value: auditDiffs.length, tone: 'primary' },
          { label: language === 'ar' ? 'سجلات التشغيل' : 'Runtime Log Events', value: systemLogs.length },
          { label: language === 'ar' ? 'تحذيرات وأخطاء' : 'Warnings & Errors', value: warnErrorCount, tone: warnErrorCount > 0 ? 'warning' : 'success' },
          { label: language === 'ar' ? 'قواعد الإشعارات النشطة' : 'Active Alert Rules', value: `${activeNotifCount}/${notificationRules.length}`, tone: 'success' },
        ]}
      />

      <Tabs defaultValue="audit">
        <TabsList>
          <TabsTrigger value="audit">{language === 'ar' ? 'مفتش فروقات التدقيق (Audit Diff)' : 'Audit Diff Inspector'}</TabsTrigger>
          <TabsTrigger value="logs">{language === 'ar' ? 'سجلات النظام (System Logs)' : 'System Runtime Logs'}</TabsTrigger>
          <TabsTrigger value="notifications">{language === 'ar' ? 'قواعد وقوالب الإشعارات' : 'Notification Rules'}</TabsTrigger>
        </TabsList>

        <TabsContent value="audit">
          <DynamicDataTable
            data={auditDiffs}
            columns={auditColumns}
            language={language}
            searchAccessor={(a) => `${a.actorName} ${a.action} ${a.entityId} ${a.summaryEn} ${a.summaryAr}`}
            searchPlaceholder={language === 'ar' ? 'ابحث في سجل التدقيق...' : 'Search audit diffs...'}
            onRowClick={(row) => setSelectedAudit(row)}
            exportFilename="manara-audit-diffs"
          />
        </TabsContent>

        <TabsContent value="logs">
          <DynamicDataTable
            data={filteredLogs}
            columns={logColumns}
            language={language}
            searchAccessor={(l) => `${l.method} ${l.path} ${l.message} ${l.correlationId}`}
            searchPlaceholder={language === 'ar' ? 'ابحث بالمسار أو رمز التتبع...' : 'Search path, message, or correlation ID...'}
            filterValue={logLevelFilter}
            onFilterChange={(val) => setLogLevelFilter(val as typeof logLevelFilter)}
            filterOptions={[
              { value: 'all', label: language === 'ar' ? 'الكل' : 'All' },
              { value: 'info', label: 'INFO' },
              { value: 'warn', label: 'WARN' },
              { value: 'error', label: 'ERROR' },
            ]}
            exportFilename="manara-system-logs"
          />
        </TabsContent>

        <TabsContent value="notifications" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notificationRules.map((rule) => (
            <Card key={rule.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <BellRing className="h-4 w-4 text-primary shrink-0" />
                      <span className="font-semibold text-sm text-foreground truncate">
                        {language === 'ar' ? rule.nameAr : rule.nameEn}
                      </span>
                    </div>
                    <div dir="ltr" className="font-mono text-[11px] text-muted-foreground mt-0.5 text-start">
                      {rule.code} · {rule.eventKey}
                    </div>
                  </div>
                  <Switch
                    checked={rule.isActive}
                    onCheckedChange={(checked) =>
                      confirmOperation({
                        title: isAr ? 'تأكيد تعديل قاعدة الإشعار' : 'Confirm Notification Rule Toggle',
                        description: isAr
                          ? `${checked ? 'تفعيل' : 'إيقاف'} قاعدة الإشعار "${rule.nameAr}"؟`
                          : `${checked ? 'Enable' : 'Disable'} notification rule "${rule.nameEn}"?`,
                        destructive: !checked,
                        onConfirm: () => saveNotificationRule({ ...rule, isActive: checked }),
                      })
                    }
                    aria-label={rule.code}
                  />
                </div>

                <div className="rounded-md border border-border bg-muted/25 p-3 text-xs space-y-1">
                  <div className="font-medium text-foreground">
                    {interpolate(language === 'ar' ? rule.subjectAr : rule.subjectEn)}
                  </div>
                  <div className="text-muted-foreground">
                    {interpolate(language === 'ar' ? rule.bodyAr : rule.bodyEn)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {(['in_app', 'email', 'sms'] as const).map((ch) => {
                      const active = rule.channels.includes(ch);
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            const nextChannels = active
                              ? rule.channels.filter((c) => c !== ch)
                              : [...rule.channels, ch];
                            saveNotificationRule({
                              ...rule,
                              channels: nextChannels.length > 0 ? nextChannels : ['in_app'],
                            });
                          }}
                          className={`rounded border px-2 py-0.5 text-[11px] font-mono uppercase cursor-pointer transition-colors ${
                            active
                              ? 'border-primary bg-accent text-accent-foreground font-semibold'
                              : 'border-border bg-card text-muted-foreground'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setEditingRule(rule)}>
                    {language === 'ar' ? 'تحرير القالب' : 'Edit Template'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <SlideOverDrawer
        open={Boolean(selectedAudit)}
        onOpenChange={(open) => {
          if (!open) setSelectedAudit(null);
        }}
        title={selectedAudit ? selectedAudit.action : ''}
        description={selectedAudit ? `${selectedAudit.entityType} · ${selectedAudit.entityId} · ${selectedAudit.correlationId}` : ''}
      >
        {selectedAudit ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/20 p-3.5 text-xs space-y-1">
              <div className="font-semibold text-foreground">
                {language === 'ar' ? selectedAudit.summaryAr : selectedAudit.summaryEn}
              </div>
              <div className="text-muted-foreground flex items-center justify-between">
                <span>{selectedAudit.actorName} ({selectedAudit.actorRole})</span>
                <span dir="ltr" className="font-mono tabular-nums">{selectedAudit.timestamp}</span>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>{language === 'ar' ? 'جدول الفروقات الحقلية (قبل / بعد)' : 'Field-Level Before / After Diff'}</span>
              </div>
              <div className="rounded-lg border border-border overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                      <th className="px-3 py-2 text-start font-medium">{language === 'ar' ? 'الحقل' : 'Field'}</th>
                      <th className="px-3 py-2 text-start font-medium">{language === 'ar' ? 'القيمة السابقة' : 'Before'}</th>
                      <th className="px-3 py-2 text-start font-medium">{language === 'ar' ? 'القيمة الجديدة' : 'After'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {selectedDiffRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-center text-muted-foreground">
                          {language === 'ar' ? 'لا توجد فروقات مسجلة.' : 'No field-level changes.'}
                        </td>
                      </tr>
                    ) : (
                      selectedDiffRows.map((d) => (
                        <tr key={d.field}>
                          <td className="px-3 py-2 font-mono font-medium text-foreground">
                            <span dir="ltr">{d.field}</span>
                          </td>
                          <td className="px-3 py-2 font-mono text-destructive">
                            <span dir="ltr">{d.before}</span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[var(--success)]">
                            <span dir="ltr">{d.after}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground mb-1">Before JSON</div>
                <pre dir="ltr" className="rounded-md border border-border bg-muted/30 p-3 font-mono text-[11px] overflow-x-auto text-start">
                  {JSON.stringify(selectedAudit.beforeJson, null, 2)}
                </pre>
              </div>
              <div>
                <div className="text-[11px] font-medium text-muted-foreground mb-1">After JSON</div>
                <pre dir="ltr" className="rounded-md border border-border bg-muted/30 p-3 font-mono text-[11px] overflow-x-auto text-start">
                  {JSON.stringify(selectedAudit.afterJson, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </SlideOverDrawer>

      <Dialog
        open={Boolean(editingRule)}
        onOpenChange={(open) => {
          if (!open) setEditingRule(null);
        }}
      >
        <DialogContent title={language === 'ar' ? 'تحرير قالب الإشعار' : 'Edit Notification Template'}>
          {editingRule ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{language === 'ar' ? 'العنوان (AR)' : 'Subject (AR)'}</Label>
                  <Input
                    value={editingRule.subjectAr}
                    onChange={(e) => setEditingRule({ ...editingRule, subjectAr: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'العنوان (EN)' : 'Subject (EN)'}</Label>
                  <Input
                    dir="ltr"
                    value={editingRule.subjectEn}
                    onChange={(e) => setEditingRule({ ...editingRule, subjectEn: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>{language === 'ar' ? 'النص (AR)' : 'Body (AR)'}</Label>
                <Textarea
                  value={editingRule.bodyAr}
                  onChange={(e) => setEditingRule({ ...editingRule, bodyAr: e.target.value })}
                />
              </div>
              <div>
                <Label>{language === 'ar' ? 'النص (EN)' : 'Body (EN)'}</Label>
                <Textarea
                  dir="ltr"
                  value={editingRule.bodyEn}
                  onChange={(e) => setEditingRule({ ...editingRule, bodyEn: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditingRule(null)}>
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  onClick={() => {
                    confirmOperation({
                      title: isAr ? 'تأكيد حفظ قالب الإشعار' : 'Confirm Notification Template Save',
                      description: isAr
                        ? `حفظ تعديلات قالب الإشعار "${editingRule.nameAr}"؟`
                        : `Save changes to notification template "${editingRule.nameEn}"?`,
                      destructive: false,
                      onConfirm: () => {
                        saveNotificationRule(editingRule);
                        setEditingRule(null);
                      },
                    });
                  }}
                >
                  <Activity className="h-4 w-4" />
                  <span>{language === 'ar' ? 'حفظ القالب' : 'Save Template'}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
