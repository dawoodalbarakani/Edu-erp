import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 1. Organization (Single Institution, Multi-Branch)
  const org = await prisma.organization.upsert({
    where: { code: 'MANARA-EDU' },
    update: {},
    create: {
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

  const modules = ['organization', 'branches', 'students', 'admissions', 'academics', 'attendance', 'examinations', 'finance', 'accounting', 'hr', 'payroll', 'library', 'transportation', 'inventory', 'procurement', 'facilities', 'communication', 'documents', 'reports', 'settings'];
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
    { groupKey: 'overview', code: 'dashboard', labelEn: 'Dashboard', labelAr: 'لوحة القيادة', icon: 'LayoutDashboard', route: '/', requiredPermission: null, sortOrder: 1 },
    { groupKey: 'overview', code: 'organization', labelEn: 'Organization & Branches', labelAr: 'المؤسسة والفروع', icon: 'Building2', route: '/organization', requiredPermission: 'settings.read', sortOrder: 2 },
    { groupKey: 'academics', code: 'admissions', labelEn: 'Admissions', labelAr: 'القبول والتسجيل', icon: 'UserPlus', route: '/admissions', requiredPermission: 'admissions.read', sortOrder: 3 },
    { groupKey: 'academics', code: 'students', labelEn: 'Students', labelAr: 'شؤون الطلاب', icon: 'GraduationCap', route: '/students', requiredPermission: 'students.read', sortOrder: 4 },
    { groupKey: 'academics', code: 'academics', labelEn: 'Academics & Timetable', labelAr: 'المناهج والجدول', icon: 'BookOpen', route: '/academics', requiredPermission: 'academics.read', sortOrder: 5 },
    { groupKey: 'academics', code: 'attendance', labelEn: 'Attendance', labelAr: 'الحضور والغياب', icon: 'CalendarCheck2', route: '/attendance', requiredPermission: 'attendance.read', sortOrder: 6 },
    { groupKey: 'academics', code: 'exams', labelEn: 'Exams & Grading', labelAr: 'الاختبارات والنتائج', icon: 'FileText', route: '/exams', requiredPermission: 'examinations.read', sortOrder: 7 },
    { groupKey: 'finance', code: 'finance', labelEn: 'Finance & Accounting', labelAr: 'الرسوم والمحاسبة', icon: 'Wallet', route: '/finance', requiredPermission: 'finance.read', sortOrder: 8 },
    { groupKey: 'operations', code: 'hr', labelEn: 'HR & Payroll', labelAr: 'الموارد البشرية والرواتب', icon: 'Users', route: '/hr', requiredPermission: 'hr.read', sortOrder: 9 },
    { groupKey: 'operations', code: 'operations', labelEn: 'Campus Operations', labelAr: 'الخدمات المساندة', icon: 'Bus', route: '/operations', requiredPermission: 'inventory.read', sortOrder: 10 },
    { groupKey: 'operations', code: 'communication', labelEn: 'Communication & Docs', labelAr: 'التواصل والوثائق', icon: 'MessageSquare', route: '/communication', requiredPermission: null, sortOrder: 11 },
    { groupKey: 'portals', code: 'portals', labelEn: 'Role Portals', labelAr: 'بوابات المستخدمين', icon: 'ShieldCheck', route: '/portals', requiredPermission: null, sortOrder: 12 },
    { groupKey: 'portals', code: 'reports', labelEn: 'Reports & Analytics', labelAr: 'التقارير والتحليلات', icon: 'BarChart3', route: '/reports', requiredPermission: null, sortOrder: 13 },
    { groupKey: 'portals', code: 'settings', labelEn: 'Access & Appearance', labelAr: 'الصلاحيات والمظهر', icon: 'Settings', route: '/settings', requiredPermission: 'settings.read', sortOrder: 14 },
  ];

  for (const item of navItems) {
    await prisma.navigationItem.upsert({
      where: { organizationId_code: { organizationId: org.id, code: item.code } },
      update: {},
      create: { organizationId: org.id, ...item },
    });
  }

  console.log('Seed completed for Manara Education ERP (2 branches, K-12 stages, roles, accounts, navigation).');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
