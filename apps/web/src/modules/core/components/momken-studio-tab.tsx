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
  Layers,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  PackageCheck,
  History,
} from 'lucide-react';
import {
  evaluateSafeExpression,
  evaluateDomainInMemory,
  compileDomainToPrismaWhere,
  type DomainNode,
  type DomainLeaf,
  type IrModelDef,
  type IrFieldDef,
} from '@momken/metadata';
import {
  uiDocumentSchema,
  type UiDocumentSchema,
  UiDocumentRenderer,
} from '@momken/ui-platform';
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';

// Demo Inventory Items for Multi-Industry Vertical Testing
interface DemoInventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  warehouse: string;
  quantityOnHand: number;
  unitCost: number;
  totalValue: number;
  reorderLevel: number;
  status: 'in_stock' | 'low_stock' | 'out_of_stock';
}

const INITIAL_DEMO_ITEMS: DemoInventoryItem[] = [
  {
    id: 'item-1',
    sku: 'SKU-LAB-001',
    name: 'Compound Optical Microscope 1000x',
    category: 'Laboratory',
    warehouse: 'Main Campus Central Store',
    quantityOnHand: 24,
    unitCost: 1450,
    totalValue: 34800,
    reorderLevel: 5,
    status: 'in_stock',
  },
  {
    id: 'item-2',
    sku: 'SKU-TAB-104',
    name: 'Interactive Student Slate 11-inch',
    category: 'Electronics',
    warehouse: 'North Campus Warehouse',
    quantityOnHand: 4,
    unitCost: 850,
    totalValue: 3400,
    reorderLevel: 10,
    status: 'low_stock',
  },
  {
    id: 'item-3',
    sku: 'SKU-ROB-302',
    name: 'Robotics Autonomous Controller Kit',
    category: 'STEM Equipment',
    warehouse: 'Main Campus Central Store',
    quantityOnHand: 18,
    unitCost: 1200,
    totalValue: 21600,
    reorderLevel: 6,
    status: 'in_stock',
  },
  {
    id: 'item-4',
    sku: 'SKU-LIB-550',
    name: 'RFID Handheld Catalog Scanner',
    category: 'IT Hardware',
    warehouse: 'Library Archives Hub',
    quantityOnHand: 2,
    unitCost: 3100,
    totalValue: 6200,
    reorderLevel: 3,
    status: 'low_stock',
  },
];

// Seeded UI Document for Inventory Workspace
const SEED_INVENTORY_UI_DOC: UiDocumentSchema = {
  id: 'doc-inv-workspace',
  code: 'inventory.items.workspace',
  tenantId: 'MANARA-TENANT',
  moduleCode: 'inventory',
  modelCode: 'inventory.item',
  viewType: 'list',
  version: 1,
  status: 'published',
  titleEn: 'Inventory Items Modern Workspace',
  titleAr: 'سجل أصناف ومواد المستودعات',
  layout: {
    frame: 'fluid',
  },
  dataSource: {
    endpoint: '/api/v1/core/records/inventory.item',
  },
  actions: [
    {
      code: 'export_csv',
      labelEn: 'Export CSV',
      labelAr: 'تصدير CSV',
      kind: 'export',
    },
  ],
  nodes: [
    {
      id: 'inv-metrics',
      type: 'metric_strip',
      metrics: [
        { labelEn: 'Catalog SKUs', labelAr: 'أصناف الكتالوج', valueExpr: 'recordsCount', tone: 'primary' },
        { labelEn: 'Active Facilities', labelAr: 'المستودعات الفعالة', valueExpr: '3', tone: 'success' },
      ],
    },
    {
      id: 'inv-table',
      type: 'data_table',
      columns: [
        { field: 'sku', labelEn: 'SKU Code', labelAr: 'رمز الصنف', sortable: true },
        { field: 'name', labelEn: 'Item Name', labelAr: 'اسم الصنف', sortable: true },
        { field: 'category', labelEn: 'Category', labelAr: 'التصنيف' },
        { field: 'warehouse', labelEn: 'Storage Facility', labelAr: 'المستودع' },
        { field: 'quantityOnHand', labelEn: 'On Hand', labelAr: 'الكمية' },
        { field: 'unitCost', labelEn: 'Unit Cost', labelAr: 'التكلفة' },
        { field: 'totalValue', labelEn: 'Total Value', labelAr: 'القيمة الإجمالية' },
      ],
      pageSize: 10,
      enableExport: true,
    },
  ],
  updatedAt: '2026-12-19T08:00:00Z',
};

const SEED_STUDENT_360_UI_DOC: UiDocumentSchema = {
  id: 'doc-school-student-360',
  code: 'school.student.360.workspace',
  tenantId: 'MANARA-TENANT',
  moduleCode: 'school',
  modelCode: 'school.student',
  viewType: 'detail360',
  version: 1,
  status: 'published',
  titleEn: 'Student 360 Dynamic Dossier',
  titleAr: 'الملف الشامل للطالب 360',
  layout: {
    frame: 'fluid',
  },
  dataSource: {
    endpoint: '/api/v1/core/records/school.student',
  },
  actions: [],
  nodes: [
    {
      id: 'student-metrics',
      type: 'metric_strip',
      metrics: [
        { labelEn: 'Enrolled Records', labelAr: 'الطلاب المقيدين', valueExpr: 'recordsCount', tone: 'primary' },
      ],
    },
    {
      id: 'student-form',
      type: 'form_section',
      titleEn: 'Dynamic Student Profile & Custom Metadata',
      titleAr: 'الملف التعريفي والبيانات الوصفية المخصصة',
      columns: 2,
      fields: [
        { field: 'studentNo', labelEn: 'Student Number', labelAr: 'رقم الطالب' },
        { field: 'nameAr', labelEn: 'Full Name (Arabic)', labelAr: 'الاسم بالعربية' },
        { field: 'nameEn', labelEn: 'Full Name (English)', labelAr: 'الاسم بالإنجليزية' },
        { field: 'gradeLevel', labelEn: 'Grade Level', labelAr: 'المرحلة الدراسية' },
        { field: 'gpa', labelEn: 'GPA Standing', labelAr: 'المعدل التراكمي' },
        { field: 'attendanceRate', labelEn: 'Attendance Rate', labelAr: 'نسبة الحضور' },
      ],
    },
  ],
  updatedAt: '2026-12-19T08:00:00Z',
};

// Seed Models for Metadata Designer
const REGISTERED_MODELS: Record<string, IrModelDef> = {
  'inventory.item': {
    code: 'inventory.item',
    moduleCode: 'inventory',
    labelEn: 'Inventory Item & SKU',
    labelAr: 'أصناف ومواد المستودع',
    tableName: 'inventory_items',
    isDynamicOnly: false,
    supportsAudit: true,
    supportsAttachments: true,
    supportsWorkflow: true,
    supportsCustomFields: true,
    searchFields: ['sku', 'name', 'category'],
    fields: [
      { name: 'sku', labelEn: 'SKU Code', labelAr: 'رمز الصنف', fieldType: 'string', required: true },
      { name: 'name', labelEn: 'Item Description', labelAr: 'وصف الصنف', fieldType: 'string', required: true },
      { name: 'category', labelEn: 'Category', labelAr: 'التصنيف', fieldType: 'string', required: true },
      { name: 'warehouse', labelEn: 'Warehouse Location', labelAr: 'المستودع', fieldType: 'string', required: true },
      { name: 'quantityOnHand', labelEn: 'Quantity on Hand', labelAr: 'الكمية المتوفرة', fieldType: 'integer', required: true },
      { name: 'unitCost', labelEn: 'Unit Cost', labelAr: 'تكلفة الوحدة', fieldType: 'decimal', required: true },
      {
        name: 'totalValue',
        labelEn: 'Total Inventory Valuation',
        labelAr: 'القيمة الإجمالية للمخزون',
        fieldType: 'decimal',
        computedExpr: 'quantityOnHand * unitCost',
      },
      { name: 'reorderLevel', labelEn: 'Minimum Reorder Threshold', labelAr: 'حد إعادة الطلب', fieldType: 'integer' },
      { name: 'status', labelEn: 'Stock Status', labelAr: 'حالة الصنف', fieldType: 'selection' },
    ],
  },
  'school.student': {
    code: 'school.student',
    moduleCode: 'school',
    labelEn: 'Student Profile Record',
    labelAr: 'سجل ملف الطالب',
    tableName: 'school_students',
    isDynamicOnly: false,
    supportsAudit: true,
    supportsAttachments: true,
    supportsWorkflow: true,
    supportsCustomFields: true,
    searchFields: ['studentNo', 'nameAr', 'nameEn'],
    fields: [
      { name: 'studentNo', labelEn: 'Student Identification Number', labelAr: 'الرقم الأكاديمي', fieldType: 'string', required: true },
      { name: 'nameAr', labelEn: 'Arabic Name', labelAr: 'الاسم بالعربية', fieldType: 'string', required: true },
      { name: 'nameEn', labelEn: 'English Name', labelAr: 'الاسم بالإنجليزية', fieldType: 'string', required: true },
      { name: 'gradeLevel', labelEn: 'Academic Grade Level', labelAr: 'الصف الدراسي', fieldType: 'string', required: true },
      { name: 'gpa', labelEn: 'Grade Point Average', labelAr: 'المعدل التراكمي', fieldType: 'decimal' },
      { name: 'attendanceRate', labelEn: 'Attendance Rate (%)', labelAr: 'نسبة الحضور', fieldType: 'decimal' },
      { name: 'status', labelEn: 'Enrollment Status', labelAr: 'حالة القيد', fieldType: 'selection' },
    ],
  },
  'party.contact': {
    code: 'party.contact',
    moduleCode: 'party',
    labelEn: 'Party / Contact Master',
    labelAr: 'سجل جهات الاتصال والأطراف',
    tableName: 'party_contacts',
    isDynamicOnly: false,
    supportsAudit: true,
    supportsAttachments: true,
    supportsWorkflow: false,
    supportsCustomFields: true,
    searchFields: ['code', 'name', 'email'],
    fields: [
      { name: 'code', labelEn: 'Contact Reference ID', labelAr: 'الرمز المرجعي', fieldType: 'string', required: true },
      { name: 'name', labelEn: 'Full Name', labelAr: 'الاسم الكامل', fieldType: 'string', required: true },
      { name: 'email', labelEn: 'Email Address', labelAr: 'البريد الإلكتروني', fieldType: 'string' },
      { name: 'phone', labelEn: 'Phone Number', labelAr: 'رقم الهاتف', fieldType: 'string' },
      { name: 'partyType', labelEn: 'Party Type', labelAr: 'نوع الطرف', fieldType: 'selection', required: true },
    ],
  },
};

export function MomkenStudioTab() {
  const { language } = useErp();

  // Active Multi-Industry Context
  const [activeVertical, setActiveVertical] = React.useState<'school' | 'inventory'>('inventory');

  // Inventory demo items state
  const [inventoryItems, setInventoryItems] = React.useState<DemoInventoryItem[]>(INITIAL_DEMO_ITEMS);
  const [newItemModalOpen, setNewItemModalOpen] = React.useState(false);
  const [newItemSku, setNewItemSku] = React.useState('SKU-GEN-990');
  const [newItemName, setNewItemName] = React.useState('Smart Lab Calibration Sensor');
  const [newItemCategory, setNewItemCategory] = React.useState('Laboratory');
  const [newItemWarehouse, setNewItemWarehouse] = React.useState('Main Campus Central Store');
  const [newItemQty, setNewItemQty] = React.useState(15);
  const [newItemCost, setNewItemCost] = React.useState(450);

  // Metadata Designer state
  const [selectedModelCode, setSelectedModelCode] = React.useState('inventory.item');
  const [customFieldName, setCustomFieldName] = React.useState('shelf_location');
  const [customFieldLabel, setCustomFieldLabel] = React.useState('Shelf Aisle & Bin');
  const [customFieldType, setCustomFieldType] = React.useState<IrFieldDef['fieldType']>('string');
  const [customFieldExpr, setCustomFieldExpr] = React.useState('');
  const [customFieldModalOpen, setCustomFieldModalOpen] = React.useState(false);

  // Safe Expression Playground state
  const [playgroundExpr, setPlaygroundExpr] = React.useState('quantityOnHand * unitCost');
  const [playgroundContextJson, setPlaygroundContextJson] = React.useState(
    JSON.stringify({ quantityOnHand: 24, unitCost: 1450, itemName: 'Microscope' }, null, 2)
  );
  const [playgroundResult, setPlaygroundResult] = React.useState<unknown>(null);
  const [playgroundError, setPlaygroundError] = React.useState<string | null>(null);

  // Record Rules Tester state
  const [ruleDomainText, setRuleDomainText] = React.useState('["status", "=", "in_stock"]');
  const [ruleTestRecord, setRuleTestRecord] = React.useState(
    JSON.stringify({ status: 'in_stock', quantityOnHand: 24, unitCost: 1450 }, null, 2)
  );
  const [ruleEvaluationResult, setRuleEvaluationResult] = React.useState<boolean | null>(null);
  const [compiledPrismaWhere, setCompiledPrismaWhere] = React.useState<string>('');

  // UI Document Registry & Builder state
  const [activeDocCode, setActiveDocCode] = React.useState('inventory.items.workspace');
  const [currentDocJson, setCurrentDocJson] = React.useState(
    JSON.stringify(SEED_INVENTORY_UI_DOC, null, 2)
  );
  const [docValidationStatus, setDocValidationStatus] = React.useState<'valid' | 'invalid' | 'draft'>('valid');
  const [docValidationMsg, setDocValidationMsg] = React.useState<string>('Schema valid: matches UiDocumentSchema specification');
  const [publishedVersion, setPublishedVersion] = React.useState<number>(1);
  const [versionHistory, setVersionHistory] = React.useState<Array<{ version: number; timestamp: string; snapshot: UiDocumentSchema }>>([
    {
      version: 1,
      timestamp: '2026-12-19 08:00',
      snapshot: SEED_INVENTORY_UI_DOC,
    },
  ]);
  const [activeUiDoc, setActiveUiDoc] = React.useState<UiDocumentSchema>(SEED_INVENTORY_UI_DOC);
  const [specModalOpen, setSpecModalOpen] = React.useState(false);

  // Evaluate playground expression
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

  // Evaluate Record Rules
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
      setCompiledPrismaWhere(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [ruleDomainText, ruleTestRecord]);

  // Validate and parse UI Document
  const handleValidateDocSchema = React.useCallback(() => {
    try {
      const parsed = JSON.parse(currentDocJson) as unknown;
      const validated = uiDocumentSchema.parse(parsed);
      setActiveUiDoc(validated);
      setDocValidationStatus('valid');
      setDocValidationMsg('Schema strictly matches uiDocumentSchema (Zod validated)');
    } catch (err) {
      setDocValidationStatus('invalid');
      setDocValidationMsg(err instanceof Error ? err.message : 'Invalid document format');
    }
  }, [currentDocJson]);

  // Publish new version
  const handlePublishVersion = React.useCallback(() => {
    try {
      const parsed = JSON.parse(currentDocJson) as unknown;
      const validated = uiDocumentSchema.parse(parsed);
      const nextVer = publishedVersion + 1;
      const stamped: UiDocumentSchema = { ...validated, version: nextVer };
      setActiveUiDoc(stamped);
      setPublishedVersion(nextVer);
      setCurrentDocJson(JSON.stringify(stamped, null, 2));
      setVersionHistory((prev) => [
        {
          version: nextVer,
          timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
          snapshot: stamped,
        },
        ...prev,
      ]);
      setDocValidationStatus('valid');
      setDocValidationMsg(`Published immutable version v${nextVer}.0.0 successfully.`);
    } catch (err) {
      setDocValidationStatus('invalid');
      setDocValidationMsg(err instanceof Error ? err.message : 'Validation failed prior to publishing');
    }
  }, [currentDocJson, publishedVersion]);

  // Rollback to prior version
  const handleRollbackVersion = React.useCallback((targetVer: number) => {
    const entry = versionHistory.find((v) => v.version === targetVer);
    if (!entry) return;
    setActiveUiDoc(entry.snapshot);
    setPublishedVersion(entry.version);
    setCurrentDocJson(JSON.stringify(entry.snapshot, null, 2));
    setDocValidationStatus('valid');
    setDocValidationMsg(`Rolled back to immutable release v${entry.version}.0.0`);
  }, [versionHistory]);

  // Handle adding new demo inventory item
  const handleCreateInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    const total = newItemQty * newItemCost;
    const status: DemoInventoryItem['status'] =
      newItemQty === 0 ? 'out_of_stock' : newItemQty < 5 ? 'low_stock' : 'in_stock';
    const newItem: DemoInventoryItem = {
      id: `item-${Date.now()}`,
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
    setInventoryItems((prev) => [newItem, ...prev]);
    setNewItemModalOpen(false);
  };

  const selectedModel = REGISTERED_MODELS[selectedModelCode] || REGISTERED_MODELS['inventory.item'];

  // Records mapped for dynamic UiDocumentRenderer
  const inventoryRecords = React.useMemo(
    () => inventoryItems.map((i) => ({ ...i })),
    [inventoryItems]
  );

  return (
    <div className="space-y-6">
      {/* Top Banner: Multi-Industry ERP Architecture Showcase */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <h3 className="text-base font-semibold text-foreground">
                  {language === 'ar'
                    ? 'منصة ممكن: إطار تخطيط الموارد المؤسسي القابل لإعادة الاستخدام'
                    : 'Momken ERP: Multi-Industry Enterprise Core Framework'}
                </h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
                {language === 'ar'
                  ? 'بنية معمارية نقية تفصل النواة الأساسية تماماً عن منطق التطبيقات. يمكن تشغيل نظام المدارس ونظام المستودعات ونظام المستشفيات على نفس المحرك بدون أي اقتران مسبق.'
                  : 'Zero Core coupling: generic enterprise kernel with metadata-driven models, recursive AST expressions, multi-tenant record rules, and declarative UI documents hosting multiple independent industry verticals.'}
              </p>
            </div>

            {/* Live Multi-Industry Vertical Switcher */}
            <div className="flex items-center gap-2 shrink-0 bg-background border border-border rounded-lg p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveVertical('school');
                  setSelectedModelCode('school.student');
                  setActiveDocCode('school.student.360.workspace');
                  setActiveUiDoc(SEED_STUDENT_360_UI_DOC);
                  setCurrentDocJson(JSON.stringify(SEED_STUDENT_360_UI_DOC, null, 2));
                }}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeVertical === 'school'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'نظام المدارس (School ERP)' : 'School ERP (Ref 1)'}</span>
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
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  activeVertical === 'inventory'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'نظام المستودعات (Inventory ERP)' : 'Inventory ERP (Ref 2)'}</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Primary Sub-Tabs for Enterprise Platform Tools */}
      <Tabs defaultValue="workspace">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
          <TabsTrigger value="workspace" className="flex items-center gap-2">
            <PackageCheck className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'بيئة التطبيق المباشرة' : 'Live Vertical Workspace'}</span>
          </TabsTrigger>
          <TabsTrigger value="metadata" className="flex items-center gap-2">
            <Database className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'مصمم النماذج والتعبيرات' : 'IR Models & Expressions'}</span>
          </TabsTrigger>
          <TabsTrigger value="rules" className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'قواعد السجلات والصلاحيات' : 'Record Rules & ACLs'}</span>
          </TabsTrigger>
          <TabsTrigger value="uibuilder" className="flex items-center gap-2">
            <FileCode2 className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'منشئ واجهات UI Document' : 'UI Document Builder'}</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Live Vertical Workspace (School ERP or Inventory ERP) */}
        <TabsContent value="workspace" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h4 className="text-sm font-semibold text-foreground">
                {activeVertical === 'inventory'
                  ? language === 'ar'
                    ? 'نظام إدارة المستودعات والمنتجات (تطبيق المرجع الثاني)'
                    : 'Inventory Management ERP (Reference Application 2)'
                  : language === 'ar'
                    ? 'نظام معلومات الطلاب المتقدم (تطبيق المرجع الأول)'
                    : 'Student Information System (Reference Application 1)'}
              </h4>
              <p className="text-xs text-muted-foreground">
                {activeVertical === 'inventory'
                  ? 'Rendered dynamically from IR Model `inventory.item` and UI Document `inventory.items.workspace`.'
                  : 'Rendered dynamically from IR Model `school.student` and UI Document `school.student.360.workspace`.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setSpecModalOpen(true)}>
                <Code2 className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'مواصفة UI Document' : 'Inspect UI Document'}</span>
              </Button>
              {activeVertical === 'inventory' ? (
                <Button size="sm" onClick={() => setNewItemModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'ar' ? 'إضافة منتج مستودع' : 'Add Inventory SKU'}</span>
                </Button>
              ) : null}
            </div>
          </div>

          {/* Dynamic Rendering of the Active Vertical */}
          {activeVertical === 'inventory' ? (
            <div className="space-y-4">
              {/* Metric Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">Total Catalog SKUs</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">{inventoryItems.length}</div>
                    <span className="text-[11px] text-primary">All registered products</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">Total Inventory Valuation</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">
                      {inventoryItems.reduce((acc, i) => acc + i.totalValue, 0).toLocaleString()} SAR
                    </div>
                    <span className="text-[11px] text-muted-foreground">Computed by Safe AST engine</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">Low Stock Reorders</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-destructive">
                      {inventoryItems.filter((i) => i.status === 'low_stock').length}
                    </div>
                    <span className="text-[11px] text-muted-foreground">Below reorder threshold</span>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 space-y-1">
                    <span className="text-xs text-muted-foreground">Active Facilities</span>
                    <div className="text-xl font-bold font-mono tabular-nums text-foreground">3 Hubs</div>
                    <span className="text-[11px] text-muted-foreground">Multi-tenant isolated</span>
                  </CardContent>
                </Card>
              </div>

              {/* Data Table */}
              <Card>
                <CardHeader className="py-3 px-4 border-b border-border">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Boxes className="h-4 w-4 text-primary" />
                      <span>Live Stock Movement & Product Ledger</span>
                    </CardTitle>
                    <span className="text-xs text-muted-foreground font-mono">Model: inventory.item</span>
                  </div>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/40 text-muted-foreground border-b border-border">
                      <tr>
                        <th className="px-4 py-2.5 text-start font-medium">SKU Code</th>
                        <th className="px-4 py-2.5 text-start font-medium">Item Name</th>
                        <th className="px-4 py-2.5 text-start font-medium">Category</th>
                        <th className="px-4 py-2.5 text-start font-medium">Warehouse Hub</th>
                        <th className="px-4 py-2.5 text-end font-medium">Quantity</th>
                        <th className="px-4 py-2.5 text-end font-medium">Unit Cost</th>
                        <th className="px-4 py-2.5 text-end font-medium">Total Value</th>
                        <th className="px-4 py-2.5 text-center font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {inventoryItems.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                          <td className="px-4 py-3 font-mono font-medium text-foreground">{item.sku}</td>
                          <td className="px-4 py-3 font-semibold text-foreground">{item.name}</td>
                          <td className="px-4 py-3 text-muted-foreground">{item.category}</td>
                          <td className="px-4 py-3 text-muted-foreground">{item.warehouse}</td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold">{item.quantityOnHand}</td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums">{item.unitCost} SAR</td>
                          <td className="px-4 py-3 text-end font-mono tabular-nums font-semibold text-foreground">
                            {item.totalValue.toLocaleString()} SAR
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium ${
                                item.status === 'in_stock'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {item.status === 'in_stock' ? 'In Stock' : 'Low Stock'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="space-y-4">
              <UiDocumentRenderer
                document={SEED_STUDENT_360_UI_DOC}
                model={REGISTERED_MODELS['school.student']}
                records={[
                  {
                    studentNo: 'MNR-26-1001',
                    nameAr: 'طارق زياد القحطاني',
                    nameEn: 'Tariq Ziyad Al-Qahtani',
                    gradeLevel: 'Grade 10',
                    gpa: 3.92,
                    attendanceRate: 98.5,
                  },
                ]}
                language={language}
              />
            </div>
          )}
        </TabsContent>

        {/* Tab 2: IR Model Designer & Safe Expression Playground */}
        <TabsContent value="metadata" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: IR Model Inspector */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" />
                    <span>IR Model & Fields Registry</span>
                  </CardTitle>
                  <Button size="sm" variant="outline" onClick={() => setCustomFieldModalOpen(true)}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Custom Field</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-xs">Select Registered IR Model</Label>
                  <NativeSelect
                    value={selectedModelCode}
                    onChange={(e) => setSelectedModelCode(e.target.value)}
                    className="h-8 text-xs"
                  >
                    {Object.keys(REGISTERED_MODELS).map((code) => (
                      <option key={code} value={code}>
                        {code} ({REGISTERED_MODELS[code].labelEn})
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                <div className="rounded border border-border bg-muted/20 p-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Model Code:</span>
                    <span className="font-mono font-semibold">{selectedModel.code}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Database Table:</span>
                    <span className="font-mono">{selectedModel.tableName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Source Module:</span>
                    <span className="font-mono">{selectedModel.moduleCode}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Registered Model Fields ({selectedModel.fields.length})</Label>
                  <div className="divide-y divide-border rounded border border-border bg-card max-h-64 overflow-y-auto">
                    {selectedModel.fields.map((field: IrFieldDef) => (
                      <div key={field.name} className="px-3 py-2 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-mono font-medium text-foreground">{field.name}</div>
                          <div className="text-muted-foreground text-[11px]">{field.labelEn}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {field.fieldType}
                          </span>
                          {field.computedExpr ? (
                            <span className="text-[10px] text-primary font-mono" title={field.computedExpr}>
                              [computed]
                            </span>
                          ) : null}
                          {field.required ? <span className="text-[10px] text-destructive">*req</span> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right: Safe Expression Playground */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <span>Safe Expression Evaluator Playground</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  Test recursive-descent AST expressions with sandboxed evaluation. Prototype pollution, `eval()`,
                  `Function`, and `process` are strictly blocked.
                </p>

                <div>
                  <Label className="text-xs">Expression Formula</Label>
                  <Input
                    dir="ltr"
                    value={playgroundExpr}
                    onChange={(e) => setPlaygroundExpr(e.target.value)}
                    className="font-mono text-xs"
                    placeholder="e.g. quantityOnHand * unitCost"
                  />
                </div>

                <div>
                  <Label className="text-xs">Context Variables (JSON)</Label>
                  <Textarea
                    dir="ltr"
                    value={playgroundContextJson}
                    onChange={(e) => setPlaygroundContextJson(e.target.value)}
                    className="font-mono text-xs min-h-[90px]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>AST Sandboxed & Injection Guarded</span>
                  </div>
                  <Button size="sm" onClick={handleRunPlayground}>
                    <Play className="h-3.5 w-3.5" />
                    <span>Evaluate Expression</span>
                  </Button>
                </div>

                {/* Evaluation Output */}
                <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground">Execution Output:</span>
                  {playgroundError ? (
                    <div className="text-xs text-destructive font-mono flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{playgroundError}</span>
                    </div>
                  ) : playgroundResult !== null ? (
                    <div className="text-sm font-mono font-semibold text-primary">
                      {typeof playgroundResult === 'object'
                        ? JSON.stringify(playgroundResult)
                        : String(playgroundResult)}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground italic">Click Evaluate to compute</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3: Record Rules & Field-Level ACL Tester */}
        <TabsContent value="rules" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: In-Memory AST Rule Tester */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span>Record Rule Domain Evaluator</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <p className="text-xs text-muted-foreground">
                  Tryton-inspired domain tuples <code>[&quot;field&quot;, &quot;op&quot;, &quot;value&quot;]</code> evaluated safely against in-memory records.
                </p>

                <div>
                  <Label className="text-xs">Domain Leaf Specification (JSON tuple)</Label>
                  <Input
                    dir="ltr"
                    value={ruleDomainText}
                    onChange={(e) => setRuleDomainText(e.target.value)}
                    className="font-mono text-xs"
                    placeholder='["status", "=", "in_stock"]'
                  />
                </div>

                <div>
                  <Label className="text-xs">Sample Record State (JSON)</Label>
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
                    <span>Test Domain Rule</span>
                  </Button>
                </div>

                {ruleEvaluationResult !== null ? (
                  <div className="rounded-lg border border-border bg-muted/20 p-3 flex items-center justify-between text-xs">
                    <span>Evaluation Decision:</span>
                    {ruleEvaluationResult ? (
                      <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>PERMIT (Allowed by Rule)</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 font-semibold text-destructive">
                        <AlertCircle className="h-4 w-4" />
                        <span>DENY (Blocked by Rule)</span>
                      </span>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* Right: Compiled Parameterized Prisma Where Preview */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  <span>Compiled Prisma `where` SQL Clause</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  The Metadata Domain Engine automatically compiles safe AST domain rules into parameterized Prisma ORM clauses, preventing SQL injection.
                </p>

                <div className="rounded border border-border bg-slate-950 text-slate-100 p-3.5 min-h-[190px] font-mono text-xs overflow-x-auto">
                  <pre>{compiledPrismaWhere || '// Click "Test Domain Rule" to compile Prisma where clause'}</pre>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 4: Declarative UI Document Builder & Versioning Studio */}
        <TabsContent value="uibuilder" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: UI Document Schema Editor & Controls */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-primary" />
                    <span>UiDocument Schema Editor</span>
                  </CardTitle>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={handleValidateDocSchema}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Validate</span>
                    </Button>
                    <Button size="sm" onClick={handlePublishVersion}>
                      <GitCommit className="h-3.5 w-3.5" />
                      <span>Publish (v{publishedVersion + 1})</span>
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    Document Code: <span className="font-mono font-medium text-foreground">{activeDocCode}</span>
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                    v{publishedVersion}.0.0
                  </span>
                </div>

                <Textarea
                  dir="ltr"
                  value={currentDocJson}
                  onChange={(e) => setCurrentDocJson(e.target.value)}
                  className="font-mono text-xs min-h-[300px]"
                />

                {/* Validation Status Banner */}
                <div
                  className={`rounded-md p-3 text-xs border flex items-center gap-2 ${
                    docValidationStatus === 'valid'
                      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400'
                      : 'border-destructive/20 bg-destructive/5 text-destructive'
                  }`}
                >
                  {docValidationStatus === 'valid' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">{docValidationMsg}</span>
                </div>

                {/* Version History & Rollback */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <History className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Immutable Release Versions</span>
                  </div>
                  <div className="space-y-1">
                    {versionHistory.map((ver) => (
                      <div
                        key={ver.version}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded border border-border bg-card"
                      >
                        <span className="font-mono font-medium">v{ver.version}.0.0 · {ver.timestamp}</span>
                        {ver.version === publishedVersion ? (
                          <span className="text-[10px] text-primary font-semibold">Current Active</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRollbackVersion(ver.version)}
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Rollback</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right: Live UiDocumentRenderer Preview */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Eye className="h-4 w-4 text-primary" />
                    <span>Live Whitelist Component Renderer</span>
                  </CardTitle>
                  <span className="text-[11px] text-muted-foreground font-mono">UiDocumentRenderer</span>
                </div>
              </CardHeader>
              <CardContent className="p-4 space-y-4 max-h-[580px] overflow-y-auto">
                <UiDocumentRenderer
                  document={activeUiDoc}
                  model={REGISTERED_MODELS[activeUiDoc.modelCode] || REGISTERED_MODELS['inventory.item']}
                  records={activeUiDoc.modelCode === 'inventory.item' ? inventoryRecords : []}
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
          title="Add Dynamic Custom Field (IR Field)"
          description={`Extending model ${selectedModelCode} dynamically without schema migrations`}
        >
          <div className="space-y-4 text-xs">
            <div>
              <Label>Field Code Identifier</Label>
              <Input
                dir="ltr"
                value={customFieldName}
                onChange={(e) => setCustomFieldName(e.target.value)}
                placeholder="e.g. shelf_location"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <Label>Display Label</Label>
              <Input
                value={customFieldLabel}
                onChange={(e) => setCustomFieldLabel(e.target.value)}
                placeholder="e.g. Storage Shelf & Bin"
                className="text-xs"
              />
            </div>

            <div>
              <Label>Field Data Type</Label>
              <NativeSelect
                value={customFieldType}
                onChange={(e) => setCustomFieldType(e.target.value as IrFieldDef['fieldType'])}
                className="h-8 text-xs"
              >
                <option value="string">Char / String</option>
                <option value="integer">Integer</option>
                <option value="decimal">Float / Decimal</option>
                <option value="boolean">Boolean</option>
                <option value="selection">Selection</option>
              </NativeSelect>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCustomFieldModalOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  REGISTERED_MODELS[selectedModelCode]?.fields.push({
                    name: customFieldName,
                    labelEn: customFieldLabel,
                    labelAr: customFieldLabel,
                    fieldType: customFieldType,
                    isCustom: true,
                  });
                  setCustomFieldModalOpen(false);
                }}
              >
                Register Field
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Inspect UI Document Specification Dialog */}
      <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
        <DialogContent
          title="Declarative UI Document Specification"
          description={`Underlying JSON specification powering ${activeUiDoc.titleEn}`}
        >
          <div className="space-y-3">
            <div className="rounded border border-border bg-slate-950 text-slate-100 p-3.5 max-h-[380px] font-mono text-xs overflow-auto">
              <pre>{JSON.stringify(activeUiDoc, null, 2)}</pre>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setSpecModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add New Inventory Item Modal */}
      <Dialog open={newItemModalOpen} onOpenChange={setNewItemModalOpen}>
        <DialogContent
          title="Add New Inventory Item (Dynamic SKU)"
          description="Registering an inventory record into IR Model `inventory.item`"
        >
          <form onSubmit={handleCreateInventoryItem} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>SKU Code</Label>
                <Input
                  dir="ltr"
                  value={newItemSku}
                  onChange={(e) => setNewItemSku(e.target.value)}
                  required
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <Label>Category</Label>
                <Input
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <Label>Item Description</Label>
              <Input
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <Label>Warehouse Location</Label>
              <NativeSelect
                value={newItemWarehouse}
                onChange={(e) => setNewItemWarehouse(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="Main Campus Central Store">Main Campus Central Store</option>
                <option value="North Campus Warehouse">North Campus Warehouse</option>
                <option value="Library Archives Hub">Library Archives Hub</option>
              </NativeSelect>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Quantity On Hand</Label>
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
                <Label>Unit Cost (SAR)</Label>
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
              <span className="text-muted-foreground">Computed Total Valuation:</span>
              <span className="font-mono font-semibold text-primary">{(newItemQty * newItemCost).toLocaleString()} SAR</span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNewItemModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create SKU Record</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
