'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Clock, GitBranch, Plus, Trash2, XCircle } from 'lucide-react';
import { formatCurrency, type SystemRole } from '@manara/domain';
import type { ApprovalRequestItem, ApprovalStageDef, ApprovalWorkflowDef } from '@manara/core';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  Input,
  Label,
  NativeSelect,
  PageHeader,
  StatusText,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui/primitives';
import { DynamicForm, MetricStrip, SlideOverDrawer } from '@manara/ui';
import { useErp } from '@/components/erp/store';
import { useOperationConfirm } from '@/components/erp/operation-confirm-context';
import { useCore } from '../hooks/use-core-store';
import { CoreSubnav } from './core-subnav';

export function WorkflowsApprovalsPage() {
  const { language, branches, roleMatrix, organization } = useErp();
  const { workflows, approvalRequests, saveWorkflow, decideApprovalRequest } = useCore();

  const [statusFilter, setStatusFilter] = React.useState<'all' | 'pending' | 'decided'>('all');
  const [selectedReqId, setSelectedReqId] = React.useState<string | null>(null);
  const [decisionComment, setDecisionComment] = React.useState('');
  const [selectedWfId, setSelectedWfId] = React.useState<string>(workflows[0]?.id || '');
  const [newWfOpen, setNewWfOpen] = React.useState(false);
  const [newWfForm, setNewWfForm] = React.useState<Record<string, string | number | boolean>>({
    code: '',
    nameAr: '',
    nameEn: '',
    moduleCode: 'finance',
    entityType: 'fee_waiver',
    conditionLabel: 'Discount > 15%',
  });

  const selectedReq: ApprovalRequestItem | null = React.useMemo(
    () => approvalRequests.find((r) => r.id === selectedReqId) ?? null,
    [approvalRequests, selectedReqId]
  );

  const selectedWorkflow: ApprovalWorkflowDef | undefined = React.useMemo(
    () => workflows.find((w) => w.id === selectedWfId) ?? workflows[0],
    [selectedWfId, workflows]
  );

  const filteredRequests = React.useMemo(() => {
    return approvalRequests.filter((r) => {
      if (statusFilter === 'pending') return r.status === 'pending';
      if (statusFilter === 'decided') return r.status !== 'pending';
      return true;
    });
  }, [approvalRequests, statusFilter]);

  const pendingCount = approvalRequests.filter((r) => r.status === 'pending').length;
  const approvedCount = approvalRequests.filter((r) => r.status === 'approved').length;
  const activeWfCount = workflows.filter((w) => w.isActive).length;

  const { confirmOperation } = useOperationConfirm();

  const handleDecision = (reqId: string, decision: 'approved' | 'rejected') => {
    const req = approvalRequests.find((r) => r.id === reqId);
    const isApprove = decision === 'approved';
    confirmOperation({
      title: language === 'ar' ? (isApprove ? 'تأكيد اعتماد الطلب' : 'تأكيد رفض الطلب') : (isApprove ? 'Confirm Approval Decision' : 'Confirm Request Rejection'),
      description: language === 'ar'
        ? `هل أنت متأكد من ${isApprove ? 'اعتماد' : 'رفض'} الطلب ${req?.requestNo || reqId} (${req?.titleAr || ''}) للمرحلة الحالية؟ سيتم تسجيل القرار وتحديث المسار فورياً.`
        : `Are you sure you want to ${isApprove ? 'approve' : 'reject'} request ${req?.requestNo || reqId} (${req?.titleEn || ''})? This decision will be logged and transition the workflow stage.`,
      confirmLabel: language === 'ar' ? (isApprove ? 'اعتماد الطلب' : 'رفض الطلب') : (isApprove ? 'Approve Step' : 'Reject Request'),
      cancelLabel: language === 'ar' ? 'إلغاء' : 'Cancel',
      destructive: !isApprove,
      onConfirm: () => {
        decideApprovalRequest(reqId, decision, decisionComment);
        setDecisionComment('');
        if (selectedReqId === reqId) setSelectedReqId(null);
      },
    });
  };

  const updateWorkflowStages = (wf: ApprovalWorkflowDef, nextStages: ApprovalStageDef[]) => {
    const reordered = nextStages.map((st, idx) => ({ ...st, order: idx + 1 }));
    saveWorkflow({ ...wf, stages: reordered });
  };

  return (
    <div className="space-y-5">
      <CoreSubnav />
      <PageHeader
        title={language === 'ar' ? 'سير العمل وصندوق الاعتمادات متعددة المراحل' : 'Multi-Step Workflows & Approvals Inbox'}
        subtitle={
          language === 'ar'
            ? 'مراجعة واعتماد طلبات القبول، نقل الطلاب، أوامر الشراء، والإجازات مع تصميم مراحل الاعتماد وسجل التدقيق'
            : 'Review and decide pending admissions, transfers, purchase orders, and leave requests with configurable approval chains'
        }
        actions={
          <Button onClick={() => setNewWfOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>{language === 'ar' ? 'مسار اعتماد جديد' : 'New Workflow'}</span>
          </Button>
        }
      />

      <MetricStrip
        items={[
          { label: language === 'ar' ? 'طلبات بانتظار القرار' : 'Pending Approvals', value: pendingCount, tone: pendingCount > 0 ? 'warning' : 'success' },
          { label: language === 'ar' ? 'طلبات معتمدة' : 'Approved Requests', value: approvedCount, tone: 'success' },
          { label: language === 'ar' ? 'المسارات المفعّلة' : 'Active Workflows', value: `${activeWfCount}/${workflows.length}`, tone: 'primary' },
          {
            label: language === 'ar' ? 'متوسط مراحل الاعتماد' : 'Avg Stages / Flow',
            value: (
              workflows.reduce((sum, w) => sum + w.stages.length, 0) / Math.max(1, workflows.length)
            ).toFixed(1),
          },
        ]}
      />

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">
            {language === 'ar' ? `صندوق الاعتمادات (${pendingCount})` : `Approvals Inbox (${pendingCount})`}
          </TabsTrigger>
          <TabsTrigger value="builder">{language === 'ar' ? 'مصمم مسارات العمل' : 'Workflow Designer'}</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-md bg-muted p-0.5">
              {(
                [
                  { id: 'all', ar: 'الكل', en: 'All' },
                  { id: 'pending', ar: 'بانتظار الاعتماد', en: 'Pending' },
                  { id: 'decided', ar: 'تم البت فيها', en: 'Decided' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    statusFilter === tab.id ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {language === 'ar' ? tab.ar : tab.en}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {filteredRequests.map((req) => {
              const wf = workflows.find((w) => w.id === req.workflowId);
              const branch = branches.find((b) => b.id === req.branchId);
              const currentStageMeta = wf?.stages.find((s) => s.order === req.currentStage);
              const tone = req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'warning';
              return (
                <Card key={req.id}>
                  <CardContent className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span dir="ltr" className="font-mono font-semibold text-foreground">{req.requestNo}</span>
                        <span className="text-muted-foreground">·</span>
                        <StatusText
                          tone={tone}
                          label={
                            req.status === 'approved'
                              ? language === 'ar' ? 'معتمد بالكامل' : 'Approved'
                              : req.status === 'rejected'
                                ? language === 'ar' ? 'مرفوض' : 'Rejected'
                                : language === 'ar'
                                  ? `المرحلة ${req.currentStage} من ${req.totalStages}`
                                  : `Stage ${req.currentStage} of ${req.totalStages}`
                          }
                        />
                        {branch ? (
                          <>
                            <span className="text-muted-foreground">·</span>
                            <span className="text-muted-foreground">{language === 'ar' ? branch.nameAr : branch.nameEn}</span>
                          </>
                        ) : null}
                        {typeof req.amount === 'number' ? (
                          <>
                            <span className="text-muted-foreground">·</span>
                            <span className="font-semibold tabular-nums text-foreground">{formatCurrency(req.amount, branch?.currency || organization.currency || 'SAR', language)}</span>
                          </>
                        ) : null}
                      </div>

                      <div className="text-sm font-semibold text-foreground">
                        {language === 'ar' ? req.titleAr : req.titleEn}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{language === 'ar' ? 'مقدم الطلب:' : 'Requester:'} {req.requesterName}</span>
                        {currentStageMeta && req.status === 'pending' ? (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-primary font-medium">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              <span>{language === 'ar' ? currentStageMeta.nameAr : currentStageMeta.nameEn}</span>
                            </span>
                          </>
                        ) : null}
                        <span>·</span>
                        <span dir="ltr" className="font-mono tabular-nums">{req.createdAt}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => setSelectedReqId(req.id)}>
                        {language === 'ar' ? 'سجل المراحل' : 'Inspect Trail'}
                      </Button>
                      {req.status === 'pending' ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive border-destructive/30 hover:bg-destructive/10"
                            onClick={() => handleDecision(req.id, 'rejected')}
                            data-testid={`reject-${req.id}`}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>{language === 'ar' ? 'رفض' : 'Reject'}</span>
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleDecision(req.id, 'approved')}
                            data-testid={`approve-${req.id}`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{language === 'ar' ? 'اعتماد المرحلة' : 'Approve Step'}</span>
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="builder" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2.5">
            {workflows.map((wf) => (
              <button
                key={wf.id}
                type="button"
                onClick={() => setSelectedWfId(wf.id)}
                className={`w-full text-start rounded-lg border p-3.5 cursor-pointer transition-colors ${
                  selectedWorkflow?.id === wf.id
                    ? 'border-primary bg-accent/60'
                    : 'border-border bg-card hover:bg-muted/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-[11px] text-primary font-semibold">{wf.code}</span>
                  <StatusText
                    tone={wf.isActive ? 'success' : 'neutral'}
                    label={wf.isActive ? (language === 'ar' ? 'فعّال' : 'Active') : language === 'ar' ? 'متوقف' : 'Paused'}
                  />
                </div>
                <div className="text-sm font-medium text-foreground mt-1">
                  {language === 'ar' ? wf.nameAr : wf.nameEn}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  {wf.stages.length} {language === 'ar' ? 'مراحل اعتماد' : 'stages'} · {wf.moduleCode}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            {selectedWorkflow ? (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <GitBranch className="h-4 w-4 text-primary" />
                        <span>{language === 'ar' ? selectedWorkflow.nameAr : selectedWorkflow.nameEn}</span>
                      </CardTitle>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {selectedWorkflow.conditionLabel} · <span dir="ltr" className="font-mono">{selectedWorkflow.entityType}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={selectedWorkflow.isActive}
                        onCheckedChange={(checked) =>
                          confirmOperation({
                            title: language === 'ar' ? 'تأكيد تعديل حالة مسار العمل' : 'Confirm Workflow Status',
                            description: language === 'ar'
                              ? `هل تريد ${checked ? 'تفعيل' : 'إيقاف'} المسار "${selectedWorkflow.nameAr}"؟`
                              : `${checked ? 'Activate' : 'Pause'} workflow "${selectedWorkflow.nameEn}"?`,
                            destructive: !checked,
                            onConfirm: () => saveWorkflow({ ...selectedWorkflow, isActive: checked }),
                          })
                        }
                        aria-label="Toggle workflow active"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateWorkflowStages(selectedWorkflow, [
                            ...selectedWorkflow.stages,
                            {
                              order: selectedWorkflow.stages.length + 1,
                              nameEn: 'Additional Review Stage',
                              nameAr: 'مرحلة مراجعة إضافية',
                              approverRole: 'branch_admin',
                              slaHours: 24,
                            },
                          ])
                        }
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{language === 'ar' ? 'إضافة مرحلة' : 'Add Stage'}</span>
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedWorkflow.stages.map((st, idx) => (
                    <div key={`${selectedWorkflow.id}-${idx}`} className="rounded-lg border border-border p-3.5 space-y-3 bg-muted/20">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-primary tabular-nums">
                          {language === 'ar' ? `المرحلة ${st.order}` : `Stage #${st.order}`}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => {
                              const arr = [...selectedWorkflow.stages];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            aria-label="Move stage up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === selectedWorkflow.stages.length - 1}
                            onClick={() => {
                              const arr = [...selectedWorkflow.stages];
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            aria-label="Move stage down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            disabled={selectedWorkflow.stages.length <= 1}
                            onClick={() =>
                              confirmOperation({
                                title: language === 'ar' ? 'تأكيد حذف مرحلة الاعتماد' : 'Confirm Stage Removal',
                                description: language === 'ar'
                                  ? `هل أنت متأكد من حذف المرحلة "${st.nameAr}" من مسار العمل؟`
                                  : `Remove approval stage "${st.nameEn}" from this workflow?`,
                                destructive: true,
                                onConfirm: () =>
                                  updateWorkflowStages(
                                    selectedWorkflow,
                                    selectedWorkflow.stages.filter((_, i) => i !== idx)
                                  ),
                              })
                            }
                            aria-label="Delete stage"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <Label className="text-[11px]">{language === 'ar' ? 'اسم المرحلة (AR)' : 'Stage Name (AR)'}</Label>
                          <Input
                            value={st.nameAr}
                            onChange={(e) => {
                              const arr = selectedWorkflow.stages.map((s, i) =>
                                i === idx ? { ...s, nameAr: e.target.value } : s
                              );
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px]">{language === 'ar' ? 'اسم المرحلة (EN)' : 'Stage Name (EN)'}</Label>
                          <Input
                            dir="ltr"
                            value={st.nameEn}
                            onChange={(e) => {
                              const arr = selectedWorkflow.stages.map((s, i) =>
                                i === idx ? { ...s, nameEn: e.target.value } : s
                              );
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px]">{language === 'ar' ? 'الدور المعتمد' : 'Approver Role'}</Label>
                          <NativeSelect
                            value={st.approverRole}
                            onChange={(e) => {
                              const arr = selectedWorkflow.stages.map((s, i) =>
                                i === idx ? { ...s, approverRole: e.target.value as SystemRole } : s
                              );
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            className="h-8 text-xs"
                          >
                            {roleMatrix.map((rm) => (
                              <option key={rm.role} value={rm.role}>
                                {language === 'ar' ? rm.labelAr : rm.labelEn}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                        <div>
                          <Label className="text-[11px]">{language === 'ar' ? 'مهلة التنفيذ (ساعة)' : 'SLA (Hours)'}</Label>
                          <Input
                            type="number"
                            value={st.slaHours}
                            onChange={(e) => {
                              const arr = selectedWorkflow.stages.map((s, i) =>
                                i === idx ? { ...s, slaHours: Math.max(1, Number(e.target.value) || 24) } : s
                              );
                              updateWorkflowStages(selectedWorkflow, arr);
                            }}
                            className="h-8 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>
        </TabsContent>
      </Tabs>

      <SlideOverDrawer
        open={Boolean(selectedReq)}
        onOpenChange={(open) => {
          if (!open) setSelectedReqId(null);
        }}
        title={selectedReq ? `${selectedReq.requestNo}` : ''}
        description={selectedReq ? (language === 'ar' ? selectedReq.titleAr : selectedReq.titleEn) : ''}
      >
        {selectedReq ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/20 p-3.5 text-xs">
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'مقدم الطلب' : 'Requester'}</div>
                <div className="font-medium text-foreground mt-0.5">{selectedReq.requesterName}</div>
              </div>
              <div>
                <div className="text-muted-foreground">{language === 'ar' ? 'التقدم الحالي' : 'Stage Progress'}</div>
                <div className="font-semibold text-foreground tabular-nums mt-0.5">
                  {selectedReq.currentStage} / {selectedReq.totalStages}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-foreground">
                {language === 'ar' ? 'سجل القرارات والتوقيعات' : 'Decision History'}
              </div>
              {selectedReq.history.length === 0 ? (
                <div className="rounded-md border border-border p-4 text-xs text-muted-foreground">
                  {language === 'ar' ? 'لم تُتخذ قرارات بعد في هذا الطلب.' : 'No stage decisions have been recorded yet.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedReq.history.map((h, i) => (
                    <div key={`${h.stageOrder}-${i}`} className="rounded-md border border-border p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {language === 'ar' ? h.stageNameAr : h.stageNameEn}
                        </span>
                        <StatusText
                          tone={h.decision === 'approved' ? 'success' : 'danger'}
                          label={h.decision === 'approved' ? (language === 'ar' ? 'معتمد' : 'Approved') : language === 'ar' ? 'مرفوض' : 'Rejected'}
                        />
                      </div>
                      <div className="text-muted-foreground">{h.comment}</div>
                      <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                        <span>{h.actorName}</span>
                        <span dir="ltr" className="font-mono tabular-nums">{h.decidedAt.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedReq.status === 'pending' ? (
              <div className="space-y-3 border-t border-border pt-4">
                <div>
                  <Label>{language === 'ar' ? 'ملاحظات المراجع / سبب القرار' : 'Reviewer Comment / Rationale'}</Label>
                  <Textarea
                    value={decisionComment}
                    onChange={(e) => setDecisionComment(e.target.value)}
                    placeholder={language === 'ar' ? 'أدخل ملاحظات الاعتماد أو سبب الرفض...' : 'Enter approval notes or rejection reason...'}
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => handleDecision(selectedReq.id, 'rejected')}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>{language === 'ar' ? 'رفض الطلب' : 'Reject Request'}</span>
                  </Button>
                  <Button onClick={() => handleDecision(selectedReq.id, 'approved')}>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{language === 'ar' ? 'اعتماد المرحلة' : 'Approve Stage'}</span>
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </SlideOverDrawer>

      <Dialog open={newWfOpen} onOpenChange={setNewWfOpen}>
        <DialogContent title={language === 'ar' ? 'إنشاء مسار اعتماد جديد' : 'Create Approval Workflow'}>
          <DynamicForm
            schema={[
              { name: 'code', labelAr: 'الرمز', labelEn: 'Workflow Code', type: 'text', required: true, dir: 'ltr', placeholderEn: 'WF_FEE_WAIVER' },
              {
                name: 'entityType',
                labelAr: 'نوع الكيان',
                labelEn: 'Entity Type',
                type: 'select',
                options: [
                  { value: 'fee_waiver', labelAr: 'إعفاء رسوم', labelEn: 'Fee Waiver' },
                  { value: 'admission', labelAr: 'قبول طالب', labelEn: 'Admission' },
                  { value: 'student_transfer', labelAr: 'نقل طالب', labelEn: 'Student Transfer' },
                  { value: 'purchase_order', labelAr: 'أمر شراء', labelEn: 'Purchase Order' },
                  { value: 'leave_request', labelAr: 'إجازة موظف', labelEn: 'Leave Request' },
                ],
              },
              { name: 'nameAr', labelAr: 'اسم المسار (AR)', labelEn: 'Name (AR)', type: 'text', required: true },
              { name: 'nameEn', labelAr: 'اسم المسار (EN)', labelEn: 'Name (EN)', type: 'text', required: true, dir: 'ltr' },
              { name: 'conditionLabel', labelAr: 'شرط التفعيل', labelEn: 'Trigger Condition', type: 'text', colSpan: 2 },
            ]}
            values={newWfForm}
            language={language}
            onChange={(n, v) => setNewWfForm((prev) => ({ ...prev, [n]: v }))}
            onCancel={() => setNewWfOpen(false)}
            onSubmit={(vals) => {
              const wf: ApprovalWorkflowDef = {
                id: `wf-${Date.now()}`,
                code: String(vals.code).toUpperCase().replace(/\s+/g, '_'),
                nameAr: String(vals.nameAr),
                nameEn: String(vals.nameEn),
                moduleCode: String(vals.moduleCode || 'core'),
                entityType: String(vals.entityType) as ApprovalWorkflowDef['entityType'],
                conditionLabel: String(vals.conditionLabel || 'Manual trigger'),
                isActive: true,
                stages: [
                  { order: 1, nameAr: 'مراجعة المشرف المباشر', nameEn: 'Department Review', approverRole: 'branch_admin', slaHours: 24 },
                  { order: 2, nameAr: 'الاعتماد التنفيذي', nameEn: 'Executive Sign-off', approverRole: 'super_admin', slaHours: 48 },
                ],
              };
              confirmOperation({
                title: language === 'ar' ? 'تأكيد إنشاء مسار اعتماد جديد' : 'Confirm New Workflow',
                description: language === 'ar'
                  ? `إنشاء مسار الاعتماد "${wf.nameAr}" (${wf.code})؟`
                  : `Create approval workflow "${wf.nameEn}" (${wf.code})?`,
                destructive: false,
                onConfirm: () => {
                  saveWorkflow(wf);
                  setSelectedWfId(wf.id);
                  setNewWfOpen(false);
                },
              });
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
