'use client';

import * as React from 'react';
import { Eye, Plus, Users, Wallet } from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent,
  Drawer, Input, Label, NativeSelect, PageHeader, StatusText,
} from '@/components/ui/primitives';
import { formatCurrency } from '@manara/domain';
import type { GuardianHouseholdSummary } from '@manara/sis';
import { DataTable, type DataColumn } from '@/components/erp/data-table';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { RELATIONSHIP_LABELS } from '@/components/erp/views/admissions/admission-labels';
import { useSis } from '../hooks/use-sis-store';
import { SisSubnav } from './sis-subnav';

type HouseholdRow = GuardianHouseholdSummary & { id: string };

export function GuardiansPage() {
  const { language, t, organization, students, selectedBranchId, addGuardian, linkGuardianToStudent, openStudent360 } = useErp();
  const { households } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const [selectedHousehold, setSelectedHousehold] = React.useState<HouseholdRow | null>(null);
  const [filterMode, setFilterMode] = React.useState<'all' | 'sibling' | 'balance'>('all');
  const [addOpen, setAddOpen] = React.useState(false);
  const [linkTarget, setLinkTarget] = React.useState<HouseholdRow | null>(null);
  const [linkStudentId, setLinkStudentId] = React.useState(students[0]?.id || '');
  const [linkRel, setLinkRel] = React.useState<'father' | 'mother' | 'legal_guardian'>('father');

  const [form, setForm] = React.useState({
    fullNameAr: '', fullNameEn: '', phone: '', email: '', nationalId: '', occupation: '', emergencyFlag: true,
  });

  const scoped: HouseholdRow[] = React.useMemo(() => {
    const branchFiltered = selectedBranchId === 'all'
      ? households
      : households.filter((h) => h.linkedStudents.some((ls) => ls.student.branchId === selectedBranchId));
    const filtered = filterMode === 'sibling'
      ? branchFiltered.filter((h) => h.siblingDiscountEligible)
      : filterMode === 'balance'
        ? branchFiltered.filter((h) => h.totalBalance > 0)
        : branchFiltered;
    return filtered.map((h) => ({ ...h, id: h.guardian.id }));
  }, [filterMode, households, selectedBranchId]);

  const siblingHouseholdsCount = React.useMemo(() => households.filter((h) => h.siblingDiscountEligible).length, [households]);
  const totalFamilyBalance = React.useMemo(() => households.reduce((s, h) => s + h.totalBalance, 0), [households]);

  const columns: DataColumn<HouseholdRow>[] = React.useMemo(() => [
    {
      id: 'name',
      header: language === 'ar' ? 'ولي الأمر' : 'Guardian',
      accessor: (r) => (language === 'ar' ? r.guardian.fullNameAr : r.guardian.fullNameEn),
      sortable: true,
      cell: (r) => (
        <div>
          <div className="font-medium text-foreground">{language === 'ar' ? r.guardian.fullNameAr : r.guardian.fullNameEn}</div>
          <div className="text-xs text-muted-foreground">{r.guardian.occupation || '—'} · <span dir="ltr">{r.guardian.nationalId || '—'}</span></div>
        </div>
      ),
    },
    {
      id: 'contact',
      header: t.students.phone,
      accessor: (r) => r.guardian.phone,
      cell: (r) => (
        <div>
          <div dir="ltr" className="text-xs tabular-nums text-start">{r.guardian.phone}</div>
          <div dir="ltr" className="text-[11px] text-muted-foreground text-start">{r.guardian.email || '—'}</div>
        </div>
      ),
    },
    {
      id: 'children',
      header: language === 'ar' ? 'الأبناء المسجلون' : 'Linked Students',
      accessor: (r) => r.linkedStudents.length,
      align: 'end',
      sortable: true,
      cell: (r) => (
        <div className="text-end">
          <div className="font-semibold tabular-nums">{r.linkedStudents.length}</div>
          <div className="text-[11px] text-muted-foreground">
            {r.siblingDiscountEligible ? (language === 'ar' ? 'مؤهل لخصم الإخوة' : 'Sibling discount') : (language === 'ar' ? 'فردي' : 'Single student')}
          </div>
        </div>
      ),
    },
    {
      id: 'balance',
      header: language === 'ar' ? 'الرصيد الأسري المستحق' : 'Household Balance',
      accessor: (r) => r.totalBalance,
      align: 'end',
      sortable: true,
      cell: (r) => (
        <span className={r.totalBalance > 0 ? 'font-semibold tabular-nums text-[var(--warning)]' : 'tabular-nums text-[var(--success)]'}>
          {formatCurrency(r.totalBalance, organization.currency, language)}
        </span>
      ),
    },
    {
      id: 'emergency',
      header: language === 'ar' ? 'الطوارئ' : 'Emergency',
      accessor: (r) => (r.guardian.emergencyFlag ? 'yes' : 'no'),
      cell: (r) => (
        <StatusText
          tone={r.guardian.emergencyFlag ? 'success' : 'neutral'}
          label={r.guardian.emergencyFlag ? (language === 'ar' ? 'جهة اتصال أولى' : 'Primary Contact') : (language === 'ar' ? 'ثانوي' : 'Secondary')}
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedHousehold(r)} aria-label="View household">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setLinkTarget(r); setLinkStudentId(students[0]?.id || ''); }}>
            <Plus className="h-3 w-3" />
            <span>{language === 'ar' ? 'ربط طالب' : 'Link'}</span>
          </Button>
        </div>
      ),
    },
  ], [language, organization.currency, students, t]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={language === 'ar' ? 'دليل أولياء الأمور والأسر الطلابية' : 'Guardians & Household Directory'}
        subtitle={language === 'ar' ? 'إدارة ملفات أولياء الأمور، تتبع الإخوة، وأهلية خصم الأشقاء والذمم الأسرية' : 'Manage guardian profiles, linked student households, sibling discount eligibility, and family balances'}
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{language === 'ar' ? 'إضافة ولي أمر' : 'Add Guardian'}</span>
          </Button>
        }
      />

      <SisSubnav />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader><CardTitle>{language === 'ar' ? 'إجمالي أولياء الأمور' : 'Registered Guardians'}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">{households.length}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{language === 'ar' ? 'أسر متعددة الأبناء (خصم الإخوة)' : 'Multi-Child Households'}</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-semibold tabular-nums">{siblingHouseholdsCount}</span>
            <Users className="h-5 w-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{language === 'ar' ? 'إجمالي الذمم الأسرية المستحقة' : 'Consolidated Receivable'}</CardTitle></CardHeader>
          <CardContent className="flex items-center justify-between">
            <span className="text-2xl font-semibold tabular-nums">{formatCurrency(totalFamilyBalance, organization.currency, language)}</span>
            <Wallet className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      <DataTable
        data={scoped}
        columns={columns}
        searchPlaceholder={language === 'ar' ? 'ابحث باسم ولي الأمر أو الهوية أو رقم الجوال...' : 'Search guardian name, national ID, or phone...'}
        searchAccessor={(r) => `${r.guardian.fullNameAr} ${r.guardian.fullNameEn} ${r.guardian.phone} ${r.guardian.nationalId}`}
        onRowClick={(r) => setSelectedHousehold(r)}
        exportFilename="manara-guardians"
        toolbarRight={
          <div className="w-44">
            <NativeSelect value={filterMode} onChange={(e) => setFilterMode(e.target.value as typeof filterMode)} className="h-8 text-xs">
              <option value="all">{t.filterAll}</option>
              <option value="sibling">{language === 'ar' ? 'أسر متعددة الأبناء' : 'Sibling Households'}</option>
              <option value="balance">{language === 'ar' ? 'ذات رصيد مستحق' : 'With Balance Due'}</option>
            </NativeSelect>
          </div>
        }
      />

      <Drawer
        open={Boolean(selectedHousehold)}
        onOpenChange={(o) => !o && setSelectedHousehold(null)}
        title={selectedHousehold ? (language === 'ar' ? selectedHousehold.guardian.fullNameAr : selectedHousehold.guardian.fullNameEn) : ''}
        description={selectedHousehold ? `${selectedHousehold.guardian.phone} · ${selectedHousehold.guardian.email}` : ''}
      >
        {selectedHousehold ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-md border border-border p-3.5">
                <div className="text-xs text-muted-foreground">{language === 'ar' ? 'إجمالي الفواتير الأسرية' : 'Total Billed'}</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">{formatCurrency(selectedHousehold.totalBilled, organization.currency, language)}</div>
              </div>
              <div className="rounded-md border border-border p-3.5">
                <div className="text-xs text-muted-foreground">{language === 'ar' ? 'المتبقي للتحصيل' : 'Household Balance'}</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">{formatCurrency(selectedHousehold.totalBalance, organization.currency, language)}</div>
              </div>
            </div>

            <div className="rounded-md border border-border overflow-hidden">
              <div className="px-4 py-2.5 bg-muted/40 border-b border-border text-xs font-semibold">
                {language === 'ar' ? 'الأبناء المرتبطون بهذه الأسرة' : 'Linked Students in Household'}
              </div>
              <div className="divide-y divide-border text-xs">
                {selectedHousehold.linkedStudents.length === 0 ? (
                  <p className="p-4 text-muted-foreground">{t.noData}</p>
                ) : selectedHousehold.linkedStudents.map(({ student, link }) => (
                  <div key={student.id} className="flex items-center justify-between gap-2 px-4 py-3">
                    <div>
                      <div className="font-medium text-foreground">{language === 'ar' ? student.nameAr : student.nameEn}</div>
                      <div className="text-muted-foreground">
                        <span dir="ltr" className="font-mono">{student.studentNo}</span> · {student.gradeLevel} · {language === 'ar' ? RELATIONSHIP_LABELS[link.relationship].ar : RELATIONSHIP_LABELS[link.relationship].en}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => { setSelectedHousehold(null); openStudent360(student.id); }}>
                      <span>{language === 'ar' ? 'ملف 360' : 'Open 360'}</span>
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة ولي أمر جديد' : 'Add New Guardian'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmOperation({
                title: language === 'ar' ? 'تأكيد إضافة ولي أمر' : 'Confirm Add Guardian',
                description: language === 'ar'
                  ? `سيتم إنشاء ملف ولي الأمر "${form.fullNameAr}" في الدليل الأسري.`
                  : `Create guardian profile for "${form.fullNameEn}"?`,
                confirmLabel: t.create,
                destructive: false,
                onConfirm: () => {
                  addGuardian(form);
                  setAddOpen(false);
                  setForm({ fullNameAr: '', fullNameEn: '', phone: '', email: '', nationalId: '', occupation: '', emergencyFlag: true });
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.students.guardianAr}</Label><Input value={form.fullNameAr} onChange={(e) => setForm((p) => ({ ...p, fullNameAr: e.target.value }))} required /></div>
              <div><Label>{t.students.guardianEn}</Label><Input dir="ltr" value={form.fullNameEn} onChange={(e) => setForm((p) => ({ ...p, fullNameEn: e.target.value }))} required /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} required /></div>
              <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'الهوية الوطنية / الإقامة' : 'National ID'}</Label><Input dir="ltr" value={form.nationalId} onChange={(e) => setForm((p) => ({ ...p, nationalId: e.target.value }))} /></div>
              <div><Label>{language === 'ar' ? 'المهنة' : 'Occupation'}</Label><Input value={form.occupation} onChange={(e) => setForm((p) => ({ ...p, occupation: e.target.value }))} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAddOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.create}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(linkTarget)} onOpenChange={(o) => !o && setLinkTarget(null)}>
        <DialogContent title={language === 'ar' ? 'ربط طالب بملف ولي الأمر' : 'Link Student to Guardian'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!linkTarget || !linkStudentId) return;
              const targetStudent = students.find((s) => s.id === linkStudentId);
              confirmOperation({
                title: language === 'ar' ? 'تأكيد ربط الطالب بولي الأمر' : 'Confirm Student-Guardian Link',
                description: language === 'ar'
                  ? `ربط الطالب "${targetStudent?.nameAr || linkStudentId}" بملف "${linkTarget.guardian.fullNameAr}"؟`
                  : `Link "${targetStudent?.nameEn || linkStudentId}" to "${linkTarget.guardian.fullNameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await linkGuardianToStudent(linkStudentId, {
                    guardianId: linkTarget.guardian.id,
                    relationship: linkRel,
                    isPrimary: false,
                    pickupAuthorized: true,
                  });
                  setLinkTarget(null);
                },
              });
            }}
            className="space-y-4"
          >
            <div>
              <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
              <NativeSelect value={linkStudentId} onChange={(e) => setLinkStudentId(e.target.value)}>
                {students.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}
              </NativeSelect>
            </div>
            <div>
              <Label>{language === 'ar' ? 'صلة القرابة' : 'Relationship'}</Label>
              <NativeSelect value={linkRel} onChange={(e) => setLinkRel(e.target.value as typeof linkRel)}>
                <option value="father">{language === 'ar' ? 'الأب' : 'Father'}</option>
                <option value="mother">{language === 'ar' ? 'الأم' : 'Mother'}</option>
                <option value="legal_guardian">{language === 'ar' ? 'ولي أمر قانوني' : 'Legal Guardian'}</option>
              </NativeSelect>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLinkTarget(null)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
