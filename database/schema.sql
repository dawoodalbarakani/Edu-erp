-- Manara Education ERP — PostgreSQL 16 Relational Schema
-- Covers all 24 ERP modules with foreign keys, CHECK invariants, and indexes.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  tax_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'ar' CHECK (default_language IN ('ar', 'en')),
  currency TEXT NOT NULL DEFAULT 'SAR',
  academic_year TEXT NOT NULL DEFAULT '2026-2027',
  current_term_en TEXT NOT NULL DEFAULT 'Term 2',
  current_term_ar TEXT NOT NULL DEFAULT 'الفصل الدراسي الثاني',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  city_en TEXT NOT NULL,
  city_ar TEXT NOT NULL,
  principal_en TEXT NOT NULL,
  principal_ar TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 500 CHECK (capacity > 0),
  currency TEXT NOT NULL DEFAULT 'SAR',
  default_language TEXT NOT NULL DEFAULT 'ar' CHECK (default_language IN ('ar', 'en')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  phone TEXT NOT NULL DEFAULT '',
  stages_en TEXT NOT NULL DEFAULT 'KG – Grade 12',
  stages_ar TEXT NOT NULL DEFAULT 'رياض الأطفال – الصف ١٢',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS role_matrix (
  role TEXT PRIMARY KEY CHECK (role IN ('super_admin', 'branch_admin', 'academic_director', 'accountant', 'hr_manager', 'teacher', 'parent', 'student')),
  label_en TEXT NOT NULL,
  label_ar TEXT NOT NULL,
  users_count INTEGER NOT NULL DEFAULT 0 CHECK (users_count >= 0),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL REFERENCES role_matrix(role),
  branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
  preferred_language TEXT NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  student_no TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  grade_level TEXT NOT NULL,
  section TEXT NOT NULL,
  guardian_name_en TEXT NOT NULL,
  guardian_name_ar TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  guardian_email TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
  dob DATE NOT NULL,
  enrolled_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'graduated', 'transferred')),
  gpa NUMERIC(3,2) NOT NULL DEFAULT 0.00 CHECK (gpa >= 0 AND gpa <= 4),
  attendance_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (attendance_rate >= 0 AND attendance_rate <= 100),
  bus_route TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_students_branch ON students(branch_id);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);

CREATE TABLE IF NOT EXISTS admissions (
  id TEXT PRIMARY KEY,
  applicant_no TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  target_grade TEXT NOT NULL,
  guardian_name_en TEXT NOT NULL,
  guardian_name_ar TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  submitted_date DATE NOT NULL,
  assessment_score NUMERIC(5,2) CHECK (assessment_score IS NULL OR (assessment_score >= 0 AND assessment_score <= 100)),
  stage TEXT NOT NULL DEFAULT 'inquiry' CHECK (stage IN ('inquiry', 'assessment', 'interview', 'approved', 'enrolled', 'rejected')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admissions_branch_stage ON admissions(branch_id, stage);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  stage_en TEXT NOT NULL,
  stage_ar TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  section TEXT NOT NULL,
  homeroom_teacher_en TEXT NOT NULL,
  homeroom_teacher_ar TEXT NOT NULL,
  room TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  enrolled INTEGER NOT NULL DEFAULT 0 CHECK (enrolled >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (branch_id, section)
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  department_en TEXT NOT NULL,
  department_ar TEXT NOT NULL,
  credit_hours NUMERIC(3,1) NOT NULL CHECK (credit_hours > 0),
  grades TEXT NOT NULL,
  weekly_periods INTEGER NOT NULL CHECK (weekly_periods > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS timetable_slots (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  class_label TEXT NOT NULL,
  day TEXT NOT NULL CHECK (day IN ('Sun', 'Mon', 'Tue', 'Wed', 'Thu')),
  period INTEGER NOT NULL CHECK (period >= 1 AND period <= 10),
  time_range TEXT NOT NULL,
  subject_en TEXT NOT NULL,
  subject_ar TEXT NOT NULL,
  teacher_en TEXT NOT NULL,
  teacher_ar TEXT NOT NULL,
  room TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (branch_id, day, period, class_label),
  UNIQUE (branch_id, day, period, room),
  UNIQUE (branch_id, day, period, teacher_en)
);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  class_label TEXT NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, date)
);
CREATE INDEX IF NOT EXISTS idx_attendance_branch_date ON attendance(branch_id, date);

CREATE TABLE IF NOT EXISTS grades (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  term TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_en TEXT NOT NULL,
  subject_ar TEXT NOT NULL,
  credit_hours NUMERIC(3,1) NOT NULL CHECK (credit_hours > 0),
  midterm NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (midterm >= 0 AND midterm <= 30),
  coursework NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (coursework >= 0 AND coursework <= 20),
  final_exam NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (final_exam >= 0 AND final_exam <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_grades_student ON grades(student_id);

CREATE TABLE IF NOT EXISTS exam_schedule (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE,
  subject_en TEXT NOT NULL,
  subject_ar TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  date DATE NOT NULL,
  time TEXT NOT NULL,
  room TEXT NOT NULL,
  invigilator_en TEXT NOT NULL,
  invigilator_ar TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'grading')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  code TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
  balance NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  invoice_no TEXT NOT NULL UNIQUE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  student_name_en TEXT NOT NULL,
  student_name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN ('tuition', 'transport', 'books', 'activity', 'registration')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= amount),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= amount),
  due_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unpaid', 'partial', 'paid', 'overdue')),
  term TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_invoices_branch_status ON invoices(branch_id, status);

-- Append-only double-entry general ledger
CREATE TABLE IF NOT EXISTS journal_entries (
  id TEXT PRIMARY KEY,
  entry_no TEXT NOT NULL UNIQUE,
  branch_id TEXT NOT NULL,
  reference TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  debit_account TEXT NOT NULL,
  credit_account TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  entry_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (debit_account <> credit_account)
);
CREATE INDEX IF NOT EXISTS idx_journal_date ON journal_entries(entry_date DESC);

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  employee_no TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  department_en TEXT NOT NULL,
  department_ar TEXT NOT NULL,
  role_title_en TEXT NOT NULL,
  role_title_ar TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  hire_date DATE NOT NULL,
  base_salary NUMERIC(12,2) NOT NULL CHECK (base_salary >= 0),
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  absence_days INTEGER NOT NULL DEFAULT 0 CHECK (absence_days >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_leave', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaves (
  id TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  staff_name_en TEXT NOT NULL,
  staff_name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('annual', 'sick', 'emergency', 'academic')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days INTEGER NOT NULL CHECK (days > 0),
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS library_books (
  id TEXT PRIMARY KEY,
  isbn TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  author_en TEXT NOT NULL,
  author_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  copies_total INTEGER NOT NULL CHECK (copies_total >= 0),
  copies_available INTEGER NOT NULL CHECK (copies_available >= 0 AND copies_available <= copies_total),
  shelf TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transport_routes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  driver_en TEXT NOT NULL,
  driver_ar TEXT NOT NULL,
  plate_no TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  assigned INTEGER NOT NULL DEFAULT 0 CHECK (assigned >= 0 AND assigned <= capacity),
  morning_departure TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reorder_level INTEGER NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  unit TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id TEXT PRIMARY KEY,
  po_no TEXT NOT NULL UNIQUE,
  vendor_en TEXT NOT NULL,
  vendor_ar TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  category TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  requested_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved', 'received')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id TEXT PRIMARY KEY,
  ticket_no TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  location TEXT NOT NULL,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  reported_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('all', 'staff', 'parents', 'students')),
  branch_id TEXT NOT NULL,
  author_en TEXT NOT NULL,
  author_ar TEXT NOT NULL,
  published_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('policy', 'contract', 'transcript', 'report', 'curriculum')),
  branch_id TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'XLSX', 'DOCX')),
  size_kb INTEGER NOT NULL CHECK (size_kb >= 0),
  updated_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only audit log
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  summary_ar TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ts ON audit_logs(timestamp DESC);
