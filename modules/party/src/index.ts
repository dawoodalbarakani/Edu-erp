import { defineErpModule } from '@momken/sdk';
import type { IrModelDef } from '@momken/metadata';

export const partyContactModel: IrModelDef = {
  code: 'party.contact',
  moduleCode: 'party',
  labelEn: 'Party / Contact',
  labelAr: 'الأطراف وجهات الاتصال',
  isDynamicOnly: false,
  supportsAudit: true,
  supportsAttachments: true,
  supportsWorkflow: false,
  supportsCustomFields: true,
  searchFields: ['code', 'fullNameEn', 'fullNameAr', 'phone', 'email'],
  fields: [
    { name: 'code', labelEn: 'Party Code', labelAr: 'رمز الطرف', fieldType: 'string', required: true },
    { name: 'kind', labelEn: 'Type', labelAr: 'النوع', fieldType: 'selection', required: true, options: [
      { value: 'person', labelEn: 'Individual', labelAr: 'فرد' },
      { value: 'organization', labelEn: 'Organization', labelAr: 'منظمة' },
    ] },
    { name: 'fullNameEn', labelEn: 'Full Name (EN)', labelAr: 'الاسم الكامل بالإنجليزية', fieldType: 'string', required: true },
    { name: 'fullNameAr', labelEn: 'Full Name (AR)', labelAr: 'الاسم الكامل بالعربية', fieldType: 'string', required: true },
    { name: 'phone', labelEn: 'Phone', labelAr: 'الهاتف', fieldType: 'string', required: true },
    { name: 'email', labelEn: 'Email', labelAr: 'البريد الإلكتروني', fieldType: 'string' },
    { name: 'nationalId', labelEn: 'National / Tax ID', labelAr: 'الهوية الوطنية / الضريبية', fieldType: 'string' },
  ],
};

export const partyModuleManifest = defineErpModule({
  code: 'party',
  version: '1.0.0',
  nameEn: 'Party & Contact Directory',
  nameAr: 'دليل الأطراف وجهات الاتصال',
  descriptionEn: 'Unified person, customer, vendor, guardian, patient, and contact graph.',
  descriptionAr: 'دليل موحد للأفراد والعملاء والموردين وأولياء الأمور وجهات الاتصال.',
  category: 'foundation',
  dependencies: ['base'],
  permissions: [{ moduleCode: 'party', actions: ['view', 'create', 'update', 'delete', 'export'] }],
  models: [partyContactModel],
  sequences: [
    { key: 'party_code', labelEn: 'Party Sequence', labelAr: 'تسلسل الأطراف', prefix: 'PTY', pattern: '{PREFIX}-{YYYY}-{SEQ:5}', padding: 5, resetCycle: 'yearly' },
  ],
});
