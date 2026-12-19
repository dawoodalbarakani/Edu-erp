'use client';

import * as React from 'react';
import { Braces, Globe2, MessageSquareCode, Plus, Sliders } from 'lucide-react';
import type {
  GlobalConfigEntry,
  GlobalVariableEntry,
  LocalizationOverrideEntry,
  SystemMessageEntry,
} from '@manara/core';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { DynamicDataTable, DynamicForm, MetricStrip, type DynamicTableColumn } from '@manara/ui';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useCore } from '../hooks/use-core-store';
import { CoreSubnav } from './core-subnav';

export function ConfigLocalizationPage() {
  const { language, branches, selectedBranchId } = useErp();
  const {
    configs,
    variables,
    localizationOverrides,
    systemMessages,
    interpolate,
    saveGlobalConfig,
    saveGlobalVariable,
    saveLocalizationOverride,
    saveSystemMessage,
  } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  const [configModalOpen, setConfigModalOpen] = React.useState(false);
  const [editingConfig, setEditingConfig] = React.useState<GlobalConfigEntry | null>(null);

  const [varModalOpen, setVarModalOpen] = React.useState(false);
  const [editingVar, setEditingVar] = React.useState<GlobalVariableEntry | null>(null);
  const [varBranchTarget, setVarBranchTarget] = React.useState<string>(
    selectedBranchId === 'all' ? branches[0]?.id || 'br-riyadh' : selectedBranchId
  );
  const [varBranchValue, setVarBranchValue] = React.useState('');

  const [locModalOpen, setLocModalOpen] = React.useState(false);
  const [locForm, setLocForm] = React.useState<Record<string, string | number | boolean>>({
    key: '',
    moduleCode: 'core',
    ar: '',
    en: '',
  });

  const [msgModalOpen, setMsgModalOpen] = React.useState(false);
  const [editingMsg, setEditingMsg] = React.useState<SystemMessageEntry | null>(null);

  const [sampleTemplate, setSampleTemplate] = React.useState(
    '{{org.name}} · {{academic.year}} ({{academic.term}}) — Tax ID {{org.tax_no}} · Contact {{support.registrar_email}}'
  );

  const openConfigModal = (entry?: GlobalConfigEntry) => {
    setEditingConfig(
      entry ?? {
        id: `cfg-${Date.now()}`,
        key: '',
        category: 'general',
        labelEn: '',
        labelAr: '',
        valueType: 'string',
        value: '',
        branchId: 'all',
        updatedAt: new Date().toISOString().slice(0, 10),
      }
    );
    setConfigModalOpen(true);
  };

  const openVarModal = (entry?: GlobalVariableEntry) => {
    const target = entry ?? {
      id: `var-${Date.now()}`,
      key: '',
      labelEn: '',
      labelAr: '',
      value: '',
      branchOverride: {},
      descriptionEn: '',
      descriptionAr: '',
    };
    setEditingVar(target);
    const branchId = selectedBranchId === 'all' ? branches[0]?.id || 'br-riyadh' : selectedBranchId;
    setVarBranchTarget(branchId);
    setVarBranchValue(target.branchOverride[branchId] ?? '');
    setVarModalOpen(true);
  };

  const configColumns: DynamicTableColumn<GlobalConfigEntry>[] = React.useMemo(
    () => [
      {
        id: 'key',
        header: language === 'ar' ? 'المفتاح' : 'Config Key',
        sortable: true,
        accessor: (c) => c.key,
        cell: (c) => (
          <div>
            <div dir="ltr" className="font-mono text-xs font-medium text-foreground text-start">{c.key}</div>
            <div className="text-[11px] text-muted-foreground">{language === 'ar' ? c.labelAr : c.labelEn}</div>
          </div>
        ),
      },
      {
        id: 'category',
        header: language === 'ar' ? 'التصنيف' : 'Category',
        accessor: (c) => c.category,
        cell: (c) => <span className="text-xs capitalize text-muted-foreground">{c.category}</span>,
      },
      {
        id: 'value',
        header: language === 'ar' ? 'القيمة الحالية' : 'Value',
        accessor: (c) => c.value,
        cell: (c) => (
          <div className="flex items-center gap-2">
            <span dir="ltr" className="font-mono text-xs font-semibold text-primary">{c.value}</span>
            <span className="text-[11px] text-muted-foreground">({c.valueType})</span>
          </div>
        ),
      },
      {
        id: 'updated',
        header: language === 'ar' ? 'آخر تحديث' : 'Updated',
        accessor: (c) => c.updatedAt,
        cell: (c) => <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">{c.updatedAt}</span>,
      },
      {
        id: 'actions',
        header: language === 'ar' ? 'إجراء' : 'Edit',
        cell: (c) => (
          <Button variant="outline" size="sm" onClick={() => openConfigModal(c)}>
            {language === 'ar' ? 'تعديل' : 'Edit'}
          </Button>
        ),
      },
    ],
    [language]
  );

  const interpolatedPreview = React.useMemo(() => interpolate(sampleTemplate), [interpolate, sampleTemplate]);

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'الإعدادات العامة والمتغيرات واللغات والرسائل' : 'Global Config, Variables, Localization & Messages'}
        subtitle={
          language === 'ar'
            ? 'إدارة إعدادات المؤسسة المركزية، المتغيرات الديناميكية حسب الفرع، تجاوزات القاموس الثنائي اللغة، وقوالب رسائل النظام'
            : 'Control institutional settings, branch-overridable global variables, bilingual localization dictionaries, and standardized system messages'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => openVarModal()}>
              <Braces className="h-4 w-4" />
              <span>{language === 'ar' ? 'متغير عام جديد' : 'New Variable'}</span>
            </Button>
            <Button onClick={() => openConfigModal()}>
              <Plus className="h-4 w-4" />
              <span>{language === 'ar' ? 'إعداد جديد' : 'New Config'}</span>
            </Button>
          </div>
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'مفاتيح الإعداد العام' : 'Global Configs', value: configs.length, tone: 'primary' },
          { label: language === 'ar' ? 'المتغيرات الديناميكية' : 'Template Variables', value: variables.length },
          { label: language === 'ar' ? 'تجاوزات الترجمة' : 'Locale Overrides', value: localizationOverrides.length, tone: 'success' },
          { label: language === 'ar' ? 'قوالب رسائل النظام' : 'System Messages', value: systemMessages.length },
        ]}
      />

      <Tabs defaultValue="configs">
        <TabsList>
          <TabsTrigger value="configs">{language === 'ar' ? 'الإعدادات العامة' : 'Global Configs'}</TabsTrigger>
          <TabsTrigger value="variables">{language === 'ar' ? 'المتغيرات وتجاوز الفروع' : 'Global Variables'}</TabsTrigger>
          <TabsTrigger value="localization">{language === 'ar' ? 'اللغات وتجاوزات الترجمة' : 'Localization & Languages'}</TabsTrigger>
          <TabsTrigger value="messages">{language === 'ar' ? 'كتالوج رسائل النظام' : 'System Messages'}</TabsTrigger>
        </TabsList>

        <TabsContent value="configs">
          <DynamicDataTable
            data={configs}
            columns={configColumns}
            language={language}
            searchAccessor={(c) => `${c.key} ${c.labelAr} ${c.labelEn} ${c.value}`}
            searchPlaceholder={language === 'ar' ? 'ابحث بمفتاح الإعداد أو الوصف...' : 'Search by config key or label...'}
            exportFilename="manara-global-configs"
          />
        </TabsContent>

        <TabsContent value="variables" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Braces className="h-4 w-4 text-primary" />
                <span>{language === 'ar' ? 'مختبر دمج المتغيرات الحية {{key}}' : 'Live {{variable}} Template Interpolation Tester'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>{language === 'ar' ? 'النص القالبي' : 'Template String'}</Label>
                <Input dir="ltr" value={sampleTemplate} onChange={(e) => setSampleTemplate(e.target.value)} className="font-mono text-xs" />
              </div>
              <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
                <div className="text-[11px] text-muted-foreground mb-1">
                  {language === 'ar' ? 'الناتج الفعلي للفرع المحدد:' : 'Resolved output for active branch:'}
                </div>
                <div className="text-sm font-medium text-foreground">{interpolatedPreview}</div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {variables.map((v) => {
              const overrideCount = Object.keys(v.branchOverride).length;
              return (
                <Card key={v.id}>
                  <CardContent className="p-5 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div dir="ltr" className="font-mono text-xs font-semibold text-primary text-start">
                        {`{{${v.key}}}`}
                      </div>
                      <div className="text-sm font-medium text-foreground">
                        {language === 'ar' ? v.labelAr : v.labelEn}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {language === 'ar' ? v.descriptionAr : v.descriptionEn}
                      </div>
                      <div className="pt-1 text-xs">
                        <span className="text-muted-foreground">{language === 'ar' ? 'الافتراضي:' : 'Default:'} </span>
                        <span className="font-medium text-foreground">{v.value}</span>
                        {overrideCount > 0 ? (
                          <span className="text-muted-foreground">
                            {' · '}
                            {language === 'ar' ? `${overrideCount} تخصيص فرع` : `${overrideCount} branch override(s)`}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openVarModal(v)}>
                      {language === 'ar' ? 'تخصيص' : 'Edit'}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="localization" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Globe2 className="h-4 w-4 text-primary shrink-0" />
              <span>
                {language === 'ar'
                  ? 'تُستخدم هذه المفاتيح لتخصيص المصطلحات المؤسسية باللغتين العربية (RTL) والإنجليزية (LTR).'
                  : 'Override institutional terminology dynamically for Arabic (RTL) and English (LTR) interfaces.'}
              </span>
            </div>
            <Button size="sm" onClick={() => setLocModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'إضافة مفتاح ترجمة' : 'Add Translation Key'}</span>
            </Button>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المفتاح' : 'Key'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النص العربي' : 'Arabic (AR)'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النص الإنجليزي' : 'English (EN)'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'التحديث' : 'Updated'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {localizationOverrides.map((loc) => (
                    <tr key={loc.id}>
                      <td className="px-4 py-3">
                        <div dir="ltr" className="font-mono text-xs font-medium text-foreground text-start">{loc.key}</div>
                        <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">{loc.moduleCode}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          value={loc.ar}
                          onChange={(e) =>
                            saveLocalizationOverride({
                              ...loc,
                              ar: e.target.value,
                              updatedAt: new Date().toISOString().slice(0, 10),
                            })
                          }
                          className="h-8 text-xs min-w-[180px]"
                          aria-label={`${loc.key} ar`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Input
                          dir="ltr"
                          value={loc.en}
                          onChange={(e) =>
                            saveLocalizationOverride({
                              ...loc,
                              en: e.target.value,
                              updatedAt: new Date().toISOString().slice(0, 10),
                            })
                          }
                          className="h-8 text-xs min-w-[180px]"
                          aria-label={`${loc.key} en`}
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-muted-foreground">
                        <span dir="ltr">{loc.updatedAt}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="messages" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <MessageSquareCode className="h-4 w-4 text-primary shrink-0" />
              <span>
                {language === 'ar'
                  ? 'رسائل النظام الموحدة والتنبيهات القابلة لإعادة الاستخدام عبر كافة وحدات منصة منارة.'
                  : 'Standardized system feedback messages and bilingual alert templates with variable placeholders.'}
              </span>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingMsg({
                  id: `msg-${Date.now()}`,
                  code: 'SYS_CUSTOM_NOTICE',
                  severity: 'info',
                  moduleCode: 'core',
                  titleEn: 'System Notice',
                  titleAr: 'إشعار نظام',
                  bodyEn: 'Operation completed for {{org.name}}.',
                  bodyAr: 'تمت العملية بنجاح لدى {{org.name}}.',
                });
                setMsgModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'إضافة رسالة نظام' : 'New System Message'}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {systemMessages.map((msg) => {
              const tone =
                msg.severity === 'error'
                  ? 'danger'
                  : msg.severity === 'warning'
                    ? 'warning'
                    : msg.severity === 'success'
                      ? 'success'
                      : 'primary';
              return (
                <Card key={msg.id}>
                  <CardContent className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">{msg.code}</span>
                        <span className="text-muted-foreground">·</span>
                        <StatusText tone={tone} label={msg.severity.toUpperCase()} />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingMsg(msg);
                          setMsgModalOpen(true);
                        }}
                      >
                        {language === 'ar' ? 'تحرير' : 'Edit'}
                      </Button>
                    </div>
                    <div className="text-sm font-medium text-foreground">
                      {language === 'ar' ? msg.titleAr : msg.titleEn}
                    </div>
                    <div className="text-xs text-muted-foreground leading-relaxed">
                      {interpolate(language === 'ar' ? msg.bodyAr : msg.bodyEn)}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={configModalOpen} onOpenChange={setConfigModalOpen}>
        <DialogContent title={language === 'ar' ? 'إعداد عام للنظام' : 'Global Configuration Entry'}>
          {editingConfig ? (
            <DynamicForm
              schema={[
                { name: 'key', labelAr: 'المفتاح', labelEn: 'Config Key', type: 'text', required: true, dir: 'ltr' },
                {
                  name: 'category',
                  labelAr: 'التصنيف',
                  labelEn: 'Category',
                  type: 'select',
                  options: [
                    { value: 'general', labelAr: 'عام', labelEn: 'General' },
                    { value: 'academic', labelAr: 'أكاديمي', labelEn: 'Academic' },
                    { value: 'finance', labelAr: 'مالي', labelEn: 'Finance' },
                    { value: 'security', labelAr: 'أمني', labelEn: 'Security' },
                    { value: 'ui', labelAr: 'واجهة المستخدم', labelEn: 'UI' },
                  ],
                },
                { name: 'labelAr', labelAr: 'الوصف بالعربية', labelEn: 'Label (Arabic)', type: 'text', required: true },
                { name: 'labelEn', labelAr: 'الوصف بالإنجليزية', labelEn: 'Label (English)', type: 'text', required: true, dir: 'ltr' },
                {
                  name: 'valueType',
                  labelAr: 'نوع القيمة',
                  labelEn: 'Value Type',
                  type: 'select',
                  options: [
                    { value: 'string', labelAr: 'نص', labelEn: 'String' },
                    { value: 'number', labelAr: 'رقم', labelEn: 'Number' },
                    { value: 'boolean', labelAr: 'منطقي (true/false)', labelEn: 'Boolean' },
                  ],
                },
                { name: 'value', labelAr: 'القيمة', labelEn: 'Value', type: 'text', required: true, dir: 'ltr' },
              ]}
              values={{
                key: editingConfig.key,
                category: editingConfig.category,
                labelAr: editingConfig.labelAr,
                labelEn: editingConfig.labelEn,
                valueType: editingConfig.valueType,
                value: editingConfig.value,
              }}
              language={language}
              onChange={(name, val) => setEditingConfig((prev) => (prev ? { ...prev, [name]: val } : null))}
              onCancel={() => setConfigModalOpen(false)}
              onSubmit={(vals) => {
                const nextCfg: GlobalConfigEntry = {
                  ...editingConfig,
                  key: String(vals.key).trim(),
                  category: String(vals.category) as GlobalConfigEntry['category'],
                  labelAr: String(vals.labelAr),
                  labelEn: String(vals.labelEn),
                  valueType: String(vals.valueType) as GlobalConfigEntry['valueType'],
                  value: String(vals.value),
                  updatedAt: new Date().toISOString().slice(0, 10),
                };
                confirmOperation({
                  title: isAr ? 'تأكيد حفظ الإعداد العام' : 'Confirm Global Config Save',
                  description: isAr
                    ? `حفظ الإعداد "${nextCfg.key}" بالقيمة "${nextCfg.value}"؟`
                    : `Save config "${nextCfg.key}" with value "${nextCfg.value}"?`,
                  destructive: false,
                  onConfirm: () => {
                    saveGlobalConfig(nextCfg);
                    setConfigModalOpen(false);
                  },
                });
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={varModalOpen} onOpenChange={setVarModalOpen}>
        <DialogContent title={language === 'ar' ? 'إدارة المتغير العام وتخصيص الفروع' : 'Global Variable & Branch Override'}>
          {editingVar ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{language === 'ar' ? 'رمز المتغير' : 'Variable Key'}</Label>
                  <Input
                    dir="ltr"
                    value={editingVar.key}
                    onChange={(e) => setEditingVar({ ...editingVar, key: e.target.value })}
                    placeholder="org.motto"
                  />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'القيمة الافتراضية' : 'Default Value'}</Label>
                  <Input
                    value={editingVar.value}
                    onChange={(e) => setEditingVar({ ...editingVar, value: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'الاسم بالعربية' : 'Label (AR)'}</Label>
                  <Input value={editingVar.labelAr} onChange={(e) => setEditingVar({ ...editingVar, labelAr: e.target.value })} />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'الاسم بالإنجليزية' : 'Label (EN)'}</Label>
                  <Input dir="ltr" value={editingVar.labelEn} onChange={(e) => setEditingVar({ ...editingVar, labelEn: e.target.value })} />
                </div>
              </div>
              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Sliders className="h-3.5 w-3.5 text-primary" />
                  <span>{language === 'ar' ? 'تخصيص قيمة لفرع محدد (اختياري)' : 'Branch-Specific Override (Optional)'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <NativeSelect
                    value={varBranchTarget}
                    onChange={(e) => {
                      const nextBranch = e.target.value;
                      setVarBranchTarget(nextBranch);
                      setVarBranchValue(editingVar.branchOverride[nextBranch] ?? '');
                    }}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {language === 'ar' ? b.nameAr : b.nameEn}
                      </option>
                    ))}
                  </NativeSelect>
                  <Input
                    value={varBranchValue}
                    onChange={(e) => setVarBranchValue(e.target.value)}
                    placeholder={language === 'ar' ? 'اتركه فارغاً لاستخدام الافتراضي' : 'Leave blank to inherit default'}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setVarModalOpen(false)}>
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  onClick={() => {
                    if (!editingVar.key.trim()) return;
                    const nextOverrides = { ...editingVar.branchOverride };
                    if (varBranchValue.trim()) nextOverrides[varBranchTarget] = varBranchValue.trim();
                    else delete nextOverrides[varBranchTarget];
                    const nextVar: GlobalVariableEntry = {
                      ...editingVar,
                      key: editingVar.key.trim(),
                      branchOverride: nextOverrides,
                    };
                    confirmOperation({
                      title: isAr ? 'تأكيد حفظ المتغير العام' : 'Confirm Global Variable Save',
                      description: isAr
                        ? `حفظ المتغير "{{${nextVar.key}}}" وتخصيصات الفروع؟`
                        : `Save global variable "{{${nextVar.key}}}" and branch overrides?`,
                      destructive: false,
                      onConfirm: () => {
                        saveGlobalVariable(nextVar);
                        setVarModalOpen(false);
                      },
                    });
                  }}
                >
                  {language === 'ar' ? 'حفظ المتغير' : 'Save Variable'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={locModalOpen} onOpenChange={setLocModalOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة مفتاح ترجمة مخصص' : 'Add Custom Translation Key'}>
          <DynamicForm
            schema={[
              { name: 'key', labelAr: 'المفتاح (مثال: portal.welcome)', labelEn: 'Key (e.g. portal.welcome)', type: 'text', required: true, dir: 'ltr' },
              { name: 'moduleCode', labelAr: 'الوحدة', labelEn: 'Module', type: 'text', required: true, dir: 'ltr' },
              { name: 'ar', labelAr: 'النص بالعربية', labelEn: 'Arabic Text', type: 'text', required: true },
              { name: 'en', labelAr: 'النص بالإنجليزية', labelEn: 'English Text', type: 'text', required: true, dir: 'ltr' },
            ]}
            values={locForm}
            language={language}
            onChange={(n, v) => setLocForm((prev) => ({ ...prev, [n]: v }))}
            onCancel={() => setLocModalOpen(false)}
            onSubmit={(vals) => {
              const nextLoc: LocalizationOverrideEntry = {
                id: `loc-${Date.now()}`,
                key: String(vals.key).trim(),
                moduleCode: String(vals.moduleCode).trim() || 'core',
                ar: String(vals.ar),
                en: String(vals.en),
                updatedAt: new Date().toISOString().slice(0, 10),
              };
              confirmOperation({
                title: isAr ? 'تأكيد إضافة مفتاح الترجمة' : 'Confirm Translation Key',
                description: isAr
                  ? `حفظ الترجمة المخصصة للمفتاح "${nextLoc.key}"؟`
                  : `Save custom translation override for "${nextLoc.key}"?`,
                destructive: false,
                onConfirm: () => {
                  saveLocalizationOverride(nextLoc);
                  setLocModalOpen(false);
                },
              });
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={msgModalOpen} onOpenChange={setMsgModalOpen}>
        <DialogContent title={language === 'ar' ? 'تحرير رسالة النظام' : 'Edit System Message Template'}>
          {editingMsg ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{language === 'ar' ? 'رمز الرسالة' : 'Message Code'}</Label>
                  <Input dir="ltr" value={editingMsg.code} onChange={(e) => setEditingMsg({ ...editingMsg, code: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'المستوى' : 'Severity'}</Label>
                  <NativeSelect
                    value={editingMsg.severity}
                    onChange={(e) => setEditingMsg({ ...editingMsg, severity: e.target.value as SystemMessageEntry['severity'] })}
                  >
                    <option value="info">Info</option>
                    <option value="success">Success</option>
                    <option value="warning">Warning</option>
                    <option value="error">Error</option>
                  </NativeSelect>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{language === 'ar' ? 'العنوان بالعربية' : 'Title (AR)'}</Label>
                  <Input value={editingMsg.titleAr} onChange={(e) => setEditingMsg({ ...editingMsg, titleAr: e.target.value })} />
                </div>
                <div>
                  <Label>{language === 'ar' ? 'العنوان بالإنجليزية' : 'Title (EN)'}</Label>
                  <Input dir="ltr" value={editingMsg.titleEn} onChange={(e) => setEditingMsg({ ...editingMsg, titleEn: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>{language === 'ar' ? 'النص بالعربية' : 'Body (AR)'}</Label>
                <Textarea value={editingMsg.bodyAr} onChange={(e) => setEditingMsg({ ...editingMsg, bodyAr: e.target.value })} />
              </div>
              <div>
                <Label>{language === 'ar' ? 'النص بالإنجليزية' : 'Body (EN)'}</Label>
                <Textarea dir="ltr" value={editingMsg.bodyEn} onChange={(e) => setEditingMsg({ ...editingMsg, bodyEn: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setMsgModalOpen(false)}>
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  onClick={() => {
                    confirmOperation({
                      title: isAr ? 'تأكيد حفظ رسالة النظام' : 'Confirm System Message Save',
                      description: isAr
                        ? `حفظ قالب الرسالة "${editingMsg.code}"؟`
                        : `Save system message template "${editingMsg.code}"?`,
                      destructive: false,
                      onConfirm: () => {
                        saveSystemMessage(editingMsg);
                        setMsgModalOpen(false);
                      },
                    });
                  }}
                >
                  {language === 'ar' ? 'حفظ الرسالة' : 'Save Message'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
