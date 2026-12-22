'use client';

import * as React from 'react';
import { ArrowUpRight, Building2, Globe, MapPin, Pencil, Phone, Plus, Trash2, Users } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, ConfirmDialog, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText } from '@/components/ui/primitives';
import { computeExecutiveKpis, formatNumber } from '@/lib/erp/domain';
import type { Branch } from '@/lib/erp/types';
import { useErp } from '../store';
import { useOperationConfirm } from '../operation-confirm-context';

export function OrganizationView() {
  const { language, t, organization, branches, students, admissions, invoices, staff, updateOrganization, addBranch, updateBranch, deleteBranch, openObjectInspector } = useErp();
  const { confirmOperation } = useOperationConfirm();
  const [orgOpen, setOrgOpen] = React.useState(false);
  const [orgForm, setOrgForm] = React.useState({
    nameAr: organization.nameAr, nameEn: organization.nameEn, taxNumber: organization.taxNumber,
    email: organization.email, phone: organization.phone, academicYear: organization.academicYear,
    currentTermAr: organization.currentTermAr, currentTermEn: organization.currentTermEn,
  });

  const [branchOpen, setBranchOpen] = React.useState(false);
  const [editingBranch, setEditingBranch] = React.useState<Branch | null>(null);
  const [deletingBranch, setDeletingBranch] = React.useState<Branch | null>(null);
  const [code, setCode] = React.useState('');
  const [nameAr, setNameAr] = React.useState('');
  const [nameEn, setNameEn] = React.useState('');
  const [cityAr, setCityAr] = React.useState('الخبر');
  const [cityEn, setCityEn] = React.useState('Khobar');
  const [phone, setPhone] = React.useState('+966 13 800 1200');
  const [capacity, setCapacity] = React.useState('600');
  const [defaultLang, setDefaultLang] = React.useState<'ar' | 'en'>('ar');
  const [status, setStatus] = React.useState<'active' | 'inactive'>('active');

  const openNewBranch = () => {
    setEditingBranch(null);
    setCode(''); setNameAr(''); setNameEn(''); setCityAr('الخبر'); setCityEn('Khobar');
    setPhone('+966 13 800 1200'); setCapacity('600'); setDefaultLang('ar'); setStatus('active');
    setBranchOpen(true);
  };

  const openEditBranch = (branch: Branch) => {
    setEditingBranch(branch);
    setCode(branch.code); setNameAr(branch.nameAr); setNameEn(branch.nameEn);
    setCityAr(branch.cityAr); setCityEn(branch.cityEn); setPhone(branch.phone);
    setCapacity(String(branch.capacity)); setDefaultLang(branch.defaultLanguage); setStatus(branch.status);
    setBranchOpen(true);
  };

  const handleBranchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !nameAr.trim() || !nameEn.trim()) return;
    const payload = {
      code: code.trim().toUpperCase(), nameAr: nameAr.trim(), nameEn: nameEn.trim(),
      cityEn: cityEn.trim() || cityAr.trim(), cityAr: cityAr.trim() || cityEn.trim(),
      principalEn: editingBranch?.principalEn || 'Dr. Khalid Al-Otaibi',
      principalAr: editingBranch?.principalAr || 'د. خالد العتيبي',
      capacity: Math.max(50, Number(capacity) || 500), currency: organization.currency,
      defaultLanguage: defaultLang, status, phone: phone.trim() || '+966 13 800 1200',
      stagesEn: editingBranch?.stagesEn || 'KG – Grade 12',
      stagesAr: editingBranch?.stagesAr || 'رياض الأطفال – الصف ١٢',
    };
    confirmOperation({
      title: editingBranch ? (language === 'ar' ? 'تأكيد تعديل الفرع' : 'Confirm Branch Update') : (language === 'ar' ? 'تأكيد إضافة فرع جديد' : 'Confirm New Branch'),
      description: language === 'ar' ? `${editingBranch ? 'حفظ تعديلات' : 'إضافة'} فرع "${payload.nameAr}" (${payload.code})؟` : `${editingBranch ? 'Save changes to' : 'Add'} branch "${payload.nameEn}" (${payload.code})?`,
      confirmLabel: editingBranch ? t.save : t.create,
      destructive: false,
      onConfirm: async () => {
        if (editingBranch) await updateBranch(editingBranch.id, payload);
        else await addBranch(payload);
        setBranchOpen(false);
      },
    });
  };

  const handleOrgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...orgForm };
    confirmOperation({
      title: language === 'ar' ? 'تأكيد تحديث ملف المؤسسة' : 'Confirm Organization Update',
      description: language === 'ar' ? `حفظ التغييرات على بيانات المؤسسة "${payload.nameAr}"؟` : `Save changes to organization profile "${payload.nameEn}"?`,
      confirmLabel: t.save,
      destructive: false,
      onConfirm: async () => {
        await updateOrganization(payload);
        setOrgOpen(false);
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.nav.organization}
        subtitle={language === 'ar' ? 'الهيكل المؤسسي، بيانات الفروع، السعة الاستيعابية، والسياسات الافتراضية لكل فرع' : 'Institutional profile, branch network, capacity planning, and branch-level defaults'}
        actions={
          <>
            <Button variant="outline" onClick={() => { setOrgForm({ nameAr: organization.nameAr, nameEn: organization.nameEn, taxNumber: organization.taxNumber, email: organization.email, phone: organization.phone, academicYear: organization.academicYear, currentTermAr: organization.currentTermAr, currentTermEn: organization.currentTermEn }); setOrgOpen(true); }}>
              <Pencil className="h-4 w-4" /><span>{language === 'ar' ? 'تعديل المؤسسة' : 'Edit Profile'}</span>
            </Button>
            <Button onClick={openNewBranch}><Plus className="h-4 w-4" /><span>{language === 'ar' ? 'إضافة فرع' : 'Add Branch'}</span></Button>
          </>
        }
      />
      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <img src="/images/manara-emblem.jpg" alt={organization.nameEn} className="h-11 w-11 rounded-md object-cover border border-border" />
          <div className="min-w-0">
            <CardTitle>{language === 'ar' ? organization.nameAr : organization.nameEn}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums"><span dir="ltr">{organization.code}</span> · {language === 'ar' ? 'الرقم الضريبي' : 'Tax ID'}: <span dir="ltr">{organization.taxNumber}</span></p>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'العام الدراسي' : 'Academic Year'}</div><div dir="ltr" className="font-medium mt-0.5 tabular-nums text-start">{organization.academicYear}</div></div>
          <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'الفصل الحالي' : 'Current Term'}</div><div className="font-medium mt-0.5">{language === 'ar' ? organization.currentTermAr : organization.currentTermEn}</div></div>
          <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'العملة الأساسية' : 'Base Currency'}</div><div dir="ltr" className="font-medium mt-0.5 text-start">{organization.currency}</div></div>
          <div><div className="text-xs text-muted-foreground">{language === 'ar' ? 'البريد الرسمي' : 'Official Email'}</div><div dir="ltr" className="font-medium mt-0.5 truncate text-start">{organization.email}</div></div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {branches.map((branch) => {
          const bk = computeExecutiveKpis({ students, admissions, invoices, staff, branchId: branch.id });
          const occupancy = Math.min(100, Math.round((bk.totalStudents / Math.max(1, branch.capacity)) * 100));
          return (
            <Card key={branch.id} className="flex flex-col">
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary shrink-0" /><CardTitle className="truncate">{language === 'ar' ? branch.nameAr : branch.nameEn}</CardTitle></div>
                  <div dir="ltr" className="text-xs font-mono text-muted-foreground mt-0.5 text-start">{branch.code}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <StatusText tone={branch.status === 'active' ? 'success' : 'neutral'} label={branch.status === 'active' ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'موقوف' : 'Inactive')} />
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditBranch(branch)} aria-label={t.edit}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingBranch(branch)} aria-label={t.delete}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs flex-1">
                <div className="flex items-center gap-2 text-muted-foreground"><MapPin className="h-3.5 w-3.5 shrink-0" /><span>{language === 'ar' ? branch.cityAr : branch.cityEn}</span><span>·</span><span>{language === 'ar' ? branch.stagesAr : branch.stagesEn}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Users className="h-3.5 w-3.5 shrink-0" /><span>{language === 'ar' ? branch.principalAr : branch.principalEn}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Phone className="h-3.5 w-3.5 shrink-0" /><span dir="ltr" className="tabular-nums">{branch.phone}</span></div>
                <div className="flex items-center gap-2 text-muted-foreground"><Globe className="h-3.5 w-3.5 shrink-0" /><span>{language === 'ar' ? 'اللغة الافتراضية' : 'Default language'}: {branch.defaultLanguage === 'ar' ? 'العربية' : 'English'}</span></div>
                <div className="pt-2 border-t border-border">
                  <div className="flex justify-between mb-1.5 text-foreground tabular-nums">
                    <span>{language === 'ar' ? 'السعة الاستيعابية' : 'Capacity'}</span>
                    <span>{formatNumber(bk.totalStudents, language)} / {formatNumber(branch.capacity, language)} ({formatNumber(occupancy, language)}%)</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${Math.max(6, occupancy)}%` }} /></div>
                </div>
                <div className="pt-1 flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openObjectInspector('branch', branch.id)}
                  >
                    <span>{language === 'ar' ? 'صفحة الكائن' : 'Object View'}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={orgOpen} onOpenChange={setOrgOpen}>
        <DialogContent title={language === 'ar' ? 'تعديل بيانات المؤسسة' : 'Edit Organization Profile'}>
          <form onSubmit={(e) => void handleOrgSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{t.settings.orgNameAr}</Label><Input value={orgForm.nameAr} onChange={(e) => setOrgForm({ ...orgForm, nameAr: e.target.value })} required /></div>
              <div><Label>{t.settings.orgNameEn}</Label><Input dir="ltr" value={orgForm.nameEn} onChange={(e) => setOrgForm({ ...orgForm, nameEn: e.target.value })} required /></div>
              <div><Label>{language === 'ar' ? 'الرقم الضريبي' : 'Tax ID'}</Label><Input dir="ltr" value={orgForm.taxNumber} onChange={(e) => setOrgForm({ ...orgForm, taxNumber: e.target.value })} /></div>
              <div><Label>{language === 'ar' ? 'العام الدراسي' : 'Academic Year'}</Label><Input dir="ltr" value={orgForm.academicYear} onChange={(e) => setOrgForm({ ...orgForm, academicYear: e.target.value })} /></div>
              <div><Label>{language === 'ar' ? 'الفصل الحالي (عربي)' : 'Current Term (Arabic)'}</Label><Input value={orgForm.currentTermAr} onChange={(e) => setOrgForm({ ...orgForm, currentTermAr: e.target.value })} /></div>
              <div><Label>{language === 'ar' ? 'الفصل الحالي (إنجليزي)' : 'Current Term (English)'}</Label><Input dir="ltr" value={orgForm.currentTermEn} onChange={(e) => setOrgForm({ ...orgForm, currentTermEn: e.target.value })} /></div>
              <div><Label>{t.students.email}</Label><Input dir="ltr" type="email" value={orgForm.email} onChange={(e) => setOrgForm({ ...orgForm, email: e.target.value })} /></div>
              <div><Label>{t.students.phone}</Label><Input dir="ltr" value={orgForm.phone} onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOrgOpen(false)}>{t.cancel}</Button><Button type="submit">{t.save}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={branchOpen} onOpenChange={setBranchOpen}>
        <DialogContent title={editingBranch ? (language === 'ar' ? 'تعديل بيانات الفرع' : 'Edit Branch') : (language === 'ar' ? 'إضافة فرع تعليمي جديد' : 'Add Educational Branch')}>
          <form onSubmit={(e) => void handleBranchSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'رمز الفرع' : 'Branch Code'}</Label><Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="KHB-MAIN" required /></div>
              <div><Label>{language === 'ar' ? 'الحالة' : 'Status'}</Label><NativeSelect value={status} onChange={(e) => setStatus(e.target.value === 'inactive' ? 'inactive' : 'active')}><option value="active">{language === 'ar' ? 'نشط' : 'Active'}</option><option value="inactive">{language === 'ar' ? 'موقوف' : 'Inactive'}</option></NativeSelect></div>
              <div><Label>{language === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}</Label><Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}</Label><Input dir="ltr" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'المدينة (عربي)' : 'City (Arabic)'}</Label><Input value={cityAr} onChange={(e) => setCityAr(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'المدينة (إنجليزي)' : 'City (English)'}</Label><Input dir="ltr" value={cityEn} onChange={(e) => setCityEn(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'السعة الطلابية' : 'Student Capacity'}</Label><Input dir="ltr" type="number" min={50} max={20000} value={capacity} onChange={(e) => setCapacity(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'اللغة الافتراضية' : 'Default Language'}</Label><NativeSelect value={defaultLang} onChange={(e) => setDefaultLang(e.target.value === 'en' ? 'en' : 'ar')}><option value="ar">العربية (RTL)</option><option value="en">English (LTR)</option></NativeSelect></div>
              <div className="sm:col-span-2"><Label>{t.students.phone}</Label><Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setBranchOpen(false)}>{t.cancel}</Button><Button type="submit">{editingBranch ? t.save : t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingBranch)}
        onOpenChange={(open) => !open && setDeletingBranch(null)}
        title={language === 'ar' ? 'تأكيد حذف الفرع' : 'Confirm Branch Removal'}
        description={deletingBranch ? (language === 'ar' ? `هل أنت متأكد من حذف فرع "${deletingBranch.nameAr}"؟` : `Are you sure you want to remove "${deletingBranch.nameEn}"?`) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        onConfirm={() => deletingBranch && deleteBranch(deletingBranch.id)}
      />
    </div>
  );
}
