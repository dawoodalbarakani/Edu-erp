'use client';

import * as React from 'react';
import { FileText, Plus } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui/primitives';
import { filterByBranch, formatNumber } from '@/lib/erp/domain';
import type { Announcement } from '@/lib/erp/types';
import { useErp } from '../store';

export function CommunicationView() {
  const { language, t, announcements, documents, selectedBranchId, addAnnouncement } = useErp();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ titleAr: '', titleEn: '', bodyAr: '', bodyEn: '', audience: 'all' as Announcement['audience'] });
  const scopedAnnouncements = React.useMemo(() => filterByBranch(announcements, selectedBranchId), [announcements, selectedBranchId]);
  const scopedDocuments = React.useMemo(() => filterByBranch(documents, selectedBranchId), [documents, selectedBranchId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titleAr.trim() || !form.titleEn.trim()) return;
    addAnnouncement({ titleAr: form.titleAr.trim(), titleEn: form.titleEn.trim(), bodyAr: form.bodyAr.trim() || form.titleAr.trim(), bodyEn: form.bodyEn.trim() || form.titleEn.trim(), audience: form.audience, branchId: selectedBranchId, authorAr: 'الإدارة التنفيذية', authorEn: 'Executive Office' });
    setForm({ titleAr: '', titleEn: '', bodyAr: '', bodyEn: '', audience: 'all' }); setOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.communication.title} subtitle={t.communication.subtitle} actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /><span>{t.communication.newAnnouncement}</span></Button>} />
      <Tabs defaultValue="announcements">
        <TabsList><TabsTrigger value="announcements">{t.communication.tabAnnouncements}</TabsTrigger><TabsTrigger value="documents">{t.communication.tabDocuments}</TabsTrigger></TabsList>
        <TabsContent value="announcements" className="space-y-4">
          {scopedAnnouncements.map((item) => (<Card key={item.id}><CardHeader className="flex-row items-start justify-between gap-3"><div><CardTitle>{language === 'ar' ? item.titleAr : item.titleEn}</CardTitle><p className="text-xs text-muted-foreground mt-0.5">{language === 'ar' ? item.authorAr : item.authorEn} · <span dir="ltr" className="tabular-nums">{item.publishedDate}</span></p></div><span className="text-xs font-medium text-primary uppercase">{item.audience}</span></CardHeader><CardContent className="text-sm text-foreground/90 leading-relaxed">{language === 'ar' ? item.bodyAr : item.bodyEn}</CardContent></Card>))}
        </TabsContent>
        <TabsContent value="documents">
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[640px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الرمز' : 'Code'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوثيقة' : 'Document'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'النوع' : 'Type'}</th><th className="px-4 py-2.5 text-end font-medium">{language === 'ar' ? 'الحجم' : 'Size'}</th><th className="px-4 py-2.5 text-start font-medium">{t.date}</th></tr></thead><tbody className="divide-y divide-border">{scopedDocuments.map((docItem) => (<tr key={docItem.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground text-start">{docItem.code}</td><td className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-2"><FileText className="h-4 w-4 text-primary shrink-0" /><span>{language === 'ar' ? docItem.titleAr : docItem.titleEn}</span></span></td><td dir="ltr" className="px-4 py-3 text-xs font-mono text-start">{docItem.fileType}</td><td className="px-4 py-3 text-end tabular-nums text-xs text-muted-foreground">{formatNumber(docItem.sizeKb, language)} KB</td><td dir="ltr" className="px-4 py-3 text-xs tabular-nums text-muted-foreground text-start">{docItem.updatedDate}</td></tr>))}</tbody></table></div>
        </TabsContent>
      </Tabs>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={t.communication.newAnnouncement}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div><Label>{language === 'ar' ? 'العنوان بالعربية' : 'Title (Arabic)'}</Label><Input value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} required /></div>
            <div><Label>{language === 'ar' ? 'العنوان بالإنجليزية' : 'Title (English)'}</Label><Input dir="ltr" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} required /></div>
            <div><Label>{language === 'ar' ? 'الفئة المستهدفة' : 'Audience'}</Label><NativeSelect value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })}><option value="all">{language === 'ar' ? 'الجميع' : 'All'}</option><option value="staff">{language === 'ar' ? 'الكادر' : 'Staff'}</option><option value="parents">{language === 'ar' ? 'أولياء الأمور' : 'Parents'}</option><option value="students">{language === 'ar' ? 'الطلاب' : 'Students'}</option></NativeSelect></div>
            <div><Label>{language === 'ar' ? 'النص بالعربية' : 'Message (Arabic)'}</Label><Textarea value={form.bodyAr} onChange={(e) => setForm({ ...form, bodyAr: e.target.value })} /></div>
            <div><Label>{language === 'ar' ? 'النص بالإنجليزية' : 'Message (English)'}</Label><Textarea dir="ltr" value={form.bodyEn} onChange={(e) => setForm({ ...form, bodyEn: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
