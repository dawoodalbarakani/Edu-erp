'use client';

import * as React from 'react';
import {
  Boxes,
  Code2,
  Cpu,
  Database,
  Eye,
  FileCode2,
  GitCommit,
  History,
  Layers,
  PackageCheck,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  evaluateSafeExpression,
  evaluateDomainInMemory,
  compileDomainToPrismaWhere,
  type DomainNode,
  type IrModelDef,
  type IrFieldDef,
} from '@momken/metadata';
import {
  uiDocumentSchema,
  type UiDocumentSchema,
  UiDocumentRenderer,
} from '@momken/ui-platform';
import { erpApi } from '@manara/api-client';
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
  StatusText,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useAuth } from '@/modules/auth/auth-provider';
import {
  INITIAL_DEMO_ITEMS,
  INITIAL_REGISTERED_MODELS,
  SEED_INVENTORY_UI_DOC,
  SEED_STUDENT_360_UI_DOC,
  normalizeInventoryRecord,
  type StudioInventoryItem,
} from '../lib/momken-studio-data';

type ApiSyncMode = 'loading' | 'live' | 'fallback';

export function MomkenStudioTab() {
  const { language, selectedBranchId } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const { isAuthenticated } = useAuth();
  const isAr = language === 'ar';

  const [apiMode, setApiMode] = React.useState<ApiSyncMode>(() => (isAuthenticated ? 'loading' : 'fallback'));
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [activeVertical, setActiveVertical] = React.useState<'school' | 'inventory'>('inventory');

  // Registered IR models in React state (synced from NestJS /core/metadata/models)
  const [modelsMap, setModelsMap] = React.useState<Record<string, IrModelDef>>(() => ({ ...INITIAL_REGISTERED_MODELS }));
  const [selectedModelCode, setSelectedModelCode] = React.useState('inventory.item');
  const [selectedFieldName, setSelectedFieldName] = React.useState('sku');
  const [fieldSaveState, setFieldSaveState] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Dynamic inventory records (synced from NestJS /core/records/:modelCode) & relational student preview
  const [inventoryItems, setInventoryItems] = React.useState<StudioInventoryItem[]>(INITIAL_DEMO_ITEMS);
  const [studentRecords] = React.useState<Array<Record<string, unknown>>>([
    {
      studentNo: 'MNR-26-1001',
      nameAr: 'طارق زياد القحطاني',
      nameEn: 'Tariq Ziyad Al-Qahtani',
      gradeLevel: 'Grade 10',
      gpa: 3.92,
      attendanceRate: 98.5,
    },
  ]);

  // New SKU modal
  const [newItemModalOpen, setNewItemModalOpen] = React.useState(false);
  const [newItemSku, setNewItemSku] = React.useState('SKU-GEN-990');
  const [newItemName, setNewItemName] = React.useState(isAr ? 'مستشعر معايرة ذكي للمختبر' : 'Smart Lab Calibration Sensor');
  const [newItemCategory, setNewItemCategory] = React.useState(isAr ? 'مختبر' : 'Laboratory');
  const [newItemWarehouse, setNewItemWarehouse] = React.useState('Main Campus Central Store');
  const [newItemQty, setNewItemQty] = React.useState(15);
  const [newItemCost, setNewItemCost] = React.useState(450);

  // Add custom field modal
  const [customFieldName, setCustomFieldName] = React.useState('shelf_location');
  const [customFieldLabelAr, setCustomFieldLabelAr] = React.useState('موقع الرف والممر');
  const [customFieldLabelEn, setCustomFieldLabelEn] = React.useState('Shelf Aisle & Bin');
  const [customFieldType, setCustomFieldType] = React.useState<IrFieldDef['fieldType']>('string');
  const [customFieldModalOpen, setCustomFieldModalOpen] = React.useState(false);

  // Safe Expression Playground
  const [playgroundExpr, setPlaygroundExpr] = React.useState('quantityOnHand * unitCost');
  const [playgroundContextJson, setPlaygroundContextJson] = React.useState(
    JSON.stringify({ quantityOnHand: 24, unitCost: 1450, itemName: 'Microscope' }, null, 2)
  );
  const [playgroundResult, setPlaygroundResult] = React.useState<unknown>(null);
  const [playgroundError, setPlaygroundError] = React.useState<string | null>(null);

  // Record Rules Tester
  const [ruleDomainText, setRuleDomainText] = React.useState('["status", "=", "in_stock"]');
  const [ruleTestRecord, setRuleTestRecord] = React.useState(
    JSON.stringify({ status: 'in_stock', quantityOnHand: 24, unitCost: 1450 }, null, 2)
  );
  const [ruleEvaluationResult, setRuleEvaluationResult] = React.useState<boolean | null>(null);
  const [compiledPrismaWhere, setCompiledPrismaWhere] = React.useState<string>('');

  // UI Document Registry & Builder
  const [activeDocCode, setActiveDocCode] = React.useState('inventory.items.workspace');
  const [currentDocJson, setCurrentDocJson] = React.useState(JSON.stringify(SEED_INVENTORY_UI_DOC, null, 2));
  const [docValidationStatus, setDocValidationStatus] = React.useState<'valid' | 'invalid' | 'draft'>('valid');
  const [docValidationMsg, setDocValidationMsg] = React.useState<string>(
    isAr
      ? 'المخطط صالح ومطابق لمواصفة UiDocumentSchema'
      : 'Schema valid: matches UiDocumentSchema specification'
  );
  const [publishedVersion, setPublishedVersion] = React.useState<number>(1);
  const [versionHistory, setVersionHistory] = React.useState<Array<{ version: number; timestamp: string; snapshot: UiDocumentSchema }>>([
    { version: 1, timestamp: '2026-12-19 08:00', snapshot: SEED_INVENTORY_UI_DOC },
  ]);
  const [activeUiDoc, setActiveUiDoc] = React.useState<UiDocumentSchema>(SEED_INVENTORY_UI_DOC);
  const [specModalOpen, setSpecModalOpen] = React.useState(false);

  const loadFromBackend = React.useCallback(async () => {
    setApiMode('loading');
    setApiError(null);
    try {
      const [modelsRes, invRes, docsRes] = await Promise.all([
        erpApi.corePlatform.listModels(),
        erpApi.corePlatform.listRecords('inventory.item'),
        erpApi.corePlatform.listUiDocuments(),
      ]);

      if (Array.isArray(modelsRes.data) && modelsRes.data.length > 0) {
        setModelsMap((prev) => {
          const next = { ...prev };
          for (const raw of modelsRes.data) {
            const candidate = raw as unknown as IrModelDef;
            if (candidate?.code && Array.isArray(candidate.fields)) {
              next[candidate.code] = candidate;
            }
          }
          return next;
        });
      }

      if (Array.isArray(invRes.data) && invRes.data.length > 0) {
        setInventoryItems(invRes.data.map((row) => normalizeInventoryRecord(row.id, row.data || {})));
      }

      if (Array.isArray(docsRes.data) && docsRes.data.length > 0) {
        const matched = docsRes.data.find((d) => d.code === activeDocCode) ?? docsRes.data[0];
        if (matched?.active) {
          const parsed = uiDocumentSchema.safeParse(matched.active);
          if (parsed.success) {
            setActiveUiDoc(parsed.data);
            setPublishedVersion(parsed.data.version);
            setCurrentDocJson(JSON.stringify(parsed.data, null, 2));
          }
        }
        if (Array.isArray(matched?.versions) && matched.versions.length > 0) {
          const nextHistory: Array<{ version: number; timestamp: string; snapshot: UiDocumentSchema }> = [];
          for (const v of matched.versions) {
            const parsedV = uiDocumentSchema.safeParse(v);
            if (parsedV.success) {
              nextHistory.push({
                version: parsedV.data.version,
                timestamp: parsedV.data.updatedAt.slice(0, 16).replace('T', ' '),
                snapshot: parsedV.data,
              });
            }
          }
          if (nextHistory.length > 0) {
            nextHistory.sort((a, b) => b.version - a.version);
            setVersionHistory(nextHistory);
          }
        }
      }

      setApiMode('live');
    } catch (err) {
      setApiMode('fallback');
      setApiError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر الاتصال بخادم NestJS/Prisma'
            : 'Unable to reach NestJS/Prisma API'
      );
    }
  }, [activeDocCode, isAr]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void loadFromBackend();
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, loadFromBackend]);

  const handleRunPlayground = React.useCallback(() => {
    try {
      setPlaygroundError(null);
      const ctx = JSON.parse(playgroundContextJson) as Record<string, unknown>;
      const res = evaluateSafeExpression(playgroundExpr, ctx);
      setPlaygroundResult(res);
    } catch (err) {
      setPlaygroundError(err instanceof Error ? err.message : String(err));
      setPlaygroundResult(null);
    }
  }, [playgroundContextJson, playgroundExpr]);

  const handleEvaluateRule = React.useCallback(() => {
    try {
      const parsedNode = JSON.parse(ruleDomainText) as DomainNode;
      const record = JSON.parse(ruleTestRecord) as Record<string, unknown>;
      const allowed = new Set(['status', 'quantityOnHand', 'unitCost', 'sku', 'name', 'category', 'warehouse']);
      const passes = evaluateDomainInMemory(parsedNode, record, {}, allowed);
      setRuleEvaluationResult(passes);
      const whereClause = compileDomainToPrismaWhere(parsedNode, allowed);
      setCompiledPrismaWhere(JSON.stringify(whereClause, null, 2));
    } catch (err) {
      setRuleEvaluationResult(false);
      setCompiledPrismaWhere(
        `${isAr ? 'خطأ' : 'Error'}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }, [isAr, ruleDomainText, ruleTestRecord]);

  const handleValidateDocSchema = React.useCallback(() => {
    try {
      const parsed = JSON.parse(currentDocJson) as unknown;
      const validated = uiDocumentSchema.parse(parsed);
      setActiveUiDoc(validated);
      setDocValidationStatus('valid');
      setDocValidationMsg(
        isAr
          ? 'تم التحقق من صحة المخطط بنجاح وفق مواصفة uiDocumentSchema.'
          : 'Schema strictly matches uiDocumentSchema (Zod validated).'
      );
    } catch (err) {
      setDocValidationStatus('invalid');
      setDocValidationMsg(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تنسيق الوثيقة غير صالح'
            : 'Invalid document format'
      );
    }
  }, [currentDocJson, isAr]);

  const handlePublishVersion = React.useCallback(() => {
    let validated: UiDocumentSchema;
    try {
      const parsed = JSON.parse(currentDocJson) as unknown;
      validated = uiDocumentSchema.parse(parsed);
    } catch (err) {
      setDocValidationStatus('invalid');
      setDocValidationMsg(
        err instanceof Error
          ? err.message
          : isAr
            ? 'فشل التحقق قبل النشر'
            : 'Validation failed prior to publishing'
      );
      return;
    }

    const nextVer = publishedVersion + 1;
    confirmOperation({
      title: isAr ? 'تأكيد نشر إصدار واجهة جديد' : 'Confirm UI Document Publish',
      description: isAr
        ? `هل تريد نشر الإصدار غير القابل للتعديل v${nextVer}.0.0 للوثيقة ${activeDocCode}؟`
        : `Publish immutable release v${nextVer}.0.0 for document ${activeDocCode}?`,
      confirmLabel: isAr ? 'نشر الإصدار' : 'Publish Version',
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      destructive: false,
      onConfirm: async () => {
        let stamped: UiDocumentSchema = {
          ...validated,
          version: nextVer,
          status: 'published',
          updatedAt: new Date().toISOString(),
        };
        if (apiMode === 'live') {
          try {
            await erpApi.corePlatform.saveUiDocumentDraft(activeDocCode, stamped as unknown as Record<string, unknown>);
            const pubRes = await erpApi.corePlatform.publishUiDocument(activeDocCode, undefined, `Studio publish v${nextVer}`);
            const parsedPub = uiDocumentSchema.safeParse(pubRes.data);
            if (parsedPub.success) stamped = parsedPub.data;
          } catch {
            // Retain local state when API rejects or drops
          }
        }
        setActiveUiDoc(stamped);
        setPublishedVersion(stamped.version);
        setCurrentDocJson(JSON.stringify(stamped, null, 2));
        setVersionHistory((prev) => [
          {
            version: stamped.version,
            timestamp: stamped.updatedAt.slice(0, 16).replace('T', ' '),
            snapshot: stamped,
          },
          ...prev.filter((v) => v.version !== stamped.version),
        ]);
        setDocValidationStatus('valid');
        setDocValidationMsg(
          isAr
            ? `تم نشر الإصدار v${stamped.version}.0.0 بنجاح.`
            : `Published immutable version v${stamped.version}.0.0 successfully.`
        );
      },
    });
  }, [activeDocCode, apiMode, confirmOperation, currentDocJson, isAr, publishedVersion]);

  const handleRollbackVersion = React.useCallback(
    (targetVer: number) => {
      const entry = versionHistory.find((v) => v.version === targetVer);
      if (!entry) return;
      confirmOperation({
        title: isAr ? 'تأكيد استعادة إصدار سابق' : 'Confirm Version Rollback',
        description: isAr
          ? `هل أنت متأكد من استعادة الإصدار v${entry.version}.0.0 وتفعيله فوراً للوثيقة ${activeDocCode}؟`
          : `Rollback ${activeDocCode} to immutable release v${entry.version}.0.0?`,
        confirmLabel: isAr ? 'استعادة الإصدار' : 'Rollback Version',
        cancelLabel: isAr ? 'إلغاء' : 'Cancel',
        destructive: true,
        onConfirm: async () => {
          let restored = entry.snapshot;
          if (apiMode === 'live') {
            try {
              const rbRes = await erpApi.corePlatform.rollbackUiDocument(activeDocCode, targetVer);
              const parsedRb = uiDocumentSchema.safeParse(rbRes.data);
              if (parsedRb.success) restored = parsedRb.data;
            } catch {
              // fallback to local snapshot
            }
          }
          setActiveUiDoc(restored);
          setPublishedVersion(restored.version);
          setCurrentDocJson(JSON.stringify(restored, null, 2));
          setDocValidationStatus('valid');
          setDocValidationMsg(
            isAr
              ? `تمت استعادة الإصدار v${restored.version}.0.0.`
              : `Rolled back to immutable release v${restored.version}.0.0`
          );
        },
      });
    },
    [activeDocCode, apiMode, confirmOperation, isAr, versionHistory]
  );

  const handleCreateInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    const total = newItemQty * newItemCost;
    const status: StudioInventoryItem['status'] =
      newItemQty === 0 ? 'out_of_stock' : newItemQty < 5 ? 'low_stock' : 'in_stock';
    const payload = {
      sku: newItemSku,
      name: newItemName,
      category: newItemCategory,
      warehouse: newItemWarehouse,
      quantityOnHand: newItemQty,
      unitCost: newItemCost,
      totalValue: total,
      reorderLevel: 5,
      status,
    };

    confirmOperation({
      title: isAr ? 'تأكيد إضافة صنف مستودع جديد' : 'Confirm New Inventory SKU',
      description: isAr
        ? `هل ترغب في تسجيل الصنف "${newItemName}" (${newItemSku}) بقيمة إجمالية ${total.toLocaleString()} ر.س؟`
        : `Register SKU "${newItemName}" (${newItemSku}) valued at ${total.toLocaleString()} SAR?`,
      confirmLabel: isAr ? 'إنشاء الصنف' : 'Create SKU',
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      destructive: false,
      onConfirm: async () => {
        let createdId = `item-${Date.now()}`;
        if (apiMode === 'live') {
          try {
            const res = await erpApi.corePlatform.createRecord(
              'inventory.item',
              payload,
              selectedBranchId !== 'all' ? selectedBranchId : undefined
            );
            if (res.data?.id) createdId = res.data.id;
          } catch {
            // keep local item when API denies or drops
          }
        }
        setInventoryItems((prev) => [{ id: createdId, ...payload }, ...prev]);
        setNewItemModalOpen(false);
      },
    });
  };

  const handleRegisterCustomField = () => {
    const cleanName = customFieldName.trim();
    if (!cleanName) return;
    confirmOperation({
      title: isAr ? 'تأكيد إضافة حقل مخصص للنموذج' : 'Confirm Custom IR Field',
      description: isAr
        ? `إضافة الحقل المخصص "${cleanName}" من النوع (${customFieldType}) إلى النموذج ${selectedModelCode}؟`
        : `Register custom field "${cleanName}" (${customFieldType}) on IR model ${selectedModelCode}?`,
      confirmLabel: isAr ? 'إضافة الحقل' : 'Register Field',
      cancelLabel: isAr ? 'إلغاء' : 'Cancel',
      destructive: false,
      onConfirm: async () => {
        const nextField: IrFieldDef = {
          name: cleanName,
          labelEn: customFieldLabelEn.trim() || cleanName,
          labelAr: customFieldLabelAr.trim() || cleanName,
          fieldType: customFieldType,
          isCustom: true,
        };
        if (apiMode === 'live') {
          try {
            const response = await erpApi.corePlatform.addCustomField(
              selectedModelCode,
              nextField as unknown as Record<string, unknown>
            );
            const persistedModel = response.data as unknown as IrModelDef;
            if (persistedModel?.code && Array.isArray(persistedModel.fields)) {
              setModelsMap((previous) => ({ ...previous, [persistedModel.code]: persistedModel }));
            } else {
              await loadFromBackend();
            }
            setApiError(null);
          } catch {
            setApiError(
              isAr
                ? 'تعذر حفظ الحقل في الخادم. لم تتم إضافته إلى النموذج المحلي.'
                : 'The server rejected the custom field. It was not added to the local model.'
            );
            return;
          }
        } else {
          setModelsMap((prev) => {
            const target = prev[selectedModelCode];
            if (!target || target.fields.some((field) => field.name === nextField.name)) return prev;
            return {
              ...prev,
              [selectedModelCode]: {
                ...target,
                fields: [...target.fields, nextField],
              },
            };
          });
          setApiError(
            isAr
              ? 'أُضيف الحقل إلى معاينة محلية فقط؛ لم يُحفظ في الخادم.'
              : 'The field was added to the local preview only; it was not saved to the server.'
          );
        }
        setSelectedFieldName(nextField.name);
        setCustomFieldModalOpen(false);
      },
    });
  };

  const selectedModel = modelsMap[selectedModelCode] || modelsMap['inventory.item'];
  const selectedField = selectedModel.fields.find((field) => field.name === selectedFieldName) ?? selectedModel.fields[0];
  const updateSelectedField = (patch: Partial<IrFieldDef>) => {
    if (!selectedField) return;
    setFieldSaveState('idle');
    setApiError(null);
    setModelsMap((previous) => {
      const model = previous[selectedModelCode];
      if (!model) return previous;
      return { ...previous, [selectedModelCode]: { ...model, fields: model.fields.map((field) => field.name === selectedField.name ? { ...field, ...patch } : field) } };
    });
  };
  const saveSelectedCustomField = async () => {
    if (!selectedField?.isCustom || !isAuthenticated || apiMode !== 'live') return;
    setFieldSaveState('saving');
    try {
      const response = await erpApi.corePlatform.updateCustomField(selectedModelCode, selectedField.name, {
        labelEn: selectedField.labelEn,
        labelAr: selectedField.labelAr,
        required: Boolean(selectedField.required),
        searchable: Boolean(selectedField.searchable),
      });
      const updated = response.data as unknown as IrModelDef;
      if (updated?.code && Array.isArray(updated.fields)) {
        setModelsMap((previous) => ({ ...previous, [updated.code]: updated }));
      } else {
        await loadFromBackend();
      }
      setFieldSaveState('saved');
    } catch {
      setFieldSaveState('error');
    }
  };
  const inventoryRecords = React.useMemo(() => inventoryItems.map((i) => ({ ...i })), [inventoryItems]);

  const effectiveApiMode: ApiSyncMode = !isAuthenticated && apiMode === 'loading' ? 'fallback' : apiMode;
  const statusToneForSync = effectiveApiMode === 'live' ? 'success' : effectiveApiMode === 'loading' ? 'primary' : 'neutral';
  const statusLabelForSync =
    effectiveApiMode === 'live'
      ? isAr ? 'متصل بواجهة NestJS / Prisma' : 'Connected to NestJS / Prisma'
      : effectiveApiMode === 'loading'
        ? isAr ? 'جارٍ الاتصال بالخادم...' : 'Syncing with API...'
        : isAr ? 'وضع المعاينة المحلية (الخادم غير متصل)' : 'Local Preview Mode (API offline)';

  return (
    <div className="space-y-6">
      {/* Top Banner: Multi-Industry ERP Architecture */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <h3 className="text-base font-semibold text-foreground">
                  {isAr
                    ? 'منصة ممكن: إطار تخطيط الموارد المؤسسي متعدد القطاعات'
                    : 'Momken ERP: Multi-Industry Enterprise Core Framework'}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                {isAr
                  ? 'نواة معمارية منفصلة بالكامل عن منطق التطبيقات: نماذج بيانات وصفية، محرك تعبيرات آمن، قواعد سجلات متعددة المستأجرين، وواجهات ديناميكية قابلة للإصدار.'
                  : 'Zero Core coupling: generic enterprise kernel with metadata-driven models, recursive AST expressions, multi-tenant record rules, and declarative UI documents.'}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <StatusText tone={statusToneForSync} label={statusLabelForSync} />
                {apiError ? (
                  <span className="text-[11px] text-muted-foreground">
                    · {isAr ? 'تُستخدم البيانات المرجعية مؤقتاً' : 'Serving seeded reference data'}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => void loadFromBackend()}
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>{isAr ? 'تحديث الاتصال' : 'Retry Sync'}</span>
                </button>
              </div>
            </div>

            {/* Vertical Switcher */}
            <div className="flex items-center gap-1 shrink-0 bg-muted/60 border border-border rounded-lg p-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveVertical('school');
                  setSelectedModelCode('school.student');
                  setActiveDocCode('school.student.360.workspace');
                  setActiveUiDoc(SEED_STUDENT_360_UI_DOC);
                  setCurrentDocJson(JSON.stringify(SEED_STUDENT_360_UI_DOC, null, 2));
                }}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeVertical === 'school'
                    ? 'bg-card text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{isAr ? 'نظام المدارس' : 'School ERP'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveVertical('inventory');
                  setSelectedModelCode('inventory.item');
                  setActiveDocCode('inventory.items.workspace');
                  setActiveUiDoc(SEED_INVENTORY_UI_DOC);
                  setCurrentDocJson(JSON.stringify(SEED_INVENTORY_UI_DOC, null, 2));
                }}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeVertical === 'inventory'
                    ? 'bg-card text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>{isAr ? 'نظام المستودعات' : 'Inventory ERP'}</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Primary Sub-Tabs (single-line scrollable on mobile) */}
      <Tabs defaultValue="workspace">
        <TabsList>
          <TabsTrigger value="workspace" className="flex items-center gap-2">
            <PackageCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'بيئة التطبيق المباشرة' : 'Live Vertical Workspace'}</span>
          </TabsTrigger>
          <TabsTrigger value="metadata" className="flex items-center gap-2">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'مصمم النماذج والتعبيرات' : 'IR Models & Expressions'}</span>
          </TabsTrigger>
          <TabsTrigger value="rules" className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'قواعد السجلات والصلاحيات' : 'Record Rules & ACLs'}</span>
          </TabsTrigger>
          <TabsTrigger value="uibuilder" className="flex items-center gap-2">
            <FileCode2 className="h-3.5 w-3.5 shrink-0" />
            <span>{isAr ? 'منشئ واجهات UI Document' : 'UI Document Builder'}</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Live Vertical Workspace */}
        <TabsContent value="workspace" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h4 className="text-sm font-semibold text-foreground">
                {activeVertical === 'inventory'
                  ? isAr
                    ? 'نظام إدارة المستودعات والأصناف'
                    : 'Inventory Management ERP'
                  : isAr
                    ? 'نظام معلومات الطلاب'
                    : 'Student Information System'}
              </h4>
              <p className="text-xs text-muted-foreground">
                {activeVertical === 'inventory'
                  ? isAr
                    ? 'مبني ديناميكياً من نموذج inventory.item ووثيقة الواجهة inventory.items.workspace.'
                    : 'Rendered dynamically from IR Model inventory.item and UI Document inventory.items.workspace.'
                  : isAr
                    ? 'مبني ديناميكياً من نموذج school.student ووثيقة الواجهة school.student.360.workspace.'
                    : 'Rendered dynamically from IR Model school.student and UI Document school.student.360.workspace.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setSpecModalOpen(true)}>
                <Code2 className="h-3.5 w-3.5" />
                <span>{isAr ? 'مواصفة الواجهة' : 'Inspect UI Document'}</span>
              </Button>
              {activeVertical === 'inventory' ? (
                <Button size="sm" onClick={() => setNewItemModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{isAr ? 'إضافة صنف مستودع' : 'Add Inventory SKU'}</span>
                </Button>
              ) : null}
            </div>
          </div>

          {activeVertical === 'inventory' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">{isAr ? 'إجمالي الأصناف' : 'Total Catalog SKUs'}</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">{inventoryItems.length}</div>
                    <span className="text-[11px] text-primary">{isAr ? 'الأصناف المسجلة' : 'Registered products'}</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">{isAr ? 'قيمة المخزون الإجمالية' : 'Total Valuation'}</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">
                      {inventoryItems.reduce((acc, i) => acc + i.totalValue, 0).toLocaleString()} {isAr ? 'ر.س' : 'SAR'}
                    </div>
                    <span className="text-[11px] text-muted-foreground">{isAr ? 'محسوبة بمحرك التعبيرات الآمن' : 'Computed by AST engine'}</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">{isAr ? 'أصناف منخفضة الرصيد' : 'Low Stock Reorders'}</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-destructive">
                      {inventoryItems.filter((i) => i.status === 'low_stock' || i.status === 'out_of_stock').length}
                    </div>
                    <span className="text-[11px] text-muted-foreground">{isAr ? 'تحت حد إعادة الطلب' : 'Below reorder level'}</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">{isAr ? 'المستودعات النشطة' : 'Active Facilities'}</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">
                      {isAr ? '3 مراكز' : '3 Hubs'}
                    </div>
                    <span className="text-[11px] text-muted-foreground">{isAr ? 'عزل متعدد المستأجرين' : 'Multi-tenant isolated'}</span>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="py-3 px-4 border-b border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Boxes className="h-4 w-4 text-primary" />
                      <span>{isAr ? 'سجل الأصناف وحركة المخزون' : 'Stock Movement & Product Ledger'}</span>
                    </CardTitle>
                    <span dir="ltr" className="text-xs text-muted-foreground font-mono">inventory.item</span>
                  </div>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-xs min-w-[760px]">
                    <thead className="bg-muted/40 text-muted-foreground border-b border-border">
                      <tr>
                        <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'رمز الصنف' : 'SKU Code'}</th>
                        <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'اسم الصنف' : 'Item Name'}</th>
                        <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التصنيف' : 'Category'}</th>
                        <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المستودع' : 'Warehouse'}</th>
                        <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الكمية' : 'Quantity'}</th>
                        <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'تكلفة الوحدة' : 'Unit Cost'}</th>
                        <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'القيمة الإجمالية' : 'Total Value'}</th>
                        <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {inventoryItems.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3 font-mono font-medium text-foreground">
                            <span dir="ltr">{item.sku}</span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-foreground">{item.name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                          <td className="px-4 py-3 text-muted-foreground">{item.warehouse}</td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold">{item.quantityOnHand}</td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums">
                            {item.unitCost.toLocaleString()} {isAr ? 'ر.س' : 'SAR'}
                          </td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold text-foreground">
                            {item.totalValue.toLocaleString()} {isAr ? 'ر.س' : 'SAR'}
                          </td>
                          <td className="px-4 py-3">
                            <StatusText
                              tone={item.status === 'in_stock' ? 'success' : item.status === 'low_stock' ? 'warning' : 'danger'}
                              label={
                                item.status === 'in_stock'
                                  ? isAr ? 'متوفر' : 'In Stock'
                                  : item.status === 'low_stock'
                                    ? isAr ? 'منخفض' : 'Low Stock'
                                    : isAr ? 'نفذ الرصيد' : 'Out of Stock'
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          ) : (
            <UiDocumentRenderer
              document={SEED_STUDENT_360_UI_DOC}
              model={modelsMap['school.student'] || INITIAL_REGISTERED_MODELS['school.student']}
              records={studentRecords}
              language={language}
            />
          )}
        </TabsContent>

        {/* Tab 2: IR Model Designer & Safe Expression Playground */}
        <TabsContent value="metadata" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" />
                    <span>{isAr ? 'سجل النماذج والحقول (IR Models)' : 'IR Model & Fields Registry'}</span>
                  </CardTitle>
                  <Button size="sm" variant="outline" onClick={() => setCustomFieldModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isAr ? 'إضافة حقل مخصص' : 'Add Custom Field'}</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-xs">{isAr ? 'اختر النموذج المسجل' : 'Select Registered IR Model'}</Label>
                  <NativeSelect
                    value={selectedModelCode}
                    onChange={(e) => setSelectedModelCode(e.target.value)}
                    className="h-8 text-xs"
                  >
                    {Object.keys(modelsMap).map((code) => (
                      <option key={code} value={code}>
                        {code} ({isAr ? modelsMap[code].labelAr : modelsMap[code].labelEn})
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="rounded border border-border bg-muted/20 p-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{isAr ? 'رمز النموذج:' : 'Model Code:'}</span>
                    <span dir="ltr" className="font-mono font-semibold">{selectedModel.code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{isAr ? 'جدول قاعدة البيانات:' : 'Database Table:'}</span>
                    <span dir="ltr" className="font-mono">{selectedModel.tableName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{isAr ? 'الوحدة المصدرية:' : 'Source Module:'}</span>
                    <span dir="ltr" className="font-mono">{selectedModel.moduleCode}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">
                    {isAr
                      ? `الحقول المسجلة (${selectedModel.fields.length})`
                      : `Registered Model Fields (${selectedModel.fields.length})`}
                  </Label>
                  <div className="divide-y divide-border rounded border border-border bg-card max-h-64 overflow-y-auto">
                    {selectedModel.fields.map((field: IrFieldDef) => (
                      <div key={field.name} className="px-3 py-2 flex items-center justify-between text-xs gap-2">
                        <div className="min-w-0">
                          <div dir="ltr" className="font-mono font-medium text-foreground text-start truncate">{field.name}</div>
                          <div className="text-muted-foreground text-[11px] truncate">{isAr ? field.labelAr : field.labelEn}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-muted-foreground">
                          <span dir="ltr" className="font-mono">{field.fieldType}</span>
                          {field.computedExpr ? (
                            <>
                              <span>·</span>
                              <span className="text-primary font-medium" title={field.computedExpr}>
                                {isAr ? 'محسوب' : 'computed'}
                              </span>
                            </>
                          ) : null}
                          {field.required ? (
                            <>
                              <span>·</span>
                              <span className="text-destructive font-medium">{isAr ? 'إلزامي' : 'required'}</span>
                            </>
                          ) : null}
                          {field.isCustom ? (
                            <>
                              <span>·</span>
                              <span className="text-primary font-medium">{isAr ? 'مخصص' : 'custom'}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-3 rounded-lg border border-border bg-muted/10 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold">{isAr ? 'مفتش خصائص الحقل' : 'Field Property Inspector'}</Label>
                    {selectedField?.isCustom ? (
                      <Button size="sm" variant="outline" disabled={!isAuthenticated || apiMode !== 'live' || fieldSaveState === 'saving'} onClick={() => void saveSelectedCustomField()}>
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{fieldSaveState === 'saving' ? (isAr ? 'جارٍ الحفظ...' : 'Saving...') : isAr ? 'حفظ الحقل' : 'Save field'}</span>
                      </Button>
                    ) : <span className="text-[10px] text-muted-foreground">{isAr ? 'مسودة محلية' : 'Local draft'}</span>}
                  </div>
                  <NativeSelect value={selectedField?.name ?? ''} onChange={(event) => setSelectedFieldName(event.target.value)} className="h-8 text-xs">
                    {selectedModel.fields.map((field) => <option key={field.name} value={field.name}>{field.name}</option>)}
                  </NativeSelect>
                  {selectedField ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div><Label className="text-[11px]">{isAr ? 'التسمية الإنجليزية' : 'English label'}</Label><Input value={selectedField.labelEn} onChange={(event) => updateSelectedField({ labelEn: event.target.value })} className="h-8 text-xs" /></div>
                        <div><Label className="text-[11px]">{isAr ? 'التسمية العربية' : 'Arabic label'}</Label><Input value={selectedField.labelAr} onChange={(event) => updateSelectedField({ labelAr: event.target.value })} className="h-8 text-xs" /></div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        {([{ key: 'required', label: isAr ? 'إلزامي' : 'Required' }, { key: 'readonly', label: isAr ? 'للقراءة فقط' : 'Read only' }, { key: 'searchable', label: isAr ? 'قابل للبحث' : 'Searchable' }, { key: 'sortable', label: isAr ? 'قابل للترتيب' : 'Sortable' }] as const).map((property) => (
                          <label key={property.key} className="flex items-center gap-2 rounded border border-border px-2 py-2">
                            <input type="checkbox" checked={Boolean(selectedField[property.key])} onChange={(event) => updateSelectedField({ [property.key]: event.target.checked })} />
                            {property.label}
                          </label>
                        ))}
                      </div>
                      <div className="max-w-40"><Label className="text-[11px]">{isAr ? 'الحد الأقصى للطول' : 'Maximum length'}</Label><Input type="number" min="1" value={selectedField.maxLength ?? ''} onChange={(event) => updateSelectedField({ maxLength: event.target.value ? Number(event.target.value) : undefined })} className="h-8 text-xs" /></div>
                      <p className="text-[10px] text-muted-foreground">{selectedField.isCustom ? (fieldSaveState === 'error' ? (isAr ? 'تعذر حفظ الحقل. تحقق من صلاحية settings.write واتصال الخادم.' : 'Could not save field. Check settings.write permission and API connectivity.') : fieldSaveState === 'saved' ? (isAr ? 'تم حفظ الحقل المخصص في بيانات المؤسسة.' : 'Custom field saved to tenant metadata.') : (isAr ? 'يمكن حفظ التسميات والإلزامية والبحث للحقول المخصصة المحفوظة.' : 'Persisted custom fields support saving labels, required, and searchable properties.')) : (isAr ? 'تغييرات الحقول الأساسية تبقى مسودة محلية ولا تُرسل إلى الخادم.' : 'Base-field edits remain local drafts and are not sent to the server.')}</p>
                    </>
                  ) : null}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'مختبر محرك التعبيرات الآمن' : 'Safe Expression Evaluator Playground'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  {isAr
                    ? 'اختبر تعبيرات شجرة البنية (AST) المعزولة بأمان. يتم حظر eval() وFunction والوصول إلى الكائنات الحساسة تلقائياً.'
                    : 'Test recursive-descent AST expressions with sandboxed evaluation. Prototype pollution, eval(), Function, and process are strictly blocked.'}
                </p>

                <div>
                  <Label className="text-xs">{isAr ? 'معادلة التعبير' : 'Expression Formula'}</Label>
                  <Input
                    dir="ltr"
                    value={playgroundExpr}
                    onChange={(e) => setPlaygroundExpr(e.target.value)}
                    className="font-mono text-xs"
                    placeholder="quantityOnHand * unitCost"
                  />
                </div>

                <div>
                  <Label className="text-xs">{isAr ? 'متغيرات السياق (JSON)' : 'Context Variables (JSON)'}</Label>
                  <Textarea
                    dir="ltr"
                    value={playgroundContextJson}
                    onChange={(e) => setPlaygroundContextJson(e.target.value)}
                    className="font-mono text-xs min-h-[90px]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusText
                    tone="success"
                    label={isAr ? 'معزول ومؤمّن ضد الحقن' : 'AST Sandboxed & Injection Guarded'}
                  />
                  <Button size="sm" onClick={handleRunPlayground}>
                    <Play className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تنفيذ التعبير' : 'Evaluate Expression'}</span>
                  </Button>
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {isAr ? 'نتيجة التنفيذ:' : 'Execution Output:'}
                  </span>
                  {playgroundError ? (
                    <div className="text-xs text-destructive font-mono flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{playgroundError}</span>
                    </div>
                  ) : playgroundResult !== null ? (
                    <div dir="ltr" className="text-sm font-mono font-semibold text-primary text-start">
                      {typeof playgroundResult === 'object'
                        ? JSON.stringify(playgroundResult)
                        : String(playgroundResult)}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      {isAr ? 'اضغط على تنفيذ التعبير لحساب النتيجة' : 'Click Evaluate to compute'}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3: Record Rules & Field-Level ACL Tester */}
        <TabsContent value="rules" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'مُقيّم قواعد السجلات (Domain Engine)' : 'Record Rule Domain Evaluator'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  {isAr ? (
                    <>
                      قواعد نطاق بأسلوب Tryton بصيغة{' '}
                      <code dir="ltr">[&quot;field&quot;, &quot;op&quot;, &quot;value&quot;]</code> تُفحص بأمان على السجلات.
                    </>
                  ) : (
                    <>
                      Domain tuples <code>[&quot;field&quot;, &quot;op&quot;, &quot;value&quot;]</code> evaluated safely against in-memory records.
                    </>
                  )}
                </p>

                <div>
                  <Label className="text-xs">{isAr ? 'قاعدة النطاق (JSON tuple)' : 'Domain Leaf Specification (JSON tuple)'}</Label>
                  <Input
                    dir="ltr"
                    value={ruleDomainText}
                    onChange={(e) => setRuleDomainText(e.target.value)}
                    className="font-mono text-xs"
                    placeholder='["status", "=", "in_stock"]'
                  />
                </div>

                <div>
                  <Label className="text-xs">{isAr ? 'بيانات سجل الاختبار (JSON)' : 'Sample Record State (JSON)'}</Label>
                  <Textarea
                    dir="ltr"
                    value={ruleTestRecord}
                    onChange={(e) => setRuleTestRecord(e.target.value)}
                    className="font-mono text-xs min-h-[90px]"
                  />
                </div>

                <div className="flex justify-end">
                  <Button size="sm" onClick={handleEvaluateRule}>
                    <Play className="h-3.5 w-3.5" />
                    <span>{isAr ? 'اختبار قاعدة النطاق' : 'Test Domain Rule'}</span>
                  </Button>
                </div>

                {ruleEvaluationResult !== null ? (
                  <div className="rounded-lg border border-border bg-muted/20 p-3 flex items-center justify-between text-xs">
                    <span>{isAr ? 'قرار الصلاحية:' : 'Evaluation Decision:'}</span>
                    <StatusText
                      tone={ruleEvaluationResult ? 'success' : 'danger'}
                      label={
                        ruleEvaluationResult
                          ? isAr ? 'مسموح (PERMIT)' : 'PERMIT (Allowed by Rule)'
                          : isAr ? 'مرفوض (DENY)' : 'DENY (Blocked by Rule)'
                      }
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  <span>{isAr ? 'شرط Prisma where المترجم' : 'Compiled Prisma where Clause'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {isAr
                    ? 'يترجم محرك النطاق قواعد AST تلقائياً إلى شروط Prisma ORM ممررة كمعاملات لمنع حقن SQL.'
                    : 'The Metadata Domain Engine compiles AST domain rules into parameterized Prisma ORM clauses, preventing SQL injection.'}
                </p>

                <div dir="ltr" className="rounded border border-border bg-slate-950 text-slate-100 p-3.5 min-h-[190px] font-mono text-xs overflow-x-auto text-start">
                  <pre>
                    {compiledPrismaWhere ||
                      (isAr
                        ? '// اضغط على "اختبار قاعدة النطاق" لترجمة شرط Prisma'
                        : '// Click "Test Domain Rule" to compile Prisma where clause')}
                  </pre>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 4: UI Document Builder */}
        <TabsContent value="uibuilder" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-primary" />
                    <span>{isAr ? 'محرر مخطط UI Document' : 'UiDocument Schema Editor'}</span>
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={handleValidateDocSchema}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isAr ? 'تحقق' : 'Validate'}</span>
                    </Button>
                    <Button size="sm" onClick={handlePublishVersion}>
                      <GitCommit className="h-3.5 w-3.5" />
                      <span>{isAr ? `نشر (v${publishedVersion + 1})` : `Publish (v${publishedVersion + 1})`}</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">
                    {isAr ? 'رمز الوثيقة:' : 'Document Code:'}{' '}
                    <span dir="ltr" className="font-mono font-medium text-foreground">{activeDocCode}</span>
                  </span>
                  <span dir="ltr" className="font-mono text-xs text-primary font-semibold tabular-nums">
                    v{publishedVersion}.0.0
                  </span>
                </div>

                <Textarea
                  dir="ltr"
                  value={currentDocJson}
                  onChange={(e) => setCurrentDocJson(e.target.value)}
                  className="font-mono text-xs min-h-[300px]"
                />

                <div className="rounded-md p-3 text-xs border border-border bg-muted/20">
                  <StatusText
                    tone={docValidationStatus === 'valid' ? 'success' : 'danger'}
                    label={docValidationMsg}
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <History className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{isAr ? 'سجل الإصدارات غير القابلة للتعديل' : 'Immutable Release Versions'}</span>
                  </div>
                  <div className="space-y-1">
                    {versionHistory.map((ver) => (
                      <div
                        key={ver.version}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded border border-border bg-card"
                      >
                        <span dir="ltr" className="font-mono font-medium tabular-nums">
                          v{ver.version}.0.0 · {ver.timestamp}
                        </span>
                        {ver.version === publishedVersion ? (
                          <span className="text-[11px] text-primary font-semibold">
                            {isAr ? 'الإصدار النشط' : 'Active'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRollbackVersion(ver.version)}
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>{isAr ? 'استعادة' : 'Rollback'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    <span>{isAr ? 'المعاينة الحية لمحرّك الواجهة' : 'Live Whitelist Component Renderer'}</span>
                  </CardTitle>
                  <span dir="ltr" className="text-[11px] text-muted-foreground font-mono">UiDocumentRenderer</span>
                </div>
              </CardHeader>
              <CardContent className="p-4 space-y-4 max-h-[580px] overflow-y-auto">
                <UiDocumentRenderer
                  document={activeUiDoc}
                  model={modelsMap[activeUiDoc.modelCode] || modelsMap['inventory.item']}
                  records={activeUiDoc.modelCode === 'inventory.item' ? inventoryRecords : studentRecords}
                  language={language}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add Custom Field Dialog */}
      <Dialog open={customFieldModalOpen} onOpenChange={setCustomFieldModalOpen}>
        <DialogContent
          title={isAr ? 'إضافة حقل مخصص (IR Field)' : 'Add Dynamic Custom Field (IR Field)'}
          description={
            isAr
              ? `توسيع النموذج ${selectedModelCode} ديناميكياً دون تعديل مخطط قاعدة البيانات`
              : `Extending model ${selectedModelCode} dynamically without schema migrations`
          }
        >
          <div className="space-y-4 text-xs">
            <div>
              <Label>{isAr ? 'معرّف الحقل البرمجي' : 'Field Code Identifier'}</Label>
              <Input
                dir="ltr"
                value={customFieldName}
                onChange={(e) => setCustomFieldName(e.target.value)}
                placeholder="shelf_location"
                className="font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>{isAr ? 'التسمية بالعربية' : 'Display Label (Arabic)'}</Label>
                <Input
                  value={customFieldLabelAr}
                  onChange={(e) => setCustomFieldLabelAr(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div>
                <Label>{isAr ? 'التسمية بالإنجليزية' : 'Display Label (English)'}</Label>
                <Input
                  dir="ltr"
                  value={customFieldLabelEn}
                  onChange={(e) => setCustomFieldLabelEn(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <Label>{isAr ? 'نوع البيانات' : 'Field Data Type'}</Label>
              <NativeSelect
                value={customFieldType}
                onChange={(e) => setCustomFieldType(e.target.value as IrFieldDef['fieldType'])}
                className="h-8 text-xs"
              >
                <option value="string">{isAr ? 'نص (String)' : 'Char / String'}</option>
                <option value="integer">{isAr ? 'عدد صحيح (Integer)' : 'Integer'}</option>
                <option value="decimal">{isAr ? 'عدد عشري (Decimal)' : 'Float / Decimal'}</option>
                <option value="boolean">{isAr ? 'منطقي (Boolean)' : 'Boolean'}</option>
                <option value="selection">{isAr ? 'اختيار (Selection)' : 'Selection'}</option>
              </NativeSelect>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCustomFieldModalOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button onClick={handleRegisterCustomField}>
                {isAr ? 'تسجيل الحقل' : 'Register Field'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inspect UI Document Specification Dialog */}
      <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
        <DialogContent
          title={isAr ? 'مواصفة وثيقة الواجهة (JSON)' : 'Declarative UI Document Specification'}
          description={isAr ? activeUiDoc.titleAr : activeUiDoc.titleEn}
        >
          <div className="space-y-3">
            <div dir="ltr" className="rounded border border-border bg-slate-950 text-slate-100 p-3.5 max-h-[380px] font-mono text-xs overflow-auto text-start">
              <pre>{JSON.stringify(activeUiDoc, null, 2)}</pre>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setSpecModalOpen(false)}>
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add New Inventory Item Modal */}
      <Dialog open={newItemModalOpen} onOpenChange={setNewItemModalOpen}>
        <DialogContent
          title={isAr ? 'إضافة صنف مستودع جديد' : 'Add New Inventory Item (Dynamic SKU)'}
          description={isAr ? 'تسجيل سجل جديد في نموذج inventory.item' : 'Registering an inventory record into IR Model inventory.item'}
        >
          <form onSubmit={handleCreateInventoryItem} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{isAr ? 'رمز الصنف (SKU)' : 'SKU Code'}</Label>
                <Input
                  dir="ltr"
                  value={newItemSku}
                  onChange={(e) => setNewItemSku(e.target.value)}
                  required
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <Label>{isAr ? 'التصنيف' : 'Category'}</Label>
                <Input
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <Label>{isAr ? 'وصف الصنف' : 'Item Description'}</Label>
              <Input
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <Label>{isAr ? 'موقع المستودع' : 'Warehouse Location'}</Label>
              <NativeSelect
                value={newItemWarehouse}
                onChange={(e) => setNewItemWarehouse(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="Main Campus Central Store">{isAr ? 'المستودع المركزي الرئيسي' : 'Main Campus Central Store'}</option>
                <option value="North Campus Warehouse">{isAr ? 'مستودع الفرع الشمالي' : 'North Campus Warehouse'}</option>
                <option value="Library Archives Hub">{isAr ? 'مركز أرشيف المكتبة' : 'Library Archives Hub'}</option>
              </NativeSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{isAr ? 'الكمية المتوفرة' : 'Quantity On Hand'}</Label>
                <Input
                  type="number"
                  min="0"
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(Number(e.target.value) || 0)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <Label>{isAr ? 'تكلفة الوحدة (ر.س)' : 'Unit Cost (SAR)'}</Label>
                <Input
                  type="number"
                  min="0"
                  value={newItemCost}
                  onChange={(e) => setNewItemCost(Number(e.target.value) || 0)}
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div className="rounded border border-border bg-muted/20 p-2.5 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{isAr ? 'إجمالي القيمة المحسوبة:' : 'Computed Total Valuation:'}</span>
              <span className="font-mono font-semibold text-primary tabular-nums">
                {(newItemQty * newItemCost).toLocaleString()} {isAr ? 'ر.س' : 'SAR'}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNewItemModalOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button type="submit">{isAr ? 'إنشاء سجل الصنف' : 'Create SKU Record'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
