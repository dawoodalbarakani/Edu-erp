'use client';

import * as React from 'react';
import { Columns, Layout, Palette, RotateCcw, Sliders, Type } from 'lucide-react';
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
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import {
  DynamicForm,
  FacetGrid,
  FlexibleColumnLayout,
  IllustratedMessage,
  MessageStrip,
  ObjectNumber,
  ObjectStatus,
  type DynamicFormField,
  defineLovRegistry,
  MANARA_LOV_KEYS,
} from '@manara/ui';
import { formatNumber } from '@/lib/erp/domain';
import { INITIAL_THEME_SETTINGS } from '@/lib/erp/seed-data';
import type { ColorPreset, RadiusPreset, ThemeMode } from '@/lib/erp/types';
import { cn } from '@/lib/utils';
import { CoreSubnav } from '@/modules/core/components/core-subnav';
import { useCore } from '@/modules/core/hooks/use-core-store';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

const COLOR_PRESETS: Array<{ id: ColorPreset; swatch: string; labelAr: string; labelEn: string }> = [
  { id: 'manara-beacon', swatch: '#176b62', labelAr: 'منارة — نبض الهوية', labelEn: 'Manara Beacon' },
  { id: 'fiori-horizon', swatch: '#0070f2', labelAr: 'أفق إنتربرايز (توافق قديم)', labelEn: 'Legacy Enterprise Horizon' },
  { id: 'deep-sapphire', swatch: '#1d4ed8', labelAr: 'الياقوتي العميق', labelEn: 'Deep Sapphire' },
  { id: 'royal-emerald', swatch: '#0f766e', labelAr: 'الزمردي الملكي', labelEn: 'Royal Emerald' },
  { id: 'corporate-slate', swatch: '#1e293b', labelAr: 'الأردوازي المؤسسي', labelEn: 'Corporate Slate' },
  { id: 'warm-amber', swatch: '#b45309', labelAr: 'الكهرماني الدافئ', labelEn: 'Warm Amber' },
];
const PERMISSION_KEYS: Array<{ key: string; ar: string; en: string }> = [
  { key: 'academics', ar: 'الأكاديمية', en: 'Academics' },
  { key: 'students', ar: 'الطلاب', en: 'Students' },
  { key: 'finance', ar: 'المالية', en: 'Finance' },
  { key: 'hr', ar: 'الموارد البشرية', en: 'HR' },
  { key: 'operations', ar: 'العمليات', en: 'Operations' },
  { key: 'settings', ar: 'الإعدادات', en: 'Settings' },
];
const RADIUS_LABELS: Record<RadiusPreset, { ar: string; en: string }> = {
  sharp: { ar: 'حادة', en: 'Sharp' },
  balanced: { ar: 'متوازنة', en: 'Balanced' },
  soft: { ar: 'ناعمة', en: 'Soft' },
};

const SHELL_LAYOUTS = [
  { id: 'classic-sidebar' as const, ar: 'الشريط الجانبي الكامل', en: 'Classic Sidebar' },
  { id: 'compact-rail' as const, ar: 'شريط الأيقونات المضغوط', en: 'Compact Rail' },
  { id: 'top-menubar' as const, ar: 'القائمة العلوية الأفقية', en: 'Top Menubar' },
];

const PAGE_FRAMES = [
  { id: 'fluid' as const, ar: 'إطار مؤسسي متوازن', en: 'Fluid Workspace' },
  { id: 'editorial' as const, ar: 'إطار تحريري ممركز', en: 'Editorial Card Frame' },
  { id: 'dense-grid' as const, ar: 'شبكة عريضة مكثفة', en: 'Dense Full-Width' },
];

const FONT_SCALES = [
  { id: 'sm' as const, ar: 'مضغوط (14px)', en: 'Compact (14px)' },
  { id: 'md' as const, ar: 'قياسي (15px)', en: 'Standard (15px)' },
  { id: 'lg' as const, ar: 'مريح (16px)', en: 'Large (16px)' },
];

export function SettingsView() {
  const { language, setLanguage, t, theme, updateTheme, roleMatrix, toggleRolePermission, auditLogs, setActiveSection } = useErp();
  const { configs, variables, saveGlobalConfig } = useCore();
  const { confirmOperation } = useOperationConfirm();
  const isAr = language === 'ar';

  const quickConfigKeys = React.useMemo(
    () => [
      'academic.current_year',
      'academic.min_attendance_pct',
      'finance.default_currency',
      'finance.vat_rate_pct',
      'finance.auto_invoice_on_enroll',
      'security.strict_branch_scope',
    ],
    []
  );
  const quickConfigs = React.useMemo(
    () => quickConfigKeys.map((k) => configs.find((c) => c.key === k)).filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [configs, quickConfigKeys]
  );

  const [demoValues, setDemoValues] = React.useState<Record<string, string | number | boolean>>({
    institutionAlias: theme.orgNameEn,
    academicYear: '2026-2027',
    defaultBranch: 'br-riyadh',
    autoAudit: true,
  });
  const [fclSelectedId, setFclSelectedId] = React.useState<string | null>('INV-2026-014');
  const [fclInspectorOpen, setFclInspectorOpen] = React.useState(false);
  const [fclMidExpanded, setFclMidExpanded] = React.useState(false);
  const [fclEndExpanded, setFclEndExpanded] = React.useState(false);
  const fclSamples = React.useMemo(
    () => [
      {
        id: 'INV-2026-014',
        titleAr: 'اعتماد فاتورة رسوم دراسية',
        titleEn: 'Tuition Fee Invoice Approval',
        ownerAr: 'ليلى الراشد',
        ownerEn: 'Layla Al-Rashid',
        amount: '24,500 SAR',
        tone: 'warning' as const,
        statusAr: 'قيد المراجعة',
        statusEn: 'Pending Review',
      },
      {
        id: 'ADM-2026-089',
        titleAr: 'طلب قبول طالب دولي',
        titleEn: 'International Student Admission',
        ownerAr: 'عمر المنصور',
        ownerEn: 'Omar Al-Mansoor',
        amount: 'Grade 10',
        tone: 'info' as const,
        statusAr: 'تقييم أكاديمي',
        statusEn: 'Assessment',
      },
      {
        id: 'PO-2026-031',
        titleAr: 'أمر شراء تجهيزات مخبرية',
        titleEn: 'STEM Lab Equipment Purchase Order',
        ownerAr: 'إدارة المشتريات',
        ownerEn: 'Procurement Desk',
        amount: '68,200 SAR',
        tone: 'success' as const,
        statusAr: 'معتمد',
        statusEn: 'Approved',
      },
    ],
    []
  );
  const fclActiveItem = fclSamples.find((item) => item.id === fclSelectedId) ?? null;

  const settingsLovRegistry = React.useMemo(() => defineLovRegistry({
    [MANARA_LOV_KEYS.branches]: {
      permission: 'branches.read',
      options: [
        { value: 'br-riyadh', labelAr: 'مقر الرياض الرئيسي', labelEn: 'Riyadh Main Campus', descriptionAr: 'الرياض · السعودية', descriptionEn: 'Riyadh · Saudi Arabia', returnValues: { branchName: 'Riyadh Main Campus', branchCountry: 'Saudi Arabia' } },
        { value: 'br-jeddah', labelAr: 'فرع جدة الدولي', labelEn: 'Jeddah International', descriptionAr: 'جدة · السعودية', descriptionEn: 'Jeddah · Saudi Arabia', returnValues: { branchName: 'Jeddah International', branchCountry: 'Saudi Arabia' } },
        { value: 'br-sanaa', labelAr: 'فرع صنعاء التعليمي', labelEn: 'Sanaa Learning Campus', descriptionAr: 'صنعاء · اليمن', descriptionEn: 'Sanaa · Yemen' },
      ],
    },
  }), []);

  const demoSchema: DynamicFormField[] = React.useMemo(
    () => [
      { name: 'institutionAlias', labelAr: 'الاسم المعتمد في التقارير', labelEn: 'Report Header Title', type: 'text', required: true },
      { name: 'academicYear', labelAr: 'العام الدراسي', labelEn: 'Academic Year', type: 'text', dir: 'ltr', required: true },
      {
        name: 'defaultBranch',
        labelAr: 'نطاق الاختبار',
        labelEn: 'Scope Target',
        type: 'lov',
        lovSource: MANARA_LOV_KEYS.branches,
      },
      { name: 'autoAudit', labelAr: 'توثيق تلقائي في سجل التدقيق', labelEn: 'Auto-Audit Changes', type: 'switch' },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <CoreSubnav />
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />
      <Tabs defaultValue="appearance">
        <TabsList>
          <TabsTrigger value="appearance">{t.settings.tabAppearance}</TabsTrigger>
          <TabsTrigger value="dynamic-ui">{language === 'ar' ? 'المكونات الديناميكية' : 'Dynamic UI Kit'}</TabsTrigger>
          <TabsTrigger value="rbac">{t.settings.tabRbac}</TabsTrigger>
          <TabsTrigger value="audit">{t.settings.tabAudit}</TabsTrigger>
          <TabsTrigger value="deployment">{t.settings.tabDeployment}</TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                <span>{t.settings.colorMode}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-3 gap-2">
                {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateTheme({ mode })}
                    className={cn(
                      'rounded-md border px-3 py-2 text-xs font-medium cursor-pointer',
                      theme.mode === mode ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card hover:bg-muted'
                    )}
                  >
                    {mode === 'light' ? t.lightMode : mode === 'dark' ? t.darkMode : t.systemMode}
                  </button>
                ))}
              </div>

              <div>
                <Label>{t.settings.colorPreset}</Label>
                <div className="grid grid-cols-2 gap-2.5 mt-1.5">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateTheme({ preset: preset.id, customPrimaryHex: '' })}
                      className={cn(
                        'flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer',
                        theme.preset === preset.id && !theme.customPrimaryHex
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-card hover:bg-muted'
                      )}
                    >
                      <span className="h-3.5 w-3.5 rounded-sm shrink-0" style={{ backgroundColor: preset.swatch }} />
                      <span>{language === 'ar' ? preset.labelAr : preset.labelEn}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-border bg-muted/20 p-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-foreground">
                    {language === 'ar' ? 'لون مخصص للعلامة التجارية (Primary Override)' : 'Custom Brand Accent Color'}
                  </div>
                  <div
                    dir={theme.customPrimaryHex ? 'ltr' : undefined}
                    className={cn(
                      'text-[11px] text-muted-foreground text-start',
                      theme.customPrimaryHex && 'font-mono'
                    )}
                  >
                    {theme.customPrimaryHex || (language === 'ar' ? 'يستخدم سمة النظام الحالية' : 'Using preset token')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Custom Primary Color"
                    value={theme.customPrimaryHex || '#1d4ed8'}
                    onChange={(e) => updateTheme({ customPrimaryHex: e.target.value })}
                    className="h-8 w-10 rounded border border-input bg-background p-0.5 cursor-pointer"
                  />
                  {theme.customPrimaryHex ? (
                    <Button variant="outline" size="sm" onClick={() => updateTheme({ customPrimaryHex: '' })}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{language === 'ar' ? 'افتراضي' : 'Reset'}</span>
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>{t.settings.radiusLabel}</Label>
                  <div className="grid grid-cols-3 gap-1.5 mt-1">
                    {(['sharp', 'balanced', 'soft'] as RadiusPreset[]).map((radius) => (
                      <button
                        key={radius}
                        type="button"
                        onClick={() => updateTheme({ radius })}
                        className={cn(
                          'rounded-md border px-2 py-1.5 text-xs cursor-pointer',
                          theme.radius === radius ? 'border-primary bg-accent text-accent-foreground font-medium' : 'border-border bg-card hover:bg-muted'
                        )}
                      >
                        {language === 'ar' ? RADIUS_LABELS[radius].ar : RADIUS_LABELS[radius].en}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>{t.settings.densityLabel}</Label>
                  <div className="grid grid-cols-2 gap-1.5 mt-1">
                    {(['compact', 'comfortable'] as const).map((density) => (
                      <button
                        key={density}
                        type="button"
                        onClick={() => updateTheme({ density })}
                        className={cn(
                          'rounded-md border px-2 py-1.5 text-xs cursor-pointer',
                          theme.density === density ? 'border-primary bg-accent text-accent-foreground font-medium' : 'border-border bg-card hover:bg-muted'
                        )}
                      >
                        {density === 'compact' ? t.settings.compact : t.settings.comfortable}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layout className="h-4 w-4 text-primary" />
                <span>{language === 'ar' ? 'تخطيط الواجهة وأنماط الصفحات والهوية' : 'Shell Layout, Page Frame & Typography'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>{language === 'ar' ? 'نمط التخطيط الهيكلي (Shell Layout)' : 'Shell Navigation Layout'}</Label>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {SHELL_LAYOUTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`layout-${item.id}`}
                      onClick={() => updateTheme({ shellLayout: item.id })}
                      className={cn(
                        'rounded-md border px-2.5 py-2 text-xs font-medium cursor-pointer text-center',
                        (theme.shellLayout || 'classic-sidebar') === item.id
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-card hover:bg-muted'
                      )}
                    >
                      {language === 'ar' ? item.ar : item.en}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="flex items-center gap-1.5">
                  <Columns className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{language === 'ar' ? 'نمط حاوية الصفحات (Page Style)' : 'Page Container Style'}</span>
                </Label>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {PAGE_FRAMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateTheme({ pageFrame: item.id })}
                      className={cn(
                        'rounded-md border px-2.5 py-2 text-xs font-medium cursor-pointer text-center',
                        (theme.pageFrame || 'fluid') === item.id
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-card hover:bg-muted'
                      )}
                    >
                      {language === 'ar' ? item.ar : item.en}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="flex items-center gap-1.5">
                  <Type className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{language === 'ar' ? 'مقياس الخط الأساسي' : 'Typography Scale'}</span>
                </Label>
                <div className="grid grid-cols-3 gap-2 mt-1.5">
                  {FONT_SCALES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => updateTheme({ fontScale: item.id })}
                      className={cn(
                        'rounded-md border px-2.5 py-2 text-xs font-medium cursor-pointer text-center',
                        (theme.fontScale || 'md') === item.id
                          ? 'border-primary bg-accent text-accent-foreground'
                          : 'border-border bg-card hover:bg-muted'
                      )}
                    >
                      {language === 'ar' ? item.ar : item.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div><Label>{t.settings.orgNameAr}</Label><Input value={theme.orgNameAr} onChange={(e) => updateTheme({ orgNameAr: e.target.value })} /></div>
                <div><Label>{t.settings.orgNameEn}</Label><Input dir="ltr" value={theme.orgNameEn} onChange={(e) => updateTheme({ orgNameEn: e.target.value })} /></div>
              </div>

              <div>
                <Label>{language === 'ar' ? 'لغة الواجهة الحالية' : 'Active Interface Language'}</Label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button type="button" onClick={() => setLanguage('ar')} className={cn('rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', language === 'ar' ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card')}>العربية (RTL)</button>
                  <button type="button" onClick={() => setLanguage('en')} className={cn('rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', language === 'en' ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card')}>English (LTR)</button>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    confirmOperation({
                      title: isAr ? 'استعادة المظهر الافتراضي' : 'Reset Appearance Defaults',
                      description: isAr
                        ? 'هل تريد إعادة ضبط الألوان والخط والتخطيط إلى الإعدادات الافتراضية؟'
                        : 'Restore color preset, radius, density, font scale, and shell layout to system defaults?',
                      confirmLabel: isAr ? 'إعادة ضبط' : 'Reset Defaults',
                      destructive: false,
                      onConfirm: () => updateTheme(INITIAL_THEME_SETTINGS),
                    })
                  }
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isAr ? 'استعادة المظهر الافتراضي' : 'Reset Appearance Defaults'}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-primary" />
                <span>{isAr ? 'الإعدادات التشغيلية والمتغيرات العامة المرتبطة' : 'Linked Operational Defaults & Global Variables'}</span>
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => setActiveSection('core_config')}>
                <span>
                  {isAr
                    ? `إدارة المتغيرات والإعدادات (${variables.length})`
                    : `Open Full Config & Variables (${variables.length})`}
                </span>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {quickConfigs.map((cfg) => (
                  <div key={cfg.key} className="rounded-md border border-border bg-muted/20 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">{isAr ? cfg.labelAr : cfg.labelEn}</span>
                      {cfg.valueType === 'boolean' ? (
                        <Switch
                          checked={cfg.value === 'true'}
                          aria-label={isAr ? cfg.labelAr : cfg.labelEn}
                          onCheckedChange={(checked) =>
                            saveGlobalConfig({ ...cfg, value: checked ? 'true' : 'false' })
                          }
                        />
                      ) : null}
                    </div>
                    <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">{cfg.key}</div>
                    {cfg.valueType === 'boolean' ? null : cfg.key === 'finance.default_currency' ? (
                      <NativeSelect
                        value={cfg.value}
                        aria-label={isAr ? cfg.labelAr : cfg.labelEn}
                        onChange={(e) => saveGlobalConfig({ ...cfg, value: e.target.value })}
                        className="h-8 text-xs"
                      >
                        <option value="SAR">SAR</option>
                        <option value="AED">AED</option>
                        <option value="QAR">QAR</option>
                        <option value="KWD">KWD</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                      </NativeSelect>
                    ) : (
                      <Input
                        dir="ltr"
                        type={cfg.valueType === 'number' ? 'number' : 'text'}
                        defaultValue={cfg.value}
                        key={`${cfg.key}-${cfg.value}`}
                        aria-label={isAr ? cfg.labelAr : cfg.labelEn}
                        onBlur={(e) => {
                          const next = e.target.value.trim();
                          if (next && next !== cfg.value) {
                            saveGlobalConfig({ ...cfg, value: next });
                          }
                        }}
                        className="h-8 text-xs tabular-nums"
                      />
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dynamic-ui" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>{language === 'ar' ? 'نموذج ديناميكي مولّد بالمخطط (DynamicForm)' : 'Schema-Driven DynamicForm Showcase'}</CardTitle>
            </CardHeader>
            <CardContent>
              <DynamicForm
                schema={demoSchema}
                lovRegistry={settingsLovRegistry}
                values={demoValues}
                language={language}
                onChange={(n, v) => setDemoValues((prev) => ({ ...prev, [n]: v }))}
                onSubmit={(vals) => setDemoValues(vals)}
                submitLabel={language === 'ar' ? 'تطبيق المعاينة' : 'Apply Preview'}
              />
            </CardContent>
          </Card>
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>{language === 'ar' ? 'اختصارات وحدات النواة' : 'Core Kernel Consoles'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <p className="text-muted-foreground">
                {language === 'ar'
                  ? 'انتقل مباشرة إلى وحدات الحوكمة الأساسية لإدارة الصلاحيات، القوائم، التسلسلات، الاعتمادات، والطباعة.'
                  : 'Jump directly into Core Kernel consoles to manage RBAC, menus, sequences, approvals, and print templates.'}
              </p>
              <div className="grid grid-cols-1 gap-2 pt-1">
                <Button variant="outline" className="justify-start" onClick={() => setActiveSection('core_identity')}>
                  {language === 'ar' ? 'المستخدمون والمجموعات والصلاحيات' : 'Identity, Groups & Action RBAC'}
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => setActiveSection('core_platform')}>
                  {language === 'ar' ? 'الوحدات والقوائم والتسلسلات' : 'Modules, Menus & Sequences'}
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => setActiveSection('core_workflows')}>
                  {language === 'ar' ? 'سير العمل وصندوق الاعتمادات' : 'Workflows & Approvals Inbox'}
                </Button>
                <Button variant="outline" className="justify-start" onClick={() => setActiveSection('core_studio')}>
                  {language === 'ar' ? 'استوديو الطباعة والاستيراد CSV' : 'Print Studio & Batch CSV IO'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-12">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>
                {isAr
                  ? 'نظام التصميم المؤسسي الموحد (Manara Horizon Design Kit)'
                  : 'Unified Enterprise Design System Kit (SAP Fiori Horizon)'}
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <ObjectStatus inverted tone="primary" label={isAr ? 'كثافة: ' + (theme.density === 'compact' ? 'مضغوط' : 'مريح') : `Density: ${theme.density}`} />
                <ObjectStatus inverted tone="info" label={theme.preset || 'manara-beacon'} />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveSection('object_page')}
                >
                  {isAr ? 'فتح صفحة الكائن الموحدة' : 'Open Unified Object Page'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <MessageStrip tone="info" title={isAr ? 'معلومة:' : 'Information:'}>
                  {isAr ? 'شريط تنبيه معلوماتي قياسي (Fiori MessageStrip).' : 'Standard informative feedback strip for operational context.'}
                </MessageStrip>
                <MessageStrip tone="success" title={isAr ? 'نجاح:' : 'Success:'}>
                  {isAr ? 'تم اعتماد السجلات وتحديث قيود اليومية بنجاح.' : 'Records synchronized and ledger checks verified cleanly.'}
                </MessageStrip>
                <MessageStrip tone="warning" title={isAr ? 'تحذير:' : 'Warning:'}>
                  {isAr ? 'بعض المستندات تنتظر التحقق قبل الترسيم النهائي.' : 'Supporting attachments require pre-verification before enrollment.'}
                </MessageStrip>
                <MessageStrip tone="danger" title={isAr ? 'خطأ حرج:' : 'Critical:'}>
                  {isAr ? 'تعارض في رصيد الإقفال يتطلب مراجعة محاسبية.' : 'Closing variance detected; audit adjustment required.'}
                </MessageStrip>
              </div>

              <FacetGrid
                columns={4}
                items={[
                  {
                    key: 'fiori-primary',
                    label: isAr ? 'حالة متقدمة (ObjectStatus)' : 'ObjectStatus Gallery',
                    value: (
                      <div className="flex flex-wrap gap-2">
                        <ObjectStatus inverted tone="success" label={isAr ? 'معتمد' : 'Approved'} />
                        <ObjectStatus inverted tone="warning" label={isAr ? 'معلق' : 'Pending'} />
                        <ObjectStatus tone="danger" label={isAr ? 'حرج' : 'Blocked'} />
                      </div>
                    ),
                  },
                  {
                    key: 'fiori-number',
                    label: isAr ? 'مؤشر رقمي (ObjectNumber)' : 'ObjectNumber Metrics',
                    value: <ObjectNumber value="148,920.50" unit={theme.preset === 'fiori-horizon' ? 'SAR' : 'USD'} tone="primary" size="lg" />,
                  },
                  {
                    key: 'fiori-floorplans',
                    label: isAr ? 'أنماط الصفحات المعتمدة' : 'Standard Floorplans',
                    value: isAr ? '5 أنماط موحدة' : '5 Unified Layouts',
                    hint: 'DynamicPage · ListReport · ObjectPage · Worklist · FCL',
                  },
                  {
                    key: 'fiori-empty',
                    label: isAr ? 'الحالات الفارغة واللغوية' : 'Empty State & RTL/LTR',
                    value: isAr ? 'دعم كامل للاتجاهين' : 'Bidirectional Native',
                    hint: isAr ? 'رموز أفقية موحدة بدون علامات دائرية' : 'Horizon Morning & Evening tokens',
                  },
                ]}
              />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {isAr ? 'معاينة التخطيط المرن متعدد الأعمدة (Flexible Column Layout)' : 'Interactive Flexible Column Layout (Begin → Mid → End)'}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {isAr ? 'انقر على عنصر لفتح عمود التفاصيل ثم افتح المفتش الجانبي' : 'Select a master item to inspect mid & auxiliary end columns'}
                  </span>
                </div>

                <FlexibleColumnLayout
                  language={language}
                  midTitle={fclActiveItem ? `${fclActiveItem.id} — ${isAr ? fclActiveItem.titleAr : fclActiveItem.titleEn}` : undefined}
                  endTitle={isAr ? 'سجل التدقيق والمرفقات' : 'Audit Timeline & Inspector'}
                  midExpanded={fclMidExpanded}
                  endExpanded={fclEndExpanded}
                  onToggleMidExpand={() => {
                    setFclMidExpanded((p) => !p);
                    setFclEndExpanded(false);
                  }}
                  onToggleEndExpand={() => {
                    setFclEndExpanded((p) => !p);
                    setFclMidExpanded(false);
                  }}
                  onCloseMid={() => {
                    setFclSelectedId(null);
                    setFclInspectorOpen(false);
                    setFclMidExpanded(false);
                    setFclEndExpanded(false);
                  }}
                  onCloseEnd={() => {
                    setFclInspectorOpen(false);
                    setFclEndExpanded(false);
                  }}
                  beginColumn={
                    <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
                      {fclSamples.map((item) => {
                        const selected = item.id === fclSelectedId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFclSelectedId(item.id)}
                            className={cn(
                              'w-full px-4 py-3 text-start transition-colors cursor-pointer flex items-start justify-between gap-2',
                              selected ? 'bg-accent/70' : 'hover:bg-muted/50'
                            )}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div dir="ltr" className="font-mono text-[11px] text-primary text-start">{item.id}</div>
                              <div className="text-xs font-semibold text-foreground truncate">
                                {isAr ? item.titleAr : item.titleEn}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {isAr ? item.ownerAr : item.ownerEn}
                              </div>
                            </div>
                            <ObjectStatus
                              tone={item.tone}
                              label={isAr ? item.statusAr : item.statusEn}
                            />
                          </button>
                        );
                      })}
                    </div>
                  }
                  midColumn={
                    fclActiveItem ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ObjectNumber value={fclActiveItem.amount} size="lg" tone="primary" />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setFclInspectorOpen(true)}
                          >
                            {isAr ? 'فتح عمود المفتش (End)' : 'Open End Inspector'}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {isAr
                            ? `سجل العمل "${fclActiveItem.titleAr}" الخاص بـ ${fclActiveItem.ownerAr} جاهز للمراجعة والاعتماد ضمن نمط العمودين أو الثلاثة أعمدة المرن.`
                            : `Master-detail record "${fclActiveItem.titleEn}" assigned to ${fclActiveItem.ownerEn} supports responsive 1/2/3-column progressive disclosure.`}
                        </p>
                      </div>
                    ) : undefined
                  }
                  endColumn={
                    fclActiveItem && fclInspectorOpen ? (
                      <IllustratedMessage
                        variant="search"
                        className="border-0 bg-transparent px-4 py-8"
                        title={isAr ? 'العمود الثالث نشط' : 'Auxiliary Column Active'}
                        description={
                          isAr
                            ? `يستعرض تفاصيل التدقيق للسجل ${fclActiveItem.id}.`
                            : `Showing contextual audit inspector for ${fclActiveItem.id}.`
                        }
                      />
                    ) : undefined
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rbac" className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {language === 'ar' ? 'تُطبّق هذه الصلاحيات فورياً على القائمة الجانبية، البحث السريع، والوحدات المتاحة لكل دور وظيفي.' : 'Changes to this matrix are enforced live across the sidebar navigation, command palette, and route guards.'}
          </p>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[740px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الدور الوظيفي' : 'Role'}</th><th className="px-3 py-2.5 text-end font-medium">{language === 'ar' ? 'المستخدمون' : 'Users'}</th>{PERMISSION_KEYS.map((col) => <th key={col.key} className="px-3 py-2.5 text-center font-medium">{language === 'ar' ? col.ar : col.en}</th>)}</tr></thead><tbody className="divide-y divide-border">{roleMatrix.map((item) => (<tr key={item.role}><td className="px-4 py-3 font-medium">{language === 'ar' ? item.labelAr : item.labelEn}</td><td className="px-3 py-3 text-end tabular-nums text-muted-foreground">{formatNumber(item.usersCount, language)}</td>{PERMISSION_KEYS.map((col) => (<td key={col.key} className="px-3 py-3 text-center"><div className="flex justify-center"><Switch checked={Boolean(item.permissions[col.key])} disabled={item.role === 'super_admin'} onCheckedChange={() => confirmOperation({ title: language === 'ar' ? 'تأكيد تعديل صلاحية الدور' : 'Confirm Role Permission Change', description: language === 'ar' ? `${item.permissions[col.key] ? 'سحب' : 'منح'} صلاحية "${col.ar}" للدور "${item.labelAr}"؟` : `${item.permissions[col.key] ? 'Revoke' : 'Grant'} "${col.en}" permission for role "${item.labelEn}"?`, confirmLabel: language === 'ar' ? 'تأكيد التعديل' : 'Apply Change', destructive: Boolean(item.permissions[col.key]), onConfirm: async () => { await toggleRolePermission(item.role, col.key); } })} aria-label={`${item.labelEn} ${col.en}`} /></div></td>))}</tr>))}</tbody></table></div>
        </TabsContent>
        <TabsContent value="audit"><div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[720px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المستخدم' : 'Actor'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوحدة' : 'Module'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'العملية' : 'Summary'}</th></tr></thead><tbody className="divide-y divide-border">{auditLogs.map((log) => (<tr key={log.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums text-start">{log.timestamp}</td><td className="px-4 py-3 text-xs font-medium">{log.actorName}</td><td className="px-4 py-3 text-xs text-primary">{log.module}</td><td className="px-4 py-3 text-xs">{language === 'ar' && log.summaryAr ? log.summaryAr : log.summary}</td></tr>))}</tbody></table></div></TabsContent>
        <TabsContent value="deployment"><Card><CardHeader><CardTitle>{t.settings.tabDeployment}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground leading-relaxed"><p>{language === 'ar' ? 'تم بناء منصة منارة التعليمية ببنية معيارية نظيفة (Clean Architecture Monorepo) تضم نواة النظام الشاملة للتحكم بالصلاحيات، المجموعات، التسلسلات، سير العمل، الطباعة، والتدقيق العميق.' : 'Manara ERP runs on a Clean Architecture Monorepo featuring the unified Core Kernel for RBAC, groups, sequences, workflows, Print Studio, and immutable audit diffs.'}</p></CardContent></Card></TabsContent>
      </Tabs>
    </div>
  );
}
