import { defineErpModule } from '@momken/sdk';
import type { IrModelDef } from '@momken/metadata';
import type { ModelStateMachineDef } from '@momken/workflows';
import type { UiDocumentSchema } from '@momken/ui-platform/schema';

export const inventoryItemModel: IrModelDef = {
  code: 'inventory.item',
  moduleCode: 'inventory',
  labelEn: 'Inventory SKU',
  labelAr: 'صنف مخزون',
  isDynamicOnly: true,
  supportsAudit: true,
  supportsAttachments: false,
  supportsWorkflow: false,
  supportsCustomFields: true,
  searchFields: ['sku', 'nameEn', 'nameAr'],
  fields: [
    { name: 'sku', labelEn: 'SKU', labelAr: 'رمز الصنف', fieldType: 'string', required: true },
    { name: 'nameEn', labelEn: 'Item Name (EN)', labelAr: 'اسم الصنف بالإنجليزية', fieldType: 'string', required: true },
    { name: 'nameAr', labelEn: 'Item Name (AR)', labelAr: 'اسم الصنف بالعربية', fieldType: 'string', required: true },
    { name: 'qtyOnHand', labelEn: 'Qty on Hand', labelAr: 'الرصيد المتاح', fieldType: 'integer', defaultValue: 0, min: 0 },
    { name: 'unitCost', labelEn: 'Unit Cost', labelAr: 'تكلفة الوحدة', fieldType: 'decimal', defaultValue: 0, min: 0 },
    { name: 'valuation', labelEn: 'Stock Valuation', labelAr: 'قيمة المخزون', fieldType: 'decimal', computedExpr: 'round(record.qtyOnHand * record.unitCost, 2)' },
  ],
};

export const stockMoveWorkflow: ModelStateMachineDef = {
  id: 'sm-inv-move',
  modelCode: 'inventory.stock_move',
  stateField: 'status',
  initialState: 'draft',
  transitions: [
    {
      code: 'confirm',
      labelEn: 'Confirm Move',
      labelAr: 'تأكيد الحركة',
      allowedFrom: ['draft'],
      toState: 'confirmed',
      guardExpr: 'record.quantity > 0',
      emitsEvent: 'inventory.move.confirmed',
    },
    {
      code: 'post',
      labelEn: 'Post to Ledger',
      labelAr: 'ترحيل للرصيد',
      allowedFrom: ['confirmed'],
      toState: 'done',
      requiredPermission: 'inventory.approve',
    },
  ],
};

export const inventoryListUiDocument: UiDocumentSchema = {
  id: 'ui-inventory-item-list',
  code: 'inventory.item.list',
  tenantId: 'default',
  moduleCode: 'inventory',
  modelCode: 'inventory.item',
  viewType: 'list',
  version: 1,
  status: 'published',
  titleEn: 'Inventory Catalog',
  titleAr: 'دليل المخزون',
  layout: { frame: 'dense-grid', columns: 2 },
  dataSource: { endpoint: '/api/v1/core/records/inventory.item' },
  actions: [],
  nodes: [
    {
      type: 'data_table',
      id: 'inv-table',
      columns: [
        { field: 'sku', sortable: true },
        { field: 'nameEn', sortable: true },
        { field: 'qtyOnHand', sortable: true },
        { field: 'valuation', sortable: true },
      ],
      pageSize: 15,
      enableExport: true,
    },
  ],
  updatedAt: '2026-12-19T00:00:00Z',
};

export const inventoryModuleManifest = defineErpModule({
  code: 'inventory',
  version: '1.0.0',
  nameEn: 'Inventory & Warehouse ERP',
  nameAr: 'نظام إدارة المخزون والمستودعات',
  descriptionEn: 'Independent installable inventory & stock valuation module proving multi-industry Core reusability.',
  descriptionAr: 'وحدة مستقلة لإدارة المخزون والمستودعات تثبت قابلية إعادة استخدام النواة.',
  category: 'vertical',
  dependencies: ['base'],
  permissions: [{ moduleCode: 'inventory', actions: ['view', 'create', 'update', 'approve', 'export'] }],
  models: [inventoryItemModel],
  sequences: [
    { key: 'stock_move', labelEn: 'Stock Move', labelAr: 'حركة مخزون', prefix: 'STK', pattern: '{PREFIX}-{YYYY}-{SEQ:5}', padding: 5, resetCycle: 'yearly' },
  ],
});
