'use client';

import * as React from 'react';
import { AlertTriangle, Eye, HeartPulse, Plus, ShieldCheck, Stethoscope, Syringe } from 'lucide-react';
import {
  Button, Dialog, DialogContent, Input, KpiTile, Label, NativeSelect, PageHeader,
  StatusText, Tabs, TabsContent, TabsList, TabsTrigger, Textarea,
} from '@/components/ui/primitives';
import { filterByBranch } from '@manara/domain';
import {
  computeVaccinationCompliance,
  type ClinicVisit,
  type StudentHealthProfile,
  type StudentVaccination,
} from '@manara/sis';
import { DataTable, type DataColumn } from '@/components/erp/data-table';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { useSis } from '../hooks/use-sis-store';
import { SisSubnav } from './sis-subnav';

function hasAllergyWarning(profile: StudentHealthProfile): boolean {
  return Boolean(profile.allergiesEn && !/^(none|none reported|no)$/i.test(profile.allergiesEn.trim()));
}

export function HealthPage() {
  const { language, t, students, selectedBranchId, openStudent360 } = useErp();
  const {
    healthProfiles, vaccinations, clinicVisits,
    upsertHealthProfile, addVaccination, toggleVaccinationVerified, logClinicVisit,
  } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const studentMap = React.useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const scopedProfiles = React.useMemo(() => filterByBranch(healthProfiles, selectedBranchId), [healthProfiles, selectedBranchId]);
  const scopedVaccinations = React.useMemo(() => filterByBranch(vaccinations, selectedBranchId), [selectedBranchId, vaccinations]);
  const scopedVisits = React.useMemo(() => filterByBranch(clinicVisits, selectedBranchId), [clinicVisits, selectedBranchId]);

  const compliance = React.useMemo(() => computeVaccinationCompliance(scopedVaccinations), [scopedVaccinations]);
  const allergyCount = React.useMemo(() => scopedProfiles.filter(hasAllergyWarning).length, [scopedProfiles]);

  const [profileOpen, setProfileOpen] = React.useState(false);
  const [clinicOpen, setClinicOpen] = React.useState(false);
  const [vacOpen, setVacOpen] = React.useState(false);

  const [hlthForm, setHlthForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    bloodType: 'O+' as StudentHealthProfile['bloodType'],
    allergiesAr: '',
    allergiesEn: '',
    chronicConditionsAr: '',
    chronicConditionsEn: '',
    medications: '',
    emergencyProtocol: '',
    insuranceProvider: '',
    lastCheckupDate: new Date().toISOString().slice(0, 10),
  });

  const [clinicForm, setClinicForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    symptomsAr: '',
    symptomsEn: '',
    temperatureC: '36.9',
    actionTakenAr: '',
    actionTakenEn: '',
    guardianNotified: true,
    sentHome: false,
    nurseName: 'Nurse Amal Al-Harthi',
  });

  const [vacForm, setVacForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    vaccineNameAr: '',
    vaccineNameEn: '',
    doseNumber: 1,
    administeredDate: new Date().toISOString().slice(0, 10),
    verified: true,
  });

  const openEditProfile = React.useCallback((profile?: StudentHealthProfile) => {
    const targetId = profile?.studentId || scopedStudents[0]?.id || '';
    setHlthForm({
      studentId: targetId,
      bloodType: profile?.bloodType || 'O+',
      allergiesAr: profile?.allergiesAr || '',
      allergiesEn: profile?.allergiesEn || '',
      chronicConditionsAr: profile?.chronicConditionsAr || '',
      chronicConditionsEn: profile?.chronicConditionsEn || '',
      medications: profile?.medications || '',
      emergencyProtocol: profile?.emergencyProtocol || '',
      insuranceProvider: profile?.insuranceProvider || '',
      lastCheckupDate: profile?.lastCheckupDate || new Date().toISOString().slice(0, 10),
    });
    setProfileOpen(true);
  }, [scopedStudents]);

  const profileColumns: DataColumn<StudentHealthProfile>[] = React.useMemo(() => [
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => {
        const s = studentMap.get(r.studentId);
        return s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId;
      },
      sortable: true,
      cell: (r) => {
        const s = studentMap.get(r.studentId);
        return (
          <div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); openStudent360(r.studentId); }}
              className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
            >
              {s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId}
            </button>
            <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">{s?.studentNo || r.branchId} · {s?.gradeLevel || ''}</div>
          </div>
        );
      },
    },
    {
      id: 'bloodType',
      header: language === 'ar' ? 'فصيلة الدم' : 'Blood Type',
      accessor: (r) => r.bloodType,
      cell: (r) => <span dir="ltr" className="font-mono font-semibold">{r.bloodType}</span>,
    },
    {
      id: 'allergies',
      header: language === 'ar' ? 'تنبيه الحساسية' : 'Allergies',
      accessor: (r) => (language === 'ar' ? r.allergiesAr : r.allergiesEn),
      cell: (r) => (
        <StatusText
          tone={hasAllergyWarning(r) ? 'danger' : 'neutral'}
          label={language === 'ar' ? (r.allergiesAr || 'لا توجد') : (r.allergiesEn || 'None')}
        />
      ),
    },
    {
      id: 'conditions',
      header: language === 'ar' ? 'الحالات والأدوية' : 'Conditions & Protocol',
      accessor: (r) => `${r.chronicConditionsEn} ${r.medications}`,
      cell: (r) => (
        <div className="max-w-xs text-xs">
          <div className="text-foreground truncate">{language === 'ar' ? (r.chronicConditionsAr || 'لا توجد حالات مزمنة') : (r.chronicConditionsEn || 'No chronic conditions')}</div>
          <div className="text-muted-foreground truncate">{r.emergencyProtocol || r.medications || '—'}</div>
        </div>
      ),
    },
    {
      id: 'checkup',
      header: language === 'ar' ? 'آخر فحص' : 'Last Checkup',
      accessor: (r) => r.lastCheckupDate,
      cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.lastCheckupDate}</span>,
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => openEditProfile(r)}>{t.edit}</Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openStudent360(r.studentId)} aria-label="Open Student 360">
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [language, openEditProfile, openStudent360, studentMap, t]);

  const clinicColumns: DataColumn<ClinicVisit>[] = React.useMemo(() => [
    {
      id: 'datetime',
      header: t.date,
      accessor: (r) => `${r.visitDate} ${r.visitTime}`,
      sortable: true,
      cell: (r) => <span dir="ltr" className="text-xs font-mono tabular-nums">{r.visitDate} · {r.visitTime}</span>,
    },
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => {
        const s = studentMap.get(r.studentId);
        return s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId;
      },
      cell: (r) => {
        const s = studentMap.get(r.studentId);
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openStudent360(r.studentId); }}
            className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
          >
            {s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId}
          </button>
        );
      },
    },
    {
      id: 'symptoms',
      header: language === 'ar' ? 'الأعراض والحرارة' : 'Symptoms & Vitals',
      accessor: (r) => (language === 'ar' ? r.symptomsAr : r.symptomsEn),
      cell: (r) => (
        <div>
          <div className="text-xs font-medium text-foreground">{language === 'ar' ? r.symptomsAr : r.symptomsEn}</div>
          <div dir="ltr" className="text-[11px] text-muted-foreground font-mono text-start">
            {r.temperatureC ? `${r.temperatureC}°C · ` : ''}{r.nurseName}
          </div>
        </div>
      ),
    },
    {
      id: 'actionTaken',
      header: language === 'ar' ? 'الإجراء الطبي' : 'Treatment',
      accessor: (r) => (language === 'ar' ? r.actionTakenAr : r.actionTakenEn),
      cell: (r) => <span className="text-xs text-muted-foreground">{language === 'ar' ? r.actionTakenAr : r.actionTakenEn}</span>,
    },
    {
      id: 'outcome',
      header: t.status,
      accessor: (r) => (r.sentHome ? 'sent_home' : 'returned'),
      cell: (r) => (
        <StatusText
          tone={r.sentHome ? 'warning' : 'success'}
          label={
            r.sentHome
              ? (language === 'ar' ? 'إرجاع للمنزل' : 'Sent Home')
              : (language === 'ar' ? 'عاد للفصل' : 'Returned to Class')
          }
        />
      ),
    },
  ], [language, openStudent360, studentMap, t]);

  const vaccinationColumns: DataColumn<StudentVaccination>[] = React.useMemo(() => [
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => {
        const s = studentMap.get(r.studentId);
        return s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId;
      },
      cell: (r) => {
        const s = studentMap.get(r.studentId);
        return (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openStudent360(r.studentId); }}
            className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
          >
            {s ? (language === 'ar' ? s.nameAr : s.nameEn) : r.studentId}
          </button>
        );
      },
    },
    {
      id: 'vaccine',
      header: language === 'ar' ? 'اللقاح / التطعيم' : 'Vaccine',
      accessor: (r) => (language === 'ar' ? r.vaccineNameAr : r.vaccineNameEn),
      cell: (r) => <span className="font-medium text-foreground">{language === 'ar' ? r.vaccineNameAr : r.vaccineNameEn}</span>,
    },
    {
      id: 'dose',
      header: language === 'ar' ? 'الجرعة' : 'Dose',
      accessor: (r) => r.doseNumber,
      align: 'end',
      cell: (r) => <span dir="ltr" className="font-mono text-xs tabular-nums">#{r.doseNumber}</span>,
    },
    {
      id: 'date',
      header: t.date,
      accessor: (r) => r.administeredDate,
      cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.administeredDate}</span>,
    },
    {
      id: 'verified',
      header: language === 'ar' ? 'الاعتماد الطبي' : 'Verification',
      accessor: (r) => (r.verified ? 'verified' : 'pending'),
      cell: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            confirmOperation({
              title: language === 'ar' ? 'تأكيد تغيير حالة اعتماد التطعيم' : 'Confirm Immunization Verification',
              description: language === 'ar'
                ? `هل تريد تغيير حالة اعتماد لقاح "${r.vaccineNameAr}"؟`
                : `Toggle verification status for "${r.vaccineNameEn}"?`,
              confirmLabel: t.save,
              destructive: r.verified,
              onConfirm: () => toggleVaccinationVerified(r.id),
            });
          }}
          className="cursor-pointer"
        >
          <StatusText
            tone={r.verified ? 'success' : 'warning'}
            label={r.verified ? (language === 'ar' ? 'معتمد' : 'Verified') : (language === 'ar' ? 'بانتظار التحقق' : 'Pending Verification')}
          />
        </button>
      ),
    },
  ], [confirmOperation, language, openStudent360, studentMap, t, toggleVaccinationVerified]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={language === 'ar' ? 'الصحة المدرسية والعيادة والتطعيمات' : 'Student Health, Clinic & Immunizations'}
        subtitle={language === 'ar' ? 'السجل الطبي المركزي، تنبيهات الحساسية الطارئة، زيارات العيادة المدرسية، والالتزام بالتطعيمات' : 'Centralized medical profiles, allergy alerts, campus clinic visits, and vaccination verification'}
        actions={
          <>
            <Button variant="outline" onClick={() => setVacOpen(true)}>
              <Syringe className="h-4 w-4" />
              <span>{language === 'ar' ? 'إضافة تطعيم' : 'Record Vaccination'}</span>
            </Button>
            <Button variant="outline" onClick={() => setClinicOpen(true)}>
              <Stethoscope className="h-4 w-4" />
              <span>{language === 'ar' ? 'زيارة عيادة' : 'Log Clinic Visit'}</span>
            </Button>
            <Button onClick={() => openEditProfile()}>
              <Plus className="h-4 w-4" />
              <span>{language === 'ar' ? 'تحديث ملف طبي' : 'Update Medical Profile'}</span>
            </Button>
          </>
        }
      />

      <SisSubnav />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile
          label={language === 'ar' ? 'الملفات الطبية المسجلة' : 'Medical Profiles'}
          value={String(scopedProfiles.length)}
          meta={language === 'ar' ? `من ${scopedStudents.length} طالب` : `Across ${scopedStudents.length} students`}
          icon={HeartPulse}
        />
        <KpiTile
          label={language === 'ar' ? 'تنبيهات الحساسية النشطة' : 'Active Allergy Alerts'}
          value={String(allergyCount)}
          meta={language === 'ar' ? 'مربوطة ببطاقة الطوارئ' : 'Highlighted on Student 360'}
          icon={AlertTriangle}
          tone={allergyCount > 0 ? 'danger' : 'success'}
        />
        <KpiTile
          label={language === 'ar' ? 'نسبة اعتماد التطعيمات' : 'Immunization Compliance'}
          value={`${compliance.compliancePercent}%`}
          meta={language === 'ar' ? `${compliance.verifiedDoses} من ${compliance.totalDoses} جرعة` : `${compliance.verifiedDoses} of ${compliance.totalDoses} doses verified`}
          icon={ShieldCheck}
          tone="success"
        />
        <KpiTile
          label={language === 'ar' ? 'زيارات العيادة المسجلة' : 'Clinic Visits Logged'}
          value={String(scopedVisits.length)}
          meta={language === 'ar' ? 'إجمالي المراجعات الموثقة' : 'Campus nurse triage log'}
          icon={Stethoscope}
        />
      </div>

      <Tabs defaultValue="profiles">
        <TabsList>
          <TabsTrigger value="profiles">{language === 'ar' ? 'الملفات الطبية والحساسية' : 'Medical Profiles & Allergies'}</TabsTrigger>
          <TabsTrigger value="clinic">{language === 'ar' ? 'سجل زيارات العيادة' : 'Campus Clinic Log'}</TabsTrigger>
          <TabsTrigger value="vaccinations">{language === 'ar' ? 'سجل التطعيمات' : 'Immunization Log'}</TabsTrigger>
        </TabsList>

        <TabsContent value="profiles">
          <DataTable
            data={scopedProfiles}
            columns={profileColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو الحساسية أو فصيلة الدم...' : 'Search student, blood type, or allergy...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${r.bloodType} ${r.allergiesAr} ${r.allergiesEn}`;
            }}
            onRowClick={(r) => openStudent360(r.studentId)}
            exportFilename="manara-health-profiles"
          />
        </TabsContent>

        <TabsContent value="clinic">
          <DataTable
            data={scopedVisits}
            columns={clinicColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو الأعراض...' : 'Search student or clinic symptoms...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${r.symptomsAr} ${r.symptomsEn} ${r.nurseName}`;
            }}
            onRowClick={(r) => openStudent360(r.studentId)}
            exportFilename="manara-clinic-visits"
          />
        </TabsContent>

        <TabsContent value="vaccinations">
          <DataTable
            data={scopedVaccinations}
            columns={vaccinationColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو اللقاح...' : 'Search student or vaccine name...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${r.vaccineNameAr} ${r.vaccineNameEn}`;
            }}
            onRowClick={(r) => openStudent360(r.studentId)}
            exportFilename="manara-vaccinations"
          />
        </TabsContent>
      </Tabs>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent title={language === 'ar' ? 'تحديث الملف الطبي للطالب' : 'Update Student Medical Profile'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(hlthForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تحديث الملف الطبي' : 'Confirm Medical Profile Update',
                description: language === 'ar'
                  ? `سيتم حفظ التعديلات الطبية وفصيلة الدم "${hlthForm.bloodType}" للطالب "${stu.nameAr}".`
                  : `Save medical profile updates (${hlthForm.bloodType}) for "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await upsertHealthProfile({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    bloodType: hlthForm.bloodType,
                    allergiesEn: hlthForm.allergiesEn,
                    allergiesAr: hlthForm.allergiesAr || hlthForm.allergiesEn,
                    chronicConditionsEn: hlthForm.chronicConditionsEn,
                    chronicConditionsAr: hlthForm.chronicConditionsAr || hlthForm.chronicConditionsEn,
                    medications: hlthForm.medications,
                    emergencyProtocol: hlthForm.emergencyProtocol,
                    insuranceProvider: hlthForm.insuranceProvider,
                    lastCheckupDate: hlthForm.lastCheckupDate,
                  });
                  setProfileOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
                <NativeSelect value={hlthForm.studentId} onChange={(e) => setHlthForm((p) => ({ ...p, studentId: e.target.value }))}>
                  {scopedStudents.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}
                </NativeSelect>
              </div>
              <div>
                <Label>{language === 'ar' ? 'فصيلة الدم' : 'Blood Type'}</Label>
                <NativeSelect value={hlthForm.bloodType} onChange={(e) => setHlthForm((p) => ({ ...p, bloodType: e.target.value as StudentHealthProfile['bloodType'] }))}>
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'الحساسية (عربي)' : 'Allergies (Arabic)'}</Label><Input value={hlthForm.allergiesAr} onChange={(e) => setHlthForm((p) => ({ ...p, allergiesAr: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الحساسية (إنجليزي)' : 'Allergies (English)'}</Label><Input dir="ltr" value={hlthForm.allergiesEn} onChange={(e) => setHlthForm((p) => ({ ...p, allergiesEn: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الأدوية المعتمدة' : 'Medications'}</Label><Input value={hlthForm.medications} onChange={(e) => setHlthForm((p) => ({ ...p, medications: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'التأمين الطبي' : 'Insurance Provider'}</Label><Input value={hlthForm.insuranceProvider} onChange={(e) => setHlthForm((p) => ({ ...p, insuranceProvider: e.target.value }))} /></div>
            </div>
            <div><Label>{language === 'ar' ? 'بروتوكول الطوارئ' : 'Emergency Protocol'}</Label><Textarea value={hlthForm.emergencyProtocol} onChange={(e) => setHlthForm((p) => ({ ...p, emergencyProtocol: e.target.value }))} /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setProfileOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={clinicOpen} onOpenChange={setClinicOpen}>
        <DialogContent title={language === 'ar' ? 'تسجيل زيارة عيادة مدرسية' : 'Log Campus Clinic Visit'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(clinicForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل زيارة العيادة' : 'Confirm Clinic Visit Log',
                description: language === 'ar'
                  ? `هل تريد توثيق زيارة العيادة للطالب "${stu.nameAr}"؟`
                  : `Log campus clinic visit for "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  const now = new Date();
                  await logClinicVisit({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    visitDate: now.toISOString().slice(0, 10),
                    visitTime: now.toTimeString().slice(0, 5),
                    symptomsEn: clinicForm.symptomsEn,
                    symptomsAr: clinicForm.symptomsAr || clinicForm.symptomsEn,
                    temperatureC: Number(clinicForm.temperatureC) || undefined,
                    actionTakenEn: clinicForm.actionTakenEn,
                    actionTakenAr: clinicForm.actionTakenAr || clinicForm.actionTakenEn,
                    guardianNotified: clinicForm.guardianNotified,
                    sentHome: clinicForm.sentHome,
                    nurseName: clinicForm.nurseName,
                  });
                  setClinicOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect value={clinicForm.studentId} onChange={(e) => setClinicForm((p) => ({ ...p, studentId: e.target.value }))}>
                {scopedStudents.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'الأعراض (عربي)' : 'Symptoms (Arabic)'}</Label><Input value={clinicForm.symptomsAr} onChange={(e) => setClinicForm((p) => ({ ...p, symptomsAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'الأعراض (إنجليزي)' : 'Symptoms (English)'}</Label><Input dir="ltr" value={clinicForm.symptomsEn} onChange={(e) => setClinicForm((p) => ({ ...p, symptomsEn: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'درجة الحرارة (°C)' : 'Temperature (°C)'}</Label><Input dir="ltr" type="number" step="0.1" value={clinicForm.temperatureC} onChange={(e) => setClinicForm((p) => ({ ...p, temperatureC: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الممرضة / الطبيب' : 'Nurse / Clinician'}</Label><Input value={clinicForm.nurseName} onChange={(e) => setClinicForm((p) => ({ ...p, nurseName: e.target.value }))} /></div>
            </div>
            <div><Label>{language === 'ar' ? 'الإجراء العلاجي' : 'Action Taken'}</Label><Input value={clinicForm.actionTakenEn} onChange={(e) => setClinicForm((p) => ({ ...p, actionTakenEn: e.target.value }))} required /></div>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={clinicForm.guardianNotified} onChange={(e) => setClinicForm((p) => ({ ...p, guardianNotified: e.target.checked }))} /><span>{language === 'ar' ? 'تم إشعار ولي الأمر' : 'Guardian Notified'}</span></label>
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={clinicForm.sentHome} onChange={(e) => setClinicForm((p) => ({ ...p, sentHome: e.target.checked }))} /><span>{language === 'ar' ? 'إرجاع الطالب للمنزل' : 'Sent Home'}</span></label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setClinicOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={vacOpen} onOpenChange={setVacOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة سجل تطعيم طلابي' : 'Record Student Vaccination'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(vacForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد تسجيل التطعيم' : 'Confirm Vaccination Record',
                description: language === 'ar'
                  ? `هل تريد تسجيل لقاح "${vacForm.vaccineNameAr || vacForm.vaccineNameEn}" (جرعة ${vacForm.doseNumber}) للطالب "${stu.nameAr}"؟`
                  : `Record vaccine "${vacForm.vaccineNameEn}" (dose ${vacForm.doseNumber}) for "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addVaccination({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    vaccineNameEn: vacForm.vaccineNameEn,
                    vaccineNameAr: vacForm.vaccineNameAr || vacForm.vaccineNameEn,
                    doseNumber: vacForm.doseNumber,
                    administeredDate: vacForm.administeredDate,
                    verified: vacForm.verified,
                  });
                  setVacOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect value={vacForm.studentId} onChange={(e) => setVacForm((p) => ({ ...p, studentId: e.target.value }))}>
                {scopedStudents.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'اسم اللقاح (عربي)' : 'Vaccine (Arabic)'}</Label><Input value={vacForm.vaccineNameAr} onChange={(e) => setVacForm((p) => ({ ...p, vaccineNameAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'اسم اللقاح (إنجليزي)' : 'Vaccine (English)'}</Label><Input dir="ltr" value={vacForm.vaccineNameEn} onChange={(e) => setVacForm((p) => ({ ...p, vaccineNameEn: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'رقم الجرعة' : 'Dose #'}</Label><Input type="number" min={1} max={6} value={vacForm.doseNumber} onChange={(e) => setVacForm((p) => ({ ...p, doseNumber: Number(e.target.value) || 1 }))} /></div>
              <div><Label>{language === 'ar' ? 'تاريخ التطعيم' : 'Date Administered'}</Label><Input dir="ltr" type="date" value={vacForm.administeredDate} onChange={(e) => setVacForm((p) => ({ ...p, administeredDate: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setVacOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
