'use client';

import * as React from 'react';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Layers,
  MessageSquarePlus,
  PackageCheck,
  Plus,
  Printer,
  ShieldCheck,
  ShoppingCart,
  Wallet,
} from 'lucide-react';
import { Button, Input } from '@/components/ui/primitives';
import {
  clearObjectDraft,
  loadObjectDraft,
  MessageStrip,
  ObjectFieldGrid,
  ObjectNumber,
  ObjectPageSubsection,
  ObjectStatus,
  ObjectTimeline,
  saveObjectDraft,
  UnifiedObjectPage,
  type ObjectFieldConfig,
  type ObjectHeaderFacetItem,
  type ObjectMessageItem,
  type ObjectPageEditMode,
  type ObjectPageNavigationMode,
  type ObjectTimelineEntry,
  type UnifiedObjectSectionItem,
} from '@manara/ui';
import { formatCurrency } from '@manara/domain';
import type { Branch, FeePlan, PurchaseOrder } from '@manara/domain';
import { useErp } from '../store';
import {
  buildBranchObjectFacets,
  buildFeePlanFacets,
  buildPurchaseOrderFacets,
  computeLiveBranchMetrics,
  computeLiveFeePlanMetrics,
  filterEntityAuditTimeline,
  validateBranchDraft,
  validateFeePlanDraft,
  validatePurchaseOrderDraft,
  type BranchDraftValues,
  type ErpInspectableKind,
  type FeePlanDraftValues,
  type PurchaseOrderDraftValues,
} from './object-page-adapters';

interface ErpObjectLineItem {
  id: string;
  code: string;
  titleEn: string;
  titleAr: string;
  quantity: number;
  unitAmount: number;
  verified: boolean;
}

interface ErpObjectDocumentItem {
  id: string;
  titleEn: string;
  titleAr: string;
  fileType: string;
  updatedAt: string;
  verified: boolean;
}

interface ErpTimelineEntry extends ObjectTimelineEntry {
  actorAr?: string;
  actionAr?: string;
  noteAr?: string;
}

interface ErpBusinessObjectRecord {
  id: string;
  code: string;
  category: 'agreement' | 'procurement' | 'campus';
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  statusTone: 'success' | 'warning' | 'primary';
  statusEn: string;
  statusAr: string;
  ownerEn: string;
  ownerAr: string;
  ownerRoleEn: string;
  ownerRoleAr: string;
  ownerPhone: string;
  ownerEmail: string;
  departmentEn: string;
  departmentAr: string;
  effectiveDate: string;
  budgetAmount: number;
  committedAmount: number;
  currency: string;
  complianceScore: number;
  autoApprove: boolean;
  paymentTerms: 'net_15' | 'net_30' | 'installments';
  notesEn: string;
  notesAr: string;
  lines: ErpObjectLineItem[];
  documents: ErpObjectDocumentItem[];
  timeline: ErpTimelineEntry[];
}

const INITIAL_OBJECTS: ErpBusinessObjectRecord[] = [
  {
    id: 'obj-tuition-409',
    code: 'OBJ-2026-409',
    category: 'agreement',
    titleEn: 'Annual Academic Tuition & Merit Grant Framework',
    titleAr: 'إطار الرسوم الدراسية والمنح الأكاديمية السنوي',
    subtitleEn: 'FY 2026–2027 Institutional Billing & Scholarship Policy',
    subtitleAr: 'سياسة الفوترة المؤسسية والمنح للعام الدراسي 2026–2027',
    statusTone: 'success',
    statusEn: 'Released & Active',
    statusAr: 'معتمد وسارٍ',
    ownerEn: 'Dr. Noura Al-Qahtani',
    ownerAr: 'د. نورة القحطاني',
    ownerRoleEn: 'VP Finance & Bursar',
    ownerRoleAr: 'نائب الرئيس للمالية والتحصيل',
    ownerPhone: '+966 11 490 2210',
    ownerEmail: 'bursar@manara-erp.edu',
    departmentEn: 'Student Revenue & Grants',
    departmentAr: 'إيرادات الطلاب والمنح',
    effectiveDate: '2026-09-01',
    budgetAmount: 245000,
    committedAmount: 198400,
    currency: 'SAR',
    complianceScore: 4.8,
    autoApprove: true,
    paymentTerms: 'installments',
    notesEn: 'Applies 15% early settlement discount and sibling tier adjustments across Riyadh and Jeddah campuses.',
    notesAr: 'يطبق خصم السداد المبكر بنسبة 15% وشرائح الإخوة عبر فروع الرياض وجدة.',
    lines: [
      { id: 'ln-1', code: 'FIN-101', titleEn: 'Senior High Tuition Base Schedule', titleAr: 'جدول الرسوم الأساسية للمرحلة الثانوية', quantity: 120, unitAmount: 1200, verified: true },
      { id: 'ln-2', code: 'FIN-204', titleEn: 'STEM Excellence Scholarship Allocation', titleAr: 'مخصص منحة التميز العلمي STEM', quantity: 24, unitAmount: 1500, verified: true },
      { id: 'ln-3', code: 'FIN-309', titleEn: 'Campus Transport & Lab Surcharge', titleAr: 'رسوم النقل المدرسي والمختبرات', quantity: 80, unitAmount: 230, verified: false },
    ],
    documents: [
      { id: 'doc-1', titleEn: 'Board Fee Schedule Resolution 2026', titleAr: 'قرار مجلس الإدارة لجدول الرسوم 2026', fileType: 'PDF · 1.4 MB', updatedAt: '2026-08-18', verified: true },
      { id: 'doc-2', titleEn: 'ZATCA E-Invoicing Phase 2 Annex', titleAr: 'ملحق الفوترة الإلكترونية المرحلة الثانية', fileType: 'PDF · 890 KB', updatedAt: '2026-08-22', verified: true },
      { id: 'doc-3', titleEn: 'Sibling Concession Verification Checklist', titleAr: 'قائمة التحقق من استحقاق خصم الإخوة', fileType: 'XLSX · 420 KB', updatedAt: '2026-09-02', verified: false },
    ],
    timeline: [
      {
        id: 'tl-1',
        timestamp: '2026-09-03 10:15',
        actor: 'Dr. Noura Al-Qahtani',
        actorAr: 'د. نورة القحطاني',
        action: 'Released active billing rules',
        actionAr: 'اعتماد ونشر قواعد الفوترة النشطة',
        note: 'Synchronized installment templates across 3 branches.',
        noteAr: 'تمت مزامنة قوالب الأقساط عبر 3 فروع.',
        category: 'approval',
        tone: 'success',
      },
      {
        id: 'tl-2',
        timestamp: '2026-08-29 14:40',
        actor: 'Tariq Al-Otaibi',
        actorAr: 'طارق العتيبي',
        action: 'Verified VAT exemption mapping',
        actionAr: 'التحقق من ربط الإعفاء الضريبي',
        note: 'Resident tuition lines validated against Phase 2 rules.',
        noteAr: 'تمت مطابقة بنود الرسوم للمقيمين مع متطلبات المرحلة الثانية.',
        category: 'edit',
        tone: 'info',
      },
      {
        id: 'tl-3',
        timestamp: '2026-08-24 09:05',
        actor: 'Executive Committee',
        actorAr: 'اللجنة التنفيذية',
        action: 'Budget ceiling reviewed',
        actionAr: 'مراجعة السقف المالي السنوي',
        note: 'Approved 245,000 SAR annual scholarship reserve.',
        noteAr: 'اعتماد مخصص المنح السنوي بقيمة 245,000 ر.س.',
        category: 'comment',
        tone: 'primary',
      },
    ],
  },
  {
    id: 'obj-procurement-884',
    code: 'PO-2026-884',
    category: 'procurement',
    titleEn: 'Robotics & Photonics STEM Laboratory Modernization',
    titleAr: 'تحديث مختبرات الروبوتات والضوئيات للعلوم والتقنية',
    subtitleEn: 'Capital Expenditure Purchase Contract · Dammam STEM Academy',
    subtitleAr: 'عقد شراء رأسمالي · أكاديمية الدمام للعلوم والتقنية',
    statusTone: 'warning',
    statusEn: 'In Approval Workflow',
    statusAr: 'قيد مراجعة الاعتماد',
    ownerEn: 'Eng. Khalid Al-Harbi',
    ownerAr: 'م. خالد الحربي',
    ownerRoleEn: 'Director of Procurement & Labs',
    ownerRoleAr: 'مدير المشتريات والتجهيزات المخبرية',
    ownerPhone: '+966 13 881 4409',
    ownerEmail: 'procurement@manara-erp.edu',
    departmentEn: 'Operations & Facilities',
    departmentAr: 'العمليات والمرافق',
    effectiveDate: '2026-10-12',
    budgetAmount: 380000,
    committedAmount: 266000,
    currency: 'SAR',
    complianceScore: 4.5,
    autoApprove: false,
    paymentTerms: 'net_30',
    notesEn: 'Milestone-based delivery across Physics, Photonics, and Autonomous Robotics labs.',
    notesAr: 'توريد مرحلي مرتبط بمؤشرات التسليم لمختبرات الفيزياء والروبوتات.',
    lines: [
      { id: 'pl-1', code: 'EQP-401', titleEn: 'Optical Laser Interferometer Benches', titleAr: 'منصات التداخل الضوئي بالليزر', quantity: 8, unitAmount: 18500, verified: true },
      { id: 'pl-2', code: 'EQP-415', titleEn: 'Autonomous Rover Telemetry Kits', titleAr: 'مجموعات قياس الروبوتات ذاتية الحركة', quantity: 20, unitAmount: 5900, verified: false },
    ],
    documents: [
      { id: 'pdoc-1', titleEn: 'Vendor Technical Bid & ISO Calibration', titleAr: 'العرض الفني ومعايير المعايرة ISO', fileType: 'PDF · 3.1 MB', updatedAt: '2026-10-05', verified: true },
      { id: 'pdoc-2', titleEn: 'Warehouse Dock Inspection Permit', titleAr: 'تصريح الفحص والاستلام المستودعي', fileType: 'PDF · 510 KB', updatedAt: '2026-10-09', verified: false },
    ],
    timeline: [
      {
        id: 'ptl-1',
        timestamp: '2026-10-10 16:20',
        actor: 'Eng. Khalid Al-Harbi',
        actorAr: 'م. خالد الحربي',
        action: 'Submitted PO revision for final CFO sign-off',
        actionAr: 'رفع مراجعة أمر الشراء للاعتماد المالي النهائي',
        note: 'Updated telemetry kit delivery window to Q4.',
        noteAr: 'تحديث نافذة تسليم أجهزة القياس إلى الربع الرابع.',
        category: 'edit',
        tone: 'warning',
      },
      {
        id: 'ptl-2',
        timestamp: '2026-10-06 11:10',
        actor: 'Quality Assurance',
        actorAr: 'ضمان الجودة',
        action: 'Lab safety spec approved',
        actionAr: 'اعتماد مواصفات السلامة المخبرية',
        category: 'approval',
        tone: 'success',
      },
    ],
  },
  {
    id: 'obj-campus-001',
    code: 'ORG-2026-001',
    category: 'campus',
    titleEn: 'Riyadh Flagship Campus Accreditation Charter',
    titleAr: 'ميثاق الاعتماد المؤسسي لمقر الرياض الرئيسي',
    subtitleEn: 'Multi-Stage K-12 Capacity, Governance & Safety Profile',
    subtitleAr: 'ملف السعة الاستيعابية والحوكمة والسلامة لمقر الرياض',
    statusTone: 'primary',
    statusEn: 'Accredited Tier A',
    statusAr: 'معتمد — الفئة أ',
    ownerEn: 'Salma Al-Dossary',
    ownerAr: 'سلمى الدوسري',
    ownerRoleEn: 'Executive Campus Principal',
    ownerRoleAr: 'مديرة المقر الرئيسي',
    ownerPhone: '+966 11 490 1001',
    ownerEmail: 'riyadh.campus@manara-erp.edu',
    departmentEn: 'Academic Governance',
    departmentAr: 'الحوكمة الأكاديمية',
    effectiveDate: '2026-08-15',
    budgetAmount: 1400,
    committedAmount: 1245,
    currency: 'Seats',
    complianceScore: 4.9,
    autoApprove: true,
    paymentTerms: 'net_15',
    notesEn: 'Full STEM accreditation valid through August 2028 with 97.4% student attendance benchmark.',
    notesAr: 'اعتماد STEM كامل سارٍ حتى أغسطس 2028 بمؤشر حضور 97.4%.',
    lines: [
      { id: 'cl-1', code: 'CMP-10', titleEn: 'Primary Stage Wing Seats', titleAr: 'مقاعد جناح المرحلة الابتدائية', quantity: 520, unitAmount: 1, verified: true },
      { id: 'cl-2', code: 'CMP-20', titleEn: 'Secondary STEM Wing Seats', titleAr: 'مقاعد جناح المرحلة الثانوية STEM', quantity: 725, unitAmount: 1, verified: true },
    ],
    documents: [
      { id: 'cdoc-1', titleEn: 'Ministry Renewal Certificate 2026–2028', titleAr: 'شهادة التجديد الوزارية 2026–2028', fileType: 'PDF · 2.2 MB', updatedAt: '2026-08-12', verified: true },
    ],
    timeline: [
      {
        id: 'ctl-1',
        timestamp: '2026-08-15 08:45',
        actor: 'Salma Al-Dossary',
        actorAr: 'سلمى الدوسري',
        action: 'Activated Academic Year 2026–2027 Seat Quota',
        actionAr: 'تفعيل الطاقة الاستيعابية للعام الدراسي 2026–2027',
        category: 'approval',
        tone: 'success',
      },
    ],
  },
];

type WorkspaceCatalogSource = 'templates' | 'branches' | 'pos' | 'fee_plans';

export function UnifiedObjectPageView() {
  const {
    language,
    t,
    setActiveSection,
    inspectedObjectRef,
    setInspectedObjectRef,
    openObjectInspector,
    openStudent360,
    organization,
    branches,
    students,
    staff,
    invoices,
    purchaseOrders,
    inventory,
    feePlans,
    documents,
    auditLogs,
    updateBranch,
    addBranch,
    updatePurchaseOrder,
    addPurchaseOrder,
    approvePurchaseOrder,
    updateFeePlan,
    batchGenerateTermInvoices,
  } = useErp();
  const isAr = language === 'ar';

  const [records, setRecords] = React.useState<ErpBusinessObjectRecord[]>(INITIAL_OBJECTS);
  const [selectedId, setSelectedId] = React.useState<string>(INITIAL_OBJECTS[0]!.id);
  const [catalogSource, setCatalogSource] = React.useState<WorkspaceCatalogSource>(() => {
    if (!inspectedObjectRef) return 'templates';
    if (inspectedObjectRef.kind === 'branch') return 'branches';
    if (inspectedObjectRef.kind === 'po') return 'pos';
    return 'fee_plans';
  });
  const [creatingKind, setCreatingKind] = React.useState<Exclude<ErpInspectableKind, 'fee_plan'> | null>(null);

  const [navMode, setNavMode] = React.useState<ObjectPageNavigationMode>('anchor');
  const [editMode, setEditMode] = React.useState<ObjectPageEditMode>('display');
  const [draftData, setDraftData] = React.useState<ErpBusinessObjectRecord | null>(null);
  const [liveBranchDraft, setLiveBranchDraft] = React.useState<BranchDraftValues | null>(null);
  const [livePoDraft, setLivePoDraft] = React.useState<PurchaseOrderDraftValues | null>(null);
  const [liveFeePlanDraft, setLiveFeePlanDraft] = React.useState<FeePlanDraftValues | null>(null);
  const [draftRestoredNotice, setDraftRestoredNotice] = React.useState<string | null>(null);
  const [draftSavedLabel, setDraftSavedLabel] = React.useState<string | undefined>(undefined);
  const [docSearch, setDocSearch] = React.useState('');
  const [noteInput, setNoteInput] = React.useState('');

  const [prevInspectedKey, setPrevInspectedKey] = React.useState<string | null>(() =>
    inspectedObjectRef ? `${inspectedObjectRef.kind}:${inspectedObjectRef.id}` : null
  );

  const currentInspectedKey = inspectedObjectRef ? `${inspectedObjectRef.kind}:${inspectedObjectRef.id}` : null;
  if (currentInspectedKey !== prevInspectedKey) {
    setPrevInspectedKey(currentInspectedKey);
    if (inspectedObjectRef) {
      setCreatingKind(null);
      setEditMode('display');
      setDraftData(null);
      setLiveBranchDraft(null);
      setLivePoDraft(null);
      setLiveFeePlanDraft(null);
      setDraftSavedLabel(undefined);
      setDocSearch('');
      if (inspectedObjectRef.kind === 'branch') setCatalogSource('branches');
      else if (inspectedObjectRef.kind === 'po') setCatalogSource('pos');
      else setCatalogSource('fee_plans');
    }
  }

  const activeLiveBranch: Branch | null = React.useMemo(() => {
    if (creatingKind || inspectedObjectRef?.kind !== 'branch') return null;
    return branches.find((b) => b.id === inspectedObjectRef.id) ?? branches[0] ?? null;
  }, [branches, creatingKind, inspectedObjectRef]);

  const activeLivePo: PurchaseOrder | null = React.useMemo(() => {
    if (creatingKind || inspectedObjectRef?.kind !== 'po') return null;
    return purchaseOrders.find((p) => p.id === inspectedObjectRef.id) ?? purchaseOrders[0] ?? null;
  }, [creatingKind, inspectedObjectRef, purchaseOrders]);

  const activeLiveFeePlan: FeePlan | null = React.useMemo(() => {
    if (creatingKind || inspectedObjectRef?.kind !== 'fee_plan') return null;
    return feePlans.find((fp) => fp.id === inspectedObjectRef.id) ?? feePlans[0] ?? null;
  }, [creatingKind, feePlans, inspectedObjectRef]);

  const activeScopeMode: 'template' | 'branch' | 'po' | 'fee_plan' | 'create_po' | 'create_branch' =
    creatingKind === 'po'
      ? 'create_po'
      : creatingKind === 'branch'
        ? 'create_branch'
        : inspectedObjectRef?.kind === 'branch' && activeLiveBranch
          ? 'branch'
          : inspectedObjectRef?.kind === 'po' && activeLivePo
            ? 'po'
            : inspectedObjectRef?.kind === 'fee_plan' && activeLiveFeePlan
              ? 'fee_plan'
              : 'template';

  const activeBaseline = records.find((r) => r.id === selectedId) ?? records[0]!;
  const workingRecord = draftData && draftData.id === activeBaseline.id ? draftData : activeBaseline;
  const isEditing = editMode === 'edit' || editMode === 'create';

  const activeEntityStorageId = React.useMemo(() => {
    if (activeScopeMode === 'create_po') return 'new_po';
    if (activeScopeMode === 'create_branch') return 'new_branch';
    if (activeScopeMode === 'branch' && activeLiveBranch) return `branch_${activeLiveBranch.id}`;
    if (activeScopeMode === 'po' && activeLivePo) return `po_${activeLivePo.id}`;
    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan) return `fp_${activeLiveFeePlan.id}`;
    return activeBaseline.id;
  }, [activeBaseline.id, activeLiveBranch, activeLiveFeePlan, activeLivePo, activeScopeMode]);

  const savedStorageDraft = React.useMemo(() => {
    if (typeof window === 'undefined') return null;
    return loadObjectDraft<Record<string, unknown>>(window.localStorage, 'erp-object-page', activeEntityStorageId);
  }, [activeEntityStorageId]);

  const clearEditBuffers = () => {
    setDraftData(null);
    setLiveBranchDraft(null);
    setLivePoDraft(null);
    setLiveFeePlanDraft(null);
    setDraftSavedLabel(undefined);
    setDraftRestoredNotice(null);
    setDocSearch('');
  };

  const selectTemplateRecord = (nextId: string) => {
    setCreatingKind(null);
    setInspectedObjectRef(null);
    setCatalogSource('templates');
    setSelectedId(nextId);
    setEditMode('display');
    clearEditBuffers();
    const nextSaved =
      typeof window !== 'undefined'
        ? loadObjectDraft<Record<string, unknown>>(window.localStorage, 'erp-object-page', nextId)
        : null;
    setDraftRestoredNotice(nextSaved ? nextSaved.savedAt : null);
  };

  const selectLiveEntity = (kind: ErpInspectableKind, id: string) => {
    setCreatingKind(null);
    openObjectInspector(kind, id);
    setEditMode('display');
    clearEditBuffers();
  };

  const switchCatalogSource = (nextSource: WorkspaceCatalogSource) => {
    setCatalogSource(nextSource);
    setCreatingKind(null);
    setEditMode('display');
    clearEditBuffers();
    if (nextSource === 'templates') {
      setInspectedObjectRef(null);
      return;
    }
    if (nextSource === 'branches' && branches[0]) {
      setInspectedObjectRef({ kind: 'branch', id: branches[0].id });
      return;
    }
    if (nextSource === 'pos' && purchaseOrders[0]) {
      setInspectedObjectRef({ kind: 'po', id: purchaseOrders[0].id });
      return;
    }
    if (nextSource === 'fee_plans' && feePlans[0]) {
      setInspectedObjectRef({ kind: 'fee_plan', id: feePlans[0].id });
    }
  };

  const startCreateObject = (kind: 'po' | 'branch') => {
    setInspectedObjectRef(null);
    clearEditBuffers();
    setCreatingKind(kind);
    setEditMode('create');
    if (kind === 'po') {
      setCatalogSource('pos');
      setLivePoDraft({
        vendorAr: '',
        vendorEn: '',
        branchId: branches[0]?.id || 'br-riyadh',
        category: 'STEM Equipment',
        amount: 15000,
        requestedDate: new Date().toISOString().slice(0, 10),
        status: 'pending',
      });
    } else {
      setCatalogSource('branches');
      setLiveBranchDraft({
        code: '',
        nameAr: '',
        nameEn: '',
        cityAr: 'الخبر',
        cityEn: 'Khobar',
        principalAr: 'د. فيصل الحربي',
        principalEn: 'Dr. Faisal Al-Harbi',
        phone: '+966 13 840 1100',
        capacity: 500,
        defaultLanguage: language,
        status: 'active',
        stagesAr: 'رياض الأطفال – الصف 12',
        stagesEn: 'KG – Grade 12',
      });
    }
  };

  const branchSnapshotDraft = (b: Branch): BranchDraftValues => ({
    code: b.code,
    nameAr: b.nameAr,
    nameEn: b.nameEn,
    cityAr: b.cityAr,
    cityEn: b.cityEn,
    principalAr: b.principalAr,
    principalEn: b.principalEn,
    phone: b.phone,
    capacity: b.capacity,
    defaultLanguage: b.defaultLanguage,
    status: b.status,
    stagesAr: b.stagesAr,
    stagesEn: b.stagesEn,
  });

  const poSnapshotDraft = (po: PurchaseOrder): PurchaseOrderDraftValues => ({
    vendorAr: po.vendorAr,
    vendorEn: po.vendorEn,
    branchId: po.branchId,
    category: po.category,
    amount: po.amount,
    requestedDate: po.requestedDate,
    status: po.status,
  });

  const feePlanSnapshotDraft = (fp: FeePlan): FeePlanDraftValues => ({
    code: fp.code,
    branchId: fp.branchId,
    gradeLevel: fp.gradeLevel,
    category: fp.category,
    nameAr: fp.nameAr,
    nameEn: fp.nameEn,
    annualAmount: fp.annualAmount,
    installmentsCount: fp.installmentsCount,
    term: fp.term,
    siblingDiscountPercent: fp.siblingDiscountPercent,
    autoGenerateOnEnroll: fp.autoGenerateOnEnroll,
    active: fp.active,
  });

  const enterEditMode = () => {
    if (creatingKind) {
      setCreatingKind(null);
      setEditMode('display');
      clearEditBuffers();
      return;
    }
    if (isEditing) {
      setEditMode('display');
      return;
    }

    if (activeScopeMode === 'branch' && activeLiveBranch) {
      const stored =
        typeof window !== 'undefined'
          ? loadObjectDraft<BranchDraftValues>(window.localStorage, 'erp-object-page', activeEntityStorageId)
          : null;
      setLiveBranchDraft(stored?.data ?? branchSnapshotDraft(activeLiveBranch));
      setEditMode('edit');
      return;
    }

    if (activeScopeMode === 'po' && activeLivePo) {
      const stored =
        typeof window !== 'undefined'
          ? loadObjectDraft<PurchaseOrderDraftValues>(window.localStorage, 'erp-object-page', activeEntityStorageId)
          : null;
      setLivePoDraft(stored?.data ?? poSnapshotDraft(activeLivePo));
      setEditMode('edit');
      return;
    }

    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan) {
      const stored =
        typeof window !== 'undefined'
          ? loadObjectDraft<FeePlanDraftValues>(window.localStorage, 'erp-object-page', activeEntityStorageId)
          : null;
      setLiveFeePlanDraft(stored?.data ?? feePlanSnapshotDraft(activeLiveFeePlan));
      setEditMode('edit');
      return;
    }

    const stored =
      typeof window !== 'undefined'
        ? loadObjectDraft<ErpBusinessObjectRecord>(window.localStorage, 'erp-object-page', activeBaseline.id)
        : null;
    if (stored?.data) {
      setDraftData(stored.data);
      setDraftRestoredNotice(stored.savedAt);
    } else {
      setDraftData(structuredClone(activeBaseline));
    }
    setEditMode('edit');
  };

  const workingBranch: BranchDraftValues | null = React.useMemo(() => {
    if (activeScopeMode === 'create_branch') return liveBranchDraft;
    if (activeScopeMode === 'branch' && activeLiveBranch) {
      return liveBranchDraft ?? branchSnapshotDraft(activeLiveBranch);
    }
    return null;
  }, [activeLiveBranch, activeScopeMode, liveBranchDraft]);

  const workingPo: PurchaseOrderDraftValues | null = React.useMemo(() => {
    if (activeScopeMode === 'create_po') return livePoDraft;
    if (activeScopeMode === 'po' && activeLivePo) {
      return livePoDraft ?? poSnapshotDraft(activeLivePo);
    }
    return null;
  }, [activeLivePo, activeScopeMode, livePoDraft]);

  const workingFeePlan: FeePlanDraftValues | null = React.useMemo(() => {
    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan) {
      return liveFeePlanDraft ?? feePlanSnapshotDraft(activeLiveFeePlan);
    }
    return null;
  }, [activeLiveFeePlan, activeScopeMode, liveFeePlanDraft]);

  const updateDraftField = React.useCallback(
    <K extends keyof ErpBusinessObjectRecord>(field: K, value: ErpBusinessObjectRecord[K]) => {
      setDraftData((prev) => {
        const base = prev && prev.id === activeBaseline.id ? prev : structuredClone(activeBaseline);
        return { ...base, [field]: value };
      });
    },
    [activeBaseline]
  );

  const isDirty = React.useMemo(() => {
    if (activeScopeMode === 'create_po' || activeScopeMode === 'create_branch') return true;
    if (activeScopeMode === 'branch' && activeLiveBranch && liveBranchDraft) {
      return JSON.stringify(liveBranchDraft) !== JSON.stringify(branchSnapshotDraft(activeLiveBranch));
    }
    if (activeScopeMode === 'po' && activeLivePo && livePoDraft) {
      return JSON.stringify(livePoDraft) !== JSON.stringify(poSnapshotDraft(activeLivePo));
    }
    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan && liveFeePlanDraft) {
      return JSON.stringify(liveFeePlanDraft) !== JSON.stringify(feePlanSnapshotDraft(activeLiveFeePlan));
    }
    if (!draftData || draftData.id !== activeBaseline.id) return false;
    return JSON.stringify(draftData) !== JSON.stringify(activeBaseline);
  }, [
    activeBaseline,
    activeLiveBranch,
    activeLiveFeePlan,
    activeLivePo,
    activeScopeMode,
    draftData,
    liveBranchDraft,
    liveFeePlanDraft,
    livePoDraft,
  ]);

  const validationMessages = React.useMemo<ObjectMessageItem[]>(() => {
    if (!isEditing) return [];
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return validateBranchDraft(workingBranch, language);
    }
    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      return validatePurchaseOrderDraft(workingPo, language);
    }
    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      return validateFeePlanDraft(workingFeePlan, language);
    }

    const msgs: ObjectMessageItem[] = [];
    const titleVal = isAr ? workingRecord.titleAr : workingRecord.titleEn;
    const ownerVal = isAr ? workingRecord.ownerAr : workingRecord.ownerEn;

    if (!titleVal.trim()) {
      msgs.push({
        id: 'err-title',
        severity: 'error',
        title: isAr ? 'عنوان الكائن مطلوب' : 'Object title is required',
        description: isAr ? 'يرجى إدخال عنوان واضح في قسم النظرة العامة قبل الاعتماد.' : 'Enter an official title in General Overview before saving.',
        sectionId: 'section-general',
        fieldLabel: isAr ? 'العنوان الرسمي' : 'Object Title',
      });
    }
    if (!ownerVal.trim()) {
      msgs.push({
        id: 'err-owner',
        severity: 'error',
        title: isAr ? 'المسؤول التنفيذي مطلوب' : 'Responsible owner required',
        sectionId: 'section-general',
        fieldLabel: isAr ? 'المسؤول' : 'Responsible Owner',
      });
    }
    if (!Number.isFinite(workingRecord.budgetAmount) || workingRecord.budgetAmount <= 0) {
      msgs.push({
        id: 'err-budget',
        severity: 'error',
        title: isAr ? 'السقف المالي يجب أن يكون أكبر من صفر' : 'Budget ceiling must be greater than zero',
        sectionId: 'section-general',
        fieldLabel: isAr ? 'السقف المالي' : 'Target Ceiling',
      });
    }
    const unverifiedLines = workingRecord.lines.filter((l) => !l.verified).length;
    if (unverifiedLines > 0) {
      msgs.push({
        id: 'warn-lines',
        severity: 'warning',
        title: isAr ? `يوجد ${unverifiedLines} بند بانتظار المراجعة` : `${unverifiedLines} line item awaiting verification`,
        description: isAr ? 'راجع قسم البنود والجدول المالي لتأكيد جميع السطور.' : 'Review Line Items section to verify remaining rows.',
        sectionId: 'section-financials',
      });
    }
    if (msgs.length === 0) {
      msgs.push({
        id: 'ok-ready',
        severity: 'success',
        title: isAr ? 'جميع حقول الكائن مكتملة وجاهزة للحفظ' : 'All validation checks passed — ready to save',
        sectionId: 'section-general',
      });
    }
    return msgs;
  }, [activeScopeMode, isAr, isEditing, language, workingBranch, workingFeePlan, workingPo, workingRecord]);

  const handleSaveDraft = () => {
    if (typeof window === 'undefined') return;
    const payload =
      (activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch
        ? workingBranch
        : (activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo
          ? workingPo
          : activeScopeMode === 'fee_plan' && workingFeePlan
            ? workingFeePlan
            : workingRecord;
    const saved = saveObjectDraft(
      window.localStorage,
      'erp-object-page',
      activeEntityStorageId,
      payload as unknown as Record<string, unknown>
    );
    const stamp = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setDraftSavedLabel(isAr ? `تم حفظ المسودة ${stamp}` : `Draft saved at ${stamp}`);
    if (saved) setDraftRestoredNotice(null);
  };

  const handleSaveCommit = async () => {
    if (validationMessages.some((m) => m.severity === 'error')) return;

    if (activeScopeMode === 'create_po' && workingPo) {
      const normalizedEn = workingPo.vendorEn.trim() || workingPo.vendorAr.trim();
      const normalizedAr = workingPo.vendorAr.trim() || workingPo.vendorEn.trim();
      const createdId = await addPurchaseOrder({
        vendorAr: normalizedAr,
        vendorEn: normalizedEn,
        branchId: workingPo.branchId,
        category: workingPo.category.trim(),
        amount: Math.max(1, Number(workingPo.amount) || 1),
        requestedDate: workingPo.requestedDate,
        status: workingPo.status,
      });
      if (typeof window !== 'undefined') clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
      setCreatingKind(null);
      setLivePoDraft(null);
      setEditMode('display');
      setInspectedObjectRef({ kind: 'po', id: createdId });
      return;
    }

    if (activeScopeMode === 'create_branch' && workingBranch) {
      const normalizedEn = workingBranch.nameEn.trim() || workingBranch.nameAr.trim();
      const normalizedAr = workingBranch.nameAr.trim() || workingBranch.nameEn.trim();
      const createdId = await addBranch({
        code: workingBranch.code.trim().toUpperCase(),
        nameEn: normalizedEn,
        nameAr: normalizedAr,
        cityEn: workingBranch.cityEn.trim() || workingBranch.cityAr.trim(),
        cityAr: workingBranch.cityAr.trim() || workingBranch.cityEn.trim(),
        principalEn: workingBranch.principalEn.trim(),
        principalAr: workingBranch.principalAr.trim(),
        phone: workingBranch.phone.trim(),
        capacity: Math.max(50, Number(workingBranch.capacity) || 500),
        currency: organization.currency,
        defaultLanguage: workingBranch.defaultLanguage,
        status: workingBranch.status,
        stagesEn: workingBranch.stagesEn.trim(),
        stagesAr: workingBranch.stagesAr.trim(),
      });
      if (typeof window !== 'undefined') clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
      setCreatingKind(null);
      setLiveBranchDraft(null);
      setEditMode('display');
      setInspectedObjectRef({ kind: 'branch', id: createdId });
      return;
    }

    if (activeScopeMode === 'branch' && activeLiveBranch && workingBranch) {
      await updateBranch(activeLiveBranch.id, {
        code: workingBranch.code.trim().toUpperCase(),
        nameAr: workingBranch.nameAr.trim(),
        nameEn: workingBranch.nameEn.trim(),
        cityAr: workingBranch.cityAr.trim(),
        cityEn: workingBranch.cityEn.trim(),
        principalAr: workingBranch.principalAr.trim(),
        principalEn: workingBranch.principalEn.trim(),
        phone: workingBranch.phone.trim(),
        capacity: Math.max(50, Number(workingBranch.capacity) || 50),
        defaultLanguage: workingBranch.defaultLanguage,
        status: workingBranch.status,
        stagesAr: workingBranch.stagesAr.trim(),
        stagesEn: workingBranch.stagesEn.trim(),
      });
      if (typeof window !== 'undefined') clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
      clearEditBuffers();
      setEditMode('display');
      return;
    }

    if (activeScopeMode === 'po' && activeLivePo && workingPo) {
      await updatePurchaseOrder(activeLivePo.id, {
        vendorAr: workingPo.vendorAr.trim(),
        vendorEn: workingPo.vendorEn.trim(),
        branchId: workingPo.branchId,
        category: workingPo.category.trim(),
        amount: Math.max(1, Number(workingPo.amount) || 1),
        requestedDate: workingPo.requestedDate,
        status: workingPo.status,
      });
      if (typeof window !== 'undefined') clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
      clearEditBuffers();
      setEditMode('display');
      return;
    }

    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan && workingFeePlan) {
      await updateFeePlan(activeLiveFeePlan.id, {
        code: workingFeePlan.code.trim().toUpperCase(),
        branchId: workingFeePlan.branchId,
        gradeLevel: workingFeePlan.gradeLevel.trim(),
        category: workingFeePlan.category,
        nameAr: workingFeePlan.nameAr.trim(),
        nameEn: workingFeePlan.nameEn.trim(),
        annualAmount: Math.max(1, Number(workingFeePlan.annualAmount) || 1),
        installmentsCount: Math.max(1, Number(workingFeePlan.installmentsCount) || 1),
        term: workingFeePlan.term.trim(),
        siblingDiscountPercent: Math.max(0, Math.min(100, Number(workingFeePlan.siblingDiscountPercent) || 0)),
        autoGenerateOnEnroll: workingFeePlan.autoGenerateOnEnroll,
        active: workingFeePlan.active,
      });
      if (typeof window !== 'undefined') clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
      clearEditBuffers();
      setEditMode('display');
      return;
    }

    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const committed: ErpBusinessObjectRecord = {
      ...workingRecord,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          timestamp: stamp,
          actor: isAr ? 'مدير النظام العام' : 'Super Admin',
          action: isAr ? 'تحديث واعتماد بيانات الكائن الموحد' : 'Saved and published object updates',
          note: isAr ? 'تم التحقق من الحقول والبنود وتثبيت التغييرات.' : 'All object fields validated and committed.',
          category: 'approval',
          tone: 'success',
        },
        ...workingRecord.timeline,
      ],
    };
    setRecords((prev) => prev.map((r) => (r.id === committed.id ? committed : r)));
    if (typeof window !== 'undefined') {
      clearObjectDraft(window.localStorage, 'erp-object-page', activeBaseline.id);
    }
    clearEditBuffers();
    setEditMode('display');
  };

  const handleDiscard = () => {
    if (typeof window !== 'undefined') {
      clearObjectDraft(window.localStorage, 'erp-object-page', activeEntityStorageId);
    }
    setCreatingKind(null);
    clearEditBuffers();
    setEditMode('display');
  };

  const handleToggleLineVerified = React.useCallback(
    (lineId: string) => {
      const updater = (rec: ErpBusinessObjectRecord): ErpBusinessObjectRecord => ({
        ...rec,
        lines: rec.lines.map((l) => (l.id === lineId ? { ...l, verified: !l.verified } : l)),
      });
      if (isEditing) {
        setDraftData((prev) => updater(prev ?? structuredClone(activeBaseline)));
      } else {
        setRecords((prev) => prev.map((r) => (r.id === activeBaseline.id ? updater(r) : r)));
      }
    },
    [activeBaseline, isEditing]
  );

  const handleToggleDocVerified = (docId: string) => {
    const updater = (rec: ErpBusinessObjectRecord): ErpBusinessObjectRecord => ({
      ...rec,
      documents: rec.documents.map((d) => (d.id === docId ? { ...d, verified: !d.verified } : d)),
    });
    if (isEditing) {
      setDraftData((prev) => updater(prev ?? structuredClone(activeBaseline)));
    } else {
      setRecords((prev) => prev.map((r) => (r.id === activeBaseline.id ? updater(r) : r)));
    }
  };

  const handleAddTimelineNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = noteInput.trim();
    if (!clean) return;
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const newEntry: ObjectTimelineEntry = {
      id: `note-${Date.now()}`,
      timestamp: stamp,
      actor: isAr ? 'مدير النظام العام' : 'Super Admin',
      action: isAr ? 'إضافة ملاحظة مراجعة' : 'Added review note',
      note: clean,
      category: 'comment',
      tone: 'primary',
    };
    setRecords((prev) =>
      prev.map((r) => (r.id === activeBaseline.id ? { ...r, timeline: [newEntry, ...r.timeline] } : r))
    );
    if (draftData) {
      setDraftData((prev) => (prev ? { ...prev, timeline: [newEntry, ...prev.timeline] } : prev));
    }
    setNoteInput('');
  };

  // --- Computed live props for active mode ---
  const isLiveMode = activeScopeMode !== 'template';

  const branchMetrics = React.useMemo(() => {
    if (!activeLiveBranch) return null;
    return computeLiveBranchMetrics(activeLiveBranch, students, staff, invoices);
  }, [activeLiveBranch, invoices, staff, students]);

  const feePlanMetrics = React.useMemo(() => {
    if (!activeLiveFeePlan) return null;
    return computeLiveFeePlanMetrics(activeLiveFeePlan, invoices, students);
  }, [activeLiveFeePlan, invoices, students]);

  const headerFacets: ObjectHeaderFacetItem[] = React.useMemo(() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      const syntheticBranch: Branch = {
        id: activeLiveBranch?.id ?? 'new-branch',
        currency: activeLiveBranch?.currency ?? organization.currency,
        ...workingBranch,
      };
      const metrics = branchMetrics ?? {
        activeStudents: 0,
        staffCount: 0,
        occupancyPercent: 0,
        billedTotal: 0,
        collectedTotal: 0,
        monthlyPayroll: 0,
      };
      return buildBranchObjectFacets(syntheticBranch, metrics, language);
    }

    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      const syntheticPo: PurchaseOrder = {
        id: activeLivePo?.id ?? 'new-po',
        poNo: activeLivePo?.poNo ?? (isAr ? 'مسودة جديدة' : 'PO-DRAFT'),
        ...workingPo,
      };
      const poBranch = branches.find((b) => b.id === syntheticPo.branchId);
      return buildPurchaseOrderFacets(syntheticPo, poBranch, organization.currency, 100000, language);
    }

    if (activeScopeMode === 'fee_plan' && workingFeePlan && activeLiveFeePlan) {
      const syntheticPlan: FeePlan = {
        id: activeLiveFeePlan.id,
        ...workingFeePlan,
      };
      const fpBranch = branches.find((b) => b.id === syntheticPlan.branchId);
      const metrics = feePlanMetrics ?? computeLiveFeePlanMetrics(syntheticPlan, invoices, students);
      return buildFeePlanFacets(syntheticPlan, fpBranch, metrics, organization.currency, language);
    }

    return [
      {
        id: 'facet-kpi',
        kind: 'datapoint',
        label: isAr ? 'القيمة المعتمدة / السقف' : 'Allocated Valuation',
        value:
          workingRecord.currency === 'SAR'
            ? formatCurrency(workingRecord.budgetAmount, workingRecord.currency, language)
            : workingRecord.budgetAmount.toLocaleString('en-US'),
        unit: workingRecord.currency === 'SAR' ? undefined : workingRecord.currency,
        delta: '+6.4%',
        deltaDirection: 'up',
        tone: 'primary',
        hint: isAr ? 'مقارنة بالدورة السابقة' : 'vs prior fiscal period',
      },
      {
        id: 'facet-progress',
        kind: 'progress',
        label: isAr ? 'نسبة التنفيذ والالتزام' : 'Utilization & Execution',
        value: workingRecord.committedAmount,
        target: workingRecord.budgetAmount,
        unit: workingRecord.currency,
        tone: workingRecord.committedAmount / Math.max(1, workingRecord.budgetAmount) > 0.85 ? 'success' : 'primary',
        hint: isAr ? 'الالتزام الفعلي' : 'Committed balance',
      },
      {
        id: 'facet-rating',
        kind: 'rating',
        label: isAr ? 'تقييم الجاهزية والامتثال' : 'Governance Readiness',
        score: workingRecord.complianceScore,
        maxScore: 5,
        countLabel: isAr ? 'تدقيق دوري' : 'Audit benchmark',
      },
      {
        id: 'facet-form',
        kind: 'form',
        label: isAr ? 'بيانات التعريف السريعة' : 'Key Reference',
        entries: [
          { label: isAr ? 'الرمز:' : 'Code:', value: workingRecord.code, ltr: true },
          { label: isAr ? 'تاريخ السريان:' : 'Effective:', value: workingRecord.effectiveDate, ltr: true },
          { label: isAr ? 'الإدارة:' : 'Unit:', value: isAr ? workingRecord.departmentAr : workingRecord.departmentEn },
        ],
      },
      {
        id: 'facet-contact',
        kind: 'contact',
        label: isAr ? 'المسؤول المباشر' : 'Object Owner',
        name: isAr ? workingRecord.ownerAr : workingRecord.ownerEn,
        role: isAr ? workingRecord.ownerRoleAr : workingRecord.ownerRoleEn,
        phone: workingRecord.ownerPhone,
        email: workingRecord.ownerEmail,
      },
    ];
  }, [
    activeLiveBranch,
    activeLiveFeePlan,
    activeLivePo,
    activeScopeMode,
    branchMetrics,
    branches,
    feePlanMetrics,
    invoices,
    isAr,
    language,
    organization.currency,
    students,
    workingBranch,
    workingFeePlan,
    workingPo,
    workingRecord,
  ]);

  // Field configs for each mode
  const primaryFields: ObjectFieldConfig[] = React.useMemo(() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return [
        {
          id: 'branch-code',
          label: isAr ? 'رمز الفرع' : 'Branch Code',
          value: workingBranch.code,
          editType: 'text',
          ltr: true,
          required: true,
          error: !workingBranch.code.trim() ? (isAr ? 'مطلوب' : 'Required') : undefined,
          onChange: (val) =>
            setLiveBranchDraft((prev) => ({ ...(prev ?? workingBranch), code: String(val).toUpperCase() })),
        },
        {
          id: 'branch-name',
          label: isAr ? 'اسم الفرع' : 'Branch Name',
          value: isAr ? workingBranch.nameAr : workingBranch.nameEn,
          editType: 'text',
          required: true,
          error: !(isAr ? workingBranch.nameAr : workingBranch.nameEn).trim()
            ? isAr ? 'مطلوب' : 'Required'
            : undefined,
          onChange: (val) =>
            setLiveBranchDraft((prev) => {
              const cur = prev ?? workingBranch;
              return isAr
                ? { ...cur, nameAr: String(val), nameEn: cur.nameEn || String(val) }
                : { ...cur, nameEn: String(val), nameAr: cur.nameAr || String(val) };
            }),
        },
        {
          id: 'branch-capacity',
          label: isAr ? 'السعة الاستيعابية' : 'Seat Capacity',
          value: workingBranch.capacity,
          displayNode: <ObjectNumber value={workingBranch.capacity.toLocaleString('en-US')} unit={isAr ? 'مقعد' : 'Seats'} tone="primary" size="md" />,
          editType: 'number',
          ltr: true,
          required: true,
          error: workingBranch.capacity < 50 ? (isAr ? 'الحد الأدنى 50' : 'Min 50') : undefined,
          onChange: (val) =>
            setLiveBranchDraft((prev) => ({ ...(prev ?? workingBranch), capacity: Number(val) })),
        },
        {
          id: 'branch-city',
          label: isAr ? 'المدينة' : 'City',
          value: isAr ? workingBranch.cityAr : workingBranch.cityEn,
          editType: 'text',
          onChange: (val) =>
            setLiveBranchDraft((prev) => {
              const cur = prev ?? workingBranch;
              return isAr ? { ...cur, cityAr: String(val) } : { ...cur, cityEn: String(val) };
            }),
        },
        {
          id: 'branch-principal',
          label: isAr ? 'مدير الفرع' : 'Campus Principal',
          value: isAr ? workingBranch.principalAr : workingBranch.principalEn,
          editType: 'text',
          onChange: (val) =>
            setLiveBranchDraft((prev) => {
              const cur = prev ?? workingBranch;
              return isAr ? { ...cur, principalAr: String(val) } : { ...cur, principalEn: String(val) };
            }),
        },
        {
          id: 'branch-status',
          label: isAr ? 'الحالة التشغيلية' : 'Operational Status',
          value: workingBranch.status,
          displayNode: (
            <ObjectStatus
              inverted
              tone={workingBranch.status === 'active' ? 'success' : 'neutral'}
              label={workingBranch.status === 'active' ? (isAr ? 'نشط' : 'Active') : isAr ? 'متوقف' : 'Inactive'}
            />
          ),
          editType: 'select',
          options: [
            { value: 'active', label: isAr ? 'نشط' : 'Active' },
            { value: 'inactive', label: isAr ? 'متوقف' : 'Inactive' },
          ],
          onChange: (val) =>
            setLiveBranchDraft((prev) => ({
              ...(prev ?? workingBranch),
              status: val === 'inactive' ? 'inactive' : 'active',
            })),
        },
      ];
    }

    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      return [
        {
          id: 'po-vendor',
          label: isAr ? 'اسم المورد' : 'Vendor Name',
          value: isAr ? workingPo.vendorAr : workingPo.vendorEn,
          editType: 'text',
          required: true,
          error: !(isAr ? workingPo.vendorAr : workingPo.vendorEn).trim()
            ? isAr ? 'مطلوب' : 'Required'
            : undefined,
          onChange: (val) =>
            setLivePoDraft((prev) => {
              const cur = prev ?? workingPo;
              return isAr
                ? { ...cur, vendorAr: String(val), vendorEn: cur.vendorEn || String(val) }
                : { ...cur, vendorEn: String(val), vendorAr: cur.vendorAr || String(val) };
            }),
        },
        {
          id: 'po-amount',
          label: isAr ? 'القيمة الإجمالية' : 'Order Amount',
          value: workingPo.amount,
          displayNode: (
            <ObjectNumber
              value={workingPo.amount.toLocaleString('en-US')}
              unit={organization.currency}
              tone="primary"
              size="md"
            />
          ),
          editType: 'number',
          ltr: true,
          required: true,
          error: workingPo.amount <= 0 ? (isAr ? 'يجب أن يكون موجباً' : 'Must be > 0') : undefined,
          onChange: (val) => setLivePoDraft((prev) => ({ ...(prev ?? workingPo), amount: Number(val) })),
        },
        {
          id: 'po-category',
          label: isAr ? 'فئة المشتريات' : 'Procurement Category',
          value: workingPo.category,
          editType: 'text',
          required: true,
          onChange: (val) => setLivePoDraft((prev) => ({ ...(prev ?? workingPo), category: String(val) })),
        },
        {
          id: 'po-branch',
          label: isAr ? 'الفرع الطالب' : 'Requesting Branch',
          value: workingPo.branchId,
          displayNode: (() => {
            const b = branches.find((item) => item.id === workingPo.branchId);
            return b ? (isAr ? b.nameAr : b.nameEn) : workingPo.branchId;
          })(),
          editType: 'select',
          options: branches.map((b) => ({ value: b.id, label: isAr ? b.nameAr : b.nameEn })),
          onChange: (val) => setLivePoDraft((prev) => ({ ...(prev ?? workingPo), branchId: String(val) })),
        },
        {
          id: 'po-date',
          label: isAr ? 'تاريخ الطلب' : 'Requested Date',
          value: workingPo.requestedDate,
          editType: 'text',
          ltr: true,
          onChange: (val) => setLivePoDraft((prev) => ({ ...(prev ?? workingPo), requestedDate: String(val) })),
        },
        {
          id: 'po-status',
          label: isAr ? 'مرحلة سير العمل' : 'Workflow Stage',
          value: workingPo.status,
          displayNode: (
            <ObjectStatus
              inverted
              tone={
                workingPo.status === 'approved' || workingPo.status === 'received'
                  ? 'success'
                  : workingPo.status === 'pending'
                    ? 'warning'
                    : 'neutral'
              }
              label={
                isAr
                  ? workingPo.status === 'received'
                    ? 'مستلم'
                    : workingPo.status === 'approved'
                      ? 'معتمد'
                      : workingPo.status === 'pending'
                        ? 'بانتظار الاعتماد'
                        : 'مسودة'
                  : workingPo.status
              }
            />
          ),
          editType: 'select',
          options: [
            { value: 'draft', label: isAr ? 'مسودة' : 'Draft' },
            { value: 'pending', label: isAr ? 'بانتظار الاعتماد' : 'Pending Approval' },
            { value: 'approved', label: isAr ? 'معتمد' : 'Approved' },
            { value: 'received', label: isAr ? 'مستلم بالمستودع' : 'Received' },
          ],
          onChange: (val) =>
            setLivePoDraft((prev) => ({
              ...(prev ?? workingPo),
              status: val as PurchaseOrder['status'],
            })),
        },
      ];
    }

    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      return [
        {
          id: 'fp-code',
          label: isAr ? 'رمز الخطة' : 'Plan Code',
          value: workingFeePlan.code,
          editType: 'text',
          ltr: true,
          required: true,
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), code: String(val).toUpperCase() })),
        },
        {
          id: 'fp-name',
          label: isAr ? 'مسمى خطة الرسوم' : 'Fee Plan Title',
          value: isAr ? workingFeePlan.nameAr : workingFeePlan.nameEn,
          editType: 'text',
          required: true,
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => {
              const cur = prev ?? workingFeePlan;
              return isAr ? { ...cur, nameAr: String(val) } : { ...cur, nameEn: String(val) };
            }),
        },
        {
          id: 'fp-annual',
          label: isAr ? 'الرسوم السنوية' : 'Annual Amount',
          value: workingFeePlan.annualAmount,
          displayNode: (
            <ObjectNumber
              value={workingFeePlan.annualAmount.toLocaleString('en-US')}
              unit={organization.currency}
              tone="primary"
              size="md"
            />
          ),
          editType: 'number',
          ltr: true,
          required: true,
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), annualAmount: Number(val) })),
        },
        {
          id: 'fp-installments',
          label: isAr ? 'عدد الأقساط' : 'Installments',
          value: workingFeePlan.installmentsCount,
          editType: 'number',
          ltr: true,
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), installmentsCount: Number(val) })),
        },
        {
          id: 'fp-sibling',
          label: isAr ? 'خصم الإخوة (%)' : 'Sibling Discount (%)',
          value: workingFeePlan.siblingDiscountPercent,
          editType: 'number',
          ltr: true,
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), siblingDiscountPercent: Number(val) })),
        },
        {
          id: 'fp-auto',
          label: isAr ? 'إصدار فاتورة تلقائي عند القيد' : 'Auto-Bill On Enrollment',
          value: workingFeePlan.autoGenerateOnEnroll,
          displayNode: (
            <ObjectStatus
              inverted
              tone={workingFeePlan.autoGenerateOnEnroll ? 'success' : 'neutral'}
              label={workingFeePlan.autoGenerateOnEnroll ? (isAr ? 'مفعل' : 'Enabled') : isAr ? 'يدوي' : 'Manual'}
            />
          ),
          editType: 'switch',
          onChange: (val) =>
            setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), autoGenerateOnEnroll: Boolean(val) })),
        },
      ];
    }

    return [
      {
        id: 'title',
        label: isAr ? 'العنوان الرسمي للكائن' : 'Object Title',
        value: isAr ? workingRecord.titleAr : workingRecord.titleEn,
        editType: 'text',
        required: true,
        error: !(isAr ? workingRecord.titleAr : workingRecord.titleEn).trim()
          ? isAr ? 'حقل إلزامي' : 'Required'
          : undefined,
        onChange: (val) => updateDraftField(isAr ? 'titleAr' : 'titleEn', String(val)),
      },
      {
        id: 'owner',
        label: isAr ? 'المسؤول التنفيذي' : 'Responsible Owner',
        value: isAr ? workingRecord.ownerAr : workingRecord.ownerEn,
        editType: 'text',
        required: true,
        error: !(isAr ? workingRecord.ownerAr : workingRecord.ownerEn).trim()
          ? isAr ? 'حقل إلزامي' : 'Required'
          : undefined,
        onChange: (val) => updateDraftField(isAr ? 'ownerAr' : 'ownerEn', String(val)),
      },
      {
        id: 'budget',
        label: isAr ? 'السقف المالي / السعة' : 'Budget / Target Ceiling',
        value: workingRecord.budgetAmount,
        displayNode:
          workingRecord.currency === 'SAR'
            ? <ObjectNumber value={workingRecord.budgetAmount.toLocaleString('en-US')} unit="SAR" tone="primary" size="md" />
            : <ObjectNumber value={workingRecord.budgetAmount.toLocaleString('en-US')} unit={workingRecord.currency} size="md" />,
        editType: 'number',
        ltr: true,
        required: true,
        error: workingRecord.budgetAmount <= 0 ? (isAr ? 'يجب أن يكون موجباً' : 'Must be > 0') : undefined,
        onChange: (val) => updateDraftField('budgetAmount', Number(val)),
      },
      {
        id: 'paymentTerms',
        label: isAr ? 'شروط الاستحقاق والتسوية' : 'Settlement Terms',
        value: workingRecord.paymentTerms,
        displayNode:
          workingRecord.paymentTerms === 'installments'
            ? isAr ? 'أقساط مجدولة' : 'Scheduled Installments'
            : workingRecord.paymentTerms === 'net_30'
              ? 'Net 30 Days'
              : 'Net 15 Days',
        editType: 'select',
        options: [
          { value: 'installments', label: isAr ? 'أقساط مجدولة' : 'Scheduled Installments' },
          { value: 'net_15', label: 'Net 15 Days' },
          { value: 'net_30', label: 'Net 30 Days' },
        ],
        onChange: (val) => updateDraftField('paymentTerms', val as ErpBusinessObjectRecord['paymentTerms']),
      },
      {
        id: 'effectiveDate',
        label: isAr ? 'تاريخ السريان' : 'Effective Date',
        value: workingRecord.effectiveDate,
        editType: 'text',
        ltr: true,
        onChange: (val) => updateDraftField('effectiveDate', String(val)),
      },
      {
        id: 'autoApprove',
        label: isAr ? 'اعتماد تلقائي ضمن السقف' : 'Auto-Approve Within Ceiling',
        value: workingRecord.autoApprove,
        displayNode: (
          <ObjectStatus
            inverted
            tone={workingRecord.autoApprove ? 'success' : 'neutral'}
            label={workingRecord.autoApprove ? (isAr ? 'مفعل' : 'Enabled') : isAr ? 'يدوي' : 'Manual Sign-Off'}
          />
        ),
        editType: 'switch',
        onChange: (val) => updateDraftField('autoApprove', Boolean(val)),
      },
    ];
  }, [activeScopeMode, branches, isAr, organization.currency, updateDraftField, workingBranch, workingFeePlan, workingPo, workingRecord]);

  const governanceFields: ObjectFieldConfig[] = React.useMemo(() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return [
        {
          id: 'branch-phone',
          label: isAr ? 'هاتف التواصل' : 'Contact Phone',
          value: workingBranch.phone,
          editType: 'text',
          ltr: true,
          onChange: (val) => setLiveBranchDraft((prev) => ({ ...(prev ?? workingBranch), phone: String(val) })),
        },
        {
          id: 'branch-lang',
          label: isAr ? 'اللغة الافتراضية' : 'Default Language',
          value: workingBranch.defaultLanguage,
          displayNode: workingBranch.defaultLanguage === 'ar' ? 'العربية (RTL)' : 'English (LTR)',
          editType: 'select',
          options: [
            { value: 'ar', label: 'العربية (RTL)' },
            { value: 'en', label: 'English (LTR)' },
          ],
          onChange: (val) =>
            setLiveBranchDraft((prev) => ({ ...(prev ?? workingBranch), defaultLanguage: val === 'en' ? 'en' : 'ar' })),
        },
        {
          id: 'branch-stages',
          label: isAr ? 'المراحل التعليمية المعتمدة' : 'Accredited Stages',
          value: isAr ? workingBranch.stagesAr : workingBranch.stagesEn,
          editType: 'text',
          onChange: (val) =>
            setLiveBranchDraft((prev) => {
              const cur = prev ?? workingBranch;
              return isAr ? { ...cur, stagesAr: String(val) } : { ...cur, stagesEn: String(val) };
            }),
        },
      ];
    }

    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      return [
        {
          id: 'po-no-readonly',
          label: isAr ? 'رقم الأمر المرجعي' : 'PO Reference #',
          value: activeLivePo?.poNo ?? (isAr ? 'يتولد تلقائياً عند الحفظ' : 'Auto-assigned on save'),
          ltr: Boolean(activeLivePo?.poNo),
          editType: 'readonly',
        },
        {
          id: 'po-currency-readonly',
          label: isAr ? 'العملة الأساسية' : 'Settlement Currency',
          value: organization.currency,
          ltr: true,
          editType: 'readonly',
        },
        {
          id: 'po-org-year',
          label: isAr ? 'السنة المالية' : 'Fiscal Academic Year',
          value: organization.academicYear,
          ltr: true,
          editType: 'readonly',
        },
      ];
    }

    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      return [
        {
          id: 'fp-grade',
          label: isAr ? 'الصف المستهدف' : 'Target Grade',
          value: workingFeePlan.gradeLevel,
          ltr: true,
          editType: 'text',
          onChange: (val) => setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), gradeLevel: String(val) })),
        },
        {
          id: 'fp-term',
          label: isAr ? 'الفصل الدراسي' : 'Billing Term',
          value: workingFeePlan.term,
          editType: 'text',
          onChange: (val) => setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), term: String(val) })),
        },
        {
          id: 'fp-active',
          label: isAr ? 'حالة الخطة' : 'Plan Status',
          value: workingFeePlan.active,
          displayNode: (
            <ObjectStatus
              inverted
              tone={workingFeePlan.active ? 'success' : 'neutral'}
              label={workingFeePlan.active ? (isAr ? 'نشطة' : 'Active') : isAr ? 'موقوفة' : 'Inactive'}
            />
          ),
          editType: 'switch',
          onChange: (val) => setLiveFeePlanDraft((prev) => ({ ...(prev ?? workingFeePlan), active: Boolean(val) })),
        },
      ];
    }

    return [
      {
        id: 'code',
        label: isAr ? 'معرّف الكائن' : 'Object ID',
        value: workingRecord.code,
        ltr: true,
        editType: 'readonly',
      },
      {
        id: 'department',
        label: isAr ? 'الوحدة التنظيمية' : 'Organizational Unit',
        value: isAr ? workingRecord.departmentAr : workingRecord.departmentEn,
        editType: 'text',
        onChange: (val) => updateDraftField(isAr ? 'departmentAr' : 'departmentEn', String(val)),
      },
      {
        id: 'notes',
        label: isAr ? 'الملخص التنفيذي' : 'Operational Summary',
        value: isAr ? workingRecord.notesAr : workingRecord.notesEn,
        editType: 'text',
        onChange: (val) => updateDraftField(isAr ? 'notesAr' : 'notesEn', String(val)),
      },
    ];
  }, [activeLivePo?.poNo, activeScopeMode, isAr, organization.academicYear, organization.currency, updateDraftField, workingBranch, workingFeePlan, workingPo, workingRecord]);

  const filteredTemplateDocs = React.useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return workingRecord.documents;
    return workingRecord.documents.filter(
      (d) => d.titleEn.toLowerCase().includes(q) || d.titleAr.toLowerCase().includes(q) || d.fileType.toLowerCase().includes(q)
    );
  }, [docSearch, workingRecord.documents]);

  const liveAuditTimeline: ObjectTimelineEntry[] = React.useMemo(() => {
    if (activeScopeMode === 'branch' && activeLiveBranch) {
      return filterEntityAuditTimeline(auditLogs, [activeLiveBranch.id, activeLiveBranch.code], activeLiveBranch.id, language);
    }
    if (activeScopeMode === 'po' && activeLivePo) {
      return filterEntityAuditTimeline(auditLogs, [activeLivePo.poNo, activeLivePo.id], activeLivePo.branchId, language);
    }
    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan) {
      return filterEntityAuditTimeline(auditLogs, [activeLiveFeePlan.code, activeLiveFeePlan.id], activeLiveFeePlan.branchId, language);
    }
    return [];
  }, [activeLiveBranch, activeLiveFeePlan, activeLivePo, activeScopeMode, auditLogs, language]);

  const liveDocs = React.useMemo(() => {
    const branchIdFilter =
      activeLiveBranch?.id ?? activeLivePo?.branchId ?? activeLiveFeePlan?.branchId ?? 'all';
    const matching = documents.filter((d) => d.branchId === 'all' || d.branchId === branchIdFilter);
    const q = docSearch.trim().toLowerCase();
    if (!q) return matching;
    return matching.filter(
      (d) => d.titleEn.toLowerCase().includes(q) || d.titleAr.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)
    );
  }, [activeLiveBranch?.id, activeLiveFeePlan?.branchId, activeLivePo?.branchId, docSearch, documents]);

  // --- Secondary section content for live vs template ---
  const secondarySection: UnifiedObjectSectionItem = React.useMemo(() => {
    if (activeScopeMode === 'branch' && activeLiveBranch) {
      const branchStudents = students.filter((s) => s.branchId === activeLiveBranch.id);
      return {
        id: 'section-financials',
        label: isAr ? 'الطلاب والفواتير المرتبطة' : 'Enrolled Cohort & Billing',
        icon: Wallet,
        count: branchStudents.length,
        description: isAr
          ? 'قائمة الطلاب المقيدين في هذا الفرع مع الانتقال المباشر إلى ملف الطالب 360'
          : 'Live students enrolled in this branch with one-click Student 360 drill-down',
        content: (
          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الرقم الأكاديمي' : 'Student #'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب' : 'Student'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الصف' : 'Grade'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الحضور' : 'Attendance'}</th>
                  <th className="px-4 py-2.5 text-end font-medium no-print">{isAr ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {branchStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-muted-foreground">
                      {isAr ? 'لا يوجد طلاب مسجلون في هذا الفرع بعد.' : 'No students enrolled in this branch yet.'}
                    </td>
                  </tr>
                ) : (
                  branchStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-muted/25 transition-colors">
                      <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-primary text-start">{stu.studentNo}</td>
                      <td className="px-4 py-2.5 text-xs sm:text-sm font-medium text-foreground">
                        {isAr ? stu.nameAr : stu.nameEn}
                      </td>
                      <td dir="ltr" className="px-4 py-2.5 text-xs text-muted-foreground text-start">{stu.gradeLevel} · {stu.section}</td>
                      <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums text-xs">{stu.attendanceRate}%</td>
                      <td className="px-4 py-2.5 text-end no-print">
                        <Button type="button" size="sm" variant="outline" onClick={() => openStudent360(stu.id)}>
                          <span>{isAr ? 'ملف 360' : 'Student 360'}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ),
      };
    }

    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      const branchInv = inventory.filter((item) => item.branchId === workingPo.branchId);
      return {
        id: 'section-financials',
        label: isAr ? 'المخزون المرتبط بالفرع' : 'Branch Stock Context',
        icon: PackageCheck,
        count: branchInv.length,
        description: isAr
          ? 'أصناف المخزون الحالية في الفرع الطالب ومستويات إعادة الطلب'
          : 'Related branch inventory stock levels to cross-check procurement need',
        content: (
          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">SKU</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الصنف' : 'Item'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المتوفر' : 'Qty'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'التكلفة' : 'Unit Cost'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {branchInv.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-muted-foreground">
                      {isAr ? 'لا توجد أصناف مسجلة لهذا الفرع حالياً.' : 'No inventory items tracked for this branch.'}
                    </td>
                  </tr>
                ) : (
                  branchInv.map((item) => {
                    const isLow = item.quantity < item.reorderLevel;
                    return (
                      <tr key={item.id} className="hover:bg-muted/25">
                        <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-primary text-start">{item.sku}</td>
                        <td className="px-4 py-2.5 text-xs sm:text-sm font-medium">{isAr ? item.nameAr : item.nameEn}</td>
                        <td dir="ltr" className="px-4 py-2.5 text-end tabular-nums text-xs">{item.quantity} {item.unit}</td>
                        <td className="px-4 py-2.5 text-end">
                          <ObjectNumber value={item.unitCost.toLocaleString('en-US')} unit={organization.currency} size="sm" />
                        </td>
                        <td className="px-4 py-2.5">
                          <ObjectStatus
                            inverted
                            tone={isLow ? 'warning' : 'success'}
                            label={isLow ? (isAr ? 'منخفض' : 'Low Stock') : isAr ? 'متوفر' : 'In Stock'}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ),
      };
    }

    if (activeScopeMode === 'fee_plan' && activeLiveFeePlan) {
      const matchedInvoices = invoices.filter(
        (inv) =>
          inv.feePlanId === activeLiveFeePlan.id ||
          (inv.branchId === activeLiveFeePlan.branchId && inv.category === activeLiveFeePlan.category && inv.term === activeLiveFeePlan.term)
      );
      return {
        id: 'section-financials',
        label: isAr ? 'الفواتير المرتبطة بالخطة' : 'Linked Student Invoices',
        icon: Wallet,
        count: matchedInvoices.length,
        actions: (
          <Button type="button" size="sm" variant="outline" onClick={() => void batchGenerateTermInvoices(activeLiveFeePlan.id)}>
            <span>{isAr ? 'إصدار فواتير المستحقين' : 'Batch Issue Invoices'}</span>
          </Button>
        ),
        description: isAr
          ? 'الفواتير الصادرة بموجب خطة الرسوم الحالية مع إمكانية الإصدار التلقائي للدفعات'
          : 'Live invoices billed under this schedule with automated batch generation',
        content: (
          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'رقم الفاتورة' : 'Invoice #'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الطالب' : 'Student'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الصافي' : 'Net Amount'}</th>
                  <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'المدفوع' : 'Paid'}</th>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {matchedInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-muted-foreground">
                      {isAr ? 'لا توجد فواتير صادرة لهذه الخطة بعد.' : 'No invoices issued for this plan yet.'}
                    </td>
                  </tr>
                ) : (
                  matchedInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-muted/25">
                      <td dir="ltr" className="px-4 py-2.5 font-mono text-xs text-primary text-start">{inv.invoiceNo}</td>
                      <td className="px-4 py-2.5 text-xs font-medium">{isAr ? inv.studentNameAr : inv.studentNameEn}</td>
                      <td className="px-4 py-2.5 text-end">
                        <ObjectNumber value={(inv.amount - inv.discount).toLocaleString('en-US')} unit={organization.currency} size="sm" />
                      </td>
                      <td className="px-4 py-2.5 text-end">
                        <ObjectNumber value={inv.paidAmount.toLocaleString('en-US')} unit={organization.currency} size="sm" />
                      </td>
                      <td className="px-4 py-2.5">
                        <ObjectStatus
                          inverted
                          tone={inv.status === 'paid' ? 'success' : inv.status === 'overdue' ? 'danger' : 'warning'}
                          label={inv.status}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ),
      };
    }

    return {
      id: 'section-financials',
      label: isAr ? 'البنود والجدول' : 'Line Items & Schedule',
      icon: Wallet,
      count: workingRecord.lines.length,
      description: isAr
        ? 'جدول السطور المالية والمقاعد مع تحقق فوري لكل بند'
        : 'Structured object line items with verification checkpoints and tabular accounting figures',
      content: (
        <div className="rounded-lg border border-border overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الرمز' : 'Code'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوصف' : 'Description'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الكمية' : 'Qty'}</th>
                <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'الإجمالي' : 'Subtotal'}</th>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'التحقق' : 'Verification'}</th>
                <th className="px-4 py-2.5 text-end font-medium no-print">{isAr ? 'إجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {workingRecord.lines.map((line) => (
                <tr key={line.id} className="hover:bg-muted/25 transition-colors">
                  <td dir="ltr" className="px-4 py-3 font-mono text-xs text-primary text-start">
                    {line.code}
                  </td>
                  <td className="px-4 py-3 text-xs sm:text-sm font-medium text-foreground">
                    {isAr ? line.titleAr : line.titleEn}
                  </td>
                  <td dir="ltr" className="px-4 py-3 text-end tabular-nums text-xs text-muted-foreground">
                    {line.quantity.toLocaleString('en-US')}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <ObjectNumber
                      value={(line.quantity * line.unitAmount).toLocaleString('en-US')}
                      unit={workingRecord.currency}
                      size="sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <ObjectStatus
                      inverted
                      tone={line.verified ? 'success' : 'warning'}
                      label={line.verified ? (isAr ? 'مؤكد' : 'Verified') : isAr ? 'قيد المراجعة' : 'Needs Review'}
                    />
                  </td>
                  <td className="px-4 py-3 text-end no-print">
                    <Button
                      type="button"
                      size="sm"
                      variant={line.verified ? 'ghost' : 'outline'}
                      onClick={() => handleToggleLineVerified(line.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{line.verified ? (isAr ? 'إلغاء التأكيد' : 'Unverify') : isAr ? 'تأكيد البند' : 'Verify'}</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    };
  }, [
    activeLiveBranch,
    activeLiveFeePlan,
    activeScopeMode,
    batchGenerateTermInvoices,
    handleToggleLineVerified,
    inventory,
    invoices,
    isAr,
    openStudent360,
    organization.currency,
    students,
    workingPo,
    workingRecord,
  ]);

  const sections: UnifiedObjectSectionItem[] = [
    {
      id: 'section-general',
      label: isAr ? 'النظرة العامة' : 'General Overview',
      icon: Layers,
      subsections: [
        { id: 'sub-core-attributes', label: isAr ? 'السمات الأساسية والتعديل' : 'Core Attributes' },
        { id: 'sub-governance', label: isAr ? 'الحوكمة والتصنيف' : 'Governance & Context' },
      ],
      description: isAr
        ? 'بيانات التعريف الأساسية مع دعم التبديل الفوري بين وضع العرض ووضع التعديل والمسودة'
        : 'Master object metadata supporting seamless Display-to-Edit field switching and live validation',
      content: (
        <div className="space-y-6">
          <ObjectPageSubsection
            id="sub-core-attributes"
            title={isAr ? 'السمات الأساسية والتعديل' : 'Core Object Attributes'}
            description={isAr ? 'تحول الحقول تلقائياً إلى مدخلات تحرير عند تفعيل وضع التعديل' : 'Fields switch inline between formatted display values and validated editors in Edit mode'}
          >
            <ObjectFieldGrid fields={primaryFields} editing={isEditing} columns={3} language={language} />
          </ObjectPageSubsection>

          <ObjectPageSubsection
            id="sub-governance"
            title={isAr ? 'الحوكمة والتصنيف التنظيمي' : 'Governance & Organizational Context'}
          >
            <ObjectFieldGrid fields={governanceFields} editing={isEditing} columns={3} language={language} />
          </ObjectPageSubsection>
        </div>
      ),
    },
    secondarySection,
    {
      id: 'section-timeline',
      label: isAr ? 'السجل والاعتمادات' : 'Approvals & Timeline',
      icon: Clock,
      count: isLiveMode ? liveAuditTimeline.length : workingRecord.timeline.length,
      description: isAr
        ? 'التسلسل الزمني للاعتمادات والتعديلات وملاحظات المراجعين'
        : 'Chronological audit trail, sign-off history, and collaborative review notes',
      content: isLiveMode ? (
        <ObjectTimeline
          entries={liveAuditTimeline}
          emptyLabel={isAr ? 'لم تسجل عمليات تدقيق لهذا الكائن بعد.' : 'No audit trail events recorded for this entity yet.'}
        />
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleAddTimelineNote} className="flex flex-wrap items-center gap-2 no-print">
            <Input
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={isAr ? 'أضف ملاحظة مراجعة أو توصية اعتماد...' : 'Add a governance note or approval remark...'}
              aria-label={isAr ? 'ملاحظة المراجعة' : 'Review note'}
              className="flex-1 min-w-[240px]"
            />
            <Button type="submit" size="sm" variant="outline" disabled={!noteInput.trim()}>
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>{isAr ? 'إضافة للسجل' : 'Log Note'}</span>
            </Button>
          </form>
          <ObjectTimeline
            entries={workingRecord.timeline.map((entry) => ({
              ...entry,
              actor: isAr ? entry.actorAr || entry.actor : entry.actor,
              action: isAr ? entry.actionAr || entry.action : entry.action,
              note: isAr ? entry.noteAr || entry.note : entry.note,
            }))}
          />
        </div>
      ),
    },
    {
      id: 'section-documents',
      label: isAr ? 'المستندات' : 'Attachments',
      icon: FileText,
      count: isLiveMode ? liveDocs.length : workingRecord.documents.length,
      description: isAr
        ? 'المستندات الرسمية المرتبطة بالكائن وحالة توثيقها'
        : 'Linked supporting artifacts and verification compliance status',
      content: (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <Input
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder={isAr ? 'تصفية المستندات المرفقة...' : 'Filter supporting attachments...'}
              aria-label={isAr ? 'تصفية المستندات' : 'Filter attachments'}
              className="w-full sm:w-72 h-8 text-xs"
            />
          </div>
          {isLiveMode ? (
            liveDocs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                {isAr ? 'لا توجد مستندات مطابقة للبحث الحالي.' : 'No attachments match the current filter.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-[var(--surface-subtle)]/40 px-4 py-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-foreground truncate">
                        {isAr ? doc.titleAr : doc.titleEn}
                      </div>
                      <div dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums text-start">
                        {doc.code} · {doc.fileType} · {doc.sizeKb} KB · {doc.updatedDate}
                      </div>
                    </div>
                    <ObjectStatus inverted tone="success" label={isAr ? 'معتمد' : 'Verified'} />
                  </div>
                ))}
              </div>
            )
          ) : filteredTemplateDocs.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              {isAr ? 'لا توجد مستندات مطابقة للبحث الحالي.' : 'No attachments match the current filter.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredTemplateDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-[var(--surface-subtle)]/40 px-4 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {isAr ? doc.titleAr : doc.titleEn}
                    </div>
                    <div dir="ltr" className="text-[11px] font-mono text-muted-foreground tabular-nums text-start">
                      {doc.fileType} · {doc.updatedAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <ObjectStatus
                      inverted
                      tone={doc.verified ? 'success' : 'warning'}
                      label={doc.verified ? (isAr ? 'موثق' : 'Verified') : isAr ? 'معلق' : 'Pending'}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={
                        isAr
                          ? `تغيير حالة توثيق ${doc.titleAr}`
                          : `Toggle verification for ${doc.titleEn}`
                      }
                      onClick={() => handleToggleDocVerified(doc.id)}
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ),
    },
  ];

  // Resolve header metadata based on active mode
  const resolvedTitle = (() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      const val = isAr ? workingBranch.nameAr : workingBranch.nameEn;
      return val.trim() || (isAr ? 'فرع تعليمي جديد' : 'New Campus Branch');
    }
    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      const val = isAr ? workingPo.vendorAr : workingPo.vendorEn;
      return val.trim() || (isAr ? 'أمر شراء جديد' : 'New Purchase Order');
    }
    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      const val = isAr ? workingFeePlan.nameAr : workingFeePlan.nameEn;
      return val.trim() || workingFeePlan.code;
    }
    return (isAr ? workingRecord.titleAr : workingRecord.titleEn).trim() || (isAr ? 'كائن بدون عنوان' : 'Untitled Object');
  })();

  const resolvedCode = (() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return workingBranch.code || 'NEW-BR';
    }
    if (activeScopeMode === 'po' && activeLivePo) return activeLivePo.poNo;
    if (activeScopeMode === 'create_po') return isAr ? 'أمر جديد' : 'PO-NEW';
    if (activeScopeMode === 'fee_plan' && workingFeePlan) return workingFeePlan.code;
    return workingRecord.code;
  })();

  const resolvedSubtitle = (() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return `${resolvedCode} · ${isAr ? workingBranch.cityAr : workingBranch.cityEn} · ${isAr ? workingBranch.stagesAr : workingBranch.stagesEn}`;
    }
    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      const br = branches.find((b) => b.id === workingPo.branchId);
      return `${resolvedCode} · ${workingPo.category} · ${br ? (isAr ? br.nameAr : br.nameEn) : workingPo.branchId}`;
    }
    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      return `${resolvedCode} · ${workingFeePlan.gradeLevel} · ${workingFeePlan.term}`;
    }
    return `${workingRecord.code} · ${isAr ? workingRecord.subtitleAr : workingRecord.subtitleEn}`;
  })();

  const resolvedStatusNode = (() => {
    if ((activeScopeMode === 'branch' || activeScopeMode === 'create_branch') && workingBranch) {
      return (
        <ObjectStatus
          inverted
          tone={workingBranch.status === 'active' ? 'success' : 'neutral'}
          label={workingBranch.status === 'active' ? (isAr ? 'فرع نشط' : 'Active Branch') : isAr ? 'متوقف' : 'Inactive'}
        />
      );
    }
    if ((activeScopeMode === 'po' || activeScopeMode === 'create_po') && workingPo) {
      return (
        <ObjectStatus
          inverted
          tone={
            workingPo.status === 'approved' || workingPo.status === 'received'
              ? 'success'
              : workingPo.status === 'pending'
                ? 'warning'
                : 'neutral'
          }
          label={
            isAr
              ? workingPo.status === 'received'
                ? 'مستلم'
                : workingPo.status === 'approved'
                  ? 'معتمد'
                  : workingPo.status === 'pending'
                    ? 'بانتظار الاعتماد'
                    : 'مسودة'
              : workingPo.status.toUpperCase()
          }
        />
      );
    }
    if (activeScopeMode === 'fee_plan' && workingFeePlan) {
      return (
        <ObjectStatus
          inverted
          tone={workingFeePlan.active ? 'success' : 'neutral'}
          label={workingFeePlan.active ? (isAr ? 'خطة نشطة' : 'Active Plan') : isAr ? 'موقوفة' : 'Inactive'}
        />
      );
    }
    return (
      <ObjectStatus
        inverted
        tone={workingRecord.statusTone}
        label={isAr ? workingRecord.statusAr : workingRecord.statusEn}
      />
    );
  })();

  const headerWorkflowActions = (
    <div className="flex flex-wrap items-center gap-1.5">
      {activeScopeMode === 'po' && activeLivePo && (activeLivePo.status === 'pending' || activeLivePo.status === 'draft') ? (
        <Button type="button" size="sm" variant="outline" onClick={() => void approvePurchaseOrder(activeLivePo.id)}>
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isAr ? 'اعتماد أمر الشراء' : 'Approve PO'}</span>
        </Button>
      ) : null}
      {activeScopeMode === 'po' && activeLivePo && activeLivePo.status === 'approved' ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void updatePurchaseOrder(activeLivePo.id, { status: 'received' })}
        >
          <PackageCheck className="h-3.5 w-3.5" />
          <span>{isAr ? 'تأكيد الاستلام' : 'Mark Received'}</span>
        </Button>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => typeof window !== 'undefined' && window.print?.()}
      >
        <Printer className="h-3.5 w-3.5" />
        <span>{isAr ? 'طباعة' : 'Print View'}</span>
      </Button>
    </div>
  );

  const sourceTabs: Array<{ id: WorkspaceCatalogSource; labelAr: string; labelEn: string; count: number }> = [
    { id: 'templates', labelAr: 'قوالب الحوكمة', labelEn: 'Governance Objects', count: records.length },
    { id: 'branches', labelAr: 'الفروع الحية', labelEn: 'Live Branches', count: branches.length },
    { id: 'pos', labelAr: 'أوامر الشراء', labelEn: 'Live POs', count: purchaseOrders.length },
    { id: 'fee_plans', labelAr: 'خطط الرسوم', labelEn: 'Fee Plans', count: feePlans.length },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-surface)] no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground">
              {isAr ? 'نموذج صفحة الكائن الموحّدة (Fiori Object Page)' : 'Unified Object Page Floorplan Workspace'}
            </span>
            <span className="hidden xl:inline text-xs text-muted-foreground">
              · {isAr ? 'تحرير وتدقيق وإنشاء كائنات النظام الحية مباشرة' : 'Inspect, edit, approve, and create live ERP records'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={() => startCreateObject('po')}>
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>{isAr ? 'أمر شراء جديد' : 'New Purchase Order'}</span>
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => startCreateObject('branch')}>
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? 'فرع جديد' : 'New Branch'}</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <div role="group" aria-label={isAr ? 'مصدر السجلات' : 'Object Source'} className="flex flex-wrap items-center gap-1.5">
            {sourceTabs.map((src) => {
              const active = catalogSource === src.id;
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => switchCatalogSource(src.id)}
                  className={
                    active
                      ? 'inline-flex items-center gap-1.5 rounded-md border border-primary bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground cursor-pointer transition-colors whitespace-nowrap'
                      : 'inline-flex items-center gap-1.5 rounded-md border border-border bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors whitespace-nowrap'
                  }
                >
                  <span>{isAr ? src.labelAr : src.labelEn}</span>
                  <span dir="ltr" className="font-mono text-[11px] tabular-nums opacity-85">({src.count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {catalogSource === 'templates' &&
              records.map((rec) => {
                const active = activeScopeMode === 'template' && rec.id === activeBaseline.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => selectTemplateRecord(rec.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-md border border-primary bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-foreground cursor-pointer transition-colors whitespace-nowrap'
                        : 'inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors whitespace-nowrap'
                    }
                  >
                    <span dir="ltr" className="font-mono">{rec.code}</span>
                    <span>{isAr ? rec.departmentAr : rec.departmentEn}</span>
                  </button>
                );
              })}

            {catalogSource === 'branches' &&
              branches.map((br) => {
                const active = activeScopeMode === 'branch' && activeLiveBranch?.id === br.id;
                return (
                  <button
                    key={br.id}
                    type="button"
                    onClick={() => selectLiveEntity('branch', br.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-md border border-primary bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-foreground cursor-pointer transition-colors whitespace-nowrap'
                        : 'inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors whitespace-nowrap'
                    }
                  >
                    <span dir="ltr" className="font-mono">{br.code}</span>
                    <span>{isAr ? br.nameAr : br.nameEn}</span>
                  </button>
                );
              })}

            {catalogSource === 'pos' &&
              purchaseOrders.map((po) => {
                const active = activeScopeMode === 'po' && activeLivePo?.id === po.id;
                return (
                  <button
                    key={po.id}
                    type="button"
                    onClick={() => selectLiveEntity('po', po.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-md border border-primary bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-foreground cursor-pointer transition-colors whitespace-nowrap'
                        : 'inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors whitespace-nowrap'
                    }
                  >
                    <span dir="ltr" className="font-mono">{po.poNo}</span>
                    <span>{isAr ? po.vendorAr : po.vendorEn}</span>
                  </button>
                );
              })}

            {catalogSource === 'fee_plans' &&
              feePlans.map((fp) => {
                const active = activeScopeMode === 'fee_plan' && activeLiveFeePlan?.id === fp.id;
                return (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => selectLiveEntity('fee_plan', fp.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-md border border-primary bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-foreground cursor-pointer transition-colors whitespace-nowrap'
                        : 'inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors whitespace-nowrap'
                    }
                  >
                    <span dir="ltr" className="font-mono">{fp.code}</span>
                    <span>{fp.gradeLevel}</span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>

      <UnifiedObjectPage
        language={language}
        breadcrumbs={[
          activeScopeMode === 'branch' || activeScopeMode === 'create_branch'
            ? { label: t.nav.organization, onClick: () => setActiveSection('organization') }
            : activeScopeMode === 'po' || activeScopeMode === 'create_po'
              ? { label: t.nav.operations, onClick: () => setActiveSection('operations') }
              : activeScopeMode === 'fee_plan'
                ? { label: t.nav.finance, onClick: () => setActiveSection('finance') }
                : { label: t.navGroups.portals, onClick: () => setActiveSection('settings') },
          { label: isAr ? 'صفحة الكائن الموحدة' : 'Unified Object Page' },
          { label: resolvedCode },
        ]}
        avatar={
          <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-accent text-primary">
            <ShieldCheck className="h-7 w-7" aria-hidden="true" />
          </div>
        }
        title={resolvedTitle}
        subtitle={resolvedSubtitle}
        status={resolvedStatusNode}
        snappedSummary={
          <>
            <span dir="ltr" className="font-mono font-semibold text-foreground">{resolvedCode}</span>
            <span>·</span>
            <span>{resolvedTitle}</span>
          </>
        }
        headerFacets={headerFacets}
        actions={headerWorkflowActions}
        navigationMode={navMode}
        onNavigationModeChange={setNavMode}
        mode={editMode}
        isDirty={isDirty}
        hasDraft={Boolean(savedStorageDraft)}
        draftSavedLabel={draftSavedLabel}
        messages={validationMessages}
        onEditToggle={enterEditMode}
        onSave={() => void handleSaveCommit()}
        onSaveDraft={handleSaveDraft}
        onDiscard={handleDiscard}
        saveLabel={
          activeScopeMode === 'create_po' || activeScopeMode === 'create_branch'
            ? isAr ? 'إنشاء وحفظ الكائن' : 'Create Object'
            : undefined
        }
        messageStrip={
          draftRestoredNotice ? (
            <MessageStrip
              tone="info"
              title={isAr ? 'استعادة المسودة:' : 'Draft Available:'}
              onDismiss={() => setDraftRestoredNotice(null)}
              action={
                !isEditing ? (
                  <Button type="button" size="sm" variant="outline" onClick={enterEditMode}>
                    {isAr ? 'متابعة التعديل' : 'Resume Draft'}
                  </Button>
                ) : undefined
              }
            >
              {isAr
                ? 'تم العثور على تعديلات محفوظة محلياً لهذا الكائن.'
                : 'A locally saved object draft is ready to resume.'}
            </MessageStrip>
          ) : undefined
        }
        sections={sections}
      />
    </div>
  );
}
