'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { erpApi, getAccessToken } from '@manara/api-client';
import {
  INITIAL_BEHAVIOR_RECORDS,
  INITIAL_CLINIC_VISITS,
  INITIAL_COUNSELOR_NOTES,
  INITIAL_HEALTH_PROFILES,
  INITIAL_STUDENT_CLEARANCES,
  INITIAL_STUDENT_DOCUMENTS,
  INITIAL_STUDENT_TRANSFERS,
  INITIAL_VACCINATIONS,
  InMemorySisRepository,
  SisUseCases,
  computeBehaviorSummary,
  computeClearanceReadiness,
  computeHouseholdSummaries,
  computeOfficialTranscript,
  computeSisOverviewMetrics,
  computeVaccinationCompliance,
  evaluateCohortPromotions,
  filterVisibleCounselorNotes,
  findHouseholdSiblings,
  generateLeavingCertificatePayload,
  generateStudentIdCardPayload,
  verifyPickupAuthorization,
  type ClinicVisit,
  type CounselorNote,
  type GuardianHouseholdSummary,
  type LeavingCertificatePayload,
  type PickupVerificationResult,
  type PromotionCohortSummary,
  type SisOverviewMetrics,
  type Student360Bundle,
  type StudentBehaviorRecord,
  type StudentClearance,
  type StudentDocumentRecord,
  type StudentHealthProfile,
  type StudentTransferRecord,
  type StudentVaccination,
} from '@manara/sis';
import { useErp } from '@/components/erp/store';

const SIS_STORAGE_KEY = 'manara_erp_sis_v1';

interface SisContextValue {
  behaviorRecords: StudentBehaviorRecord[];
  counselorNotes: CounselorNote[];
  healthProfiles: StudentHealthProfile[];
  vaccinations: StudentVaccination[];
  clinicVisits: ClinicVisit[];
  studentDocuments: StudentDocumentRecord[];
  clearances: StudentClearance[];
  transfers: StudentTransferRecord[];
  households: GuardianHouseholdSummary[];
  overview: SisOverviewMetrics;
  getStudent360: (studentId: string) => Student360Bundle | null;
  recordBehavior: (input: Omit<StudentBehaviorRecord, 'id'>) => Promise<void>;
  updateBehaviorStatus: (id: string, status: StudentBehaviorRecord['status'], actionTaken?: string) => Promise<void>;
  addCounselorNote: (input: Omit<CounselorNote, 'id' | 'createdAt' | 'authorName' | 'authorRole'>) => Promise<void>;
  deleteCounselorNote: (id: string) => Promise<void>;
  upsertHealthProfile: (input: Omit<StudentHealthProfile, 'id'>) => Promise<void>;
  addVaccination: (input: Omit<StudentVaccination, 'id'>) => Promise<void>;
  toggleVaccinationVerified: (id: string) => Promise<void>;
  logClinicVisit: (input: Omit<ClinicVisit, 'id'>) => Promise<void>;
  addStudentDocument: (input: Omit<StudentDocumentRecord, 'id'>) => Promise<void>;
  verifyStudentDocument: (id: string, status: StudentDocumentRecord['status']) => Promise<void>;
  deleteStudentDocument: (id: string) => Promise<void>;
  updateClearance: (input: Omit<StudentClearance, 'id' | 'status'> & { signOff?: boolean }) => Promise<void>;
  addTransferLog: (input: Omit<StudentTransferRecord, 'id'>) => void;
  recordTransfer: (input: { studentId: string; toBranchId: string; toSection: string; reason: string; transferDate?: string }) => Promise<StudentTransferRecord>;
  evaluatePromotions: (params?: { gradeFilter?: string; minGpa?: number; minAttendanceRate?: number; branchId?: string }) => PromotionCohortSummary;
  getLeavingCertificate: (studentId: string) => LeavingCertificatePayload | null;
  verifyPickup: (studentId: string, identifier: string) => PickupVerificationResult | null;
  resetSisData: () => void;
}

const SisContext = React.createContext<SisContextValue | null>(null);

export function SisProvider({ children }: { children: React.ReactNode }) {
  const { language, activeRole, branches, students, guardians, grades, invoices, organization } = useErp();

  const [behaviorRecords, setBehaviorRecords] = React.useState<StudentBehaviorRecord[]>(INITIAL_BEHAVIOR_RECORDS);
  const [counselorNotes, setCounselorNotes] = React.useState<CounselorNote[]>(INITIAL_COUNSELOR_NOTES);
  const [healthProfiles, setHealthProfiles] = React.useState<StudentHealthProfile[]>(INITIAL_HEALTH_PROFILES);
  const [vaccinations, setVaccinations] = React.useState<StudentVaccination[]>(INITIAL_VACCINATIONS);
  const [clinicVisits, setClinicVisits] = React.useState<ClinicVisit[]>(INITIAL_CLINIC_VISITS);
  const [studentDocuments, setStudentDocuments] = React.useState<StudentDocumentRecord[]>(INITIAL_STUDENT_DOCUMENTS);
  const [clearances, setClearances] = React.useState<StudentClearance[]>(INITIAL_STUDENT_CLEARANCES);
  const [transfers, setTransfers] = React.useState<StudentTransferRecord[]>(INITIAL_STUDENT_TRANSFERS);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(SIS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (Array.isArray(parsed.behaviorRecords)) setBehaviorRecords(parsed.behaviorRecords as StudentBehaviorRecord[]);
          if (Array.isArray(parsed.counselorNotes)) setCounselorNotes(parsed.counselorNotes as CounselorNote[]);
          if (Array.isArray(parsed.healthProfiles)) setHealthProfiles(parsed.healthProfiles as StudentHealthProfile[]);
          if (Array.isArray(parsed.vaccinations)) setVaccinations(parsed.vaccinations as StudentVaccination[]);
          if (Array.isArray(parsed.clinicVisits)) setClinicVisits(parsed.clinicVisits as ClinicVisit[]);
          if (Array.isArray(parsed.studentDocuments)) setStudentDocuments(parsed.studentDocuments as StudentDocumentRecord[]);
          if (Array.isArray(parsed.clearances)) setClearances(parsed.clearances as StudentClearance[]);
          if (Array.isArray(parsed.transfers)) setTransfers(parsed.transfers as StudentTransferRecord[]);
        }
      } catch {
        // ignore invalid local SIS cache
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      try {
        const cleanDocs = studentDocuments.map((d) =>
          d.dataUrl && d.dataUrl.length > 350_000 ? { ...d, dataUrl: undefined } : d
        );
        window.localStorage.setItem(
          SIS_STORAGE_KEY,
          JSON.stringify({
            behaviorRecords,
            counselorNotes,
            healthProfiles,
            vaccinations,
            clinicVisits,
            studentDocuments: cleanDocs,
            clearances,
            transfers,
          })
        );
      } catch {
        // ignore quota limits
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [behaviorRecords, clearances, clinicVisits, counselorNotes, healthProfiles, hydrated, studentDocuments, transfers, vaccinations]);

  const tryApiSync = React.useCallback(async (fn: () => Promise<unknown>) => {
    if (!getAccessToken()) return;
    try {
      await fn();
    } catch {
      // keep optimistic UI state when standalone preview has no live API token
    }
  }, []);

  const buildUseCases = React.useCallback(() => {
    const repo = new InMemorySisRepository({
      branches: [...branches],
      students: [...students],
      guardians: [...guardians],
      behaviorRecords: [...behaviorRecords],
      counselorNotes: [...counselorNotes],
      healthProfiles: [...healthProfiles],
      vaccinations: [...vaccinations],
      clinicVisits: [...clinicVisits],
      documents: [...studentDocuments],
      clearances: [...clearances],
      transfers: [...transfers],
      grades: [...grades],
      invoices: [...invoices],
    });
    return { repo, useCases: new SisUseCases(repo) };
  }, [
    behaviorRecords, branches, clearances, clinicVisits, counselorNotes, grades, guardians,
    healthProfiles, invoices, studentDocuments, students, transfers, vaccinations,
  ]);

  const households = React.useMemo(
    () => computeHouseholdSummaries({ guardians, students, invoices }),
    [guardians, invoices, students]
  );

  const overview = React.useMemo(
    () =>
      computeSisOverviewMetrics({
        students,
        guardians,
        behaviorRecords,
        healthProfiles,
        vaccinations,
        documents: studentDocuments,
        clearances,
        transfers,
        invoices,
      }),
    [behaviorRecords, clearances, guardians, healthProfiles, invoices, studentDocuments, students, transfers, vaccinations]
  );

  const getStudent360 = React.useCallback(
    (studentId: string): Student360Bundle | null => {
      const student = students.find((s) => s.id === studentId);
      if (!student) return null;

      const guardianMap = new Map(guardians.map((g) => [g.id, g]));
      const linked = (student.linkedGuardians ?? [])
        .map((link) => {
          const guardian = guardianMap.get(link.guardianId);
          return guardian ? { guardian, link } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const stuBehavior = behaviorRecords.filter((b) => b.studentId === studentId);
      const stuNotes = filterVisibleCounselorNotes(
        counselorNotes.filter((c) => c.studentId === studentId),
        activeRole
      );
      const healthProfile = healthProfiles.find((h) => h.studentId === studentId) ?? null;
      const stuVaccinations = vaccinations.filter((v) => v.studentId === studentId);
      const stuClinic = clinicVisits.filter((c) => c.studentId === studentId);
      const stuDocs = studentDocuments.filter((d) => d.studentId === studentId);
      const clearance = clearances.find((c) => c.studentId === studentId) ?? null;
      const stuTransfers = transfers.filter((t) => t.studentId === studentId);
      const stuInvoices = invoices.filter((i) => i.studentId === studentId);
      const branch = branches.find((b) => b.id === student.branchId);

      return {
        student,
        guardians: linked,
        householdSiblings: findHouseholdSiblings(student, students),
        behaviorSummary: computeBehaviorSummary(stuBehavior),
        behaviorRecords: stuBehavior,
        counselorNotes: stuNotes,
        healthProfile,
        vaccinations: stuVaccinations,
        vaccinationCompliance: computeVaccinationCompliance(stuVaccinations),
        clinicVisits: stuClinic,
        documents: stuDocs,
        clearance,
        clearanceReadiness: computeClearanceReadiness({
          student,
          invoices: stuInvoices,
          documents: stuDocs,
          clearance,
        }),
        transfers: stuTransfers,
        transcript: computeOfficialTranscript({
          student,
          grades,
          branch,
          academicYear: organization.academicYear,
        }),
        invoices: stuInvoices,
      };
    },
    [
      activeRole, behaviorRecords, branches, clearances, clinicVisits, counselorNotes, grades,
      guardians, healthProfiles, invoices, organization.academicYear, studentDocuments, students, transfers, vaccinations,
    ]
  );

  const recordBehavior = React.useCallback(async (input: Omit<StudentBehaviorRecord, 'id'>) => {
    const { repo, useCases } = buildUseCases();
    await useCases.recordBehavior(input);
    setBehaviorRecords(repo.db.behaviorRecords);
    void tryApiSync(() => erpApi.sis.createBehavior(input));
    toast.success(
      input.kind === 'merit'
        ? (language === 'ar' ? 'تم تسجيل نقطة التميز السلوكي' : 'Student merit recorded')
        : (language === 'ar' ? 'تم تسجيل المخالفة السلوكية' : 'Behavioral incident logged')
    );
  }, [buildUseCases, language, tryApiSync]);

  const updateBehaviorStatus = React.useCallback(async (id: string, status: StudentBehaviorRecord['status'], actionTaken?: string) => {
    const { repo, useCases } = buildUseCases();
    await useCases.resolveBehavior(id, status, actionTaken);
    setBehaviorRecords(repo.db.behaviorRecords);
    void tryApiSync(() => erpApi.sis.updateBehaviorStatus(id, { status, actionTaken }));
    toast.success(language === 'ar' ? 'تم تحديث حالة السجل السلوكي' : 'Behavior status updated');
  }, [buildUseCases, language, tryApiSync]);

  const addCounselorNote = React.useCallback(async (input: Omit<CounselorNote, 'id' | 'createdAt' | 'authorName' | 'authorRole'>) => {
    const { repo, useCases } = buildUseCases();
    const authorName = language === 'ar' ? 'المرشد الطلابي' : 'Student Counselor';
    await useCases.addCounselorNote({ ...input, authorName, authorRole: activeRole });
    setCounselorNotes(repo.db.counselorNotes);
    void tryApiSync(() => erpApi.sis.createCounselorNote({ ...input }));
    toast.success(language === 'ar' ? 'تم حفظ ملاحظة المرشد الطلابي' : 'Counselor note saved');
  }, [activeRole, buildUseCases, language, tryApiSync]);

  const deleteCounselorNote = React.useCallback(async (id: string) => {
    const note = counselorNotes.find((n) => n.id === id);
    if (!note) return;
    const { repo, useCases } = buildUseCases();
    await useCases.deleteCounselorNote(id, note.branchId);
    setCounselorNotes(repo.db.counselorNotes);
    void tryApiSync(() => erpApi.sis.deleteCounselorNote(id));
    toast.success(language === 'ar' ? 'تم حذف الملاحظة الإرشادية' : 'Counselor note deleted');
  }, [buildUseCases, counselorNotes, language, tryApiSync]);

  const upsertHealthProfile = React.useCallback(async (input: Omit<StudentHealthProfile, 'id'>) => {
    const { repo, useCases } = buildUseCases();
    await useCases.upsertHealthProfile(input);
    setHealthProfiles(repo.db.healthProfiles);
    void tryApiSync(() => erpApi.sis.upsertHealthProfile(input.studentId, input));
    toast.success(language === 'ar' ? 'تم تحديث الملف الطبي للطالب' : 'Student health profile saved');
  }, [buildUseCases, language, tryApiSync]);

  const addVaccination = React.useCallback(async (input: Omit<StudentVaccination, 'id'>) => {
    const { repo, useCases } = buildUseCases();
    await useCases.addVaccination(input);
    setVaccinations(repo.db.vaccinations);
    void tryApiSync(() => erpApi.sis.addVaccination(input));
    toast.success(language === 'ar' ? 'تمت إضافة سجل التطعيم' : 'Vaccination record added');
  }, [buildUseCases, language, tryApiSync]);

  const toggleVaccinationVerified = React.useCallback(async (id: string) => {
    const vac = vaccinations.find((v) => v.id === id);
    if (!vac) return;
    const nextVerified = !vac.verified;
    const { repo, useCases } = buildUseCases();
    await useCases.verifyVaccination(id, nextVerified, vac.branchId);
    setVaccinations(repo.db.vaccinations);
    void tryApiSync(() => erpApi.sis.verifyVaccination(id, nextVerified));
    toast.success(language === 'ar' ? 'تم تحديث حالة اعتماد التطعيم' : 'Vaccination verification updated');
  }, [buildUseCases, language, tryApiSync, vaccinations]);

  const logClinicVisit = React.useCallback(async (input: Omit<ClinicVisit, 'id'>) => {
    const { repo, useCases } = buildUseCases();
    await useCases.logClinicVisit(input);
    setClinicVisits(repo.db.clinicVisits);
    void tryApiSync(() => erpApi.sis.logClinicVisit(input));
    toast.success(language === 'ar' ? 'تم تسجيل زيارة العيادة المدرسية' : 'Clinic visit logged');
  }, [buildUseCases, language, tryApiSync]);

  const addStudentDocument = React.useCallback(async (input: Omit<StudentDocumentRecord, 'id'>) => {
    const { repo, useCases } = buildUseCases();
    await useCases.addStudentDocument(input);
    setStudentDocuments(repo.db.documents);
    void tryApiSync(() => erpApi.sis.addDocument(input.studentId, input));
    toast.success(language === 'ar' ? 'تم رفع المستند في ملف الطالب' : 'Document added to student vault');
  }, [buildUseCases, language, tryApiSync]);

  const verifyStudentDocument = React.useCallback(async (id: string, status: StudentDocumentRecord['status']) => {
    const doc = studentDocuments.find((d) => d.id === id);
    if (!doc) return;
    const { repo, useCases } = buildUseCases();
    const reviewer = language === 'ar' ? 'شؤون الطلاب' : 'Registrar Office';
    await useCases.verifyStudentDocument(id, status, reviewer, doc.branchId);
    setStudentDocuments(repo.db.documents);
    void tryApiSync(() => erpApi.sis.verifyDocument(id, { status, branchId: doc.branchId }));
    toast.success(
      status === 'verified'
        ? (language === 'ar' ? 'تم اعتماد المستند' : 'Document verified')
        : (language === 'ar' ? 'تم رفض المستند' : 'Document rejected')
    );
  }, [buildUseCases, language, studentDocuments, tryApiSync]);

  const deleteStudentDocument = React.useCallback(async (id: string) => {
    const doc = studentDocuments.find((d) => d.id === id);
    if (!doc) return;
    const { repo, useCases } = buildUseCases();
    await useCases.deleteStudentDocument(id, doc.branchId);
    setStudentDocuments(repo.db.documents);
    void tryApiSync(() => erpApi.sis.deleteDocument(id));
    toast.success(language === 'ar' ? 'تم حذف المستند' : 'Document deleted');
  }, [buildUseCases, language, studentDocuments, tryApiSync]);

  const updateClearance = React.useCallback(async (input: Omit<StudentClearance, 'id' | 'status'> & { signOff?: boolean }) => {
    const { repo, useCases } = buildUseCases();
    const actor = language === 'ar' ? 'المدير التنفيذي' : 'Executive Admin';
    const res = await useCases.updateClearance(input, actor);
    setClearances(repo.db.clearances);
    void tryApiSync(() => erpApi.sis.updateClearance(input.studentId, input));
    if (input.signOff && !res.readiness.readyForSignOff) {
      toast.error(language === 'ar' ? 'لا يمكن إتمام إخلاء الطرف قبل تسوية البنود المعلقة' : 'Resolve pending blocking items before final sign-off');
    } else {
      toast.success(
        res.clearance.status === 'cleared'
          ? (language === 'ar' ? 'تم اعتماد إخلاء الطرف بنجاح' : 'Student clearance signed off')
          : (language === 'ar' ? 'تم تحديث قائمة إخلاء الطرف' : 'Clearance checklist updated')
      );
    }
  }, [buildUseCases, language, tryApiSync]);

  const addTransferLog = React.useCallback((input: Omit<StudentTransferRecord, 'id'>) => {
    const created: StudentTransferRecord = { ...input, id: `trf-${Date.now()}` };
    setTransfers((prev) => [created, ...prev]);
  }, []);

  const recordTransfer = React.useCallback(async (input: {
    studentId: string;
    toBranchId: string;
    toSection: string;
    reason: string;
    transferDate?: string;
  }): Promise<StudentTransferRecord> => {
    const { repo, useCases } = buildUseCases();
    const actor = language === 'ar' ? 'شؤون الطلاب' : 'Registrar Office';
    const created = await useCases.executeTransfer(input, actor);
    setTransfers(repo.db.transfers);
    void tryApiSync(() => erpApi.sis.createTransfer(input));
    toast.success(language === 'ar' ? 'تم توثيق نقل الطالب في السجل الرسمي' : 'Student transfer recorded');
    return created;
  }, [buildUseCases, language, tryApiSync]);

  const evaluatePromotions = React.useCallback(
    (params?: { gradeFilter?: string; minGpa?: number; minAttendanceRate?: number; branchId?: string }): PromotionCohortSummary => {
      const scoped = params?.branchId && params.branchId !== 'all'
        ? students.filter((s) => s.branchId === params.branchId)
        : students;
      return evaluateCohortPromotions({
        students: scoped,
        behaviorRecords,
        invoices,
        clearances,
        gradeFilter: params?.gradeFilter,
        minGpa: params?.minGpa,
        minAttendanceRate: params?.minAttendanceRate,
      });
    },
    [behaviorRecords, clearances, invoices, students]
  );

  const getLeavingCertificate = React.useCallback(
    (studentId: string): LeavingCertificatePayload | null => {
      const student = students.find((s) => s.id === studentId);
      if (!student) return null;
      const branch = branches.find((b) => b.id === student.branchId);
      const clearance = clearances.find((c) => c.studentId === student.id) ?? null;
      return generateLeavingCertificatePayload({
        student,
        branch,
        behaviorRecords,
        clearance,
        invoices,
        academicYear: organization.academicYear,
        issuedBy: language === 'ar' ? 'مكتب شؤون الطلاب' : 'Registrar Office',
      });
    },
    [behaviorRecords, branches, clearances, invoices, language, organization.academicYear, students]
  );

  const verifyPickup = React.useCallback(
    (studentId: string, identifier: string): PickupVerificationResult | null => {
      const student = students.find((s) => s.id === studentId);
      if (!student) return null;
      return verifyPickupAuthorization({ student, guardians, identifier });
    },
    [guardians, students]
  );

  const resetSisData = React.useCallback(() => {
    setBehaviorRecords(INITIAL_BEHAVIOR_RECORDS);
    setCounselorNotes(INITIAL_COUNSELOR_NOTES);
    setHealthProfiles(INITIAL_HEALTH_PROFILES);
    setVaccinations(INITIAL_VACCINATIONS);
    setClinicVisits(INITIAL_CLINIC_VISITS);
    setStudentDocuments(INITIAL_STUDENT_DOCUMENTS);
    setClearances(INITIAL_STUDENT_CLEARANCES);
    setTransfers(INITIAL_STUDENT_TRANSFERS);
    try {
      window.localStorage.removeItem(SIS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const value = React.useMemo<SisContextValue>(() => ({
    behaviorRecords,
    counselorNotes,
    healthProfiles,
    vaccinations,
    clinicVisits,
    studentDocuments,
    clearances,
    transfers,
    households,
    overview,
    getStudent360,
    recordBehavior,
    updateBehaviorStatus,
    addCounselorNote,
    deleteCounselorNote,
    upsertHealthProfile,
    addVaccination,
    toggleVaccinationVerified,
    logClinicVisit,
    addStudentDocument,
    verifyStudentDocument,
    deleteStudentDocument,
    updateClearance,
    addTransferLog,
    recordTransfer,
    evaluatePromotions,
    getLeavingCertificate,
    verifyPickup,
    resetSisData,
  }), [
    addCounselorNote, addStudentDocument, addTransferLog, addVaccination, behaviorRecords, clearances,
    clinicVisits, counselorNotes, deleteCounselorNote, deleteStudentDocument, evaluatePromotions,
    getLeavingCertificate, getStudent360, healthProfiles, households, logClinicVisit, overview,
    recordBehavior, recordTransfer, resetSisData, studentDocuments, toggleVaccinationVerified,
    transfers, updateBehaviorStatus, updateClearance, upsertHealthProfile, vaccinations,
    verifyPickup, verifyStudentDocument,
  ]);

  return <SisContext.Provider value={value}>{children}</SisContext.Provider>;
}

export function useSis() {
  const ctx = React.useContext(SisContext);
  if (!ctx) throw new Error('useSis must be used inside SisProvider');
  return ctx;
}

export function useGenerateStudentIdCard(studentId: string) {
  const { students, branches, guardians, organization } = useErp();
  const { healthProfiles } = useSis();
  return React.useMemo(() => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return null;
    const branch = branches.find((b) => b.id === student.branchId);
    const healthProfile = healthProfiles.find((h) => h.studentId === student.id) ?? null;
    return generateStudentIdCardPayload({
      student,
      branch,
      guardians,
      healthProfile,
      academicYear: organization.academicYear,
    });
  }, [branches, guardians, healthProfiles, organization.academicYear, studentId, students]);
}
