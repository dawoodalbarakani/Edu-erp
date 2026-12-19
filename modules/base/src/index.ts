import { defineErpModule } from '@momken/sdk';
import type { IrModelDef } from '@momken/metadata';

export const baseCompanyModel: IrModelDef = {
  code: 'base.company',
  moduleCode: 'base',
  labelEn: 'Company / Legal Entity',
  labelAr: 'المنشأة / الكيان القانوني',
  tableName: 'Organization',
  isDynamicOnly: false,
  supportsAudit: true,
  supportsAttachments: true,
  supportsWorkflow: false,
  supportsCustomFields: true,
  searchFields: ['code', 'nameEn', 'nameAr', 'taxNumber'],
  fields: [
    { name: 'code', labelEn: 'Code', labelAr: 'الرمز', fieldType: 'string', required: true },
    { name: 'nameEn', labelEn: 'Name (EN)', labelAr: 'الاسم بالإنجليزية', fieldType: 'string', required: true },
    { name: 'nameAr', labelEn: 'Name (AR)', labelAr: 'الاسم بالعربية', fieldType: 'string', required: true },
    { name: 'taxNumber', labelEn: 'Tax Registration No.', labelAr: 'الرقم الضريبي', fieldType: 'string' },
    { name: 'defaultCurrency', labelEn: 'Default Currency', labelAr: 'العملة الافتراضية', fieldType: 'string', defaultValue: 'SAR' },
    { name: 'defaultLanguage', labelEn: 'Default Language', labelAr: 'اللغة الافتراضية', fieldType: 'selection', options: [
      { value: 'ar', labelEn: 'Arabic', labelAr: 'العربية' },
      { value: 'en', labelEn: 'English', labelAr: 'الإنجليزية' },
    ] },
  ],
};

export const baseBranchModel: IrModelDef = {
  code: 'base.branch',
  moduleCode: 'base',
  labelEn: 'Operating Branch',
  labelAr: 'الفرع التشغيلي',
  tableName: 'Branch',
  isDynamicOnly: false,
  supportsAudit: true,
  supportsAttachments: false,
  supportsWorkflow: false,
  supportsCustomFields: true,
  searchFields: ['code', 'nameEn', 'nameAr', 'cityEn'],
  fields: [
    { name: 'code', labelEn: 'Branch Code', labelAr: 'رمز الفرع', fieldType: 'string', required: true },
    { name: 'nameEn', labelEn: 'Branch Name (EN)', labelAr: 'اسم الفرع بالإنجليزية', fieldType: 'string', required: true },
    { name: 'nameAr', labelEn: 'Branch Name (AR)', labelAr: 'اسم الفرع بالعربية', fieldType: 'string', required: true },
    { name: 'cityEn', labelEn: 'City', labelAr: 'المدينة', fieldType: 'string', required: true },
    { name: 'currency', labelEn: 'Currency', labelAr: 'العملة', fieldType: 'string', defaultValue: 'SAR' },
    { name: 'status', labelEn: 'Status', labelAr: 'الحالة', fieldType: 'selection', options: [
      { value: 'active', labelEn: 'Active', labelAr: 'نشط' },
      { value: 'inactive', labelEn: 'Inactive', labelAr: 'غير نشط' },
    ] },
  ],
};

export const baseModuleManifest = defineErpModule({
  code: 'base',
  version: '1.0.0',
  nameEn: 'Base Enterprise Foundation',
  nameAr: 'البنية التأسيسية للمؤسسات',
  descriptionEn: 'Reusable multi-company, multi-branch, currency, and country foundations.',
  descriptionAr: 'الكيانات القانونية والفروع والعملات والدول القابلة لإعادة الاستخدام.',
  category: 'foundation',
  isCoreLocked: false,
  dependencies: ['core.kernel'],
  permissions: [
    { moduleCode: 'base', actions: ['view', 'create', 'update', 'delete', 'export'] },
  ],
  models: [baseCompanyModel, baseBranchModel],
  sequences: [
    { key: 'branch_code', labelEn: 'Branch Code', labelAr: 'رمز الفرع', prefix: 'BR', pattern: '{PREFIX}-{SEQ:3}', padding: 3, resetCycle: 'never' },
  ],
});
