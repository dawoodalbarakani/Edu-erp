'use client';

import * as React from 'react';
import { Building2, Globe, MapPin, Phone, Plus, Users } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, Input, Label, NativeSelect, PageHeader, StatusText } from '@/components/ui/primitives';
import { computeExecutiveKpis, formatNumber } from '@/lib/erp/domain';
import { useErp } from '../store';

export function OrganizationView() {
  const { language, t, organization, branches, students, admissions, invoices, staff, addBranch } = useErp();
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState('');
  const [nameAr, setNameAr] = React.useState('');
  const [nameEn, setNameEn] = React.useState('');
  const [city, setCity] = React.useState('Khobar');
  const [capacity, setCapacity] = React.useState('600');
  const [defaultLang, setDefaultLang] = React.useState<'ar' | 'en'>('ar');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !nameAr.trim() || !nameEn.trim()) return;
    await addBranch({
      code: code.trim().toUpperCase(), nameAr: nameAr.trim(), nameEn: nameEn.trim(),
      cityEn: city.trim(), cityAr: city.trim(), principalEn: 'Dr. Khalid Al-Otaibi', principalAr: 'د. خالد العتيبي',
      capacity: Math.max(100, Number(capacity) || 500), currency: organization.currency, defaultLanguage: defaultLang,
      status: 'active', phone: '+966 13 800 1200', stagesEn: 'KG – Grade 12', stagesAr: 'رياض الأطفال – الصف ١٢',
    });
    setCode(''); setNameAr(''); setNameEn(''); setOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.nav.organization}
        subtitle={language === 'ar' ? 'الهيكل المؤسسي، بيانات الفروع، السعة الاستيعابية، والسياسات الافتراضية لكل فرع' : 'Institutional profile, branch network, capacity planning, and branch-level defaults'}
        actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /><span>{language === 'ar' ? 'إضافة فرع' : 'Add Branch'}</span></Button>}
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
                <StatusText tone={branch.status === 'active' ? 'success' : 'neutral'} label={branch.status === 'active' ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'موقوف' : 'Inactive')} />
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
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={language === 'ar' ? 'إضافة فرع تعليمي جديد' : 'Add Educational Branch'}>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>{language === 'ar' ? 'رمز الفرع' : 'Branch Code'}</Label><Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="KHB-MAIN" required /></div>
              <div><Label>{language === 'ar' ? 'المدينة' : 'City'}</Label><Input value={city} onChange={(e) => setCity(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}</Label><Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}</Label><Input dir="ltr" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'السعة الطلابية' : 'Student Capacity'}</Label><Input type="number" min={50} max={20000} value={capacity} onChange={(e) => setCapacity(e.target.value)} required /></div>
              <div><Label>{language === 'ar' ? 'اللغة الافتراضية' : 'Default Language'}</Label><NativeSelect value={defaultLang} onChange={(e) => setDefaultLang(e.target.value === 'en' ? 'en' : 'ar')}><option value="ar">العربية (RTL)</option><option value="en">English (LTR)</option></NativeSelect></div>
            </div>
            <div className="flex justify-end gap-2 pt-2"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit">{t.create}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
