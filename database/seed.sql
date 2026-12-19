-- Manara Education ERP — PostgreSQL Seed Data

INSERT INTO organizations (id, name_en, name_ar, code, tax_number, email, phone, website, default_language, currency, academic_year, current_term_en, current_term_ar)
VALUES (
  'org-manara',
  'Manara Education Group',
  'مجموعة منارة التعليمية',
  'MANARA-EDU',
  '310948271600003',
  'info@manara.edu.sa',
  '+966 11 490 2200',
  'https://manara.edu.sa',
  'ar',
  'SAR',
  '2026-2027',
  'Term 2',
  'الفصل الدراسي الثاني'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO branches (id, code, name_en, name_ar, city_en, city_ar, principal_en, principal_ar, capacity, currency, default_language, status, phone, stages_en, stages_ar)
VALUES
  ('br-riyadh', 'RYD-01', 'Riyadh Main Campus', 'فرع الرياض الرئيسي', 'Riyadh', 'الرياض', 'Dr. Tariq Al-Mansoor', 'د. طارق المنصور', 1200, 'SAR', 'ar', 'active', '+966 11 490 2200', 'KG – Grade 12', 'رياض الأطفال – الصف ١٢'),
  ('br-jeddah', 'JED-02', 'Jeddah International Campus', 'فرع جدة الدولي', 'Jeddah', 'جدة', 'Dr. Noura Al-Harbi', 'د. نورة الحربي', 900, 'SAR', 'ar', 'active', '+966 12 640 8810', 'KG – Grade 12', 'رياض الأطفال – الصف ١٢'),
  ('br-dammam', 'DMM-03', 'Dammam STEM Academy', 'فرع الدمام العلمي', 'Dammam', 'الدمام', 'Eng. Faisal Al-Qahtani', 'م. فيصل القحطاني', 650, 'SAR', 'ar', 'active', '+966 13 830 5540', 'Grade 1 – Grade 12', 'الابتدائي – الثانوي')
ON CONFLICT (id) DO NOTHING;

INSERT INTO role_matrix (role, label_en, label_ar, users_count, permissions)
VALUES
  ('super_admin', 'Super Admin', 'مدير النظام العام', 2, '{"academics":true,"students":true,"finance":true,"hr":true,"operations":true,"settings":true}'::jsonb),
  ('branch_admin', 'Branch Admin', 'مدير فرع', 3, '{"academics":true,"students":true,"finance":true,"hr":true,"operations":true,"settings":false}'::jsonb),
  ('academic_director', 'Academic Director', 'مدير أكاديمي', 4, '{"academics":true,"students":true,"finance":false,"hr":false,"operations":false,"settings":false}'::jsonb),
  ('accountant', 'Accountant', 'محاسب مالي', 6, '{"academics":false,"students":true,"finance":true,"hr":true,"operations":true,"settings":false}'::jsonb),
  ('hr_manager', 'HR Manager', 'مدير موارد بشرية', 3, '{"academics":false,"students":false,"finance":false,"hr":true,"operations":false,"settings":false}'::jsonb),
  ('teacher', 'Teacher', 'معلم', 142, '{"academics":true,"students":true,"finance":false,"hr":false,"operations":false,"settings":false}'::jsonb),
  ('parent', 'Parent', 'ولي أمر', 1840, '{"academics":true,"students":false,"finance":true,"hr":false,"operations":false,"settings":false}'::jsonb),
  ('student', 'Student', 'طالب', 2180, '{"academics":true,"students":false,"finance":false,"hr":false,"operations":false,"settings":false}'::jsonb)
ON CONFLICT (role) DO NOTHING;

INSERT INTO accounts (code, name_en, name_ar, type, balance)
VALUES
  ('1010', 'Bank & Treasury', 'النقدية والبنوك', 'asset', 2480000),
  ('1200', 'Accounts Receivable - Tuition', 'الذمم المدينة - الرسوم الدراسية', 'asset', 418500),
  ('2010', 'Deferred Tuition Revenue', 'إيرادات دراسية مؤجلة', 'liability', 640000),
  ('4010', 'Tuition Fee Revenue', 'إيرادات الرسوم الدراسية', 'revenue', 5240000),
  ('5010', 'Salaries & Wages Expense', 'مصروفات الرواتب والأجور', 'expense', 2190000),
  ('5040', 'Campus Operations Expense', 'مصروفات التشغيل والصيانة', 'expense', 312000)
ON CONFLICT (code) DO NOTHING;
