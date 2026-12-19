import type {
  AccountItem,
  Admission,
  Announcement,
  AttendanceRecord,
  AuditEntry,
  Branch,
  ClassSection,
  DocumentItem,
  ExamScheduleItem,
  GradeRecord,
  InventoryItem,
  Invoice,
  JournalEntry,
  LeaveRequest,
  LibraryBook,
  MaintenanceTicket,
  OrganizationProfile,
  PurchaseOrder,
  RolePermissionMatrixItem,
  StaffMember,
  Student,
  SubjectItem,
  ThemeSettings,
  TimetableSlot,
  TransportRoute,
} from './types';

export const INITIAL_THEME_SETTINGS: ThemeSettings = {
  mode: 'light',
  preset: 'deep-sapphire',
  radius: 'balanced',
  density: 'comfortable',
  sidebarCollapsed: false,
  orgNameEn: 'Manara Education Group',
  orgNameAr: 'مجموعة منارة التعليمية',
  logoUrl: '/images/manara-emblem.jpg',
};

export const INITIAL_ORGANIZATION: OrganizationProfile = {
  id: 'org-manara',
  nameEn: 'Manara Education Group',
  nameAr: 'مجموعة منارة التعليمية',
  code: 'MANARA-EDU',
  taxNumber: '310482917400003',
  email: 'office@manara.edu.sa',
  phone: '+966 11 490 2200',
  website: 'https://manara.edu.sa',
  defaultLanguage: 'ar',
  currency: 'SAR',
  academicYear: '2026-2027',
  currentTermEn: 'Term 2 — Spring',
  currentTermAr: 'الفصل الدراسي الثاني',
};

export const INITIAL_BRANCHES: Branch[] = [
  { id: 'br-riyadh', code: 'RUH-HQ', nameEn: 'Riyadh Main Campus', nameAr: 'مقر الرياض الرئيسي', cityEn: 'Riyadh', cityAr: 'الرياض', principalEn: 'Dr. Tariq Al-Mansoor', principalAr: 'د. طارق المنصور', capacity: 1200, currency: 'SAR', defaultLanguage: 'ar', status: 'active', phone: '+966 11 490 2210', stagesEn: 'KG – Grade 12 (National & IB)', stagesAr: 'رياض الأطفال – الصف ١٢ (وطني ودولي)' },
  { id: 'br-jeddah', code: 'JED-INT', nameEn: 'Jeddah International Branch', nameAr: 'فرع جدة الدولي', cityEn: 'Jeddah', cityAr: 'جدة', principalEn: 'Nadia Al-Harbi', principalAr: 'أ. نادية الحربي', capacity: 900, currency: 'SAR', defaultLanguage: 'en', status: 'active', phone: '+966 12 618 4400', stagesEn: 'Grade 1 – Grade 12 (American & Arabic)', stagesAr: 'الصف ١ – الصف ١٢ (أمريكي وعربي)' },
  { id: 'br-dammam', code: 'DMM-STEM', nameEn: 'Dammam STEM Academy', nameAr: 'أكاديمية الدمام للعلوم والتقنية', cityEn: 'Dammam', cityAr: 'الدمام', principalEn: 'Eng. Khalid Al-Zahrani', principalAr: 'م. خالد الزهراني', capacity: 650, currency: 'SAR', defaultLanguage: 'ar', status: 'active', phone: '+966 13 842 1900', stagesEn: 'Grade 6 – Grade 12 (STEM Track)', stagesAr: 'الصف ٦ – الصف ١٢ (مسار العلوم والتقنية)' },
];

export const INITIAL_STUDENTS: Student[] = [
  { id: 'stu-001', studentNo: 'MNR-26-1001', nameEn: 'Layla Al-Rashid', nameAr: 'ليلى الراشد', branchId: 'br-riyadh', gradeLevel: 'Grade 10', section: '10-A', guardianNameEn: 'Faisal Al-Rashid', guardianNameAr: 'فيصل الراشد', guardianPhone: '+966 50 412 8831', guardianEmail: 'f.alrashid@example.sa', gender: 'female', dob: '2011-04-12', enrolledDate: '2024-08-25', status: 'active', gpa: 3.92, attendanceRate: 97.5, busRoute: 'R-04' },
  { id: 'stu-002', studentNo: 'MNR-26-1002', nameEn: 'Omar Al-Qahtani', nameAr: 'عمر القحطاني', branchId: 'br-riyadh', gradeLevel: 'Grade 10', section: '10-A', guardianNameEn: 'Saad Al-Qahtani', guardianNameAr: 'سعد القحطاني', guardianPhone: '+966 55 901 3342', guardianEmail: 's.qahtani@example.sa', gender: 'male', dob: '2011-08-19', enrolledDate: '2023-08-20', status: 'active', gpa: 3.45, attendanceRate: 93.0, busRoute: 'R-02' },
  { id: 'stu-003', studentNo: 'MNR-26-1003', nameEn: 'Hana Al-Otaibi', nameAr: 'هنا العتيبي', branchId: 'br-riyadh', gradeLevel: 'Grade 11', section: '11-B', guardianNameEn: 'Majed Al-Otaibi', guardianNameAr: 'ماجد العتيبي', guardianPhone: '+966 54 772 6120', guardianEmail: 'm.otaibi@example.sa', gender: 'female', dob: '2010-02-27', enrolledDate: '2022-09-01', status: 'active', gpa: 3.84, attendanceRate: 96.2 },
  { id: 'stu-004', studentNo: 'MNR-26-1004', nameEn: 'Yousef Al-Ghamdi', nameAr: 'يوسف الغامدي', branchId: 'br-jeddah', gradeLevel: 'Grade 9', section: '9-A', guardianNameEn: 'Abdullah Al-Ghamdi', guardianNameAr: 'عبدالله الغامدي', guardianPhone: '+966 56 330 4418', guardianEmail: 'a.ghamdi@example.sa', gender: 'male', dob: '2012-11-05', enrolledDate: '2025-08-24', status: 'active', gpa: 3.18, attendanceRate: 89.4, busRoute: 'J-01' },
  { id: 'stu-005', studentNo: 'MNR-26-1005', nameEn: 'Reem Al-Sulaiman', nameAr: 'ريم السليمان', branchId: 'br-jeddah', gradeLevel: 'Grade 12', section: '12-A', guardianNameEn: 'Sulaiman Al-Sulaiman', guardianNameAr: 'سليمان السليمان', guardianPhone: '+966 50 611 7290', guardianEmail: 's.sulaiman@example.sa', gender: 'female', dob: '2009-06-14', enrolledDate: '2021-08-29', status: 'active', gpa: 3.96, attendanceRate: 98.8 },
  { id: 'stu-006', studentNo: 'MNR-26-1006', nameEn: 'Ziad Al-Shehri', nameAr: 'زياد الشهري', branchId: 'br-jeddah', gradeLevel: 'Grade 8', section: '8-C', guardianNameEn: 'Hassan Al-Shehri', guardianNameAr: 'حسن الشهري', guardianPhone: '+966 53 228 9914', guardianEmail: 'h.shehri@example.sa', gender: 'male', dob: '2013-01-30', enrolledDate: '2024-09-02', status: 'active', gpa: 3.61, attendanceRate: 94.6, busRoute: 'J-03' },
  { id: 'stu-007', studentNo: 'MNR-26-1007', nameEn: 'Salma Al-Dossary', nameAr: 'سلمى الدوسري', branchId: 'br-dammam', gradeLevel: 'Grade 11', section: '11-STEM', guardianNameEn: 'Hamad Al-Dossary', guardianNameAr: 'حمد الدوسري', guardianPhone: '+966 59 102 4532', guardianEmail: 'h.dossary@example.sa', gender: 'female', dob: '2010-09-08', enrolledDate: '2024-08-25', status: 'active', gpa: 3.89, attendanceRate: 99.1, busRoute: 'D-01' },
  { id: 'stu-008', studentNo: 'MNR-26-1008', nameEn: 'Karim Al-Subaie', nameAr: 'كريم السبيعي', branchId: 'br-dammam', gradeLevel: 'Grade 10', section: '10-STEM', guardianNameEn: 'Nasser Al-Subaie', guardianNameAr: 'ناصر السبيعي', guardianPhone: '+966 55 480 2271', guardianEmail: 'n.subaie@example.sa', gender: 'male', dob: '2011-03-17', enrolledDate: '2025-08-24', status: 'active', gpa: 3.52, attendanceRate: 95.3 },
  { id: 'stu-009', studentNo: 'MNR-26-1009', nameEn: 'Dana Al-Mutairi', nameAr: 'دانة المطيري', branchId: 'br-riyadh', gradeLevel: 'Grade 12', section: '12-A', guardianNameEn: 'Bader Al-Mutairi', guardianNameAr: 'بدر المطيري', guardianPhone: '+966 50 934 1150', guardianEmail: 'b.mutairi@example.sa', gender: 'female', dob: '2009-12-03', enrolledDate: '2020-08-30', status: 'graduated', gpa: 3.79, attendanceRate: 96.9 },
];

export const INITIAL_ADMISSIONS: Admission[] = [
  { id: 'adm-001', applicantNo: 'ADM-27-041', nameEn: 'Rakan Al-Shamrani', nameAr: 'راكان الشمراني', branchId: 'br-riyadh', targetGrade: 'Grade 10', guardianNameEn: 'Ibrahim Al-Shamrani', guardianNameAr: 'إبراهيم الشمراني', guardianPhone: '+966 50 882 3190', submittedDate: '2026-12-10', assessmentScore: 91, stage: 'approved', notes: 'Strong math and Arabic placement results.' },
  { id: 'adm-002', applicantNo: 'ADM-27-042', nameEn: 'Joud Al-Amri', nameAr: 'جود العمري', branchId: 'br-jeddah', targetGrade: 'Grade 7', guardianNameEn: 'Sami Al-Amri', guardianNameAr: 'سامي العمري', guardianPhone: '+966 54 612 9044', submittedDate: '2026-12-12', assessmentScore: 84, stage: 'interview', notes: 'Family interview scheduled for Thursday.' },
  { id: 'adm-003', applicantNo: 'ADM-27-043', nameEn: 'Tala Al-Juhani', nameAr: 'تالا الجهني', branchId: 'br-dammam', targetGrade: 'Grade 9', guardianNameEn: 'Waleed Al-Juhani', guardianNameAr: 'وليد الجهني', guardianPhone: '+966 56 123 7781', submittedDate: '2026-12-15', assessmentScore: null, stage: 'assessment', notes: 'STEM entrance assessment link issued.' },
  { id: 'adm-004', applicantNo: 'ADM-27-044', nameEn: 'Nawaf Al-Anazi', nameAr: 'نواف العنزي', branchId: 'br-riyadh', targetGrade: 'Grade 5', guardianNameEn: 'Talal Al-Anazi', guardianNameAr: 'طلال العنزي', guardianPhone: '+966 55 771 2088', submittedDate: '2026-12-17', assessmentScore: null, stage: 'inquiry', notes: 'Requested campus tour and fee structure.' },
];

export const INITIAL_CLASSES: ClassSection[] = [
  { id: 'cls-1', branchId: 'br-riyadh', stageEn: 'High School', stageAr: 'المرحلة الثانوية', gradeLevel: 'Grade 10', section: '10-A', homeroomTeacherEn: 'Dr. Huda Al-Farsi', homeroomTeacherAr: 'د. هدى الفارسي', room: 'B-204', capacity: 28, enrolled: 26 },
  { id: 'cls-2', branchId: 'br-riyadh', stageEn: 'High School', stageAr: 'المرحلة الثانوية', gradeLevel: 'Grade 11', section: '11-B', homeroomTeacherEn: 'Ahmad Al-Bishi', homeroomTeacherAr: 'أ. أحمد البيشي', room: 'B-301', capacity: 26, enrolled: 24 },
  { id: 'cls-3', branchId: 'br-jeddah', stageEn: 'Middle School', stageAr: 'المرحلة المتوسطة', gradeLevel: 'Grade 9', section: '9-A', homeroomTeacherEn: 'Sarah Al-Khatib', homeroomTeacherAr: 'أ. سارة الخطيب', room: 'J-112', capacity: 25, enrolled: 22 },
  { id: 'cls-4', branchId: 'br-dammam', stageEn: 'STEM High School', stageAr: 'الثانوية التقنية', gradeLevel: 'Grade 11', section: '11-STEM', homeroomTeacherEn: 'Dr. Rami Al-Sayed', homeroomTeacherAr: 'د. رامي السيد', room: 'LAB-02', capacity: 24, enrolled: 23 },
];

export const INITIAL_SUBJECTS: SubjectItem[] = [
  { id: 'sub-1', code: 'MATH-301', nameEn: 'Advanced Mathematics', nameAr: 'الرياضيات المتقدمة', departmentEn: 'Mathematics', departmentAr: 'الرياضيات', creditHours: 4, grades: '10–12', weeklyPeriods: 6 },
  { id: 'sub-2', code: 'ARAB-201', nameEn: 'Arabic Language & Rhetoric', nameAr: 'اللغة العربية والبلاغة', departmentEn: 'Languages', departmentAr: 'اللغات', creditHours: 4, grades: '10–12', weeklyPeriods: 5 },
  { id: 'sub-3', code: 'PHYS-302', nameEn: 'Applied Physics', nameAr: 'الفيزياء التطبيقية', departmentEn: 'Sciences', departmentAr: 'العلوم', creditHours: 3, grades: '10–12', weeklyPeriods: 4 },
  { id: 'sub-4', code: 'CS-204', nameEn: 'Computer Science & Robotics', nameAr: 'علوم الحاسب والروبوت', departmentEn: 'Technology', departmentAr: 'التقنية', creditHours: 3, grades: '9–12', weeklyPeriods: 4 },
  { id: 'sub-5', code: 'ENGL-210', nameEn: 'English Literature', nameAr: 'الأدب الإنجليزي', departmentEn: 'Languages', departmentAr: 'اللغات', creditHours: 3, grades: '10–12', weeklyPeriods: 5 },
];

export const INITIAL_TIMETABLE: TimetableSlot[] = [
  { id: 'tt-1', branchId: 'br-riyadh', classLabel: '10-A', day: 'Sun', period: 1, timeRange: '07:45 – 08:30', subjectEn: 'Mathematics', subjectAr: 'الرياضيات', teacherEn: 'Dr. Huda Al-Farsi', teacherAr: 'د. هدى الفارسي', room: 'B-204' },
  { id: 'tt-2', branchId: 'br-riyadh', classLabel: '10-A', day: 'Sun', period: 2, timeRange: '08:35 – 09:20', subjectEn: 'Arabic Rhetoric', subjectAr: 'البلاغة العربية', teacherEn: 'Ahmad Al-Bishi', teacherAr: 'أ. أحمد البيشي', room: 'B-204' },
  { id: 'tt-3', branchId: 'br-riyadh', classLabel: '10-A', day: 'Mon', period: 1, timeRange: '07:45 – 08:30', subjectEn: 'Physics Lab', subjectAr: 'معمل الفيزياء', teacherEn: 'Dr. Rami Al-Sayed', teacherAr: 'د. رامي السيد', room: 'LAB-1' },
  { id: 'tt-4', branchId: 'br-riyadh', classLabel: '10-A', day: 'Tue', period: 2, timeRange: '08:35 – 09:20', subjectEn: 'English Lit', subjectAr: 'الأدب الإنجليزي', teacherEn: 'Sarah Al-Khatib', teacherAr: 'أ. سارة الخطيب', room: 'B-204' },
  { id: 'tt-5', branchId: 'br-riyadh', classLabel: '10-A', day: 'Wed', period: 3, timeRange: '09:40 – 10:25', subjectEn: 'Computer Science', subjectAr: 'علوم الحاسب', teacherEn: 'Omar Al-Nasser', teacherAr: 'أ. عمر الناصر', room: 'IT-03' },
  { id: 'tt-6', branchId: 'br-riyadh', classLabel: '10-A', day: 'Thu', period: 1, timeRange: '07:45 – 08:30', subjectEn: 'Mathematics', subjectAr: 'الرياضيات', teacherEn: 'Dr. Huda Al-Farsi', teacherAr: 'د. هدى الفارسي', room: 'B-204' },
  { id: 'tt-7', branchId: 'br-riyadh', classLabel: '10-A', day: 'Mon', period: 3, timeRange: '09:40 – 10:25', subjectEn: 'Arabic Rhetoric', subjectAr: 'البلاغة العربية', teacherEn: 'Ahmad Al-Bishi', teacherAr: 'أ. أحمد البيشي', room: 'B-204' },
  { id: 'tt-8', branchId: 'br-riyadh', classLabel: '10-A', day: 'Wed', period: 1, timeRange: '07:45 – 08:30', subjectEn: 'English Lit', subjectAr: 'الأدب الإنجليزي', teacherEn: 'Sarah Al-Khatib', teacherAr: 'أ. سارة الخطيب', room: 'B-204' },
  { id: 'tt-9', branchId: 'br-riyadh', classLabel: '10-A', day: 'Thu', period: 2, timeRange: '08:35 – 09:20', subjectEn: 'Computer Science', subjectAr: 'علوم الحاسب', teacherEn: 'Omar Al-Nasser', teacherAr: 'أ. عمر الناصر', room: 'IT-03' },
];

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  { id: 'att-1', studentId: 'stu-001', branchId: 'br-riyadh', classLabel: '10-A', date: '2026-12-18', status: 'present' },
  { id: 'att-2', studentId: 'stu-002', branchId: 'br-riyadh', classLabel: '10-A', date: '2026-12-18', status: 'late', note: 'Traffic delay' },
  { id: 'att-3', studentId: 'stu-003', branchId: 'br-riyadh', classLabel: '11-B', date: '2026-12-18', status: 'present' },
  { id: 'att-4', studentId: 'stu-004', branchId: 'br-jeddah', classLabel: '9-A', date: '2026-12-18', status: 'absent', note: 'Medical note pending' },
  { id: 'att-5', studentId: 'stu-005', branchId: 'br-jeddah', classLabel: '12-A', date: '2026-12-18', status: 'present' },
  { id: 'att-6', studentId: 'stu-006', branchId: 'br-jeddah', classLabel: '8-C', date: '2026-12-18', status: 'present' },
  { id: 'att-7', studentId: 'stu-007', branchId: 'br-dammam', classLabel: '11-STEM', date: '2026-12-18', status: 'present' },
  { id: 'att-8', studentId: 'stu-008', branchId: 'br-dammam', classLabel: '10-STEM', date: '2026-12-18', status: 'excused' },
];

export const INITIAL_GRADES: GradeRecord[] = [
  { id: 'gr-1', studentId: 'stu-001', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'MATH-301', subjectEn: 'Advanced Mathematics', subjectAr: 'الرياضيات المتقدمة', creditHours: 4, midterm: 29, coursework: 19, finalExam: 48 },
  { id: 'gr-2', studentId: 'stu-001', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'ARAB-201', subjectEn: 'Arabic Rhetoric', subjectAr: 'البلاغة العربية', creditHours: 4, midterm: 28, coursework: 20, finalExam: 46 },
  { id: 'gr-3', studentId: 'stu-001', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'PHYS-302', subjectEn: 'Applied Physics', subjectAr: 'الفيزياء التطبيقية', creditHours: 3, midterm: 27, coursework: 18, finalExam: 45 },
  { id: 'gr-4', studentId: 'stu-001', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'CS-204', subjectEn: 'Computer Science', subjectAr: 'علوم الحاسب', creditHours: 3, midterm: 30, coursework: 20, finalExam: 47 },
  { id: 'gr-5', studentId: 'stu-002', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'MATH-301', subjectEn: 'Advanced Mathematics', subjectAr: 'الرياضيات المتقدمة', creditHours: 4, midterm: 24, coursework: 16, finalExam: 41 },
  { id: 'gr-6', studentId: 'stu-002', branchId: 'br-riyadh', term: 'Term 2', subjectCode: 'ARAB-201', subjectEn: 'Arabic Rhetoric', subjectAr: 'البلاغة العربية', creditHours: 4, midterm: 26, coursework: 17, finalExam: 43 },
  { id: 'gr-7', studentId: 'stu-005', branchId: 'br-jeddah', term: 'Term 2', subjectCode: 'MATH-301', subjectEn: 'Advanced Mathematics', subjectAr: 'الرياضيات المتقدمة', creditHours: 4, midterm: 29, coursework: 20, finalExam: 49 },
  { id: 'gr-8', studentId: 'stu-007', branchId: 'br-dammam', term: 'Term 2', subjectCode: 'PHYS-302', subjectEn: 'Applied Physics', subjectAr: 'الفيزياء التطبيقية', creditHours: 3, midterm: 28, coursework: 19, finalExam: 47 },
];

export const INITIAL_EXAM_SCHEDULE: ExamScheduleItem[] = [
  { id: 'ex-1', branchId: 'br-riyadh', code: 'EX-MATH-T2', subjectEn: 'Advanced Mathematics', subjectAr: 'الرياضيات المتقدمة', gradeLevel: 'Grade 10', date: '2027-01-12', time: '08:00 – 10:00', room: 'Main Hall A', invigilatorEn: 'Dr. Huda Al-Farsi', invigilatorAr: 'د. هدى الفارسي', status: 'scheduled' },
  { id: 'ex-2', branchId: 'br-riyadh', code: 'EX-ARAB-T2', subjectEn: 'Arabic Rhetoric', subjectAr: 'البلاغة العربية', gradeLevel: 'Grade 10', date: '2027-01-14', time: '08:00 – 09:30', room: 'Main Hall B', invigilatorEn: 'Ahmad Al-Bishi', invigilatorAr: 'أ. أحمد البيشي', status: 'scheduled' },
  { id: 'ex-3', branchId: 'br-jeddah', code: 'EX-PHYS-T2', subjectEn: 'Applied Physics', subjectAr: 'الفيزياء التطبيقية', gradeLevel: 'Grade 12', date: '2027-01-10', time: '09:00 – 11:00', room: 'Hall J-1', invigilatorEn: 'Sarah Al-Khatib', invigilatorAr: 'أ. سارة الخطيب', status: 'grading' },
  { id: 'ex-4', branchId: 'br-dammam', code: 'EX-CS-T2', subjectEn: 'Robotics Practical', subjectAr: 'الاختبار العملي للروبوت', gradeLevel: 'Grade 11', date: '2026-12-16', time: '10:00 – 12:00', room: 'LAB-02', invigilatorEn: 'Dr. Rami Al-Sayed', invigilatorAr: 'د. رامي السيد', status: 'completed' },
];

export const INITIAL_INVOICES: Invoice[] = [
  { id: 'inv-001', invoiceNo: 'INV-2026-881', studentId: 'stu-001', studentNameEn: 'Layla Al-Rashid', studentNameAr: 'ليلى الراشد', branchId: 'br-riyadh', category: 'tuition', amount: 28000, discount: 2000, paidAmount: 26000, dueDate: '2026-11-30', status: 'paid', term: 'Term 2' },
  { id: 'inv-002', invoiceNo: 'INV-2026-882', studentId: 'stu-002', studentNameEn: 'Omar Al-Qahtani', studentNameAr: 'عمر القحطاني', branchId: 'br-riyadh', category: 'tuition', amount: 28000, discount: 0, paidAmount: 14000, dueDate: '2026-12-28', status: 'partial', term: 'Term 2' },
  { id: 'inv-003', invoiceNo: 'INV-2026-883', studentId: 'stu-003', studentNameEn: 'Hana Al-Otaibi', studentNameAr: 'هنا العتيبي', branchId: 'br-riyadh', category: 'transport', amount: 4500, discount: 0, paidAmount: 4500, dueDate: '2026-12-01', status: 'paid', term: 'Term 2' },
  { id: 'inv-004', invoiceNo: 'INV-2026-884', studentId: 'stu-004', studentNameEn: 'Yousef Al-Ghamdi', studentNameAr: 'يوسف الغامدي', branchId: 'br-jeddah', category: 'tuition', amount: 31000, discount: 1500, paidAmount: 0, dueDate: '2026-12-05', status: 'overdue', term: 'Term 2' },
  { id: 'inv-005', invoiceNo: 'INV-2026-885', studentId: 'stu-005', studentNameEn: 'Reem Al-Sulaiman', studentNameAr: 'ريم السليمان', branchId: 'br-jeddah', category: 'tuition', amount: 34000, discount: 3400, paidAmount: 30600, dueDate: '2026-12-01', status: 'paid', term: 'Term 2' },
  { id: 'inv-006', invoiceNo: 'INV-2026-886', studentId: 'stu-007', studentNameEn: 'Salma Al-Dossary', studentNameAr: 'سلمى الدوسري', branchId: 'br-dammam', category: 'tuition', amount: 29500, discount: 0, paidAmount: 18000, dueDate: '2026-12-30', status: 'partial', term: 'Term 2' },
  { id: 'inv-007', invoiceNo: 'INV-2026-887', studentId: 'stu-008', studentNameEn: 'Karim Al-Subaie', studentNameAr: 'كريم السبيعي', branchId: 'br-dammam', category: 'books', amount: 2800, discount: 0, paidAmount: 0, dueDate: '2027-01-10', status: 'unpaid', term: 'Term 2' },
];

export const INITIAL_ACCOUNTS: AccountItem[] = [
  { code: '1010', nameEn: 'Cash & Bank Balances', nameAr: 'النقدية والأرصدة البنكية', type: 'asset', balance: 4820000 },
  { code: '1210', nameEn: 'Student Tuition Receivables', nameAr: 'ذمم الرسوم الدراسية', type: 'asset', balance: 642500 },
  { code: '2110', nameEn: 'Deferred Tuition Revenue', nameAr: 'إيرادات رسوم مؤجلة', type: 'liability', balance: 1180000 },
  { code: '4010', nameEn: 'Tuition Fee Revenue', nameAr: 'إيرادات الرسوم الدراسية', type: 'revenue', balance: 6950000 },
  { code: '4020', nameEn: 'Transportation Revenue', nameAr: 'إيرادات النقل المدرسي', type: 'revenue', balance: 485000 },
  { code: '5010', nameEn: 'Faculty & Staff Salaries', nameAr: 'رواتب الكادر التعليمي والإداري', type: 'expense', balance: 3920000 },
  { code: '5040', nameEn: 'Facilities & Utilities', nameAr: 'المرافق والتشغيل والصيانة', type: 'expense', balance: 640000 },
];

export const INITIAL_JOURNAL: JournalEntry[] = [
  { id: 'je-1', entryNo: 'JE-26-401', branchId: 'br-riyadh', reference: 'INV-2026-881', descriptionEn: 'Tuition settlement — Layla Al-Rashid', descriptionAr: 'سداد رسوم دراسية — ليلى الراشد', debitAccount: '1010 Bank', creditAccount: '1210 Tuition AR', amount: 26000, entryDate: '2026-11-28' },
  { id: 'je-2', entryNo: 'JE-26-402', branchId: 'br-riyadh', reference: 'INV-2026-882', descriptionEn: 'Partial payment — Omar Al-Qahtani', descriptionAr: 'دفعة جزئية — عمر القحطاني', debitAccount: '1010 Bank', creditAccount: '1210 Tuition AR', amount: 14000, entryDate: '2026-12-08' },
  { id: 'je-3', entryNo: 'JE-26-403', branchId: 'br-jeddah', reference: 'INV-2026-885', descriptionEn: 'Tuition settlement — Reem Al-Sulaiman', descriptionAr: 'سداد رسوم دراسية — ريم السليمان', debitAccount: '1010 Bank', creditAccount: '4010 Tuition Rev', amount: 30600, entryDate: '2026-12-02' },
  { id: 'je-4', entryNo: 'JE-26-404', branchId: 'br-dammam', reference: 'INV-2026-886', descriptionEn: 'Partial payment — Salma Al-Dossary', descriptionAr: 'دفعة جزئية — سلمى الدوسري', debitAccount: '1010 Bank', creditAccount: '1210 Tuition AR', amount: 18000, entryDate: '2026-12-14' },
];

export const INITIAL_STAFF: StaffMember[] = [
  { id: 'stf-1', employeeNo: 'EMP-101', nameEn: 'Dr. Huda Al-Farsi', nameAr: 'د. هدى الفارسي', branchId: 'br-riyadh', departmentEn: 'Mathematics', departmentAr: 'الرياضيات', roleTitleEn: 'Head of Department', roleTitleAr: 'رئيسة قسم', email: 'h.alfarsi@manara.edu.sa', phone: '+966 50 112 3340', hireDate: '2019-08-15', baseSalary: 16500, allowances: 3500, deductions: 850, absenceDays: 0, status: 'active' },
  { id: 'stf-2', employeeNo: 'EMP-102', nameEn: 'Ahmad Al-Bishi', nameAr: 'أ. أحمد البيشي', branchId: 'br-riyadh', departmentEn: 'Arabic Language', departmentAr: 'اللغة العربية', roleTitleEn: 'Senior Teacher', roleTitleAr: 'معلم أول', email: 'a.albishi@manara.edu.sa', phone: '+966 55 443 9981', hireDate: '2020-09-01', baseSalary: 12800, allowances: 2400, deductions: 600, absenceDays: 1, status: 'active' },
  { id: 'stf-3', employeeNo: 'EMP-103', nameEn: 'Sarah Al-Khatib', nameAr: 'أ. سارة الخطيب', branchId: 'br-jeddah', departmentEn: 'English', departmentAr: 'اللغة الإنجليزية', roleTitleEn: 'Lead Educator', roleTitleAr: 'معلمة متقدمة', email: 's.alkhatib@manara.edu.sa', phone: '+966 54 902 7710', hireDate: '2021-08-20', baseSalary: 13200, allowances: 2800, deductions: 640, absenceDays: 0, status: 'active' },
  { id: 'stf-4', employeeNo: 'EMP-104', nameEn: 'Dr. Rami Al-Sayed', nameAr: 'د. رامي السيد', branchId: 'br-dammam', departmentEn: 'STEM & Physics', departmentAr: 'العلوم والتقنية', roleTitleEn: 'Lab Director', roleTitleAr: 'مدير المختبرات', email: 'r.alsayed@manara.edu.sa', phone: '+966 56 883 1204', hireDate: '2018-09-02', baseSalary: 17200, allowances: 3800, deductions: 900, absenceDays: 0, status: 'active' },
  { id: 'stf-5', employeeNo: 'EMP-105', nameEn: 'Mohammed Al-Zamil', nameAr: 'أ. محمد الزامل', branchId: 'br-riyadh', departmentEn: 'Finance', departmentAr: 'الإدارة المالية', roleTitleEn: 'Senior Accountant', roleTitleAr: 'محاسب أول', email: 'm.alzamil@manara.edu.sa', phone: '+966 50 778 5119', hireDate: '2022-01-10', baseSalary: 14000, allowances: 2900, deductions: 700, absenceDays: 0, status: 'on_leave' },
];

export const INITIAL_LEAVES: LeaveRequest[] = [
  { id: 'lv-1', staffId: 'stf-2', staffNameEn: 'Ahmad Al-Bishi', staffNameAr: 'أ. أحمد البيشي', branchId: 'br-riyadh', type: 'annual', startDate: '2026-12-22', endDate: '2026-12-26', days: 5, reason: 'Family travel during winter break', status: 'pending' },
  { id: 'lv-2', staffId: 'stf-4', staffNameEn: 'Dr. Rami Al-Sayed', staffNameAr: 'د. رامي السيد', branchId: 'br-dammam', type: 'academic', startDate: '2027-01-04', endDate: '2027-01-06', days: 3, reason: 'National Robotics Symposium keynote', status: 'pending' },
  { id: 'lv-3', staffId: 'stf-5', staffNameEn: 'Mohammed Al-Zamil', staffNameAr: 'أ. محمد الزامل', branchId: 'br-riyadh', type: 'sick', startDate: '2026-12-17', endDate: '2026-12-19', days: 3, reason: 'Medical certificate submitted', status: 'approved' },
];

export const INITIAL_LIBRARY: LibraryBook[] = [
  { id: 'bk-1', isbn: '978-9960-12-401-2', titleEn: 'Foundations of Linear Algebra', titleAr: 'أساسيات الجبر الخطي', authorEn: 'Dr. Samir Khoury', authorAr: 'د. سمير خوري', category: 'Mathematics', branchId: 'br-riyadh', copiesTotal: 14, copiesAvailable: 9, shelf: 'A-12' },
  { id: 'bk-2', isbn: '978-9960-44-119-8', titleEn: 'Classical Arabic Rhetoric', titleAr: 'البلاغة العربية الأصيلة', authorEn: 'Prof. Ali Al-Jarim', authorAr: 'أ. علي الجارم', category: 'Literature', branchId: 'br-riyadh', copiesTotal: 20, copiesAvailable: 16, shelf: 'C-04' },
  { id: 'bk-3', isbn: '978-0-13-468599-1', titleEn: 'Robotics Engineering Principles', titleAr: 'مبادئ هندسة الروبوت', authorEn: 'John Craig', authorAr: 'جون كريج', category: 'STEM', branchId: 'br-dammam', copiesTotal: 10, copiesAvailable: 3, shelf: 'T-02' },
];

export const INITIAL_TRANSPORT: TransportRoute[] = [
  { id: 'tr-1', code: 'R-04', nameEn: 'North Riyadh — Al-Olaya Loop', nameAr: 'شمال الرياض — مسار العليا', branchId: 'br-riyadh', driverEn: 'Saeed Al-Qahtani', driverAr: 'سعيد القحطاني', plateNo: 'KSA 4821', capacity: 32, assigned: 29, morningDeparture: '06:35', status: 'active' },
  { id: 'tr-2', code: 'J-01', nameEn: 'Jeddah Corniche Express', nameAr: 'جدة — مسار الكورنيش', branchId: 'br-jeddah', driverEn: 'Marwan Al-Harbi', driverAr: 'مروان الحربي', plateNo: 'JED 1930', capacity: 28, assigned: 24, morningDeparture: '06:40', status: 'active' },
  { id: 'tr-3', code: 'D-01', nameEn: 'Khobar — Dammam STEM Line', nameAr: 'الخبر — خط أكاديمية الدمام', branchId: 'br-dammam', driverEn: 'Adel Al-Dossary', driverAr: 'عادل الدوسري', plateNo: 'DMM 7742', capacity: 30, assigned: 21, morningDeparture: '06:25', status: 'maintenance' },
];

export const INITIAL_INVENTORY: InventoryItem[] = [
  { id: 'invt-1', sku: 'LAB-OPT-01', nameEn: 'Digital Microscopes (X400)', nameAr: 'مجاهر رقمية متقدمة', category: 'Science Lab', branchId: 'br-dammam', quantity: 6, reorderLevel: 8, unitCost: 1450, unit: 'Unit' },
  { id: 'invt-2', sku: 'IT-TAB-12', nameEn: 'Classroom Tablets (11")', nameAr: 'أجهزة لوحية للفصول', category: 'IT Assets', branchId: 'br-riyadh', quantity: 48, reorderLevel: 15, unitCost: 1890, unit: 'Unit' },
  { id: 'invt-3', sku: 'SUP-PPR-A4', nameEn: 'Printing Paper Cartons (A4)', nameAr: 'كراتين ورق طباعة A4', category: 'Supplies', branchId: 'br-jeddah', quantity: 9, reorderLevel: 12, unitCost: 110, unit: 'Carton' },
];

export const INITIAL_POS: PurchaseOrder[] = [
  { id: 'po-1', poNo: 'PO-26-118', vendorEn: 'Saudi Educational Tech Co.', vendorAr: 'الشركة السعودية للتقنية التعليمية', branchId: 'br-dammam', category: 'STEM Equipment', amount: 42500, requestedDate: '2026-12-11', status: 'pending' },
  { id: 'po-2', poNo: 'PO-26-119', vendorEn: 'Al-Rowad Office Supplies', vendorAr: 'الرواد للتجهيزات المكتبية', branchId: 'br-riyadh', category: 'Supplies', amount: 8900, requestedDate: '2026-12-14', status: 'approved' },
  { id: 'po-3', poNo: 'PO-26-120', vendorEn: 'Gulf Fleet Maintenance', vendorAr: 'الخليج لصيانة الأساطيل', branchId: 'br-dammam', category: 'Transport', amount: 6400, requestedDate: '2026-12-16', status: 'draft' },
];

export const INITIAL_TICKETS: MaintenanceTicket[] = [
  { id: 'tk-1', ticketNo: 'MNT-204', titleEn: 'HVAC cooling calibration — Wing B', titleAr: 'معايرة نظام التكييف — الجناح ب', location: 'Riyadh · B-204', branchId: 'br-riyadh', priority: 'high', reportedDate: '2026-12-17', status: 'in_progress' },
  { id: 'tk-2', ticketNo: 'MNT-205', titleEn: 'Smartboard HDMI port replacement', titleAr: 'استبدال منفذ العرض للسبورة الذكية', location: 'Jeddah · J-112', branchId: 'br-jeddah', priority: 'medium', reportedDate: '2026-12-18', status: 'open' },
  { id: 'tk-3', ticketNo: 'MNT-206', titleEn: 'Robotics lab power strip audit', titleAr: 'فحص مآخذ الطاقة في معمل الروبوت', location: 'Dammam · LAB-02', branchId: 'br-dammam', priority: 'low', reportedDate: '2026-12-15', status: 'resolved' },
];

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  { id: 'ann-1', titleEn: 'Term 2 Final Examination Schedule Published', titleAr: 'اعتماد ونشر جدول اختبارات نهاية الفصل الثاني', bodyEn: 'All branch academic directors have finalized the Term 2 examination timetable. Parents and students can inspect room allocations inside their portals.', bodyAr: 'تم اعتماد جدول اختبارات نهاية الفصل الدراسي الثاني لجميع الفروع. يمكن لأولياء الأمور والطلاب الاطلاع على القاعات والمواعيد عبر البوابات.', audience: 'all', branchId: 'all', authorEn: 'Office of Academic Affairs', authorAr: 'إدارة الشؤون الأكاديمية', publishedDate: '2026-12-17' },
  { id: 'ann-2', titleEn: 'Dammam STEM Innovation Fair Registration', titleAr: 'فتح باب التسجيل في معرض الابتكار بأكاديمية الدمام', bodyEn: 'Teams from Grades 9–12 are invited to register robotics and renewable energy prototypes before December 30.', bodyAr: 'ندعو فرق الصفوف من التاسع وحتى الثاني عشر لتسجيل مشاريع الروبوت والطاقة المتجددة قبل 30 ديسمبر.', audience: 'students', branchId: 'br-dammam', authorEn: 'Eng. Khalid Al-Zahrani', authorAr: 'م. خالد الزهراني', publishedDate: '2026-12-14' },
];

export const INITIAL_DOCUMENTS: DocumentItem[] = [
  { id: 'doc-1', code: 'POL-2026-01', titleEn: 'Multi-Branch Academic Governance Handbook', titleAr: 'دليل الحوكمة الأكاديمية للفروع', category: 'policy', branchId: 'all', fileType: 'PDF', sizeKb: 2480, updatedDate: '2026-09-04' },
  { id: 'doc-2', code: 'FIN-2026-12', titleEn: 'Term 2 Tuition Fee Schedule & Discounts', titleAr: 'لائحة الرسوم الدراسية والخصومات للفصل الثاني', category: 'report', branchId: 'all', fileType: 'XLSX', sizeKb: 640, updatedDate: '2026-11-18' },
  { id: 'doc-3', code: 'HR-2026-08', titleEn: 'Standard Faculty Employment Contract', titleAr: 'نموذج عقد عمل الكوادر التعليمية', category: 'contract', branchId: 'br-riyadh', fileType: 'DOCX', sizeKb: 420, updatedDate: '2026-10-22' },
];

export const INITIAL_AUDIT: AuditEntry[] = [
  { id: 'aud-1', timestamp: '2026-12-18 14:22', actorName: 'Dr. Tariq Al-Mansoor', action: 'APPROVE_ADMISSION', module: 'Admissions', entityId: 'ADM-27-041', branchId: 'br-riyadh', summary: 'Approved applicant Rakan Al-Shamrani for Grade 10 placement.', summaryAr: 'اعتماد طلب القبول للطالب راكان الشمراني في الصف العاشر.' },
  { id: 'aud-2', timestamp: '2026-12-18 12:08', actorName: 'Mohammed Al-Zamil', action: 'POST_PAYMENT', module: 'Finance', entityId: 'INV-2026-886', branchId: 'br-dammam', summary: 'Recorded SAR 18,000 partial payment and posted JE-26-404.', summaryAr: 'تسجيل دفعة جزئية بقيمة ١٨٬٠٠٠ ر.س وترحيل القيد JE-26-404.' },
  { id: 'aud-3', timestamp: '2026-12-18 09:45', actorName: 'Nadia Al-Harbi', action: 'PUBLISH_NOTICE', module: 'Communication', entityId: 'ANN-01', branchId: 'all', summary: 'Broadcast Term 2 examination schedule across all branches.', summaryAr: 'نشر جدول اختبارات الفصل الثاني عبر جميع الفروع.' },
];

export const INITIAL_ROLE_MATRIX: RolePermissionMatrixItem[] = [
  { role: 'super_admin', labelEn: 'Super Admin', labelAr: 'مدير النظام العام', usersCount: 2, permissions: { academics: true, students: true, finance: true, hr: true, operations: true, settings: true } },
  { role: 'branch_admin', labelEn: 'Branch Admin', labelAr: 'مدير فرع', usersCount: 3, permissions: { academics: true, students: true, finance: true, hr: true, operations: true, settings: false } },
  { role: 'academic_director', labelEn: 'Academic Director', labelAr: 'مدير أكاديمي', usersCount: 4, permissions: { academics: true, students: true, finance: false, hr: false, operations: false, settings: false } },
  { role: 'accountant', labelEn: 'Accountant', labelAr: 'محاسب مالي', usersCount: 6, permissions: { academics: false, students: true, finance: true, hr: true, operations: true, settings: false } },
  { role: 'hr_manager', labelEn: 'HR Manager', labelAr: 'مدير موارد بشرية', usersCount: 3, permissions: { academics: false, students: false, finance: false, hr: true, operations: false, settings: false } },
  { role: 'teacher', labelEn: 'Teacher', labelAr: 'معلم', usersCount: 142, permissions: { academics: true, students: true, finance: false, hr: false, operations: false, settings: false } },
  { role: 'parent', labelEn: 'Parent', labelAr: 'ولي أمر', usersCount: 1840, permissions: { academics: true, students: false, finance: true, hr: false, operations: false, settings: false } },
  { role: 'student', labelEn: 'Student', labelAr: 'طالب', usersCount: 2180, permissions: { academics: true, students: false, finance: false, hr: false, operations: false, settings: false } },
];

export const MONTHLY_ANALYTICS = [
  { monthEn: 'Sep', monthAr: 'سبتمبر', collected: 1420000, billed: 1680000, enrollment: 2040 },
  { monthEn: 'Oct', monthAr: 'أكتوبر', collected: 1650000, billed: 1790000, enrollment: 2110 },
  { monthEn: 'Nov', monthAr: 'نوفمبر', collected: 1890000, billed: 1950000, enrollment: 2145 },
  { monthEn: 'Dec', monthAr: 'ديسمبر', collected: 2140000, billed: 2290000, enrollment: 2180 },
];
