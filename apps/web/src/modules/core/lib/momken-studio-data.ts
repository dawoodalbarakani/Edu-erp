import type { IrModelDef } from '@momken/metadata';
import type { UiDocumentSchema } from '@momken/ui-platform';

export interface StudioInventoryItem {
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

export const INITIAL_DEMO_ITEMS: StudioInventoryItem[] = [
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

export const SEED_INVENTORY_UI_DOC: UiDocumentSchema = {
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
  layout: { frame: 'fluid' },
  dataSource: { endpoint: '/api/v1/core/records/inventory.item' },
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

export const SEED_STUDENT_360_UI_DOC: UiDocumentSchema = {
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
  layout: { frame: 'fluid' },
  dataSource: { endpoint: '/api/v1/core/records/school.student' },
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

export const INITIAL_REGISTERED_MODELS: Record<string, IrModelDef> = {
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

export function normalizeInventoryRecord(id: string, data: Record<string, unknown>): StudioInventoryItem {
  const quantityOnHand = Number(data.quantityOnHand ?? 0) || 0;
  const unitCost = Number(data.unitCost ?? 0) || 0;
  const reorderLevel = Number(data.reorderLevel ?? 5) || 5;
  const totalValue = Number(data.totalValue ?? quantityOnHand * unitCost) || quantityOnHand * unitCost;
  const computedStatus: StudioInventoryItem['status'] =
    quantityOnHand <= 0 ? 'out_of_stock' : quantityOnHand < reorderLevel ? 'low_stock' : 'in_stock';
  const rawStatus = data.status;
  const status: StudioInventoryItem['status'] =
    rawStatus === 'in_stock' || rawStatus === 'low_stock' || rawStatus === 'out_of_stock'
      ? rawStatus
      : computedStatus;
  return {
    id,
    sku: String(data.sku ?? 'SKU'),
    name: String(data.name ?? 'Item'),
    category: String(data.category ?? 'General'),
    warehouse: String(data.warehouse ?? 'Main Store'),
    quantityOnHand,
    unitCost,
    totalValue,
    reorderLevel,
    status,
  };
}
