'use client';

import * as React from 'react';
import {
  BadgeCheck, CheckCircle2, ClipboardCheck, Eye, FileCheck2, FileText, IdCard, Plus, ShieldCheck, Trash2,
} from 'lucide-react';
import {
  Button, Card, CardContent, Dialog, DialogContent, Input, KpiTile, Label, NativeSelect,
  PageHeader, StatusText, Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/primitives';
import { filterByBranch, formatCurrency, formatNumber, validateUploadFile, type Student } from '@manara/domain';
import {
  computeClearanceReadiness,
  computeOfficialTranscript,
  generateStudentIdCardPayload,
  type ClearanceReadinessResult,
  type OfficialTranscriptSummary,
  type StudentClearance,
  type StudentDocumentRecord,
  type StudentIdCardPayload,
} from '@manara/sis';
import { DataTable, type DataColumn } from '@/components/erp/data-table';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useErp } from '@/components/erp/store';
import { DOC_CATEGORIES, DOC_CATEGORY_LABELS } from '@/components/erp/views/admissions/admission-labels';
import { useSis } from '../hooks/use-sis-store';
import { SisSubnav } from './sis-subnav';
import { OfficialTranscriptDialog, StudentIdCardDialog } from './student-printables';

interface ClearanceRow {
  id: string;
  student: Student;
  clearance: StudentClearance | null;
  readiness: ClearanceReadinessResult;
}

export function DocumentsPage() {
  const { language, t, organization, branches, students, guardians, grades, invoices, selectedBranchId, openStudent360 } = useErp();
  const {
    studentDocuments, clearances, healthProfiles,
    addStudentDocument, verifyStudentDocument, deleteStudentDocument, updateClearance,
  } = useSis();
  const { confirmOperation } = useOperationConfirm();

  const scopedStudents = React.useMemo(() => filterByBranch(students, selectedBranchId), [selectedBranchId, students]);
  const studentMap = React.useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const branchMap = React.useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const scopedDocs = React.useMemo(() => filterByBranch(studentDocuments, selectedBranchId), [selectedBranchId, studentDocuments]);
  const [docStatusFilter, setDocStatusFilter] = React.useState<'all' | 'pending' | 'verified' | 'rejected'>('all');
  const filteredDocs = React.useMemo(
    () => (docStatusFilter === 'all' ? scopedDocs : scopedDocs.filter((d) => d.status === docStatusFilter)),
    [docStatusFilter, scopedDocs]
  );

  const clearanceRows: ClearanceRow[] = React.useMemo(() => {
    return scopedStudents.map((student) => {
      const clearance = clearances.find((c) => c.studentId === student.id) ?? null;
      const stuDocs = studentDocuments.filter((d) => d.studentId === student.id);
      const stuInvoices = invoices.filter((i) => i.studentId === student.id);
      const readiness = computeClearanceReadiness({ student, invoices: stuInvoices, documents: stuDocs, clearance });
      return { id: student.id, student, clearance, readiness };
    });
  }, [clearances, invoices, scopedStudents, studentDocuments]);

  const pendingDocsCount = React.useMemo(() => scopedDocs.filter((d) => d.status === 'pending').length, [scopedDocs]);
  const clearedCount = React.useMemo(() => clearanceRows.filter((r) => r.clearance?.status === 'cleared').length, [clearanceRows]);
  const blockedCount = React.useMemo(() => clearanceRows.filter((r) => !r.readiness.readyForSignOff).length, [clearanceRows]);

  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [docForm, setDocForm] = React.useState({
    studentId: scopedStudents[0]?.id || students[0]?.id || '',
    category: 'transcript' as StudentDocumentRecord['category'],
    titleAr: '',
    titleEn: '',
    fileName: 'student-document.pdf',
    sizeBytes: 185000,
    restricted: false,
  });

  const [editingClearance, setEditingClearance] = React.useState<ClearanceRow | null>(null);
  const [clearanceDraft, setClearanceDraft] = React.useState<{
    purpose: StudentClearance['purpose'];
    libraryCleared: boolean;
    financeCleared: boolean;
    facilitiesCleared: boolean;
    registrarCleared: boolean;
    notes: string;
  }>({
    purpose: 'annual_promotion',
    libraryCleared: false,
    financeCleared: false,
    facilitiesCleared: false,
    registrarCleared: false,
    notes: '',
  });

  const [transcriptPreview, setTranscriptPreview] = React.useState<OfficialTranscriptSummary | null>(null);
  const [idCardPreview, setIdCardPreview] = React.useState<StudentIdCardPayload | null>(null);

  const openClearanceModal = (row: ClearanceRow) => {
    setEditingClearance(row);
    setClearanceDraft({
      purpose: row.clearance?.purpose || 'annual_promotion',
      libraryCleared: Boolean(row.clearance?.libraryCleared),
      financeCleared: row.readiness.financeAutoCleared && Boolean(row.clearance?.financeCleared ?? true),
      facilitiesCleared: Boolean(row.clearance?.facilitiesCleared),
      registrarCleared: Boolean(row.clearance?.registrarCleared),
      notes: row.clearance?.notes || '',
    });
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateUploadFile(file);
    if (!check.valid) return;
    setDocForm((prev) => ({
      ...prev,
      fileName: check.sanitizedName,
      sizeBytes: file.size,
      titleEn: prev.titleEn || check.sanitizedName.replace(/\.[^.]+$/, ''),
      titleAr: prev.titleAr || check.sanitizedName.replace(/\.[^.]+$/, ''),
    }));
  };

  const docColumns: DataColumn<StudentDocumentRecord>[] = React.useMemo(() => [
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
      id: 'title',
      header: language === 'ar' ? 'المستند' : 'Document',
      accessor: (r) => (language === 'ar' ? r.titleAr : r.titleEn),
      cell: (r) => (
        <div>
          <div className="font-medium text-foreground">{language === 'ar' ? r.titleAr : r.titleEn}</div>
          <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">{r.fileName}</div>
        </div>
      ),
    },
    {
      id: 'uploadedAt',
      header: t.date,
      accessor: (r) => r.uploadedAt,
      cell: (r) => <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{r.uploadedAt}</span>,
    },
    {
      id: 'status',
      header: t.status,
      accessor: (r) => r.status,
      cell: (r) => (
        <StatusText
          tone={r.status === 'verified' ? 'success' : r.status === 'rejected' ? 'danger' : 'warning'}
          label={
            r.status === 'verified'
              ? (language === 'ar' ? 'معتمد' : 'Verified')
              : r.status === 'rejected'
                ? (language === 'ar' ? 'مرفوض' : 'Rejected')
                : (language === 'ar' ? 'بانتظار الاعتماد' : 'Pending Review')
          }
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status !== 'verified' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => confirmOperation({
                title: language === 'ar' ? 'تأكيد اعتماد المستند' : 'Confirm Document Verification',
                description: language === 'ar'
                  ? `هل تريد اعتماد المستند "${r.titleAr}" بشكل رسمي؟`
                  : `Verify document "${r.titleEn}"?`,
                confirmLabel: language === 'ar' ? 'اعتماد' : 'Verify',
                destructive: false,
                onConfirm: () => verifyStudentDocument(r.id, 'verified'),
              })}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'اعتماد' : 'Verify'}</span>
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive"
            onClick={() => confirmOperation({
              title: language === 'ar' ? 'تأكيد حذف المستند' : 'Confirm Delete Document',
              description: language === 'ar'
                ? `هل أنت متأكد من حذف المستند "${r.titleAr}" من خزنة الطالب؟`
                : `Permanently delete document "${r.titleEn}"?`,
              confirmLabel: t.delete,
              destructive: true,
              onConfirm: () => deleteStudentDocument(r.id),
            })}
            aria-label={t.delete}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [confirmOperation, deleteStudentDocument, language, openStudent360, studentMap, t, verifyStudentDocument]);

  const clearanceColumns: DataColumn<ClearanceRow>[] = React.useMemo(() => [
    {
      id: 'student',
      header: t.students.name,
      accessor: (r) => (language === 'ar' ? r.student.nameAr : r.student.nameEn),
      sortable: true,
      cell: (r) => (
        <div>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); openStudent360(r.student.id); }}
            className="font-medium text-foreground hover:text-primary hover:underline text-start cursor-pointer"
          >
            {language === 'ar' ? r.student.nameAr : r.student.nameEn}
          </button>
          <div dir="ltr" className="text-[11px] font-mono text-muted-foreground text-start">{r.student.studentNo} · {r.student.gradeLevel}</div>
        </div>
      ),
    },
    {
      id: 'balance',
      header: language === 'ar' ? 'الرصيد المالي' : 'Finance Balance',
      accessor: (r) => r.readiness.outstandingFinanceBalance,
      align: 'end',
      cell: (r) => (
        <span className={r.readiness.financeAutoCleared ? 'tabular-nums text-[var(--success)]' : 'tabular-nums font-semibold text-[var(--danger)]'}>
          {formatCurrency(r.readiness.outstandingFinanceBalance, organization.currency, language)}
        </span>
      ),
    },
    {
      id: 'blockers',
      header: language === 'ar' ? 'العوائق / الحالة التفصيلية' : 'Checklist Blockers',
      accessor: (r) => r.readiness.blockingReasonsEn.join(', '),
      cell: (r) => {
        const list = language === 'ar' ? r.readiness.blockingReasonsAr : r.readiness.blockingReasonsEn;
        return list.length === 0 ? (
          <span className="text-xs text-[var(--success)]">{language === 'ar' ? 'جميع الأقسام مكتملة' : 'All departments cleared'}</span>
        ) : (
          <span className="text-xs text-muted-foreground">{list[0]}</span>
        );
      },
    },
    {
      id: 'status',
      header: t.status,
      accessor: (r) => r.clearance?.status || (r.readiness.readyForSignOff ? 'ready' : 'pending'),
      cell: (r) => (
        <StatusText
          tone={r.clearance?.status === 'cleared' ? 'success' : r.readiness.readyForSignOff ? 'primary' : 'warning'}
          label={
            r.clearance?.status === 'cleared'
              ? (language === 'ar' ? 'مخلى ومعتمد' : 'Cleared')
              : r.readiness.readyForSignOff
                ? (language === 'ar' ? 'جاهز للاعتماد' : 'Ready')
                : (language === 'ar' ? 'قيد الاستكمال' : 'Pending')
          }
        />
      ),
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => openClearanceModal(r)}>
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'مراجعة وإخلاء' : 'Checklist'}</span>
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openStudent360(r.student.id)} aria-label="Open 360">
            <Eye className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ], [language, openStudent360, organization.currency, t]);

  const printableColumns: DataColumn<Student>[] = React.useMemo(() => [
    {
      id: 'studentNo',
      header: t.students.studentNo,
      accessor: (r) => r.studentNo,
      cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.studentNo}</span>,
    },
    {
      id: 'name',
      header: t.students.name,
      accessor: (r) => (language === 'ar' ? r.nameAr : r.nameEn),
      cell: (r) => (
        <div>
          <div className="font-medium text-foreground">{language === 'ar' ? r.nameAr : r.nameEn}</div>
          <div dir="ltr" className="text-xs text-muted-foreground text-start">{r.gradeLevel} · {r.section}</div>
        </div>
      ),
    },
    {
      id: 'gpa',
      header: t.students.gpa,
      accessor: (r) => r.gpa,
      align: 'end',
      cell: (r) => <span className="font-medium tabular-nums">{formatNumber(r.gpa, language, 2)}</span>,
    },
    {
      id: 'actions',
      header: t.actions,
      align: 'end',
      cell: (r) => (
        <div className="inline-flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTranscriptPreview(computeOfficialTranscript({
              student: r,
              grades,
              branch: branchMap.get(r.branchId),
              academicYear: organization.academicYear,
            }))}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'كشف الدرجات' : 'Transcript'}</span>
          </Button>
          <Button
            size="sm"
            onClick={() => setIdCardPreview(generateStudentIdCardPayload({
              student: r,
              branch: branchMap.get(r.branchId),
              guardians,
              healthProfile: healthProfiles.find((h) => h.studentId === r.id) ?? null,
              academicYear: organization.academicYear,
            }))}
          >
            <IdCard className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'بطاقة الطالب' : 'ID Card'}</span>
          </Button>
        </div>
      ),
    },
  ], [branchMap, grades, guardians, healthProfiles, language, organization.academicYear, t]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={language === 'ar' ? 'خزنة الوثائق، إخلاء الطرف، والشهادات والبطاقات' : 'Student Vault, Clearance, Transcripts & ID Cards'}
        subtitle={language === 'ar' ? 'مراجعة وثائق الطلاب، التحقق الآلي من براءة الذمة المالية، وإصدار السجلات الأكاديمية وبطاقات الهوية' : 'Verify student vault documents, enforce multi-department clearance gates, and print bilingual transcripts & ID cards'}
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{language === 'ar' ? 'رفع مستند طلابي' : 'Add Student Document'}</span>
          </Button>
        }
      />

      <SisSubnav />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile label={language === 'ar' ? 'إجمالي مستندات الطلاب' : 'Vault Documents'} value={String(scopedDocs.length)} icon={FileCheck2} />
        <KpiTile
          label={language === 'ar' ? 'مستندات بانتظار الاعتماد' : 'Pending Verification'}
          value={String(pendingDocsCount)}
          icon={BadgeCheck}
          tone={pendingDocsCount > 0 ? 'warning' : 'success'}
        />
        <KpiTile
          label={language === 'ar' ? 'طلاب مخلو الطرف' : 'Signed-Off Clearances'}
          value={String(clearedCount)}
          icon={CheckCircle2}
          tone="success"
        />
        <KpiTile
          label={language === 'ar' ? 'ملفات ذات عوائق مالية/مكتبية' : 'Pending Clearance Items'}
          value={String(blockedCount)}
          icon={ShieldCheck}
          tone={blockedCount > 0 ? 'warning' : 'success'}
        />
      </div>

      <Tabs defaultValue="vault">
        <TabsList>
          <TabsTrigger value="vault">{language === 'ar' ? 'خزنة مستندات الطلاب' : 'Student Document Vault'}</TabsTrigger>
          <TabsTrigger value="clearance">{language === 'ar' ? 'سجل إخلاء الطرف' : 'Departmental Clearance'}</TabsTrigger>
          <TabsTrigger value="printables">{language === 'ar' ? 'كشوف الدرجات والبطاقات' : 'Transcripts & ID Cards'}</TabsTrigger>
        </TabsList>

        <TabsContent value="vault">
          <DataTable
            data={filteredDocs}
            columns={docColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو اسم المستند...' : 'Search student or document title...'}
            searchAccessor={(r) => {
              const s = studentMap.get(r.studentId);
              return `${s?.nameAr || ''} ${s?.nameEn || ''} ${r.titleAr} ${r.titleEn} ${r.fileName}`;
            }}
            onRowClick={(r) => openStudent360(r.studentId)}
            exportFilename="manara-student-documents"
            toolbarRight={
              <div className="w-40">
                <NativeSelect value={docStatusFilter} onChange={(e) => setDocStatusFilter(e.target.value as typeof docStatusFilter)} className="h-8 text-xs">
                  <option value="all">{t.filterAll}</option>
                  <option value="pending">{language === 'ar' ? 'بانتظار الاعتماد' : 'Pending'}</option>
                  <option value="verified">{language === 'ar' ? 'معتمد' : 'Verified'}</option>
                  <option value="rejected">{language === 'ar' ? 'مرفوض' : 'Rejected'}</option>
                </NativeSelect>
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="clearance">
          <DataTable
            data={clearanceRows}
            columns={clearanceColumns}
            searchPlaceholder={language === 'ar' ? 'ابحث باسم الطالب أو الرقم الطلابي...' : 'Search student name or ID...'}
            searchAccessor={(r) => `${r.student.nameAr} ${r.student.nameEn} ${r.student.studentNo}`}
            onRowClick={(r) => openClearanceModal(r)}
            exportFilename="manara-student-clearances"
          />
        </TabsContent>

        <TabsContent value="printables">
          <DataTable
            data={scopedStudents}
            columns={printableColumns}
            searchPlaceholder={t.students.search}
            searchAccessor={(r) => `${r.nameAr} ${r.nameEn} ${r.studentNo}`}
            onRowClick={(r) => openStudent360(r.id)}
            exportFilename="manara-student-printables"
          />
        </TabsContent>
      </Tabs>

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة مستند إلى خزنة الطالب' : 'Upload Student Document'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = studentMap.get(docForm.studentId);
              if (!stu) return;
              confirmOperation({
                title: language === 'ar' ? 'تأكيد رفع المستند' : 'Confirm Document Upload',
                description: language === 'ar'
                  ? `سيتم إضافة المستند "${docForm.titleAr || docForm.titleEn}" إلى خزنة الطالب "${stu.nameAr}".`
                  : `Add document "${docForm.titleEn}" to "${stu.nameEn}"?`,
                confirmLabel: t.save,
                destructive: false,
                onConfirm: async () => {
                  await addStudentDocument({
                    studentId: stu.id,
                    branchId: stu.branchId,
                    category: docForm.category,
                    titleEn: docForm.titleEn,
                    titleAr: docForm.titleAr || docForm.titleEn,
                    fileName: docForm.fileName,
                    mimeType: 'application/pdf',
                    sizeBytes: docForm.sizeBytes,
                    uploadedAt: new Date().toISOString().slice(0, 10),
                    uploadedBy: language === 'ar' ? 'شؤون الطلاب' : 'Registrar Office',
                    status: 'pending',
                    restricted: docForm.restricted,
                  });
                  setUploadOpen(false);
                },
              });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>{language === 'ar' ? 'الطالب' : 'Student'}</Label>
                <NativeSelect value={docForm.studentId} onChange={(e) => setDocForm((p) => ({ ...p, studentId: e.target.value }))}>
                  {scopedStudents.map((s) => <option key={s.id} value={s.id}>{language === 'ar' ? s.nameAr : s.nameEn} ({s.studentNo})</option>)}
                </NativeSelect>
              </div>
              <div>
                <Label>{language === 'ar' ? 'التصنيف' : 'Category'}</Label>
                <NativeSelect value={docForm.category} onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value as StudentDocumentRecord['category'] }))}>
                  {DOC_CATEGORIES.map((cat) => <option key={cat} value={cat}>{language === 'ar' ? DOC_CATEGORY_LABELS[cat].ar : DOC_CATEGORY_LABELS[cat].en}</option>)}
                </NativeSelect>
              </div>
              <div><Label>{language === 'ar' ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label><Input value={docForm.titleAr} onChange={(e) => setDocForm((p) => ({ ...p, titleAr: e.target.value }))} required /></div>
              <div><Label>{language === 'ar' ? 'العنوان (إنجليزي)' : 'Title (English)'}</Label><Input dir="ltr" value={docForm.titleEn} onChange={(e) => setDocForm((p) => ({ ...p, titleEn: e.target.value }))} required /></div>
            </div>
            <div>
              <Label>{language === 'ar' ? 'ملف المستند (PDF / صورة)' : 'File (PDF / Image)'}</Label>
              <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={handleFilePick} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setUploadOpen(false)}>{t.cancel}</Button>
              <Button type="submit">{t.save}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingClearance)} onOpenChange={(o) => !o && setEditingClearance(null)}>
        <DialogContent
          title={language === 'ar' ? 'إدارة قائمة إخلاء الطرف' : 'Student Departmental Clearance'}
          description={editingClearance ? `${language === 'ar' ? editingClearance.student.nameAr : editingClearance.student.nameEn} (${editingClearance.student.studentNo})` : ''}
        >
          {editingClearance ? (
            <div className="space-y-4">
              <div>
                <Label>{language === 'ar' ? 'غرض إخلاء الطرف' : 'Clearance Purpose'}</Label>
                <NativeSelect
                  value={clearanceDraft.purpose}
                  onChange={(e) => setClearanceDraft((p) => ({ ...p, purpose: e.target.value as StudentClearance['purpose'] }))}
                >
                  <option value="annual_promotion">{language === 'ar' ? 'ترفيع سنوي' : 'Annual Promotion'}</option>
                  <option value="branch_transfer">{language === 'ar' ? 'نقل فرع' : 'Branch Transfer'}</option>
                  <option value="graduation">{language === 'ar' ? 'تخرج' : 'Graduation'}</option>
                  <option value="withdrawal">{language === 'ar' ? 'انسحاب' : 'Withdrawal'}</option>
                </NativeSelect>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between rounded-md border border-border px-3 py-2.5 cursor-pointer">
                  <span>{language === 'ar' ? 'براءة ذمة المكتبة المدرسية' : 'Library Circulation Cleared'}</span>
                  <input type="checkbox" checked={clearanceDraft.libraryCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, libraryCleared: e.target.checked }))} />
                </label>
                <label className="flex items-center justify-between rounded-md border border-border px-3 py-2.5 cursor-pointer">
                  <span>
                    {language === 'ar' ? 'براءة الذمة المالية (المتبقي:' : 'Finance Cleared (Balance:'}{' '}
                    {formatCurrency(editingClearance.readiness.outstandingFinanceBalance, organization.currency, language)})
                  </span>
                  <input
                    type="checkbox"
                    checked={clearanceDraft.financeCleared && editingClearance.readiness.financeAutoCleared}
                    disabled={!editingClearance.readiness.financeAutoCleared}
                    onChange={(e) => setClearanceDraft((p) => ({ ...p, financeCleared: e.target.checked }))}
                  />
                </label>
                <label className="flex items-center justify-between rounded-md border border-border px-3 py-2.5 cursor-pointer">
                  <span>{language === 'ar' ? 'إخلاء طرف المرافق والخزائن' : 'Facilities & Lockers Cleared'}</span>
                  <input type="checkbox" checked={clearanceDraft.facilitiesCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, facilitiesCleared: e.target.checked }))} />
                </label>
                <label className="flex items-center justify-between rounded-md border border-border px-3 py-2.5 cursor-pointer">
                  <span>{language === 'ar' ? 'شؤون الطلاب والتسجيل' : 'Registrar Verification Cleared'}</span>
                  <input type="checkbox" checked={clearanceDraft.registrarCleared} onChange={(e) => setClearanceDraft((p) => ({ ...p, registrarCleared: e.target.checked }))} />
                </label>
              </div>
              {editingClearance.readiness.blockingReasonsEn.length > 0 ? (
                <Card>
                  <CardContent className="p-3 text-xs text-[var(--danger)] space-y-1">
                    {(language === 'ar' ? editingClearance.readiness.blockingReasonsAr : editingClearance.readiness.blockingReasonsEn).map((r, i) => (
                      <div key={i}>· {r}</div>
                    ))}
                  </CardContent>
                </Card>
              ) : null}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditingClearance(null)}>{t.cancel}</Button>
                <Button
                  variant="outline"
                  onClick={() => confirmOperation({
                    title: language === 'ar' ? 'تأكيد حفظ مسودة إخلاء الطرف' : 'Confirm Save Clearance Draft',
                    description: language === 'ar'
                      ? `هل تريد حفظ تحديثات إخلاء الطرف للطالب "${editingClearance.student.nameAr}"؟`
                      : `Save clearance checklist updates for "${editingClearance.student.nameEn}"?`,
                    confirmLabel: t.save,
                    destructive: false,
                    onConfirm: async () => {
                      await updateClearance({
                        studentId: editingClearance.student.id,
                        branchId: editingClearance.student.branchId,
                        academicYear: organization.academicYear,
                        ...clearanceDraft,
                        signOff: false,
                      });
                      setEditingClearance(null);
                    },
                  })}
                >
                  {t.save}
                </Button>
                <Button
                  onClick={() => confirmOperation({
                    title: language === 'ar' ? 'تأكيد الاعتماد النهائي لإخلاء الطرف' : 'Confirm Final Clearance Sign-Off',
                    description: language === 'ar'
                      ? `هل تريد اعتماد إخلاء الطرف النهائي للطالب "${editingClearance.student.nameAr}"؟`
                      : `Sign off final departmental clearance for "${editingClearance.student.nameEn}"?`,
                    confirmLabel: language === 'ar' ? 'اعتماد النهائي' : 'Sign Off',
                    destructive: false,
                    onConfirm: async () => {
                      await updateClearance({
                        studentId: editingClearance.student.id,
                        branchId: editingClearance.student.branchId,
                        academicYear: organization.academicYear,
                        ...clearanceDraft,
                        signOff: true,
                      });
                      setEditingClearance(null);
                    },
                  })}
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{language === 'ar' ? 'اعتماد النهائي' : 'Sign Off'}</span>
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <OfficialTranscriptDialog
        open={Boolean(transcriptPreview)}
        onOpenChange={(o) => !o && setTranscriptPreview(null)}
        transcript={transcriptPreview}
      />
      <StudentIdCardDialog
        open={Boolean(idCardPreview)}
        onOpenChange={(o) => !o && setIdCardPreview(null)}
        payload={idCardPreview}
      />
    </div>
  );
}
