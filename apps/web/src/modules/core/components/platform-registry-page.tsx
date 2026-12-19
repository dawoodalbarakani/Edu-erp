'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, Blocks, GitBranch, Hash, Lock, Menu, Play, Plus, Zap } from 'lucide-react';
import {
  formatSequencePreview,
  type NavigationMenuEntry,
  type SequenceResetCycle,
  type SequenceRule,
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
} from '@/components/ui/primitives';
import { DynamicDataTable, DynamicForm, MetricStrip, type DynamicTableColumn } from '@manara/ui';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useCore } from '../hooks/use-core-store';
import { CoreSubnav } from './core-subnav';
import { MomkenStudioTab } from './momken-studio-tab';

export function PlatformRegistryPage() {
  const { language, branches, selectedBranchId } = useErp();
  const {
    modules,
    navigation,
    actions,
    sequences,
    toggleModuleStatus,
    updateNavigationItem,
    moveNavigationItem,
    toggleActionStatus,
    saveSequenceRule,
    allocateSequenceNumber,
  } = useCore();
  const { confirmOperation } = useOperationConfirm();

  const [editingSeq, setEditingSeq] = React.useState<SequenceRule | null>(null);
  const [seqModalOpen, setSeqModalOpen] = React.useState(false);
  const [lastAllocatedMap, setLastAllocatedMap] = React.useState<Record<string, string>>({});

  const handleToggleModule = React.useCallback(
    (code: string, nameEn: string, nameAr: string, nextActive: boolean) => {
      confirmOperation({
        title: language === 'ar' ? (nextActive ? 'تأكيد تفعيل الوحدة' : 'تأكيد تعطيل الوحدة') : (nextActive ? 'Confirm Module Activation' : 'Confirm Module Deactivation'),
        description: language === 'ar'
          ? `هل أنت متأكد من ${nextActive ? 'تفعيل' : 'تعطيل'} وحدة "${nameAr}"؟ ${!nextActive ? 'سيتم إخفاء الوظائف وقوائم التنقل المرتبطة بها مؤقتاً.' : 'ستصبح وظائف الوحدة وقوائمها متاحة للمستخدمين المصرح لهم.'}`
          : `Are you sure you want to ${nextActive ? 'enable' : 'disable'} "${nameEn}"? ${!nextActive ? 'Associated features and navigation entries will be temporarily hidden.' : 'Module features and menus will become accessible to authorized roles.'}`,
        confirmLabel: language === 'ar' ? (nextActive ? 'تفعيل الوحدة' : 'تعطيل الوحدة') : (nextActive ? 'Enable Module' : 'Disable Module'),
        cancelLabel: language === 'ar' ? 'إلغاء' : 'Cancel',
        destructive: !nextActive,
        onConfirm: () => toggleModuleStatus(code, nextActive),
      });
    },
    [confirmOperation, language, toggleModuleStatus]
  );

  const handleToggleAction = React.useCallback(
    (id: string, code: string, labelEn: string, labelAr: string, nextActive: boolean) => {
      confirmOperation({
        title: language === 'ar' ? 'تأكيد تعديل حالة الإجراء' : 'Confirm Action State Change',
        description: language === 'ar'
          ? `هل ترغب في ${nextActive ? 'تفعيل' : 'إيقاف'} إجراء النظام "${labelAr}" (${code})؟`
          : `Are you sure you want to ${nextActive ? 'enable' : 'disable'} system action "${labelEn}" (${code})?`,
        confirmLabel: language === 'ar' ? 'تأكيد' : 'Confirm',
        cancelLabel: language === 'ar' ? 'إلغاء' : 'Cancel',
        destructive: !nextActive,
        onConfirm: () => toggleActionStatus(id, nextActive),
      });
    },
    [confirmOperation, language, toggleActionStatus]
  );

  const handleToggleNavigation = React.useCallback(
    (id: string, code: string, labelEn: string, labelAr: string, nextActive: boolean) => {
      confirmOperation({
        title: language === 'ar' ? 'تأكيد تعديل ظهور عنصر القائمة' : 'Confirm Navigation Item Visibility',
        description: language === 'ar'
          ? `هل ترغب في ${nextActive ? 'إظهار' : 'إخفاء'} عنصر القائمة "${labelAr}" (${code}) في الشريط الجانبي؟`
          : `Are you sure you want to ${nextActive ? 'show' : 'hide'} "${labelEn}" (${code}) in the navigation sidebar?`,
        confirmLabel: language === 'ar' ? 'تأكيد' : 'Confirm',
        cancelLabel: language === 'ar' ? 'إلغاء' : 'Cancel',
        destructive: !nextActive,
        onConfirm: () => updateNavigationItem(id, { isActive: nextActive }),
      });
    },
    [confirmOperation, language, updateNavigationItem]
  );

  const activeBranchCode = React.useMemo(() => {
    const found = branches.find((b) => b.id === selectedBranchId);
    return found?.code || 'RYD';
  }, [branches, selectedBranchId]);

  const sortedNavigation = React.useMemo(
    () => [...navigation].sort((a, b) => a.sortOrder - b.sortOrder),
    [navigation]
  );

  const activeModulesCount = modules.filter((m) => m.isActive).length;
  const activeNavCount = navigation.filter((n) => n.isActive).length;
  const activeActionsCount = actions.filter((a) => a.isActive).length;

  const navColumns: DynamicTableColumn<NavigationMenuEntry>[] = React.useMemo(
    () => [
      {
        id: 'order',
        header: language === 'ar' ? 'الترتيب' : 'Order',
        sortable: true,
        accessor: (n) => n.sortOrder,
        cell: (n) => (
          <div className="flex items-center gap-1">
            <span className="font-mono text-xs tabular-nums text-muted-foreground w-7">{n.sortOrder}</span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => moveNavigationItem(n.id, 'up')}
              aria-label={language === 'ar' ? 'تحريك للأعلى' : 'Move up'}
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => moveNavigationItem(n.id, 'down')}
              aria-label={language === 'ar' ? 'تحريك للأسفل' : 'Move down'}
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
      {
        id: 'labelAr',
        header: language === 'ar' ? 'التسمية بالعربية' : 'Arabic Label',
        accessor: (n) => n.labelAr,
        cell: (n) => (
          <Input
            value={n.labelAr}
            onChange={(e) => updateNavigationItem(n.id, { labelAr: e.target.value })}
            className="h-8 text-xs min-w-[170px]"
            aria-label={`${n.code} ar`}
          />
        ),
      },
      {
        id: 'labelEn',
        header: language === 'ar' ? 'التسمية بالإنجليزية' : 'English Label',
        accessor: (n) => n.labelEn,
        cell: (n) => (
          <Input
            dir="ltr"
            value={n.labelEn}
            onChange={(e) => updateNavigationItem(n.id, { labelEn: e.target.value })}
            className="h-8 text-xs min-w-[170px]"
            aria-label={`${n.code} en`}
          />
        ),
      },
      {
        id: 'route',
        header: language === 'ar' ? 'المسار والصلاحية' : 'Route & Permission',
        accessor: (n) => n.route,
        cell: (n) => (
          <div className="text-xs">
            <div dir="ltr" className="font-mono text-foreground text-start">{n.route}</div>
            <div dir="ltr" className="font-mono text-[11px] text-muted-foreground text-start">
              {n.moduleCode} · {n.requiredPermission}
            </div>
          </div>
        ),
      },
      {
        id: 'visible',
        header: language === 'ar' ? 'الظهور' : 'Visible',
        align: 'center',
        accessor: (n) => (n.isActive ? 'Visible' : 'Hidden'),
        cell: (n) => (
          <div className="flex justify-center">
            <Switch
              checked={n.isActive}
              disabled={n.code === 'dashboard' || n.code === 'settings'}
              onCheckedChange={(checked) => handleToggleNavigation(n.id, n.code, n.labelEn, n.labelAr, checked)}
              aria-label={`Toggle ${n.code}`}
            />
          </div>
        ),
      },
    ],
    [handleToggleNavigation, language, moveNavigationItem, updateNavigationItem]
  );

  const openSequenceEditor = (rule?: SequenceRule) => {
    setEditingSeq(
      rule ?? {
        id: `seq-${Date.now()}`,
        key: `custom_doc_${sequences.length + 1}`,
        labelEn: 'Custom Document Sequence',
        labelAr: 'تسلسل وثائق مخصص',
        prefix: 'DOC',
        pattern: '{PREFIX}-{BRANCH}-{YYYY}-{SEQ:4}',
        padding: 4,
        currentValue: 0,
        resetCycle: 'yearly',
        lastResetKey: String(new Date().getUTCFullYear()),
      }
    );
    setSeqModalOpen(true);
  };

  const handleTestAllocate = (rule: SequenceRule) => {
    confirmOperation({
      title: language === 'ar' ? 'تأكيد توليد رقم تسلسلي' : 'Confirm Sequence Allocation',
      description: language === 'ar'
        ? `تخصيص الرقم التالي لتسلسل "${rule.labelAr}" (${rule.key}) للفرع ${activeBranchCode}؟`
        : `Allocate the next number for "${rule.labelEn}" (${rule.key}) on branch ${activeBranchCode}?`,
      destructive: false,
      onConfirm: () => {
        const allocated = allocateSequenceNumber(rule.key, activeBranchCode);
        setLastAllocatedMap((prev) => ({ ...prev, [rule.key]: allocated }));
      },
    });
  };

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'إدارة الوحدات والقوائم والإجراءات والتسلسلات' : 'Modules Framework, Menus, Actions & Sequences'}
        subtitle={
          language === 'ar'
            ? 'تحكم في تفعيل وحدات النظام، هيكلة القوائم الديناميكية، سجل الإجراءات القابلة للتدقيق، وأنماط الترقيم التلقائي'
            : 'Enable ERP modules, manage dynamic navigation menus, govern auditable actions, and configure atomic auto-numbering sequences'
        }
        actions={
          <Button onClick={() => openSequenceEditor()}>
            <Plus className="h-4 w-4" />
            <span>{language === 'ar' ? 'تسلسل رقمي جديد' : 'New Sequence Rule'}</span>
          </Button>
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'الوحدات المفعّلة' : 'Active Modules', value: `${activeModulesCount}/${modules.length}`, tone: 'primary' },
          { label: language === 'ar' ? 'عناصر القائمة الظاهرة' : 'Visible Nav Items', value: `${activeNavCount}/${navigation.length}` },
          { label: language === 'ar' ? 'الإجراءات المسجلة' : 'Registered Actions', value: `${activeActionsCount}/${actions.length}`, tone: 'success' },
          { label: language === 'ar' ? 'قواعد الترقيم' : 'Sequence Rules', value: sequences.length },
        ]}
      />

      <Tabs defaultValue="momken-studio">
        <TabsList>
          <TabsTrigger value="momken-studio">{language === 'ar' ? 'استوديو النواة وتعدد المجالات' : 'Core Studio & Multi-Industry'}</TabsTrigger>
          <TabsTrigger value="modules">{language === 'ar' ? 'إطار الوحدات والتسلسل الطوبولوجي' : 'Modules & Kahn Order'}</TabsTrigger>
          <TabsTrigger value="menus">{language === 'ar' ? 'إدارة القوائم والتنقل' : 'Dynamic Navigation'}</TabsTrigger>
          <TabsTrigger value="actions">{language === 'ar' ? 'سجل الإجراءات (Actions)' : 'System Actions'}</TabsTrigger>
          <TabsTrigger value="sequences">{language === 'ar' ? 'أنظمة الترقيم والتسلسلات' : 'Numbering Sequences'}</TabsTrigger>
        </TabsList>

        <TabsContent value="momken-studio">
          <MomkenStudioTab />
        </TabsContent>

        <TabsContent value="modules" className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-primary" />
              <span className="font-semibold text-xs text-foreground">
                {language === 'ar' ? 'التسلسل الطوبولوجي للتحميل (Kahn Algorithm Topo-Sort)' : 'Topological Kahn Module Load Order'}
              </span>
            </div>
            <div dir="ltr" className="flex flex-wrap items-center gap-2 text-xs font-mono text-start">
              <span className="font-semibold text-primary">1. core.kernel</span>
              <span className="text-muted-foreground">→</span>
              <span className="font-medium text-foreground">2. base</span>
              <span className="text-muted-foreground">→</span>
              <span className="font-medium text-foreground">3. inventory</span>
              <span className="text-muted-foreground">/</span>
              <span className="font-medium text-foreground">4. party</span>
              <span className="text-muted-foreground">→</span>
              <span className="font-medium text-foreground">5. school</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modules.map((mod) => (
              <Card key={mod.id}>
                <CardContent className="p-5 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Blocks className="h-4 w-4 text-primary shrink-0" />
                      <span className="font-semibold text-sm text-foreground truncate">
                        {language === 'ar' ? mod.nameAr : mod.nameEn}
                      </span>
                      {mod.isCoreLocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Lock className="h-3 w-3" />
                          <span>{language === 'ar' ? 'نواة مقفلة' : 'Core Lock'}</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {language === 'ar' ? mod.descriptionAr : mod.descriptionEn}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground pt-1">
                      <span dir="ltr" className="font-mono text-foreground">{mod.code}</span>
                      <span>·</span>
                      <span dir="ltr" className="font-mono tabular-nums">v{mod.version}</span>
                      <span>·</span>
                      <span>{mod.owner}</span>
                      {mod.dependencies.length > 0 ? (
                        <>
                          <span>·</span>
                          <span dir="ltr" className="font-mono">deps: {mod.dependencies.join(', ')}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <Switch
                      checked={mod.isActive}
                      disabled={mod.isCoreLocked}
                      onCheckedChange={(checked) => handleToggleModule(mod.code, mod.nameEn, mod.nameAr, checked)}
                      aria-label={mod.nameEn}
                    />
                    <StatusText
                      tone={mod.isActive ? 'success' : 'neutral'}
                      label={mod.isActive ? (language === 'ar' ? 'مفعّلة' : 'Enabled') : language === 'ar' ? 'معطّلة' : 'Disabled'}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="menus" className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Menu className="h-3.5 w-3.5 text-primary" />
            <span>
              {language === 'ar'
                ? 'تؤثر التعديلات على القائمة الجانبية وشريط التنقل العلوي فورياً لجميع المستخدمين.'
                : 'Changes to ordering, visibility, and bilingual labels update the live shell navigation immediately.'}
            </span>
          </div>
          <DynamicDataTable
            data={sortedNavigation}
            columns={navColumns}
            language={language}
            searchAccessor={(n) => `${n.labelAr} ${n.labelEn} ${n.code} ${n.route}`}
            searchPlaceholder={language === 'ar' ? 'ابحث في عناصر القائمة...' : 'Search menu entries...'}
            pageSize={12}
            exportFilename="manara-navigation-registry"
          />
        </TabsContent>

        <TabsContent value="actions">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                <span>{language === 'ar' ? 'سجل إجراءات النظام الخاضعة للصلاحيات والتدقيق' : 'Governed & Auditable System Actions'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'رمز الإجراء' : 'Action Code'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوصف' : 'Label'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوحدة والنوع' : 'Module / Type'}</th>
                    <th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الضوابط' : 'Controls'}</th>
                    <th className="px-4 py-2.5 text-center font-medium">{language === 'ar' ? 'الحالة' : 'Enabled'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {actions.map((act) => (
                    <tr key={act.id}>
                      <td className="px-4 py-3 font-mono text-xs text-foreground">
                        <span dir="ltr">{act.code}</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        {language === 'ar' ? act.labelAr : act.labelEn}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <span dir="ltr" className="font-mono">{act.moduleCode} · {act.actionType} · {act.scope}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {[
                          act.requiresConfirmation ? (language === 'ar' ? 'تأكيد مسبق' : 'Confirm prompt') : null,
                          act.auditable ? (language === 'ar' ? 'توثيق تدقيق' : 'Audit logged') : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex justify-center">
                          <Switch
                            checked={act.isActive}
                            onCheckedChange={(checked) => handleToggleAction(act.id, act.code, act.labelEn, act.labelAr, checked)}
                            aria-label={act.code}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sequences">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sequences.map((rule) => {
              const preview = formatSequencePreview(rule, activeBranchCode);
              const lastAllocated = lastAllocatedMap[rule.key];
              return (
                <Card key={rule.key}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Hash className="h-4 w-4 text-primary shrink-0" />
                          <span className="font-semibold text-sm text-foreground">
                            {language === 'ar' ? rule.labelAr : rule.labelEn}
                          </span>
                        </div>
                        <div dir="ltr" className="font-mono text-xs text-muted-foreground mt-0.5 text-start">
                          {rule.key} · {rule.pattern}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button variant="outline" size="sm" onClick={() => openSequenceEditor(rule)}>
                          {language === 'ar' ? 'تعديل النمط' : 'Configure'}
                        </Button>
                        <Button size="sm" onClick={() => handleTestAllocate(rule)} data-testid={`seq-alloc-${rule.key}`}>
                          <Play className="h-3.5 w-3.5" />
                          <span>{language === 'ar' ? 'توليد رقم' : 'Allocate'}</span>
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 rounded-md border border-border bg-muted/25 px-3.5 py-2.5 text-xs">
                      <div>
                        <div className="text-muted-foreground">{language === 'ar' ? 'الرقم الحالي' : 'Counter'}</div>
                        <div className="font-mono font-semibold text-foreground tabular-nums mt-0.5">{rule.currentValue}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">{language === 'ar' ? 'إعادة الضبط' : 'Reset Cycle'}</div>
                        <div className="font-medium text-foreground mt-0.5 capitalize">{rule.resetCycle}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">{language === 'ar' ? 'المعاينة التالية' : 'Next Preview'}</div>
                        <div dir="ltr" className="font-mono font-semibold text-primary tabular-nums mt-0.5 text-start">
                          {preview}
                        </div>
                      </div>
                    </div>

                    {lastAllocated ? (
                      <div className="text-xs text-[var(--success)] font-medium flex items-center justify-between border-t border-border pt-2">
                        <span>{language === 'ar' ? 'آخر رقم مخصص للتجربة:' : 'Last allocated number:'}</span>
                        <span dir="ltr" className="font-mono font-semibold tabular-nums">{lastAllocated}</span>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={seqModalOpen} onOpenChange={setSeqModalOpen}>
        <DialogContent
          title={language === 'ar' ? 'تخصيص نمط التسلسل الرقمي' : 'Configure Auto-Numbering Sequence'}
          description={editingSeq ? `${editingSeq.key} · ${formatSequencePreview(editingSeq, activeBranchCode)}` : undefined}
        >
          {editingSeq ? (
            <div className="space-y-4">
              <DynamicForm
                schema={[
                  { name: 'labelAr', labelAr: 'الاسم بالعربية', labelEn: 'Label (Arabic)', type: 'text', required: true },
                  { name: 'labelEn', labelAr: 'الاسم بالإنجليزية', labelEn: 'Label (English)', type: 'text', required: true, dir: 'ltr' },
                  { name: 'prefix', labelAr: 'البادئة (Prefix)', labelEn: 'Prefix', type: 'text', required: true, dir: 'ltr' },
                  {
                    name: 'resetCycle',
                    labelAr: 'دورة إعادة التصفير',
                    labelEn: 'Reset Cycle',
                    type: 'select',
                    options: [
                      { value: 'yearly', labelAr: 'سنوياً', labelEn: 'Yearly' },
                      { value: 'monthly', labelAr: 'شهرياً', labelEn: 'Monthly' },
                      { value: 'never', labelAr: 'مستمر بدون تصفير', labelEn: 'Never Reset' },
                    ],
                  },
                  {
                    name: 'pattern',
                    labelAr: 'قالب الترقيم ({PREFIX}, {BRANCH}, {YYYY}, {YY}, {MM}, {SEQ:4})',
                    labelEn: 'Pattern ({PREFIX}, {BRANCH}, {YYYY}, {YY}, {MM}, {SEQ:4})',
                    type: 'text',
                    required: true,
                    dir: 'ltr',
                    colSpan: 2,
                  },
                  { name: 'padding', labelAr: 'عدد الخانات', labelEn: 'Zero Padding', type: 'number', required: true },
                  { name: 'currentValue', labelAr: 'القيمة الحالية للعداد', labelEn: 'Current Counter', type: 'number', required: true },
                ]}
                values={{
                  labelAr: editingSeq.labelAr,
                  labelEn: editingSeq.labelEn,
                  prefix: editingSeq.prefix,
                  resetCycle: editingSeq.resetCycle,
                  pattern: editingSeq.pattern,
                  padding: editingSeq.padding,
                  currentValue: editingSeq.currentValue,
                }}
                language={language}
                onChange={(name, nextVal) =>
                  setEditingSeq((prev) =>
                    prev
                      ? {
                          ...prev,
                          [name]: name === 'padding' || name === 'currentValue' ? Number(nextVal) : nextVal,
                        }
                      : null
                  )
                }
                onCancel={() => setSeqModalOpen(false)}
                onSubmit={(vals) => {
                  const nextRule: SequenceRule = {
                    ...editingSeq,
                    labelAr: String(vals.labelAr),
                    labelEn: String(vals.labelEn),
                    prefix: String(vals.prefix).toUpperCase(),
                    resetCycle: String(vals.resetCycle) as SequenceResetCycle,
                    pattern: String(vals.pattern),
                    padding: Math.max(1, Number(vals.padding) || 4),
                    currentValue: Math.max(0, Number(vals.currentValue) || 0),
                  };
                  confirmOperation({
                    title: language === 'ar' ? 'تأكيد حفظ قاعدة الترقيم' : 'Confirm Sequence Rule Save',
                    description: language === 'ar'
                      ? `حفظ النمط "${nextRule.pattern}" للتسلسل ${nextRule.key}؟`
                      : `Save numbering pattern "${nextRule.pattern}" for ${nextRule.key}?`,
                    destructive: false,
                    onConfirm: () => {
                      saveSequenceRule(nextRule);
                      setSeqModalOpen(false);
                    },
                  });
                }}
              />
              <div className="rounded-md border border-border bg-muted/25 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{language === 'ar' ? 'المعاينة المباشرة:' : 'Live Preview:'}</span>
                <span dir="ltr" className="font-mono font-semibold text-primary">
                  {formatSequencePreview(editingSeq, activeBranchCode)}
                </span>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
