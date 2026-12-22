'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Braces,
  Download,
  Eye,
  EyeOff,
  Globe2,
  Lock,
  MessageSquareCode,
  Plus,
  Search,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  extractTemplateVarKeys,
  maskSecretValue,
  validateConfigEntry,
  validateGlobalVariableEntry,
  type GlobalConfigEntry,
  type GlobalConfigValueType,
  type GlobalVariableCategory,
  type GlobalVariableEntry,
  type LocalizationOverrideEntry,
  type SettingsBundlePayload,
  type SystemMessageEntry,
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
  Switch,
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
import { SettingsBundleImportDialog } from './settings-bundle-dialog';

const CONFIG_CATEGORIES: Array<{ id: 'all' | GlobalConfigEntry['category']; en: string; ar: string }> = [
  { id: 'all', en: 'All Categories', ar: 'جميع التصنيفات' },
  { id: 'general', en: 'General', ar: 'عام' },
  { id: 'academic', en: 'Academic', ar: 'أكاديمي' },
  { id: 'finance', en: 'Finance', ar: 'مالي' },
  { id: 'security', en: 'Security', ar: 'أمني' },
  { id: 'ui', en: 'UI', ar: 'الواجهة' },
];

const VAR_CATEGORIES: Array<{ id: 'all' | GlobalVariableCategory; en: string; ar: string }> = [
  { id: 'all', en: 'All', ar: 'الكل' },
  { id: 'org', en: 'Organization', ar: 'المؤسسة' },
  { id: 'academic', en: 'Academic', ar: 'أكاديمي' },
  { id: 'finance', en: 'Finance', ar: 'مالي' },
  { id: 'comms', en: 'Communications', ar: 'التواصل' },
  { id: 'security', en: 'Security', ar: 'أمني' },
  { id: 'custom', en: 'Custom', ar: 'مخصص' },
];

export function ConfigLocalizationPage() {
  const { language, branches, selectedBranchId } = useErp();
  const {
    configs,
    variables,
    localizationOverrides,
    systemMessages,
    interpolate,
    analyzeTemplate,
    saveGlobalConfig,
    deleteGlobalConfig,
    saveGlobalVariable,
    deleteGlobalVariable,
    saveLocalizationOverride,
    deleteLocalizationOverride,
    saveSystemMessage,
    deleteSystemMessage,
    exportSettingsBundle,
    importSettingsBundle,
  } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  // Filters
  const [configCategoryFilter, setConfigCategoryFilter] = React.useState<'all' | GlobalConfigEntry['category']>('all');
  const [varCategoryFilter, setVarCategoryFilter] = React.useState<'all' | GlobalVariableCategory>('all');
  const [varSearch, setVarSearch] = React.useState('');
  const [locSearch, setLocSearch] = React.useState('');
  const [locModuleFilter, setLocModuleFilter] = React.useState('all');
  const [msgSeverityFilter, setMsgSeverityFilter] = React.useState<'all' | SystemMessageEntry['severity']>('all');
  const [msgSearch, setMsgSearch] = React.useState('');

  // Revealed secrets state (client display toggle only)
  const [revealedSecretKeys, setRevealedSecretKeys] = React.useState<Record<string, boolean>>({});

  // Interpolation tester
  const [sampleTemplate, setSampleTemplate] = React.useState(
    '{{org.name}} · {{academic.year}} ({{academic.term}}) — Tax ID {{org.tax_no}} · Contact {{support.registrar_email}}'
  );
  const [previewBranchOverride, setPreviewBranchOverride] = React.useState<string | null>(null);
  const previewBranchId = previewBranchOverride ?? (selectedBranchId || 'all');

  // Modals
  const [configModalOpen, setConfigModalOpen] = React.useState(false);
  const [editingConfig, setEditingConfig] = React.useState<GlobalConfigEntry | null>(null);
  const [configErrors, setConfigErrors] = React.useState<string[]>([]);

  const [varModalOpen, setVarModalOpen] = React.useState(false);
  const [editingVar, setEditingVar] = React.useState<GlobalVariableEntry | null>(null);
  const [varErrors, setVarErrors] = React.useState<string[]>([]);
  const [revealEditingSecret, setRevealEditingSecret] = React.useState(false);

  const [locModalOpen, setLocModalOpen] = React.useState(false);
  const [locForm, setLocForm] = React.useState<Record<string, string | number | boolean>>({
    key: '',
    moduleCode: 'core',
    ar: '',
    en: '',
  });

  const [msgModalOpen, setMsgModalOpen] = React.useState(false);
  const [editingMsg, setEditingMsg] = React.useState<SystemMessageEntry | null>(null);

  const [importModalOpen, setImportModalOpen] = React.useState(false);

  const openConfigModal = React.useCallback((entry?: GlobalConfigEntry) => {
    setConfigErrors([]);
    setEditingConfig(
      entry
        ? { ...entry }
        : {
            id: `cfg-${Date.now()}`,
            key: '',
            category: 'general',
            labelEn: '',
            labelAr: '',
            valueType: 'string',
            value: '',
            branchId: 'all',
            descriptionEn: '',
            descriptionAr: '',
            updatedAt: new Date().toISOString().slice(0, 10),
          }
    );
    setConfigModalOpen(true);
  }, []);

  const openVarModal = React.useCallback((entry?: GlobalVariableEntry) => {
    setVarErrors([]);
    setRevealEditingSecret(false);
    setEditingVar(
      entry
        ? { ...entry, branchOverride: { ...(entry.branchOverride ?? {}) } }
        : {
            id: `var-${Date.now()}`,
            key: '',
            category: 'custom',
            labelEn: '',
            labelAr: '',
            value: '',
            branchOverride: {},
            isSecret: false,
            descriptionEn: '',
            descriptionAr: '',
            updatedAt: new Date().toISOString().slice(0, 10),
          }
    );
    setVarModalOpen(true);
  }, []);

  const handleExportJson = () => {
    const bundle = exportSettingsBundle();
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `manara-settings-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = (bundle: SettingsBundlePayload) => {
    confirmOperation({
      title: isAr ? 'تأكيد استيراد حزمة الإعدادات' : 'Confirm Settings Bundle Import',
      description: isAr
        ? `تطبيق ${bundle.configs.length} إعداداً و${bundle.variables.length} متغيراً و${bundle.localizationOverrides.length} ترجمة و${bundle.systemMessages.length} رسالة؟`
        : `Apply ${bundle.configs.length} configs, ${bundle.variables.length} variables, ${bundle.localizationOverrides.length} localization overrides, and ${bundle.systemMessages.length} messages?`,
      confirmLabel: isAr ? 'تطبيق الاستيراد' : 'Apply Import',
      destructive: false,
      onConfirm: () => {
        const res = importSettingsBundle(bundle);
        if (res.ok) setImportModalOpen(false);
      },
    });
  };

  const branchName = React.useCallback(
    (branchId: string) => {
      if (!branchId || branchId === 'all') return isAr ? 'جميع الفروع' : 'All Branches';
      const found = branches.find((b) => b.id === branchId);
      return found ? (isAr ? found.nameAr : found.nameEn) : branchId;
    },
    [branches, isAr]
  );

  const filteredConfigs = React.useMemo(
    () => configs.filter((c) => configCategoryFilter === 'all' || c.category === configCategoryFilter),
    [configCategoryFilter, configs]
  );

  const filteredVariables = React.useMemo(() => {
    const q = varSearch.trim().toLowerCase();
    return variables.filter((v) => {
      if (varCategoryFilter !== 'all' && (v.category || 'custom') !== varCategoryFilter) return false;
      if (!q) return true;
      return `${v.key} ${v.labelEn} ${v.labelAr} ${v.descriptionEn} ${v.descriptionAr}`.toLowerCase().includes(q);
    });
  }, [varCategoryFilter, varSearch, variables]);

  const locModules = React.useMemo(
    () => Array.from(new Set(localizationOverrides.map((l) => l.moduleCode))).sort(),
    [localizationOverrides]
  );

  const filteredLocalization = React.useMemo(() => {
    const q = locSearch.trim().toLowerCase();
    return localizationOverrides.filter((l) => {
      if (locModuleFilter !== 'all' && l.moduleCode !== locModuleFilter) return false;
      if (!q) return true;
      return `${l.key} ${l.moduleCode} ${l.ar} ${l.en}`.toLowerCase().includes(q);
    });
  }, [locModuleFilter, locSearch, localizationOverrides]);

  const filteredMessages = React.useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    return systemMessages.filter((m) => {
      if (msgSeverityFilter !== 'all' && m.severity !== msgSeverityFilter) return false;
      if (!q) return true;
      return `${m.code} ${m.titleEn} ${m.titleAr} ${m.bodyEn} ${m.bodyAr}`.toLowerCase().includes(q);
    });
  }, [msgSearch, msgSeverityFilter, systemMessages]);

  const configColumns: DynamicTableColumn<GlobalConfigEntry>[] = React.useMemo(
    () => [
      {
        id: 'key',
        header: isAr ? 'المفتاح' : 'Config Key',
        sortable: true,
        accessor: (c) => c.key,
        cell: (c) => (
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span dir="ltr" className="font-mono text-xs font-medium text-foreground text-start">{c.key}</span>
              {c.isSystem ? (
                <Lock className="h-3 w-3 text-muted-foreground shrink-0" aria-label={isAr ? 'إعداد نظام محمي' : 'Protected system config'} />
              ) : null}
            </div>
            <div className="text-[11px] text-muted-foreground">{isAr ? c.labelAr : c.labelEn}</div>
          </div>
        ),
      },
      {
        id: 'category',
        header: isAr ? 'التصنيف' : 'Category',
        accessor: (c) => c.category,
        cell: (c) => <span className="text-xs capitalize text-muted-foreground">{c.category}</span>,
      },
      {
        id: 'scope',
        header: isAr ? 'النطاق' : 'Scope',
        accessor: (c) => branchName(c.branchId),
        cell: (c) => <span className="text-xs text-muted-foreground">{branchName(c.branchId)}</span>,
      },
      {
        id: 'value',
        header: isAr ? 'القيمة الحالية' : 'Value',
        accessor: (c) => c.value,
        cell: (c) => (
          <div className="flex items-center gap-2 max-w-[260px]">
            {c.valueType === 'boolean' ? (
              <StatusText
                tone={c.value === 'true' ? 'success' : 'neutral'}
                label={c.value === 'true' ? 'TRUE' : 'FALSE'}
              />
            ) : (
              <span dir="ltr" className="font-mono text-xs font-semibold text-primary truncate">{c.value}</span>
            )}
            <span className="text-[11px] text-muted-foreground shrink-0">({c.valueType})</span>
          </div>
        ),
      },
      {
        id: 'updated',
        header: isAr ? 'آخر تحديث' : 'Updated',
        accessor: (c) => c.updatedAt,
        cell: (c) => <span dir="ltr" className="font-mono text-xs tabular-nums text-muted-foreground">{c.updatedAt}</span>,
      },
      {
        id: 'actions',
        header: isAr ? 'إجراء' : 'Actions',
        cell: (c) => (
          <div className="inline-flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={() => openConfigModal(c)}>
              {isAr ? 'تعديل' : 'Edit'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={Boolean(c.isSystem)}
              aria-label={isAr ? `حذف الإعداد ${c.key}` : `Delete config ${c.key}`}
              onClick={() =>
                confirmOperation({
                  title: isAr ? 'تأكيد حذف الإعداد' : 'Confirm Config Deletion',
                  description: isAr
                    ? `هل تريد حذف الإعداد "${c.key}"؟`
                    : `Permanently remove configuration "${c.key}"?`,
                  confirmLabel: isAr ? 'حذف' : 'Delete',
                  destructive: true,
                  onConfirm: () => {
                    deleteGlobalConfig(c.key);
                  },
                })
              }
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </div>
        ),
      },
    ],
    [branchName, confirmOperation, deleteGlobalConfig, isAr, openConfigModal]
  );

  const interpolationReport = React.useMemo(
    () => analyzeTemplate(sampleTemplate, previewBranchId, { maskSecrets: true }),
    [analyzeTemplate, previewBranchId, sampleTemplate]
  );

  const handleSaveConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfig) return;
    const validation = validateConfigEntry(editingConfig);
    if (!validation.valid) {
      setConfigErrors(isAr ? validation.errorsAr : validation.errorsEn);
      return;
    }
    setConfigErrors([]);
    const nextCfg: GlobalConfigEntry = {
      ...editingConfig,
      key: editingConfig.key.trim(),
      value: String(editingConfig.value).trim(),
      branchId: editingConfig.branchId || 'all',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    confirmOperation({
      title: isAr ? 'تأكيد حفظ الإعداد العام' : 'Confirm Global Config Save',
      description: isAr
        ? `حفظ الإعداد "${nextCfg.key}" بالقيمة "${nextCfg.value}"؟`
        : `Save config "${nextCfg.key}" with value "${nextCfg.value}"?`,
      destructive: false,
      onConfirm: () => {
        if (saveGlobalConfig(nextCfg)) {
          setConfigModalOpen(false);
        }
      },
    });
  };

  const handleSaveVarSubmit = () => {
    if (!editingVar) return;
    const validation = validateGlobalVariableEntry(editingVar);
    if (!validation.valid) {
      setVarErrors(isAr ? validation.errorsAr : validation.errorsEn);
      return;
    }
    setVarErrors([]);
    const cleanedOverrides: Record<string, string> = {};
    for (const [bId, val] of Object.entries(editingVar.branchOverride ?? {})) {
      if (val.trim()) cleanedOverrides[bId] = val.trim();
    }
    const nextVar: GlobalVariableEntry = {
      ...editingVar,
      key: editingVar.key.trim(),
      branchOverride: cleanedOverrides,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    confirmOperation({
      title: isAr ? 'تأكيد حفظ المتغير العام' : 'Confirm Global Variable Save',
      description: isAr
        ? `حفظ المتغير "{{${nextVar.key}}}" وتخصيصات الفروع؟`
        : `Save global variable "{{${nextVar.key}}}" and branch overrides?`,
      destructive: false,
      onConfirm: () => {
        if (saveGlobalVariable(nextVar)) {
          setVarModalOpen(false);
        }
      },
    });
  };

  const secretCount = variables.filter((v) => v.isSecret).length;
  const overrideCountTotal = variables.reduce((acc, v) => acc + Object.keys(v.branchOverride ?? {}).length, 0);

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={isAr ? 'الإعدادات العامة والمتغيرات واللغات والرسائل' : 'Global Config, Variables, Localization & Messages'}
        subtitle={
          isAr
            ? 'إدارة إعدادات المؤسسة المركزية، المتغيرات الديناميكية حسب الفرع، تجاوزات القاموس الثنائي اللغة، وقوالب رسائل النظام'
            : 'Control institutional settings, branch-overridable global variables, bilingual localization dictionaries, and standardized system messages'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={handleExportJson}>
              <Download className="h-4 w-4" />
              <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
            </Button>
            <Button variant="outline" onClick={() => setImportModalOpen(true)}>
              <Upload className="h-4 w-4" />
              <span>{isAr ? 'استيراد JSON' : 'Import JSON'}</span>
            </Button>
            <Button variant="outline" onClick={() => openVarModal()}>
              <Braces className="h-4 w-4" />
              <span>{isAr ? 'متغير عام جديد' : 'New Variable'}</span>
            </Button>
            <Button onClick={() => openConfigModal()}>
              <Plus className="h-4 w-4" />
              <span>{isAr ? 'إعداد جديد' : 'New Config'}</span>
            </Button>
          </div>
        }
      />

      <MetricStrip
        items={[
          { label: isAr ? 'مفاتيح الإعداد العام' : 'Global Configs', value: configs.length, tone: 'primary' },
          {
            label: isAr ? 'المتغيرات الديناميكية' : 'Template Variables',
            value: variables.length,
            hint: isAr ? `${overrideCountTotal} تخصيص فرع · ${secretCount} سري` : `${overrideCountTotal} overrides · ${secretCount} secret`,
          },
          { label: isAr ? 'تجاوزات الترجمة' : 'Locale Overrides', value: localizationOverrides.length, tone: 'success' },
          { label: isAr ? 'قوالب رسائل النظام' : 'System Messages', value: systemMessages.length },
        ]}
      />

      <Tabs defaultValue="configs">
        <TabsList>
          <TabsTrigger value="configs">{isAr ? 'الإعدادات العامة' : 'Global Configs'}</TabsTrigger>
          <TabsTrigger value="variables">{isAr ? 'المتغيرات وتجاوز الفروع' : 'Global Variables'}</TabsTrigger>
          <TabsTrigger value="localization">{isAr ? 'اللغات وتجاوزات الترجمة' : 'Localization & Languages'}</TabsTrigger>
          <TabsTrigger value="messages">{isAr ? 'كتالوج رسائل النظام' : 'System Messages'}</TabsTrigger>
        </TabsList>

        <TabsContent value="configs" className="space-y-4">
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg bg-muted/75 p-1">
            {CONFIG_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setConfigCategoryFilter(cat.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  configCategoryFilter === cat.id
                    ? 'bg-card text-foreground shadow-[var(--shadow-surface)]'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isAr ? cat.ar : cat.en}
              </button>
            ))}
          </div>

          <DynamicDataTable
            data={filteredConfigs}
            columns={configColumns}
            language={language}
            searchAccessor={(c) => `${c.key} ${c.labelAr} ${c.labelEn} ${c.value} ${c.category}`}
            searchPlaceholder={isAr ? 'ابحث بمفتاح الإعداد أو الوصف...' : 'Search by config key or label...'}
            exportFilename="manara-global-configs"
          />
        </TabsContent>

        <TabsContent value="variables" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Braces className="h-4 w-4 text-primary" />
                <span>{isAr ? 'مختبر دمج المتغيرات الحية {{key}}' : 'Live {{variable}} Template Interpolation Tester'}</span>
              </CardTitle>
              <div className="w-52">
                <NativeSelect
                  value={previewBranchId}
                  onChange={(e) => setPreviewBranchOverride(e.target.value)}
                  aria-label={isAr ? 'فرع المعاينة' : 'Preview branch'}
                  className="h-8 text-xs"
                >
                  <option value="all">{isAr ? 'القيم الافتراضية (الكل)' : 'Global Defaults (All)'}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {isAr ? b.nameAr : b.nameEn}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>{isAr ? 'النص القالبي' : 'Template String'}</Label>
                <Input dir="ltr" value={sampleTemplate} onChange={(e) => setSampleTemplate(e.target.value)} className="font-mono text-xs" />
              </div>
              <div className="rounded-md border border-border bg-muted/30 px-4 py-3 space-y-2">
                <div className="text-[11px] text-muted-foreground">
                  {isAr ? 'الناتج الفعلي للفرع المحدد:' : 'Resolved output for active branch:'}
                </div>
                <div dir="auto" className="text-sm font-medium text-foreground text-start">{interpolationReport.output}</div>
                {interpolationReport.usedKeys.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
                    {interpolationReport.resolvedKeys.map((k) => (
                      <span
                        key={`ok-${k}`}
                        dir="ltr"
                        className="rounded border border-[var(--success)]/40 bg-[var(--success)]/5 px-1.5 py-0.5 font-mono text-[10px] text-[var(--success)]"
                      >
                        {`{{${k}}}`}
                      </span>
                    ))}
                    {interpolationReport.unresolvedKeys.map((k) => (
                      <span
                        key={`miss-${k}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1 rounded border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--warning)]"
                      >
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {`{{${k}}}`}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg bg-muted/75 p-1">
              {VAR_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setVarCategoryFilter(cat.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    varCategoryFilter === cat.id
                      ? 'bg-card text-foreground shadow-[var(--shadow-surface)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isAr ? cat.ar : cat.en}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none h-3.5 w-3.5 text-muted-foreground absolute start-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={varSearch}
                onChange={(e) => setVarSearch(e.target.value)}
                placeholder={isAr ? 'ابحث برمز المتغير...' : 'Search variables...'}
                className="ps-8 h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredVariables.map((v) => {
              const overrideEntries = Object.entries(v.branchOverride ?? {});
              const isRevealed = Boolean(revealedSecretKeys[v.key]);
              const activeOverride =
                previewBranchId !== 'all' ? v.branchOverride?.[previewBranchId] : undefined;
              const displayedDefault =
                v.isSecret && !isRevealed ? maskSecretValue(v.value, true) : v.value;
              return (
                <Card key={v.id}>
                  <CardContent className="p-5 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="font-mono text-xs font-semibold text-primary text-start">
                          {`{{${v.key}}}`}
                        </span>
                        {v.category ? (
                          <span className="rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                            {v.category}
                          </span>
                        ) : null}
                        {v.isSecret ? (
                          <StatusText tone="warning" label={isAr ? 'سري' : 'Secret'} />
                        ) : null}
                      </div>
                      <div className="text-sm font-medium text-foreground">
                        {isAr ? v.labelAr : v.labelEn}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {isAr ? v.descriptionAr : v.descriptionEn}
                      </div>
                      <div className="pt-1 text-xs space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">{isAr ? 'الافتراضي:' : 'Default:'}</span>
                          <span dir="ltr" className="font-mono font-medium text-foreground">{displayedDefault || '—'}</span>
                          {v.isSecret ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5"
                              aria-label={isRevealed ? (isAr ? 'إخفاء القيمة السرية' : 'Hide secret value') : (isAr ? 'إظهار القيمة السرية' : 'Reveal secret value')}
                              onClick={() =>
                                setRevealedSecretKeys((prev) => ({ ...prev, [v.key]: !prev[v.key] }))
                              }
                            >
                              {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </Button>
                          ) : null}
                        </div>
                        {activeOverride ? (
                          <div className="text-[11px] text-[var(--success)]">
                            {isAr ? `تخصيص (${branchName(previewBranchId)}):` : `Override (${branchName(previewBranchId)}):`}{' '}
                            <span dir="ltr" className="font-mono font-medium">
                              {v.isSecret && !isRevealed ? maskSecretValue(activeOverride, true) : activeOverride}
                            </span>
                          </div>
                        ) : overrideEntries.length > 0 ? (
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            {isAr ? `${overrideEntries.length} تخصيص فرع` : `${overrideEntries.length} branch override(s)`}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => openVarModal(v)}>
                        {isAr ? 'تخصيص' : 'Edit'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={isAr ? `حذف المتغير ${v.key}` : `Delete variable ${v.key}`}
                        onClick={() =>
                          confirmOperation({
                            title: isAr ? 'تأكيد حذف المتغير العام' : 'Confirm Variable Deletion',
                            description: isAr
                              ? `حذف المتغير "{{${v.key}}}" وتخصيصاته؟`
                              : `Delete global variable "{{${v.key}}}" and all branch overrides?`,
                            confirmLabel: isAr ? 'حذف' : 'Delete',
                            destructive: true,
                            onConfirm: () => {
                              deleteGlobalVariable(v.key);
                            },
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </div>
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
                {isAr
                  ? 'تُستخدم هذه المفاتيح لتخصيص المصطلحات المؤسسية باللغتين العربية (RTL) والإنجليزية (LTR).'
                  : 'Override institutional terminology dynamically for Arabic (RTL) and English (LTR) interfaces.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect
                value={locModuleFilter}
                onChange={(e) => setLocModuleFilter(e.target.value)}
                aria-label={isAr ? 'تصفية حسب الوحدة' : 'Filter by module'}
                className="h-8 text-xs w-36"
              >
                <option value="all">{isAr ? 'كل الوحدات' : 'All Modules'}</option>
                {locModules.map((mod) => (
                  <option key={mod} value={mod}>{mod}</option>
                ))}
              </NativeSelect>
              <Input
                value={locSearch}
                onChange={(e) => setLocSearch(e.target.value)}
                placeholder={isAr ? 'بحث في المفاتيح...' : 'Search keys...'}
                className="h-8 text-xs w-44"
              />
              <Button size="sm" onClick={() => setLocModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? 'إضافة مفتاح ترجمة' : 'Add Translation Key'}</span>
              </Button>
            </div>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المفتاح' : 'Key'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'النص العربي' : 'Arabic (AR)'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'النص الإنجليزي' : 'English (EN)'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التحديث' : 'Updated'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'حذف' : 'Delete'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLocalization.map((loc) => (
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
                      <td className="px-4 py-3 text-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={isAr ? `حذف الترجمة ${loc.key}` : `Delete override ${loc.key}`}
                          onClick={() =>
                            confirmOperation({
                              title: isAr ? 'حذف مفتاح الترجمة' : 'Delete Localization Override',
                              description: isAr
                                ? `حذف التجاوز المخصص للمفتاح "${loc.key}"؟`
                                : `Remove custom translation override for "${loc.key}"?`,
                              confirmLabel: isAr ? 'حذف' : 'Delete',
                              destructive: true,
                              onConfirm: () => deleteLocalizationOverride(loc.key),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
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
                {isAr
                  ? 'رسائل النظام الموحدة والتنبيهات القابلة لإعادة الاستخدام عبر كافة وحدات منصة منارة.'
                  : 'Standardized system feedback messages and bilingual alert templates with variable placeholders.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect
                value={msgSeverityFilter}
                onChange={(e) => setMsgSeverityFilter(e.target.value as 'all' | SystemMessageEntry['severity'])}
                aria-label={isAr ? 'تصفية حسب المستوى' : 'Filter by severity'}
                className="h-8 text-xs w-32"
              >
                <option value="all">{isAr ? 'كل المستويات' : 'All Levels'}</option>
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="error">Error</option>
              </NativeSelect>
              <Input
                value={msgSearch}
                onChange={(e) => setMsgSearch(e.target.value)}
                placeholder={isAr ? 'بحث في الرسائل...' : 'Search messages...'}
                className="h-8 text-xs w-44"
              />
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
                <span>{isAr ? 'إضافة رسالة نظام' : 'New System Message'}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMessages.map((msg) => {
              const tone =
                msg.severity === 'error'
                  ? 'danger'
                  : msg.severity === 'warning'
                    ? 'warning'
                    : msg.severity === 'success'
                      ? 'success'
                      : 'primary';
              const bodyVars = extractTemplateVarKeys(isAr ? msg.bodyAr : msg.bodyEn);
              return (
                <Card key={msg.id}>
                  <CardContent className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span dir="ltr" className="font-mono text-xs font-semibold text-foreground">{msg.code}</span>
                        <span className="text-muted-foreground">·</span>
                        <StatusText tone={tone} label={msg.severity.toUpperCase()} />
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingMsg(msg);
                            setMsgModalOpen(true);
                          }}
                        >
                          {isAr ? 'تحرير' : 'Edit'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={isAr ? `حذف الرسالة ${msg.code}` : `Delete message ${msg.code}`}
                          onClick={() =>
                            confirmOperation({
                              title: isAr ? 'حذف رسالة النظام' : 'Delete System Message',
                              description: isAr
                                ? `حذف قالب الرسالة "${msg.code}"؟`
                                : `Delete system message template "${msg.code}"?`,
                              confirmLabel: isAr ? 'حذف' : 'Delete',
                              destructive: true,
                              onConfirm: () => deleteSystemMessage(msg.code),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-sm font-medium text-foreground">
                      {isAr ? msg.titleAr : msg.titleEn}
                    </div>
                    <div className="text-xs text-muted-foreground leading-relaxed">
                      {interpolate(isAr ? msg.bodyAr : msg.bodyEn)}
                    </div>
                    {bodyVars.length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {bodyVars.map((k) => (
                          <span key={k} dir="ltr" className="rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {`{{${k}}}`}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Config Entry Modal */}
      <Dialog open={configModalOpen} onOpenChange={setConfigModalOpen}>
        <DialogContent title={isAr ? 'إعداد عام للنظام' : 'Global Configuration Entry'}>
          {editingConfig ? (
            <form onSubmit={handleSaveConfigSubmit} className="space-y-4">
              {configErrors.length > 0 ? (
                <div role="alert" className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3 space-y-1 text-xs text-[var(--danger)]">
                  {configErrors.map((err, idx) => (
                    <div key={idx}>{err}</div>
                  ))}
                </div>
              ) : null}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{isAr ? 'المفتاح' : 'Config Key'}</Label>
                  <Input
                    dir="ltr"
                    value={editingConfig.key}
                    disabled={Boolean(editingConfig.isSystem)}
                    onChange={(e) => setEditingConfig({ ...editingConfig, key: e.target.value })}
                    placeholder="finance.late_fee_pct"
                  />
                </div>
                <div>
                  <Label>{isAr ? 'التصنيف' : 'Category'}</Label>
                  <NativeSelect
                    value={editingConfig.category}
                    onChange={(e) =>
                      setEditingConfig({ ...editingConfig, category: e.target.value as GlobalConfigEntry['category'] })
                    }
                  >
                    <option value="general">{isAr ? 'عام' : 'General'}</option>
                    <option value="academic">{isAr ? 'أكاديمي' : 'Academic'}</option>
                    <option value="finance">{isAr ? 'مالي' : 'Finance'}</option>
                    <option value="security">{isAr ? 'أمني' : 'Security'}</option>
                    <option value="ui">{isAr ? 'واجهة المستخدم' : 'UI'}</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label>{isAr ? 'الوصف بالعربية' : 'Label (Arabic)'}</Label>
                  <Input
                    value={editingConfig.labelAr}
                    onChange={(e) => setEditingConfig({ ...editingConfig, labelAr: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{isAr ? 'الوصف بالإنجليزية' : 'Label (English)'}</Label>
                  <Input
                    dir="ltr"
                    value={editingConfig.labelEn}
                    onChange={(e) => setEditingConfig({ ...editingConfig, labelEn: e.target.value })}
                  />
                </div>
                <div>
                  <Label>{isAr ? 'نوع القيمة' : 'Value Type'}</Label>
                  <NativeSelect
                    value={editingConfig.valueType}
                    onChange={(e) => {
                      const nextType = e.target.value as GlobalConfigValueType;
                      const nextValue =
                        nextType === 'boolean' && editingConfig.value !== 'true' && editingConfig.value !== 'false'
                          ? 'true'
                          : editingConfig.value;
                      setEditingConfig({ ...editingConfig, valueType: nextType, value: nextValue });
                    }}
                  >
                    <option value="string">{isAr ? 'نص (String)' : 'String'}</option>
                    <option value="number">{isAr ? 'رقم (Number)' : 'Number'}</option>
                    <option value="boolean">{isAr ? 'منطقي (Boolean)' : 'Boolean'}</option>
                    <option value="json">JSON</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label>{isAr ? 'نطاق الفرع' : 'Branch Scope'}</Label>
                  <NativeSelect
                    value={editingConfig.branchId}
                    onChange={(e) => setEditingConfig({ ...editingConfig, branchId: e.target.value })}
                  >
                    <option value="all">{isAr ? 'جميع الفروع' : 'All Branches'}</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {isAr ? b.nameAr : b.nameEn}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div>
                <Label>{isAr ? 'القيمة' : 'Value'}</Label>
                {editingConfig.valueType === 'boolean' ? (
                  <NativeSelect
                    value={editingConfig.value === 'false' ? 'false' : 'true'}
                    onChange={(e) => setEditingConfig({ ...editingConfig, value: e.target.value })}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </NativeSelect>
                ) : editingConfig.valueType === 'json' ? (
                  <Textarea
                    dir="ltr"
                    rows={4}
                    value={editingConfig.value}
                    onChange={(e) => setEditingConfig({ ...editingConfig, value: e.target.value })}
                    className="font-mono text-xs"
                    placeholder='["sun","mon","tue","wed","thu"]'
                  />
                ) : (
                  <Input
                    dir="ltr"
                    type={editingConfig.valueType === 'number' ? 'number' : 'text'}
                    step={editingConfig.valueType === 'number' ? 'any' : undefined}
                    value={editingConfig.value}
                    onChange={(e) => setEditingConfig({ ...editingConfig, value: e.target.value })}
                    className="font-mono text-xs tabular-nums"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setConfigModalOpen(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit">
                  {isAr ? 'حفظ الإعداد' : 'Save Config'}
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Global Variable Modal (Multi-Branch Overrides + Secret Flag) */}
      <Dialog open={varModalOpen} onOpenChange={setVarModalOpen}>
        <DialogContent title={isAr ? 'إدارة المتغير العام وتخصيص الفروع' : 'Global Variable & Branch Override'}>
          {editingVar ? (
            <div className="space-y-4">
              {varErrors.length > 0 ? (
                <div role="alert" className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/5 p-3 space-y-1 text-xs text-[var(--danger)]">
                  {varErrors.map((err, idx) => (
                    <div key={idx}>{err}</div>
                  ))}
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{isAr ? 'رمز المتغير' : 'Variable Key'}</Label>
                  <Input
                    dir="ltr"
                    value={editingVar.key}
                    onChange={(e) => setEditingVar({ ...editingVar, key: e.target.value })}
                    placeholder="org.motto"
                  />
                </div>
                <div>
                  <Label>{isAr ? 'التصنيف' : 'Category'}</Label>
                  <NativeSelect
                    value={editingVar.category || 'custom'}
                    onChange={(e) =>
                      setEditingVar({ ...editingVar, category: e.target.value as GlobalVariableCategory })
                    }
                  >
                    {VAR_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {isAr ? cat.ar : cat.en}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <Label>{isAr ? 'القيمة الافتراضية' : 'Default Value'}</Label>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">{isAr ? 'قيمة سرية (مخفية)' : 'Secret (masked)'}</span>
                      <Switch
                        checked={Boolean(editingVar.isSecret)}
                        aria-label={isAr ? 'تحديد كمتغير سري' : 'Mark variable as secret'}
                        onCheckedChange={(checked) => setEditingVar({ ...editingVar, isSecret: checked })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      dir="ltr"
                      type={editingVar.isSecret && !revealEditingSecret ? 'password' : 'text'}
                      value={editingVar.value}
                      onChange={(e) => setEditingVar({ ...editingVar, value: e.target.value })}
                      className="font-mono text-xs"
                    />
                    {editingVar.isSecret ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={revealEditingSecret ? (isAr ? 'إخفاء القيمة' : 'Hide value') : (isAr ? 'إظهار القيمة' : 'Show value')}
                        onClick={() => setRevealEditingSecret((v) => !v)}
                      >
                        {revealEditingSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div>
                  <Label>{isAr ? 'الاسم بالعربية' : 'Label (AR)'}</Label>
                  <Input value={editingVar.labelAr} onChange={(e) => setEditingVar({ ...editingVar, labelAr: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'الاسم بالإنجليزية' : 'Label (EN)'}</Label>
                  <Input dir="ltr" value={editingVar.labelEn} onChange={(e) => setEditingVar({ ...editingVar, labelEn: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'الوصف بالعربية' : 'Description (AR)'}</Label>
                  <Input value={editingVar.descriptionAr} onChange={(e) => setEditingVar({ ...editingVar, descriptionAr: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'الوصف بالإنجليزية' : 'Description (EN)'}</Label>
                  <Input dir="ltr" value={editingVar.descriptionEn} onChange={(e) => setEditingVar({ ...editingVar, descriptionEn: e.target.value })} />
                </div>
              </div>

              <div className="rounded-md border border-border bg-muted/20 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Sliders className="h-3.5 w-3.5 text-primary" />
                  <span>{isAr ? 'تخصيص القيم حسب الفرع (اختياري)' : 'Branch-Specific Overrides (Optional)'}</span>
                </div>
                <div className="space-y-2">
                  {branches.map((b) => (
                    <div key={b.id} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <span className="sm:col-span-5 text-xs text-muted-foreground truncate">
                        {isAr ? b.nameAr : b.nameEn}
                      </span>
                      <Input
                        className="sm:col-span-7 h-8 text-xs font-mono"
                        type={editingVar.isSecret && !revealEditingSecret ? 'password' : 'text'}
                        value={editingVar.branchOverride[b.id] ?? ''}
                        onChange={(e) => {
                          const nextOverrides = { ...editingVar.branchOverride };
                          if (e.target.value) nextOverrides[b.id] = e.target.value;
                          else delete nextOverrides[b.id];
                          setEditingVar({ ...editingVar, branchOverride: nextOverrides });
                        }}
                        placeholder={isAr ? 'اتركه فارغاً لاستخدام الافتراضي' : 'Inherit global default'}
                        aria-label={`${b.nameEn} override`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setVarModalOpen(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button onClick={handleSaveVarSubmit}>
                  {isAr ? 'حفظ المتغير' : 'Save Variable'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Localization Modal */}
      <Dialog open={locModalOpen} onOpenChange={setLocModalOpen}>
        <DialogContent title={isAr ? 'إضافة مفتاح ترجمة مخصص' : 'Add Custom Translation Key'}>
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

      {/* System Message Modal */}
      <Dialog open={msgModalOpen} onOpenChange={setMsgModalOpen}>
        <DialogContent title={isAr ? 'تحرير رسالة النظام' : 'Edit System Message Template'}>
          {editingMsg ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>{isAr ? 'رمز الرسالة' : 'Message Code'}</Label>
                  <Input dir="ltr" value={editingMsg.code} onChange={(e) => setEditingMsg({ ...editingMsg, code: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <Label>{isAr ? 'المستوى' : 'Severity'}</Label>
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
                  <Label>{isAr ? 'العنوان بالعربية' : 'Title (AR)'}</Label>
                  <Input value={editingMsg.titleAr} onChange={(e) => setEditingMsg({ ...editingMsg, titleAr: e.target.value })} />
                </div>
                <div>
                  <Label>{isAr ? 'العنوان بالإنجليزية' : 'Title (EN)'}</Label>
                  <Input dir="ltr" value={editingMsg.titleEn} onChange={(e) => setEditingMsg({ ...editingMsg, titleEn: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>{isAr ? 'النص بالعربية' : 'Body (AR)'}</Label>
                <Textarea value={editingMsg.bodyAr} onChange={(e) => setEditingMsg({ ...editingMsg, bodyAr: e.target.value })} />
              </div>
              <div>
                <Label>{isAr ? 'النص بالإنجليزية' : 'Body (EN)'}</Label>
                <Textarea dir="ltr" value={editingMsg.bodyEn} onChange={(e) => setEditingMsg({ ...editingMsg, bodyEn: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setMsgModalOpen(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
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
                  {isAr ? 'حفظ الرسالة' : 'Save Message'}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <SettingsBundleImportDialog
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        language={language}
        onConfirmImport={handleConfirmImport}
      />
    </div>
  );
}
