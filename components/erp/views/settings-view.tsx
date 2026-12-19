'use client';

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, Input, Label, PageHeader, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { formatNumber } from '@/lib/erp/domain';
import type { ColorPreset, RadiusPreset, ThemeMode } from '@/lib/erp/types';
import { cn } from '@/lib/utils';
import { useErp } from '../store';

const COLOR_PRESETS: Array<{ id: ColorPreset; swatch: string; labelAr: string; labelEn: string }> = [
  { id: 'deep-sapphire', swatch: '#1d4ed8', labelAr: 'الياقوتي العميق', labelEn: 'Deep Sapphire' },
  { id: 'royal-emerald', swatch: '#0f766e', labelAr: 'الزمردي الملكي', labelEn: 'Royal Emerald' },
  { id: 'corporate-slate', swatch: '#1e293b', labelAr: 'الأردوازي المؤسسي', labelEn: 'Corporate Slate' },
  { id: 'warm-amber', swatch: '#b45309', labelAr: 'الكهرماني الدافئ', labelEn: 'Warm Amber' },
];
const PERMISSION_KEYS: Array<{ key: string; ar: string; en: string }> = [
  { key: 'academics', ar: 'الأكاديمية', en: 'Academics' },
  { key: 'students', ar: 'الطلاب', en: 'Students' },
  { key: 'finance', ar: 'المالية', en: 'Finance' },
  { key: 'hr', ar: 'الموارد البشرية', en: 'HR' },
  { key: 'operations', ar: 'العمليات', en: 'Operations' },
  { key: 'settings', ar: 'الإعدادات', en: 'Settings' },
];
const RADIUS_LABELS: Record<RadiusPreset, { ar: string; en: string }> = {
  sharp: { ar: 'حادة', en: 'Sharp' },
  balanced: { ar: 'متوازنة', en: 'Balanced' },
  soft: { ar: 'ناعمة', en: 'Soft' },
};

export function SettingsView() {
  const { language, setLanguage, t, theme, updateTheme, roleMatrix, toggleRolePermission, auditLogs } = useErp();

  return (
    <div className="space-y-6">
      <PageHeader title={t.settings.title} subtitle={t.settings.subtitle} />
      <Tabs defaultValue="appearance">
        <TabsList>
          <TabsTrigger value="appearance">{t.settings.tabAppearance}</TabsTrigger>
          <TabsTrigger value="rbac">{t.settings.tabRbac}</TabsTrigger>
          <TabsTrigger value="audit">{t.settings.tabAudit}</TabsTrigger>
          <TabsTrigger value="deployment">{t.settings.tabDeployment}</TabsTrigger>
        </TabsList>
        <TabsContent value="appearance" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader><CardTitle>{t.settings.colorMode}</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-3 gap-2">{(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (<button key={mode} type="button" onClick={() => updateTheme({ mode })} className={cn('rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', theme.mode === mode ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card hover:bg-muted')}>{mode === 'light' ? t.lightMode : mode === 'dark' ? t.darkMode : t.systemMode}</button>))}</div>
              <div><Label>{t.settings.colorPreset}</Label><div className="grid grid-cols-2 gap-2.5 mt-1.5">{COLOR_PRESETS.map((preset) => (<button key={preset.id} type="button" onClick={() => updateTheme({ preset: preset.id })} className={cn('flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', theme.preset === preset.id ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card hover:bg-muted')}><span className="h-3.5 w-3.5 rounded-full shrink-0" style={{ backgroundColor: preset.swatch }} /><span>{language === 'ar' ? preset.labelAr : preset.labelEn}</span></button>))}</div></div>
              <div className="grid grid-cols-2 gap-4">
                <div><Label>{t.settings.radiusLabel}</Label><div className="grid grid-cols-3 gap-1.5 mt-1">{(['sharp', 'balanced', 'soft'] as RadiusPreset[]).map((radius) => (<button key={radius} type="button" onClick={() => updateTheme({ radius })} className={cn('rounded-md border px-2 py-1.5 text-xs cursor-pointer', theme.radius === radius ? 'border-primary bg-accent text-accent-foreground font-medium' : 'border-border bg-card hover:bg-muted')}>{language === 'ar' ? RADIUS_LABELS[radius].ar : RADIUS_LABELS[radius].en}</button>))}</div></div>
                <div><Label>{t.settings.densityLabel}</Label><div className="grid grid-cols-2 gap-1.5 mt-1">{(['compact', 'comfortable'] as const).map((density) => (<button key={density} type="button" onClick={() => updateTheme({ density })} className={cn('rounded-md border px-2 py-1.5 text-xs cursor-pointer', theme.density === density ? 'border-primary bg-accent text-accent-foreground font-medium' : 'border-border bg-card hover:bg-muted')}>{density === 'compact' ? t.settings.compact : t.settings.comfortable}</button>))}</div></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>{language === 'ar' ? 'الهوية واللغة الافتراضية' : 'Branding & Default Language'}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><Label>{t.settings.orgNameAr}</Label><Input value={theme.orgNameAr} onChange={(e) => updateTheme({ orgNameAr: e.target.value })} /></div>
              <div><Label>{t.settings.orgNameEn}</Label><Input dir="ltr" value={theme.orgNameEn} onChange={(e) => updateTheme({ orgNameEn: e.target.value })} /></div>
              <div><Label>{language === 'ar' ? 'لغة الواجهة الحالية' : 'Active Interface Language'}</Label><div className="grid grid-cols-2 gap-2 mt-1"><button type="button" onClick={() => setLanguage('ar')} className={cn('rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', language === 'ar' ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card')}>العربية (RTL)</button><button type="button" onClick={() => setLanguage('en')} className={cn('rounded-md border px-3 py-2 text-xs font-medium cursor-pointer', language === 'en' ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card')}>English (LTR)</button></div></div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="rbac" className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {language === 'ar' ? 'تُطبّق هذه الصلاحيات فورياً على القائمة الجانبية، البحث السريع، والوحدات المتاحة لكل دور وظيفي.' : 'Changes to this matrix are enforced live across the sidebar navigation, command palette, and route guards.'}
          </p>
          <div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[740px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الدور الوظيفي' : 'Role'}</th><th className="px-3 py-2.5 text-end font-medium">{language === 'ar' ? 'المستخدمون' : 'Users'}</th>{PERMISSION_KEYS.map((col) => <th key={col.key} className="px-3 py-2.5 text-center font-medium">{language === 'ar' ? col.ar : col.en}</th>)}</tr></thead><tbody className="divide-y divide-border">{roleMatrix.map((item) => (<tr key={item.role}><td className="px-4 py-3 font-medium">{language === 'ar' ? item.labelAr : item.labelEn}</td><td className="px-3 py-3 text-end tabular-nums text-muted-foreground">{formatNumber(item.usersCount, language)}</td>{PERMISSION_KEYS.map((col) => (<td key={col.key} className="px-3 py-3 text-center"><div className="flex justify-center"><Switch checked={Boolean(item.permissions[col.key])} disabled={item.role === 'super_admin'} onCheckedChange={() => void toggleRolePermission(item.role, col.key)} aria-label={`${item.labelEn} ${col.en}`} /></div></td>))}</tr>))}</tbody></table></div>
        </TabsContent>
        <TabsContent value="audit"><div className="rounded-lg border border-border bg-card overflow-x-auto"><table className="w-full text-sm border-collapse min-w-[720px]"><thead><tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><th className="px-4 py-2.5 text-start font-medium">{t.date}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'المستخدم' : 'Actor'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'الوحدة' : 'Module'}</th><th className="px-4 py-2.5 text-start font-medium">{language === 'ar' ? 'العملية' : 'Summary'}</th></tr></thead><tbody className="divide-y divide-border">{auditLogs.map((log) => (<tr key={log.id}><td dir="ltr" className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums text-start">{log.timestamp}</td><td className="px-4 py-3 text-xs font-medium">{log.actorName}</td><td className="px-4 py-3 text-xs text-primary">{log.module}</td><td className="px-4 py-3 text-xs">{language === 'ar' && log.summaryAr ? log.summaryAr : log.summary}</td></tr>))}</tbody></table></div></TabsContent>
        <TabsContent value="deployment"><Card><CardHeader><CardTitle>{t.settings.tabDeployment}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground leading-relaxed"><p>{language === 'ar' ? 'تم بناء منصة منارة التعليمية ببنية معيارية تدعم تعدد الفروع، المزامنة الكاملة لجميع الوحدات عبر Firestore، فرض الصلاحيات حسب الدور، التبديل اللحظي بين العربية (RTL) والإنجليزية (LTR)، والقوالب القابلة للطباعة.' : 'Manara ERP features full multi-branch Firestore synchronization across all 16 modules, live RBAC enforcement across navigation and routes, bilingual RTL/LTR localization, and printable bilingual documents.'}</p></CardContent></Card></TabsContent>
      </Tabs>
    </div>
  );
}
