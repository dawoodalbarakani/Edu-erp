import type {
  AuditEntry,
  Branch,
  FeePlan,
  Invoice,
  PurchaseOrder,
  StaffMember,
  Student,
} from '@manara/domain';
import type { ObjectHeaderFacetItem, ObjectMessageItem, ObjectTimelineEntry } from '@manara/ui';

export type ErpInspectableKind = 'branch' | 'po' | 'fee_plan';

export interface ErpInspectableRef {
  kind: ErpInspectableKind;
  id: string;
}

export interface LiveBranchMetrics {
  activeStudents: number;
  staffCount: number;
  occupancyPercent: number;
  billedTotal: number;
  collectedTotal: number;
  monthlyPayroll: number;
}

export interface LiveFeePlanMetrics {
  matchedInvoicesCount: number;
  billedTotal: number;
  collectedTotal: number;
  collectionPercent: number;
  matchedStudentsCount: number;
}

export interface PurchaseOrderDraftValues {
  vendorAr: string;
  vendorEn: string;
  branchId: string;
  category: string;
  amount: number;
  requestedDate: string;
  status: PurchaseOrder['status'];
}

export interface BranchDraftValues {
  code: string;
  nameAr: string;
  nameEn: string;
  cityAr: string;
  cityEn: string;
  principalAr: string;
  principalEn: string;
  phone: string;
  capacity: number;
  defaultLanguage: Branch['defaultLanguage'];
  status: Branch['status'];
  stagesAr: string;
  stagesEn: string;
}

export interface FeePlanDraftValues {
  code: string;
  branchId: string;
  gradeLevel: string;
  category: FeePlan['category'];
  nameAr: string;
  nameEn: string;
  annualAmount: number;
  installmentsCount: number;
  term: string;
  siblingDiscountPercent: number;
  autoGenerateOnEnroll: boolean;
  active: boolean;
}

export function computeLiveBranchMetrics(
  branch: Branch,
  students: readonly Student[],
  staff: readonly StaffMember[],
  invoices: readonly Invoice[]
): LiveBranchMetrics {
  const branchStudents = students.filter((s) => s.branchId === branch.id && s.status === 'active');
  const branchStaff = staff.filter((m) => m.branchId === branch.id && m.status !== 'inactive');
  const branchInvoices = invoices.filter((inv) => inv.branchId === branch.id);

  const billedTotal = branchInvoices.reduce((sum, inv) => sum + Math.max(0, inv.amount - inv.discount), 0);
  const collectedTotal = branchInvoices.reduce((sum, inv) => sum + Math.max(0, inv.paidAmount), 0);
  const monthlyPayroll = branchStaff.reduce(
    (sum, m) => sum + Math.max(0, m.baseSalary + m.allowances - m.deductions),
    0
  );
  const occupancyPercent =
    branch.capacity > 0 ? Math.min(100, Math.round((branchStudents.length / branch.capacity) * 100)) : 0;

  return {
    activeStudents: branchStudents.length,
    staffCount: branchStaff.length,
    occupancyPercent,
    billedTotal,
    collectedTotal,
    monthlyPayroll,
  };
}

export function computeLiveFeePlanMetrics(
  plan: FeePlan,
  invoices: readonly Invoice[],
  students: readonly Student[]
): LiveFeePlanMetrics {
  const matchedInvoices = invoices.filter(
    (inv) =>
      inv.feePlanId === plan.id ||
      (inv.branchId === plan.branchId && inv.category === plan.category && inv.term === plan.term)
  );
  const billedTotal = matchedInvoices.reduce((sum, inv) => sum + Math.max(0, inv.amount - inv.discount), 0);
  const collectedTotal = matchedInvoices.reduce((sum, inv) => sum + Math.max(0, inv.paidAmount), 0);
  const collectionPercent = billedTotal > 0 ? Math.min(100, Math.round((collectedTotal / billedTotal) * 100)) : 0;
  const matchedStudentsCount = students.filter(
    (s) => s.status === 'active' && s.branchId === plan.branchId && s.gradeLevel === plan.gradeLevel
  ).length;

  return {
    matchedInvoicesCount: matchedInvoices.length,
    billedTotal,
    collectedTotal,
    collectionPercent,
    matchedStudentsCount,
  };
}

export function buildBranchObjectFacets(
  branch: Branch,
  metrics: LiveBranchMetrics,
  language: 'ar' | 'en'
): ObjectHeaderFacetItem[] {
  const isAr = language === 'ar';
  return [
    {
      id: 'branch-kpi-collection',
      kind: 'datapoint',
      label: isAr ? 'التحصيل الفعلي للفرع' : 'Branch Fee Collection',
      value: metrics.collectedTotal.toLocaleString('en-US'),
      unit: branch.currency,
      delta: `${metrics.activeStudents} ${isAr ? 'طالب' : 'Students'}`,
      deltaDirection: 'up',
      tone: 'primary',
      hint: isAr
        ? `من أصل ${metrics.billedTotal.toLocaleString('en-US')} ${branch.currency} مفوترة`
        : `of ${metrics.billedTotal.toLocaleString('en-US')} ${branch.currency} billed`,
    },
    {
      id: 'branch-progress-capacity',
      kind: 'progress',
      label: isAr ? 'إشغال الطاقة الاستيعابية' : 'Campus Seat Utilization',
      value: metrics.activeStudents,
      target: Math.max(1, branch.capacity),
      unit: isAr ? 'مقعد' : 'Seats',
      tone: metrics.occupancyPercent >= 80 ? 'success' : 'primary',
      hint: isAr ? 'الطلاب المنتظمون حالياً' : 'Active enrolled cohort',
    },
    {
      id: 'branch-rating-readiness',
      kind: 'rating',
      label: isAr ? 'مؤشر الكوادر والتشغيل' : 'Operational Staffing',
      score: Math.min(5, Math.max(3.5, Number((3.8 + metrics.staffCount * 0.25).toFixed(1)))),
      maxScore: 5,
      countLabel: `${metrics.staffCount} ${isAr ? 'موظف نشط' : 'active staff'}`,
    },
    {
      id: 'branch-form-ref',
      kind: 'form',
      label: isAr ? 'بطاقة تعريف الفرع' : 'Campus Identity',
      entries: [
        { label: isAr ? 'الرمز:' : 'Code:', value: branch.code, ltr: true },
        { label: isAr ? 'المدينة:' : 'City:', value: isAr ? branch.cityAr : branch.cityEn },
        { label: isAr ? 'اللغة:' : 'Lang:', value: branch.defaultLanguage === 'ar' ? 'العربية (RTL)' : 'English (LTR)' },
      ],
    },
    {
      id: 'branch-contact-principal',
      kind: 'contact',
      label: isAr ? 'مدير المجمع / الفرع' : 'Branch Principal',
      name: isAr ? branch.principalAr : branch.principalEn,
      role: isAr ? branch.stagesAr : branch.stagesEn,
      phone: branch.phone,
    },
  ];
}

export function buildPurchaseOrderFacets(
  po: PurchaseOrder,
  branch: Branch | undefined,
  currency: string,
  budgetCeiling: number,
  language: 'ar' | 'en'
): ObjectHeaderFacetItem[] {
  const isAr = language === 'ar';
  const ratio = budgetCeiling > 0 ? po.amount / budgetCeiling : 0;
  return [
    {
      id: 'po-kpi-amount',
      kind: 'datapoint',
      label: isAr ? 'إجمالي قيمة أمر الشراء' : 'Purchase Order Value',
      value: po.amount.toLocaleString('en-US'),
      unit: currency,
      tone: 'primary',
      hint: isAr ? `تاريخ الطلب: ${po.requestedDate}` : `Requested ${po.requestedDate}`,
    },
    {
      id: 'po-progress-budget',
      kind: 'progress',
      label: isAr ? 'حصة سقف المشتريات للفرع' : 'Branch Procurement Cap',
      value: po.amount,
      target: Math.max(po.amount, budgetCeiling),
      unit: currency,
      tone: ratio > 0.85 ? 'warning' : 'success',
      hint: isAr ? 'ضمن الموازنة التشغيلية' : 'Allocated category cap',
    },
    {
      id: 'po-rating-compliance',
      kind: 'rating',
      label: isAr ? 'جاهزية الاعتماد والمطابقة' : 'Procurement Compliance',
      score: po.status === 'received' ? 5 : po.status === 'approved' ? 4.8 : po.status === 'pending' ? 4.2 : 3.6,
      maxScore: 5,
      countLabel: isAr ? po.category : po.category,
    },
    {
      id: 'po-form-meta',
      kind: 'form',
      label: isAr ? 'بيانات التوريد المرجعية' : 'Procurement Reference',
      entries: [
        { label: isAr ? 'رقم الأمر:' : 'PO #:', value: po.poNo, ltr: true },
        { label: isAr ? 'الفرع:' : 'Branch:', value: branch ? (isAr ? branch.nameAr : branch.nameEn) : po.branchId },
        { label: isAr ? 'التاريخ:' : 'Date:', value: po.requestedDate, ltr: true },
      ],
    },
    {
      id: 'po-contact-vendor',
      kind: 'contact',
      label: isAr ? 'المورد المعتمد' : 'Contracted Vendor',
      name: isAr ? po.vendorAr : po.vendorEn,
      role: po.category,
      phone: branch?.phone,
    },
  ];
}

export function buildFeePlanFacets(
  plan: FeePlan,
  branch: Branch | undefined,
  metrics: LiveFeePlanMetrics,
  currency: string,
  language: 'ar' | 'en'
): ObjectHeaderFacetItem[] {
  const isAr = language === 'ar';
  return [
    {
      id: 'fp-kpi-annual',
      kind: 'datapoint',
      label: isAr ? 'القيمة السنوية للخطة' : 'Annual Plan Fee',
      value: plan.annualAmount.toLocaleString('en-US'),
      unit: currency,
      delta: `${plan.installmentsCount}x`,
      deltaDirection: 'up',
      tone: 'primary',
      hint: isAr ? `خصم الإخوة ${plan.siblingDiscountPercent}%` : `${plan.siblingDiscountPercent}% sibling discount`,
    },
    {
      id: 'fp-progress-collection',
      kind: 'progress',
      label: isAr ? 'تحصيل الفواتير المطابقة' : 'Matched Invoice Collection',
      value: metrics.collectedTotal,
      target: Math.max(1, metrics.billedTotal || plan.annualAmount),
      unit: currency,
      tone: metrics.collectionPercent >= 75 ? 'success' : 'warning',
      hint: `${metrics.matchedInvoicesCount} ${isAr ? 'فاتورة' : 'invoices'}`,
    },
    {
      id: 'fp-rating-automation',
      kind: 'rating',
      label: isAr ? 'أتمتة الفوترة بالخطة' : 'Billing Automation Readiness',
      score: plan.autoGenerateOnEnroll ? 4.9 : 3.8,
      maxScore: 5,
      countLabel: `${metrics.matchedStudentsCount} ${isAr ? 'طالب بالصف' : 'cohort students'}`,
    },
    {
      id: 'fp-form-rules',
      kind: 'form',
      label: isAr ? 'قواعد الاستحقاق' : 'Schedule Policy',
      entries: [
        { label: isAr ? 'الرمز:' : 'Code:', value: plan.code, ltr: true },
        { label: isAr ? 'الصف:' : 'Grade:', value: plan.gradeLevel, ltr: true },
        { label: isAr ? 'الفصل:' : 'Term:', value: plan.term },
      ],
    },
    {
      id: 'fp-contact-branch',
      kind: 'contact',
      label: isAr ? 'الفرع المشمول' : 'Assigned Campus',
      name: branch ? (isAr ? branch.nameAr : branch.nameEn) : plan.branchId,
      role: branch ? (isAr ? branch.principalAr : branch.principalEn) : plan.category,
      phone: branch?.phone,
    },
  ];
}

export function validateBranchDraft(
  draft: BranchDraftValues,
  language: 'ar' | 'en'
): ObjectMessageItem[] {
  const isAr = language === 'ar';
  const messages: ObjectMessageItem[] = [];
  if (!draft.code.trim()) {
    messages.push({
      id: 'err-branch-code',
      severity: 'error',
      title: isAr ? 'رمز الفرع مطلوب' : 'Branch code is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'رمز الفرع' : 'Branch Code',
    });
  }
  const titleVal = isAr ? draft.nameAr : draft.nameEn;
  if (!titleVal.trim()) {
    messages.push({
      id: 'err-branch-name',
      severity: 'error',
      title: isAr ? 'اسم الفرع مطلوب' : 'Branch name is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'اسم الفرع' : 'Branch Name',
    });
  }
  if (!Number.isFinite(draft.capacity) || draft.capacity < 50) {
    messages.push({
      id: 'err-branch-capacity',
      severity: 'error',
      title: isAr ? 'السعة الاستيعابية يجب ألا تقل عن 50 مقعداً' : 'Campus capacity must be at least 50 seats',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'السعة الاستيعابية' : 'Seat Capacity',
    });
  }
  if (messages.length === 0) {
    messages.push({
      id: 'ok-branch',
      severity: 'success',
      title: isAr ? 'بيانات الفرع مكتملة وجاهزة للحفظ' : 'Branch profile validated and ready to save',
      sectionId: 'section-general',
    });
  }
  return messages;
}

export function validatePurchaseOrderDraft(
  draft: PurchaseOrderDraftValues,
  language: 'ar' | 'en'
): ObjectMessageItem[] {
  const isAr = language === 'ar';
  const messages: ObjectMessageItem[] = [];
  const vendorVal = isAr ? draft.vendorAr : draft.vendorEn;
  if (!vendorVal.trim()) {
    messages.push({
      id: 'err-po-vendor',
      severity: 'error',
      title: isAr ? 'اسم المورد مطلوب' : 'Vendor name is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'المورد' : 'Vendor',
    });
  }
  if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
    messages.push({
      id: 'err-po-amount',
      severity: 'error',
      title: isAr ? 'قيمة أمر الشراء يجب أن تكون أكبر من صفر' : 'Purchase order amount must be greater than zero',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'القيمة الإجمالية' : 'Order Amount',
    });
  }
  if (!draft.category.trim()) {
    messages.push({
      id: 'err-po-category',
      severity: 'error',
      title: isAr ? 'فئة المشتريات مطلوبة' : 'Procurement category is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'الفئة' : 'Category',
    });
  }
  if (draft.status === 'draft') {
    messages.push({
      id: 'warn-po-draft',
      severity: 'warning',
      title: isAr ? 'أمر الشراء لا يزال في حالة مسودة ولم يرفع للاعتماد' : 'Purchase order is still in draft workflow stage',
      sectionId: 'section-general',
    });
  }
  if (!messages.some((m) => m.severity === 'error')) {
    messages.push({
      id: 'ok-po',
      severity: 'success',
      title: isAr ? 'أمر الشراء مستوفٍ للشروط وجاهز للحفظ' : 'Purchase order validated and ready to commit',
      sectionId: 'section-general',
    });
  }
  return messages;
}

export function validateFeePlanDraft(
  draft: FeePlanDraftValues,
  language: 'ar' | 'en'
): ObjectMessageItem[] {
  const isAr = language === 'ar';
  const messages: ObjectMessageItem[] = [];
  if (!draft.code.trim()) {
    messages.push({
      id: 'err-fp-code',
      severity: 'error',
      title: isAr ? 'رمز الخطة المالية مطلوب' : 'Fee plan code is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'رمز الخطة' : 'Plan Code',
    });
  }
  const titleVal = isAr ? draft.nameAr : draft.nameEn;
  if (!titleVal.trim()) {
    messages.push({
      id: 'err-fp-name',
      severity: 'error',
      title: isAr ? 'اسم الخطة المالية مطلوب' : 'Fee plan name is required',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'اسم الخطة' : 'Plan Name',
    });
  }
  if (!Number.isFinite(draft.annualAmount) || draft.annualAmount <= 0) {
    messages.push({
      id: 'err-fp-amount',
      severity: 'error',
      title: isAr ? 'الرسوم السنوية يجب أن تكون موجبة' : 'Annual fee amount must be greater than zero',
      sectionId: 'section-general',
      fieldLabel: isAr ? 'القيمة السنوية' : 'Annual Amount',
    });
  }
  if (messages.length === 0) {
    messages.push({
      id: 'ok-fp',
      severity: 'success',
      title: isAr ? 'الخطة المالية جاهزة للتطبيق التلقائي' : 'Fee plan validated and ready to save',
      sectionId: 'section-general',
    });
  }
  return messages;
}

export function filterEntityAuditTimeline(
  auditLogs: readonly AuditEntry[],
  entityIds: readonly string[],
  branchId: string,
  language: 'ar' | 'en'
): ObjectTimelineEntry[] {
  const isAr = language === 'ar';
  const normalizedIds = entityIds.map((x) => x.toLowerCase());
  const relevant = auditLogs.filter((entry) => {
    const entityMatch = normalizedIds.some((id) => entry.entityId.toLowerCase() === id);
    const branchMatch = branchId && entry.branchId === branchId;
    return entityMatch || branchMatch;
  });

  return relevant.slice(0, 12).map((entry) => {
    const isApproval =
      entry.action.includes('APPROVE') || entry.action.includes('ENROLL') || entry.action.includes('PUBLISH');
    const isEdit = entry.action.includes('UPDATE') || entry.action.includes('CREATE');
    return {
      id: entry.id,
      timestamp: entry.timestamp,
      actor: entry.actorName,
      action: entry.action.replace(/_/g, ' '),
      note: isAr && entry.summaryAr ? entry.summaryAr : entry.summary,
      category: isApproval ? 'approval' : isEdit ? 'edit' : 'system',
      tone: isApproval ? 'success' : isEdit ? 'primary' : 'info',
    };
  });
}

export function buildObjectDeepLinkSearch(ref: ErpInspectableRef | null): string {
  if (!ref) return '';
  const params = new URLSearchParams();
  params.set('kind', ref.kind);
  params.set('id', ref.id);
  return `?${params.toString()}`;
}

export function parseObjectDeepLinkSearch(search: string): ErpInspectableRef | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const kind = params.get('kind');
  const id = params.get('id');
  if (!id) return null;
  if (kind === 'branch' || kind === 'po' || kind === 'fee_plan') {
    return { kind, id };
  }
  return null;
}
