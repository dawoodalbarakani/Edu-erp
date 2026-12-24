import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 0. Momken Multi-Tenant Platform Root Tenant
  const tenant = await prisma.tenant.upsert({
    where: { code: 'MANARA-TENANT' },
    update: {},
    create: {
      code: 'MANARA-TENANT',
      slug: 'manara-edu',
      nameEn: 'Manara Education Tenant',
      nameAr: 'مستأجر منارة التعليمي',
      isolationMode: 'shared_rls',
      status: 'active',
    },
  });

  // 1. Organization (Linked to Root Tenant)
  const org = await prisma.organization.upsert({
    where: { code: 'MANARA-EDU' },
    update: { tenantId: tenant.id },
    create: {
      tenantId: tenant.id,
      code: 'MANARA-EDU',
      nameEn: 'Manara Education Group',
      nameAr: 'مجموعة منارة التعليمية',
      taxNumber: '310948271600003',
      email: 'info@manara.edu.sa',
      phone: '+966 11 490 2200',
      website: 'https://manara.edu.sa',
      defaultLanguage: 'ar',
      defaultCurrency: 'SAR',
      defaultWorkWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      settings: {
        create: {
          themePreset: 'deep-sapphire',
          radiusPreset: 'balanced',
          defaultDensity: 'comfortable',
          calendarType: 'gregorian',
        },
      },
    },
  });

  // 2. Two Deterministic Sample Branches (Riyadh Main & Jeddah International)
  await prisma.branch.upsert({
    where: { code: 'RYD-01' },
    update: {},
    create: {
      organizationId: org.id,
      code: 'RYD-01',
      nameEn: 'Riyadh Main Campus',
      nameAr: 'فرع الرياض الرئيسي',
      cityEn: 'Riyadh',
      cityAr: 'الرياض',
      phone: '+966 11 490 2200',
      capacity: 1200,
      currency: 'SAR',
      defaultLanguage: 'ar',
      workWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      settings: { create: { periodsPerDay: 7, dayStartTime: '07:30', periodMinutes: 45 } },
    },
  });

  await prisma.branch.upsert({
    where: { code: 'JED-02' },
    update: {},
    create: {
      organizationId: org.id,
      code: 'JED-02',
      nameEn: 'Jeddah International Campus',
      nameAr: 'فرع جدة الدولي',
      cityEn: 'Jeddah',
      cityAr: 'جدة',
      phone: '+966 12 640 8810',
      capacity: 900,
      currency: 'SAR',
      defaultLanguage: 'ar',
      workWeek: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      settings: { create: { periodsPerDay: 7, dayStartTime: '07:45', periodMinutes: 45 } },
    },
  });

  // 3. Configurable K-12 Stages & Grade Levels
  const stages = [
    { code: 'KG', nameEn: 'Kindergarten', nameAr: 'رياض الأطفال', sortOrder: 1, grades: ['KG-1', 'KG-2'] },
    { code: 'PRI', nameEn: 'Primary', nameAr: 'المرحلة الابتدائية', sortOrder: 2, grades: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6'] },
    { code: 'INT', nameEn: 'Intermediate', nameAr: 'المرحلة المتوسطة', sortOrder: 3, grades: ['G7', 'G8', 'G9'] },
    { code: 'SEC', nameEn: 'Secondary', nameAr: 'المرحلة الثانوية', sortOrder: 4, grades: ['G10', 'G11', 'G12'] },
  ];

  let seq = 1;
  for (const s of stages) {
    const stage = await prisma.educationStage.upsert({
      where: { code: s.code },
      update: {},
      create: { code: s.code, nameEn: s.nameEn, nameAr: s.nameAr, sortOrder: s.sortOrder },
    });
    for (let i = 0; i < s.grades.length; i += 1) {
      const code = s.grades[i];
      await prisma.gradeLevel.upsert({
        where: { code },
        update: {},
        create: {
          stageId: stage.id,
          code,
          nameEn: code.startsWith('KG') ? code.replace('-', ' ') : `Grade ${code.slice(1)}`,
          nameAr: code.startsWith('KG') ? `روضة ${code.slice(3)}` : `الصف ${code.slice(1)}`,
          sequenceOrder: seq,
          nextGradeCode: code === 'G12' ? null : (i + 1 < s.grades.length ? s.grades[i + 1] : null),
        },
      });
      seq += 1;
    }
  }

  // 4. System Roles & Baseline Permissions
  const roles = [
    { code: 'super_admin', nameEn: 'Super Admin', nameAr: 'مدير النظام العام' },
    { code: 'branch_admin', nameEn: 'Branch Admin', nameAr: 'مدير فرع' },
    { code: 'academic_director', nameEn: 'Academic Director', nameAr: 'مدير أكاديمي' },
    { code: 'accountant', nameEn: 'Accountant', nameAr: 'محاسب مالي' },
    { code: 'hr_manager', nameEn: 'HR Manager', nameAr: 'مدير موارد بشرية' },
    { code: 'teacher', nameEn: 'Teacher', nameAr: 'معلم' },
    { code: 'parent', nameEn: 'Parent / Guardian', nameAr: 'ولي أمر' },
    { code: 'student', nameEn: 'Student', nameAr: 'طالب' },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: {},
      create: { code: r.code, nameEn: r.nameEn, nameAr: r.nameAr, isSystem: true },
    });
  }

  const modules = ['core', 'organization', 'branches', 'students', 'admissions', 'academics', 'attendance', 'examinations', 'finance', 'accounting', 'hr', 'payroll', 'library', 'transportation', 'inventory', 'procurement', 'facilities', 'communication', 'documents', 'reports', 'settings'];
  for (const m of modules) {
    for (const action of ['read', 'write', 'approve']) {
      const code = `${m}.${action}`;
      await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, module: m, description: `${action} access for ${m}` },
      });
    }
  }

  // Core's action-level RBAC uses a finer permission vocabulary than the
  // transport guards' read/write/approve grants above.
  const coreActions = ['view', 'create', 'update', 'delete', 'approve', 'export', 'print'];
  for (const moduleCode of modules) {
    for (const action of coreActions) {
      const code = `${moduleCode}.${action}`;
      await prisma.permission.upsert({
        where: { code },
        update: {},
        create: { code, module: moduleCode, description: `${action} action for ${moduleCode}` },
      });
    }
  }

  // Apply the baseline Core role matrix only to roles with no existing grants.
  // This keeps seeding repeatable without overwriting administrator changes.
  const defaultRoleActionGrants: Record<string, Record<string, string[]>> = {
    super_admin: Object.fromEntries(modules.map((moduleCode) => [moduleCode, coreActions])),
    branch_admin: {
      core: ['view'],
      organization: ['view', 'update'],
      students: ['view', 'create', 'update', 'approve', 'export', 'print'],
      admissions: ['view', 'create', 'update', 'approve', 'export'],
      academics: ['view', 'create', 'update', 'approve', 'export', 'print'],
      finance: ['view', 'export', 'print'],
      hr: ['view', 'approve'],
      operations: ['view', 'create', 'update', 'approve'],
      communication: ['view', 'create', 'update'],
      reports: ['view', 'export', 'print'],
    },
    academic_director: {
      core: ['view'],
      students: ['view', 'update', 'approve', 'export', 'print'],
      admissions: ['view', 'update', 'approve'],
      academics: ['view', 'create', 'update', 'approve', 'export', 'print'],
      communication: ['view', 'create'],
      reports: ['view', 'export', 'print'],
    },
    accountant: {
      students: ['view'],
      finance: ['view', 'create', 'update', 'approve', 'export', 'print'],
      operations: ['view', 'approve', 'export'],
      reports: ['view', 'export', 'print'],
    },
    hr_manager: {
      hr: ['view', 'create', 'update', 'approve', 'export', 'print'],
      communication: ['view', 'create'],
      reports: ['view', 'export'],
    },
    teacher: {
      students: ['view'],
      academics: ['view', 'create', 'update'],
      communication: ['view'],
    },
    parent: {
      students: ['view', 'print'],
      finance: ['view', 'print'],
      communication: ['view'],
    },
    student: {
      academics: ['view', 'print'],
      communication: ['view'],
    },
  };

  for (const [roleCode, grantsByModule] of Object.entries(defaultRoleActionGrants)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true } });
    if (!role) continue;
    const existingGrantCount = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (existingGrantCount > 0) continue;

    for (const [moduleCode, actions] of Object.entries(grantsByModule)) {
      for (const action of actions) {
        const permission = await prisma.permission.findUnique({
          where: { code: `${moduleCode}.${action}` },
          select: { id: true },
        });
        if (!permission) continue;
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          update: {},
          create: { roleId: role.id, permissionId: permission.id },
        });
      }
    }
  }

  // 5. Chart of Accounts (SAR Default)
  const accounts = [
    { code: '1010', nameEn: 'Bank & Treasury', nameAr: 'النقدية والبنوك', type: 'asset' },
    { code: '1200', nameEn: 'Tuition Accounts Receivable', nameAr: 'الذمم المدينة للرسوم', type: 'asset' },
    { code: '2010', nameEn: 'Deferred Tuition Revenue', nameAr: 'إيرادات دراسية مؤجلة', type: 'liability' },
    { code: '4010', nameEn: 'Tuition Fee Revenue', nameAr: 'إيرادات الرسوم الدراسية', type: 'revenue' },
    { code: '5010', nameEn: 'Salaries & Wages Expense', nameAr: 'مصروفات الرواتب والأجور', type: 'expense' },
    { code: '5040', nameEn: 'Campus Operations Expense', nameAr: 'مصروفات التشغيل والصيانة', type: 'expense' },
  ];
  for (const acc of accounts) {
    await prisma.account.upsert({
      where: { code: acc.code },
      update: {},
      create: { organizationId: org.id, ...acc },
    });
  }

  // 6. Database-Backed Navigation Tree
  const navItems = [
    { groupKey: 'overview', code: 'dashboard', labelEn: 'Dashboard', labelAr: 'الرئيسية', icon: 'LayoutDashboard', route: '/', requiredPermission: null, sortOrder: 1 },
    { groupKey: 'overview', code: 'organization', labelEn: 'Branches', labelAr: 'الفروع', icon: 'Building2', route: '/organization', requiredPermission: 'settings.read', sortOrder: 2 },
    { groupKey: 'academics', code: 'admissions', labelEn: 'Admissions', labelAr: 'القبول', icon: 'UserPlus', route: '/admissions', requiredPermission: 'admissions.read', sortOrder: 3 },
    { groupKey: 'academics', code: 'students', labelEn: 'Students', labelAr: 'الطلاب', icon: 'GraduationCap', route: '/students', requiredPermission: 'students.read', sortOrder: 4 },
    { groupKey: 'academics', code: 'academics', labelEn: 'Curriculum', labelAr: 'المناهج', icon: 'BookOpen', route: '/academics', requiredPermission: 'academics.read', sortOrder: 5 },
    { groupKey: 'academics', code: 'attendance', labelEn: 'Attendance', labelAr: 'الحضور', icon: 'CalendarCheck2', route: '/attendance', requiredPermission: 'attendance.read', sortOrder: 6 },
    { groupKey: 'academics', code: 'exams', labelEn: 'Exams', labelAr: 'الاختبارات', icon: 'FileText', route: '/exams', requiredPermission: 'examinations.read', sortOrder: 7 },
    { groupKey: 'finance', code: 'finance', labelEn: 'Fees', labelAr: 'الرسوم', icon: 'Wallet', route: '/finance', requiredPermission: 'finance.read', sortOrder: 8 },
    { groupKey: 'operations', code: 'hr', labelEn: 'Staff', labelAr: 'الموظفون', icon: 'Users', route: '/hr', requiredPermission: 'hr.read', sortOrder: 9 },
    { groupKey: 'operations', code: 'operations', labelEn: 'Services', labelAr: 'الخدمات', icon: 'Bus', route: '/operations', requiredPermission: 'inventory.read', sortOrder: 10 },
    { groupKey: 'operations', code: 'communication', labelEn: 'Messages', labelAr: 'التواصل', icon: 'MessageSquare', route: '/communication', requiredPermission: null, sortOrder: 11 },
    { groupKey: 'portals', code: 'portals', labelEn: 'Portals', labelAr: 'البوابات', icon: 'ShieldCheck', route: '/portals', requiredPermission: null, sortOrder: 12 },
    { groupKey: 'portals', code: 'reports', labelEn: 'Reports', labelAr: 'التقارير', icon: 'BarChart3', route: '/reports', requiredPermission: null, sortOrder: 13 },
    { groupKey: 'portals', code: 'settings', labelEn: 'Settings', labelAr: 'الإعدادات', icon: 'Settings', route: '/settings', requiredPermission: 'settings.read', sortOrder: 14 },
  ];

  for (const item of navItems) {
    await prisma.navigationItem.upsert({
      where: { organizationId_code: { organizationId: org.id, code: item.code } },
      update: {},
      create: { organizationId: org.id, ...item },
    });
  }

  // 7. Momken Enterprise Core Installations, IR Models, Security Rules, UI Documents & Workflows
  const installedModules = [
    { moduleCode: 'core.kernel', version: '1.0.0', status: 'installed' },
    { moduleCode: 'base', version: '1.0.0', status: 'installed' },
    { moduleCode: 'party', version: '1.0.0', status: 'installed' },
    { moduleCode: 'school', version: '1.0.0', status: 'installed' },
    { moduleCode: 'inventory', version: '1.0.0', status: 'installed' },
  ];
  for (const mod of installedModules) {
    await prisma.tenantModuleInstallation.upsert({
      where: { tenantId_moduleCode: { tenantId: tenant.id, moduleCode: mod.moduleCode } },
      update: { version: mod.version, status: mod.status },
      create: { tenantId: tenant.id, ...mod },
    });
  }

  const invModel = await prisma.irModel.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'inventory.item' } },
    update: {},
    create: {
      tenantId: tenant.id,
      code: 'inventory.item',
      moduleCode: 'inventory',
      labelEn: 'Inventory Stock Item',
      labelAr: 'صنف مخزني',
      isDynamicOnly: true,
      supportsAudit: true,
      supportsWorkflow: true,
      supportsCustomFields: true,
      fields: {
        create: [
          { name: 'sku', labelEn: 'SKU', labelAr: 'رمز الصنف', fieldType: 'string', required: true, searchable: true },
          { name: 'nameEn', labelEn: 'Name (EN)', labelAr: 'الاسم (EN)', fieldType: 'string', required: true, searchable: true },
          { name: 'nameAr', labelEn: 'Name (AR)', labelAr: 'الاسم (AR)', fieldType: 'string', required: true, searchable: true },
          { name: 'quantity', labelEn: 'On Hand Qty', labelAr: 'الكمية المتوفرة', fieldType: 'integer', required: true, min: 0 },
          { name: 'unitCost', labelEn: 'Unit Cost', labelAr: 'تكلفة الوحدة', fieldType: 'decimal', required: true, min: 0 },
        ],
      },
    },
  });

  await prisma.irRecordRule.upsert({
    where: { id: 'rule-global-tenant-inv' },
    update: {},
    create: {
      id: 'rule-global-tenant-inv',
      tenantId: tenant.id,
      modelCode: invModel.code,
      nameEn: 'Tenant Isolation (Inventory)',
      nameAr: 'عزل المستأجر للمخزون',
      isGlobal: true,
      roleCodes: [],
      domainJson: ['tenantId', '=', '{{tenantId}}'],
      permRead: true,
      permWrite: true,
      permCreate: true,
      permDelete: false,
    },
  });

  await prisma.irFieldRule.upsert({
    where: { id: 'field-rule-inv-cost' },
    update: {},
    create: {
      id: 'field-rule-inv-cost',
      tenantId: tenant.id,
      modelCode: invModel.code,
      fieldName: 'unitCost',
      roleCodes: ['super_admin', 'branch_admin', 'accountant'],
      canRead: true,
      canWrite: true,
    },
  });

  const invSchema = {
    code: 'inventory.items.workspace',
    modelCode: 'inventory.item',
    kind: 'workspace',
    titleEn: 'Inventory Stock Ledger',
    titleAr: 'سجل أصناف المخزون',
    layout: { frame: 'fluid' },
    nodes: [
      {
        id: 'm1',
        type: 'metric_strip',
        metrics: [
          { labelEn: 'Catalog SKUs', labelAr: 'أصناف المخزون', valueExpr: 'recordsCount', tone: 'primary' },
        ],
      },
      {
        id: 't1',
        type: 'data_table',
        columns: [
          { field: 'sku', labelEn: 'SKU', labelAr: 'الرمز' },
          { field: 'nameEn', labelEn: 'Item', labelAr: 'الصنف' },
          { field: 'quantity', labelEn: 'Qty', labelAr: 'الكمية' },
          { field: 'unitCost', labelEn: 'Unit Cost', labelAr: 'التكلفة' },
        ],
        enableExport: true,
        pageSize: 10,
      },
    ],
  };

  const uiDoc = await prisma.uiDocument.upsert({
    where: { tenantId_code: { tenantId: tenant.id, code: 'inventory.items.workspace' } },
    update: {},
    create: {
      tenantId: tenant.id,
      code: 'inventory.items.workspace',
      moduleCode: 'inventory',
      modelCode: 'inventory.item',
      kind: 'workspace',
      status: 'published',
      titleEn: 'Inventory Stock Ledger',
      titleAr: 'سجل أصناف المخزون',
      activeVersion: 1,
      publishedSchemaJson: invSchema,
    },
  });

  await prisma.uiDocumentVersion.upsert({
    where: { documentId_version: { documentId: uiDoc.id, version: 1 } },
    update: {},
    create: {
      documentId: uiDoc.id,
      version: 1,
      schemaJson: invSchema,
      publishedBy: 'system@momken.erp',
      changelog: 'Initial reference module workspace schema',
    },
  });

  console.log('Seed completed for Momken Core Platform & Manara Education ERP.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
