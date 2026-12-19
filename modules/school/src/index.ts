import { defineErpModule } from '@momken/sdk';
import type { IrModelDef } from '@momken/metadata';
import type { UiDocumentSchema } from '@momken/ui-platform/schema';

export const schoolStudentModel: IrModelDef = {
  code: 'school.student',
  moduleCode: 'school',
  labelEn: 'Student',
  labelAr: 'الطالب',
  tableName: 'Student',
  isDynamicOnly: false,
  supportsAudit: true,
  supportsAttachments: true,
  supportsWorkflow: true,
  supportsCustomFields: true,
  searchFields: ['studentNo', 'firstNameEn', 'lastNameEn', 'fullNameAr'],
  fields: [
    { name: 'studentNo', labelEn: 'Student No.', labelAr: 'الرقم الطلابي', fieldType: 'string', required: true },
    { name: 'branchId', labelEn: 'Branch', labelAr: 'الفرع', fieldType: 'string', required: true },
    { name: 'firstNameEn', labelEn: 'First Name (EN)', labelAr: 'الاسم الأول', fieldType: 'string', required: true },
    { name: 'lastNameEn', labelEn: 'Last Name (EN)', labelAr: 'اسم العائلة', fieldType: 'string', required: true },
    { name: 'fullNameAr', labelEn: 'Full Name (AR)', labelAr: 'الاسم الكامل بالعربية', fieldType: 'string', required: true },
    { name: 'gradeLevel', labelEn: 'Grade Level', labelAr: 'الصف الدراسي', fieldType: 'string', required: true },
    { name: 'section', labelEn: 'Section', labelAr: 'الشعبة', fieldType: 'string', defaultValue: 'A' },
    { name: 'status', labelEn: 'Status', labelAr: 'الحالة', fieldType: 'selection', defaultValue: 'active', options: [
      { value: 'active', labelEn: 'Active', labelAr: 'منتظم' },
      { value: 'suspended', labelEn: 'Suspended', labelAr: 'موقوف' },
      { value: 'graduated', labelEn: 'Graduated', labelAr: 'متخرج' },
      { value: 'transferred', labelEn: 'Transferred', labelAr: 'منقول' },
    ] },
  ],
};

export const schoolAdmissionModel: IrModelDef = {
  code: 'school.admission',
  moduleCode: 'school',
  labelEn: 'Admission Application',
  labelAr: 'طلب قبول',
  tableName: 'Admission',
  isDynamicOnly: false,
  supportsAudit: true,
  supportsAttachments: true,
  supportsWorkflow: true,
  supportsCustomFields: true,
  searchFields: ['applicantNo', 'studentNameEn', 'studentNameAr', 'guardianPhone'],
  fields: [
    { name: 'applicantNo', labelEn: 'Applicant No.', labelAr: 'رقم الطلب', fieldType: 'string', required: true },
    { name: 'branchId', labelEn: 'Branch', labelAr: 'الفرع', fieldType: 'string', required: true },
    { name: 'studentNameEn', labelEn: 'Applicant Name (EN)', labelAr: 'اسم المتقدم بالإنجليزية', fieldType: 'string', required: true },
    { name: 'studentNameAr', labelEn: 'Applicant Name (AR)', labelAr: 'اسم المتقدم بالعربية', fieldType: 'string', required: true },
    { name: 'stage', labelEn: 'Stage', labelAr: 'المرحلة', fieldType: 'selection', defaultValue: 'inquiry', options: [
      { value: 'inquiry', labelEn: 'Inquiry', labelAr: 'استفسار' },
      { value: 'assessment', labelEn: 'Assessment', labelAr: 'تقييم' },
      { value: 'interview', labelEn: 'Interview', labelAr: 'مقابلة' },
      { value: 'approved', labelEn: 'Approved', labelAr: 'مقبول' },
      { value: 'enrolled', labelEn: 'Enrolled', labelAr: 'ملتحق' },
      { value: 'rejected', labelEn: 'Rejected', labelAr: 'مرفوض' },
    ] },
  ],
};

export const schoolStudentListUiDocument: UiDocumentSchema = {
  id: 'ui-school-student-list',
  code: 'school.student.list',
  tenantId: 'default',
  moduleCode: 'school',
  modelCode: 'school.student',
  viewType: 'list',
  version: 1,
  status: 'published',
  titleEn: 'Student Directory',
  titleAr: 'سجل الطلاب',
  layout: { frame: 'fluid', columns: 2 },
  dataSource: { endpoint: '/api/v1/students' },
  actions: [
    { code: 'create_student', labelEn: 'New Student', labelAr: 'طالب جديد', kind: 'create', permission: 'students.create' },
  ],
  nodes: [
    {
      type: 'metric_strip',
      id: 'stu-metrics',
      metrics: [
        { labelEn: 'Visible Students', labelAr: 'الطلاب المعروضون', valueExpr: 'recordsCount', tone: 'primary' },
      ],
    },
    {
      type: 'data_table',
      id: 'stu-table',
      columns: [
        { field: 'studentNo', sortable: true },
        { field: 'fullNameAr', sortable: true },
        { field: 'gradeLevel', sortable: true },
        { field: 'section', sortable: true },
        { field: 'status', sortable: true },
      ],
      pageSize: 10,
      enableExport: true,
    },
  ],
  updatedAt: '2026-12-19T00:00:00Z',
};

export const schoolModuleManifest = defineErpModule({
  code: 'school',
  version: '1.0.0',
  nameEn: 'School Management ERP',
  nameAr: 'نظام إدارة المدارس المتكامل',
  descriptionEn: 'First vertical reference application: Admissions, SIS 360, Academics, Tuition Finance, and Campus Ops.',
  descriptionAr: 'التطبيق المرجعي الأول: القبول، شؤون الطلاب 360، المناهج، الرسوم الدراسية، والخدمات المساندة.',
  category: 'vertical',
  dependencies: ['base', 'party'],
  permissions: [
    { moduleCode: 'students', actions: ['view', 'create', 'update', 'delete', 'approve', 'export', 'print'] },
    { moduleCode: 'admissions', actions: ['view', 'create', 'update', 'delete', 'approve', 'export'] },
    { moduleCode: 'academics', actions: ['view', 'create', 'update', 'delete', 'export'] },
    { moduleCode: 'finance', actions: ['view', 'create', 'update', 'approve', 'export', 'print'] },
  ],
  models: [schoolStudentModel, schoolAdmissionModel],
  recordRules: [
    {
      id: 'rr-school-student-branch',
      modelCode: 'school.student',
      name: 'School branch isolation',
      operation: 'read',
      isGlobal: true,
      roleCodes: [],
      groupCodes: [],
      domain: ['branchId', 'in', '{{branchIds}}'],
      isActive: true,
    },
  ],
  sequences: [
    { key: 'student_no', labelEn: 'Student Number', labelAr: 'الرقم الطلابي', prefix: 'STU', pattern: '{PREFIX}-{BRANCH}-{YY}-{SEQ:4}', padding: 4, resetCycle: 'yearly' },
    { key: 'admission_no', labelEn: 'Admission Application', labelAr: 'رقم طلب القبول', prefix: 'ADM', pattern: '{PREFIX}-{YYYY}-{SEQ:4}', padding: 4, resetCycle: 'yearly' },
  ],
  navigation: [
    { code: 'admissions', moduleCode: 'school', groupKey: 'academics', labelEn: 'Admissions', labelAr: 'القبول والتسجيل', iconName: 'UserPlus', route: '/admissions', requiredPermission: 'admissions.view', sortOrder: 10 },
    { code: 'students', moduleCode: 'school', groupKey: 'academics', labelEn: 'Students 360', labelAr: 'شؤون الطلاب', iconName: 'GraduationCap', route: '/sis/students', requiredPermission: 'students.view', sortOrder: 20 },
  ],
});
