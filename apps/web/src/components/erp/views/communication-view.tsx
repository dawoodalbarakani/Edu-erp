'use client';

import * as React from 'react';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui/primitives';
import { filterByBranch, formatNumber } from '@/lib/erp/domain';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { erpApi } from '@manara/api-client';
import { useAuth } from '@/modules/auth/auth-provider';
import type { Announcement, DocumentItem } from '@/lib/erp/types';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';
import { PortalCmsTab } from '@/modules/smart-school/campus-smart-tabs';

export function CommunicationView() {
  const { language, t, announcements, documents, selectedBranchId, addAnnouncement, updateAnnouncement, deleteAnnouncement, addDocument, deleteDocument } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Announcement | null>(null);
  const [form, setForm] = React.useState({ titleAr: '', titleEn: '', bodyAr: '', bodyEn: '', audience: 'all' as Announcement['audience'] });
  const [docOpen, setDocOpen] = React.useState(false);
  const [docForm, setDocForm] = React.useState({ code: '', titleAr: '', titleEn: '', category: 'policy' as DocumentItem['category'], fileType: 'PDF' as DocumentItem['fileType'], sizeKb: '480' });
  const [delTarget, setDelTarget] = React.useState<{ kind: 'ann' | 'doc'; id: string; label: string } | null>(null);
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const notificationsQuery = useQuery({ queryKey: ['notifications', 'inbox'], queryFn: async () => (await erpApi.notifications.list()).data, enabled: isAuthenticated, staleTime: 30_000 });
  const markNotificationRead = useMutation({ mutationFn: (id: string) => erpApi.notifications.markRead(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', 'inbox'] }) });

  const scopedAnnouncements = React.useMemo(() => filterByBranch(announcements, selectedBranchId), [announcements, selectedBranchId]);
  const scopedDocuments = React.useMemo(() => filterByBranch(documents, selectedBranchId), [documents, selectedBranchId]);

  const audienceLabel = (aud: Announcement['audience']) => language === 'ar'
    ? (aud === 'all' ? 'الجميع' : aud === 'staff' ? 'الكادر' : aud === 'parents' ? 'أولياء الأمور' : 'الطلاب')
    : aud;

  const openNewAnn = () => {
    setEditing(null);
    setForm({ titleAr: '', titleEn: '', bodyAr: '', bodyEn: '', audience: 'all' });
    setOpen(true);
  };

  const openEditAnn = (item: Announcement) => {
    setEditing(item);
    setForm({ titleAr: item.titleAr, titleEn: item.titleEn, bodyAr: item.bodyAr, bodyEn: item.bodyEn, audience: item.audience });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titleAr.trim() || !form.titleEn.trim()) return;
    const payload = { titleAr: form.titleAr.trim(), titleEn: form.titleEn.trim(), bodyAr: form.bodyAr.trim() || form.titleAr.trim(), bodyEn: form.bodyEn.trim() || form.titleEn.trim(), audience: form.audience, branchId: selectedBranchId, authorAr: 'الإدارة التنفيذية', authorEn: 'Executive Office' };
    confirmOperation({
      title: editing ? (language === 'ar' ? 'تأكيد تعديل التعميم' : 'Confirm Announcement Update') : (language === 'ar' ? 'تأكيد نشر التعميم' : 'Confirm Announcement Publish'),
      description: language === 'ar' ? `${editing ? 'حفظ تعديلات' : 'نشر'} التعميم "${payload.titleAr}" للفئة (${audienceLabel(payload.audience)})؟` : `${editing ? 'Save updates to' : 'Publish'} announcement "${payload.titleEn}" to ${audienceLabel(payload.audience)}?`,
      confirmLabel: editing ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editing) await updateAnnouncement(editing.id, payload);
        else await addAnnouncement(payload);
        setOpen(false);
      },
    });
  };

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { code: docForm.code.trim().toUpperCase(), titleAr: docForm.titleAr.trim(), titleEn: docForm.titleEn.trim(), category: docForm.category, branchId: selectedBranchId, fileType: docForm.fileType, sizeKb: Math.max(1, Number(docForm.sizeKb) || 100) };
    confirmOperation({
      title: language === 'ar' ? 'تأكيد رفع الوثيقة' : 'Confirm Document Upload',
      description: language === 'ar' ? `إضافة الوثيقة "${payload.titleAr}" (${payload.code})؟` : `Add document "${payload.titleEn}" (${payload.code})?`,
      confirmLabel: t.create,
      destructive: false,
      onConfirm: async () => {
        await addDocument(payload);
        setDocForm({ code: '', titleAr: '', titleEn: '', category: 'policy', fileType: 'PDF', sizeKb: '480' });
        setDocOpen(false);
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.communication.title} subtitle={t.communication.subtitle}
        actions={
          <>
            <Button variant="outline" onClick={() => setDocOpen(true)}><Plus className="h-4 w-4" /><span>{t.communication.uploadDoc}</span></Button>
            <Button onClick={openNewAnn}><Plus className="h-4 w-4" /><span>{t.communication.newAnnouncement}</span></Button>
          </>
        }
      />
      <Tabs defaultValue="announcements">
        <TabsList>
          <TabsTrigger value="announcements">{t.communication.tabAnnouncements}</TabsTrigger>
          <TabsTrigger value="documents">{t.communication.tabDocuments}</TabsTrigger>
          {isAuthenticated ? <TabsTrigger value="notifications">{language === 'ar' ? 'الإشعارات' : 'Notifications'}</TabsTrigger> : null}
          <TabsTrigger value="portal">{language === 'ar' ? 'البوابة الإعلامية والاستطلاعات' : 'Portal CMS & Polls'}</TabsTrigger>
        </TabsList>
        <TabsContent value="announcements" className="space-y-4">
          {scopedAnnouncements.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div><CardTitle>{language === 'ar' ? item.titleAr : item.titleEn}</CardTitle><p className="text-xs text-muted-foreground mt-0.5">{language === 'ar' ? item.authorAr : item.authorEn} · <span dir="ltr" className="tabular-nums">{item.publishedDate}</span></p></div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-medium text-primary">{audienceLabel(item.audience)}</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditAnn(item)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDelTarget({ kind: 'ann', id: item.id, label: item.titleEn })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardHeader>
              <CardContent className="text-sm text-foreground/90 leading-relaxed">{language === 'ar' ? item.bodyAr : item.bodyEn}</CardContent>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="documents">
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[660px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوثيقة' : 'Document'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النوع' : 'Type'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الحجم' : 'Size'}</th><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-end font-medium">{t.actions}</th></tr></thead><tbody className="divide-y divide-border">{scopedDocuments.map((docItem) => (<tr key={docItem.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{docItem.code}</td><td className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-2"><FileText className="h-4 w-4 text-primary shrink-0" /><span>{language === 'ar' ? docItem.titleAr : docItem.titleEn}</span></span></td><td dir="ltr" className="px-4 py-3 text-xs font-mono text-start">{docItem.fileType}</td><td className="px-4 py-3 text-end tabular-nums text-xs text-muted-foreground">{formatNumber(docItem.sizeKb, language)} KB</td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-muted-foreground text-start">{docItem.updatedDate}</td><td className="px-4 py-3 text-end"><Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDelTarget({ kind: 'doc', id: docItem.id, label: docItem.code })} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button></td></tr>))}</tbody></table></div>
        </TabsContent>
        {isAuthenticated ? (
          <TabsContent value="notifications" className="space-y-3">
            {notificationsQuery.isLoading ? <p className="text-sm text-muted-foreground">{language === 'ar' ? 'جارٍ تحميل الإشعارات…' : 'Loading notifications…'}</p> : null}
            {notificationsQuery.isError ? <p role="alert" className="text-sm text-destructive">{language === 'ar' ? 'تعذر تحميل الإشعارات.' : 'Unable to load notifications.'}</p> : null}
            {!notificationsQuery.isLoading && !notificationsQuery.isError && (notificationsQuery.data?.length ?? 0) === 0 ? <p className="text-sm text-muted-foreground">{language === 'ar' ? 'لا توجد إشعارات.' : 'No notifications yet.'}</p> : null}
            {notificationsQuery.data?.map((notification) => (
              <Card key={notification.id}>
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium text-sm">{language === 'ar' ? notification.titleAr : notification.titleEn}</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{notification.body}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">{new Date(notification.createdAt).toLocaleString(language === 'ar' ? 'ar' : 'en')}</p>
                  </div>
                  {notification.readAt ? <span className="text-xs text-muted-foreground">{language === 'ar' ? 'مقروء' : 'Read'}</span> : <Button size="sm" variant="outline" disabled={markNotificationRead.isPending} onClick={() => markNotificationRead.mutate(notification.id)}>{language === 'ar' ? 'تحديد كمقروء' : 'Mark read'}</Button>}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        ) : null}
        <TabsContent value="portal">
          <PortalCmsTab />
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? t.edit : t.communication.newAnnouncement}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div><Label>{language === 'ar' ? 'العنوان بالعربية' : 'Title (Arabic)'}</Label><Input value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} required /></div>
            <div><Label>{language === 'ar' ? 'العنوان بالإنجليزية' : 'Title (English)'}</Label><Input dir="ltr" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} required /></div>
            <div><Label>{language === 'ar' ? 'الفئة المستهدفة' : 'Audience'}</Label><NativeSelect value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })}><option value="all">{audienceLabel('all')}</option><option value="staff">{audienceLabel('staff')}</option><option value="parents">{audienceLabel('parents')}</option><option value="students">{audienceLabel('students')}</option></NativeSelect></div>
            <div><Label>{language === 'ar' ? 'النص بالعربية' : 'Message (Arabic)'}</Label><Textarea value={form.bodyAr} onChange={(e) => setForm({ ...form, bodyAr: e.target.value })} /></div>
            <div><Label>{language === 'ar' ? 'النص بالإنجليزية' : 'Message (English)'}</Label><Textarea dir="ltr" value={form.bodyEn} onChange={(e) => setForm({ ...form, bodyEn: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit">{editing ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={docOpen} onOpenChange={setDocOpen}>
        <DialogContent title={t.communication.uploadDoc}>
          <form onSubmit={(e) => void handleAddDoc(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'الرمز' : 'Code'}</Label><Input dir="ltr" value={docForm.code} onChange={(e) => setDocForm({ ...docForm, code: e.target.value })} placeholder="POL-2027-01" required /></div>
              <div><Label>{language === 'ar' ? 'نوع الملف' : 'File Type'}</Label><NativeSelect value={docForm.fileType} onChange={(e) => setDocForm({ ...docForm, fileType: e.target.value as DocumentItem['fileType'] })}><option value="PDF">PDF</option><option value="XLSX">XLSX</option><option value="DOCX">DOCX</option></NativeSelect></div>
              <div><Label>{t.students.nameAr}</Label><Input value={docForm.titleAr} onChange={(e) => setDocForm({ ...docForm, titleAr: e.target.value })} required /></div>
              <div><Label>{t.students.nameEn}</Label><Input dir="ltr" value={docForm.titleEn} onChange={(e) => setDocForm({ ...docForm, titleEn: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'التصنيف' : 'Category'}</Label><NativeSelect value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value as DocumentItem['category'] })}><option value="policy">Policy</option><option value="contract">Contract</option><option value="transcript">Transcript</option><option value="report">Report</option><option value="curriculum">Curriculum</option></NativeSelect></div>
              <div><Label>{language === 'ar' ? 'الحجم (KB)' : 'Size (KB)'}</Label><Input dir="ltr" type="number" min={1} value={docForm.sizeKb} onChange={(e) => setDocForm({ ...docForm, sizeKb: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={() => setDocOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={Boolean(delTarget)} onOpenChange={(o) => !o && setDelTarget(null)} title={language === 'ar' ? 'تأكيد الحذف' : 'Confirm Deletion'} description={delTarget ? delTarget.label : ''} confirmLabel={t.delete} cancelLabel={t.cancel} onConfirm={() => delTarget ? (delTarget.kind === 'ann' ? deleteAnnouncement(delTarget.id) : deleteDocument(delTarget.id)) : undefined} />
    </div>
  );
}
