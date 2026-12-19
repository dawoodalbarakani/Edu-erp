'use client';

import * as React from 'react';
import { Command } from 'cmdk';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  AlertTriangle, BarChart3, Bell, BookOpen, Building2, Bus, CalendarCheck2, ChevronRight, Download,
  FileText, Globe, GraduationCap, LayoutDashboard, Menu, MessageSquare,
  Moon, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, Settings, ShieldCheck, Sun, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import { Button, ConfirmDialog, Label, NativeSelect } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { NavSectionId, SystemRole } from '@/lib/erp/types';
import { useErp } from './store';

const NAV_GROUPS: Array<{
  groupKey: 'overview' | 'academics' | 'finance' | 'operations' | 'portals';
  items: Array<{ id: NavSectionId; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  { groupKey: 'overview', items: [{ id: 'dashboard', icon: LayoutDashboard }, { id: 'organization', icon: Building2 }] },
  { groupKey: 'academics', items: [{ id: 'admissions', icon: UserPlus }, { id: 'students', icon: GraduationCap }, { id: 'academics', icon: BookOpen }, { id: 'attendance', icon: CalendarCheck2 }, { id: 'exams', icon: FileText }] },
  { groupKey: 'finance', items: [{ id: 'finance', icon: Wallet }] },
  { groupKey: 'operations', items: [{ id: 'hr', icon: Users }, { id: 'operations', icon: Bus }, { id: 'communication', icon: MessageSquare }] },
  { groupKey: 'portals', items: [{ id: 'portals', icon: ShieldCheck }, { id: 'reports', icon: BarChart3 }, { id: 'settings', icon: Settings }] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    language, setLanguage, t, theme, updateTheme, activeSection, setActiveSection,
    selectedBranchId, setSelectedBranchId, branches, students, commandOpen, setCommandOpen,
    activeRole, setActiveRole, canAccess, roleMatrix, alerts, readAlertIds, markAlertRead,
    markAllAlertsRead, exportDataJson, resetDemoData,
  } = useErp();

  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);
  const unreadAlerts = alerts.filter((a) => !readAlertIds.includes(a.id));
  const activeBranch = branches.find((b) => b.id === selectedBranchId);
  const activeRoleMeta = roleMatrix.find((r) => r.role === activeRole);

  const visibleGroups = React.useMemo(() => NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccess(item.id)),
  })).filter((group) => group.items.length > 0), [canAccess]);

  const navigate = (section: NavSectionId) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
    setCommandOpen(false);
  };

  const renderSidebarNav = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-sidebar-border px-3.5 shrink-0">
        <button type="button" onClick={() => navigate('dashboard')} className="flex items-center gap-2.5 min-w-0 cursor-pointer">
          <img src={theme.logoUrl || '/images/manara-emblem.jpg'} alt="Manara Education Group" className="h-8 w-8 rounded-md object-cover border border-border shrink-0" />
          {!collapsed ? (
            <div className="flex flex-col text-start min-w-0">
              <span className="text-sm font-semibold text-foreground truncate">{t.brand}</span>
              <span className="text-[11px] text-muted-foreground truncate">{language === 'ar' ? theme.orgNameAr : theme.orgNameEn}</span>
            </div>
          ) : null}
        </button>
        <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="Close menu">
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.groupKey}>
            {!collapsed ? <div className="px-2.5 pb-1.5 text-[11px] font-medium text-muted-foreground">{t.navGroups[group.groupKey]}</div> : null}
            <div className="space-y-0.5">
              {group.items.map(({ id, icon: Icon }) => {
                const isActive = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(id)}
                    title={collapsed ? t.nav[id] : undefined}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer',
                      collapsed && 'justify-center px-0',
                      isActive ? 'bg-accent text-accent-foreground font-medium' : 'text-sidebar-foreground hover:bg-sidebar-accent'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed ? <span className="truncate">{t.nav[id]}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="hidden lg:flex items-center justify-between border-t border-sidebar-border px-3 py-2.5 shrink-0">
        {!collapsed ? <span className="text-[11px] text-muted-foreground truncate">{activeBranch ? (language === 'ar' ? activeBranch.nameAr : activeBranch.nameEn) : t.allBranches}</span> : null}
        <button type="button" onClick={() => updateTheme({ sidebarCollapsed: !theme.sidebarCollapsed })} className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors cursor-pointer" aria-label="Toggle sidebar">
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <aside className={cn('hidden lg:block shrink-0 border-e border-sidebar-border sticky top-0 h-screen transition-[width] duration-200 no-print', theme.sidebarCollapsed ? 'w-16' : 'w-64')}>
        {renderSidebarNav(theme.sidebarCollapsed)}
      </aside>
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full border-e border-sidebar-border shadow-xl">{renderSidebarNav(false)}</div>
          <div className="flex-1 bg-slate-950/45" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        </div>
      ) : null}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 border-b border-border bg-card/95 backdrop-blur-sm px-3 sm:px-5 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden rounded-md p-2 text-foreground hover:bg-muted cursor-pointer" aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden md:flex items-center gap-1.5 text-sm min-w-0">
              <span className="text-muted-foreground truncate">{t.brand}</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground rtl:rotate-180 shrink-0" />
              <span className="font-medium text-foreground truncate">{t.nav[activeSection]}</span>
            </div>
            <div className="w-[140px] sm:w-[190px]">
              <NativeSelect aria-label={t.branch} value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="h-8 text-xs">
                <option value="all">{t.allBranches}</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}
              </NativeSelect>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={() => setCommandOpen(true)} className="hidden xl:flex items-center gap-2 h-8 w-56 rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.searchPlaceholder}</span>
            </button>
            <Button variant="ghost" size="icon" className="xl:hidden h-8 w-8" onClick={() => setCommandOpen(true)} aria-label="Search"><Search className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')} data-testid="lang-switch">
              <Globe className="h-3.5 w-3.5" />
              <span>{t.languageSwitch}</span>
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => updateTheme({ mode: theme.mode === 'dark' ? 'light' : 'dark' })} aria-label={theme.mode === 'dark' ? t.lightMode : t.darkMode} data-testid="theme-toggle">
              {theme.mode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <PopoverPrimitive.Root>
              <PopoverPrimitive.Trigger asChild>
                <button type="button" className="relative inline-flex h-8 w-8 items-center justify-center rounded-md text-foreground hover:bg-muted transition-colors cursor-pointer" aria-label={t.notifications} data-testid="alerts-trigger">
                  <Bell className="h-4 w-4" />
                  {unreadAlerts.length > 0 ? <span className="absolute top-1 end-1 h-2 w-2 rounded-full bg-destructive" /> : null}
                </button>
              </PopoverPrimitive.Trigger>
              <PopoverPrimitive.Portal>
                <PopoverPrimitive.Content onOpenAutoFocus={(e) => e.preventDefault()} align="end" sideOffset={6} className="z-50 w-80 sm:w-96 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg">
                  <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
                    <span className="text-xs font-semibold truncate">
                      {language === 'ar' ? `مركز التنبيهات (${unreadAlerts.length})` : `Alert Center (${unreadAlerts.length})`}
                    </span>
                    {unreadAlerts.length > 0 ? (
                      <button type="button" onClick={markAllAlertsRead} className="text-xs text-primary hover:underline cursor-pointer whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">{t.markAllRead}</button>
                    ) : null}
                  </div>
                  <div className="divide-y divide-border max-h-80 overflow-y-auto">
                    {alerts.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                        {language === 'ar' ? 'لا توجد تنبيهات نشطة حالياً' : 'No active alerts right now.'}
                      </div>
                    ) : alerts.map((alert) => {
                      const isRead = readAlertIds.includes(alert.id);
                      const toneClass = alert.severity === 'danger' ? 'text-[var(--danger)]' : alert.severity === 'warning' ? 'text-[var(--warning)]' : 'text-primary';
                      return (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            markAlertRead(alert.id);
                            if (canAccess(alert.section)) navigate(alert.section);
                          }}
                          className={cn('w-full text-start px-4 py-3 text-xs hover:bg-muted/60 transition-colors flex items-start gap-2.5 cursor-pointer', !isRead && 'bg-accent/35')}
                        >
                          <AlertTriangle className={cn('h-3.5 w-3.5 shrink-0 mt-0.5', toneClass)} />
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-foreground truncate">{language === 'ar' ? alert.titleAr : alert.titleEn}</div>
                            <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="mt-0.5 text-[11px] text-muted-foreground text-start truncate">{language === 'ar' ? alert.metaAr : alert.metaEn}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </PopoverPrimitive.Content>
              </PopoverPrimitive.Portal>
            </PopoverPrimitive.Root>
            <PopoverPrimitive.Root>
              <PopoverPrimitive.Trigger asChild>
                <button type="button" className="flex items-center gap-2 rounded-md border border-border bg-card ps-1.5 pe-2.5 py-1 hover:bg-muted transition-colors cursor-pointer" data-testid="profile-menu-trigger">
                  <img src="/images/avatar-director.jpg" alt="Executive Director" className="h-6 w-6 rounded-full object-cover" />
                  <span className="hidden sm:inline text-xs font-medium text-foreground max-w-[120px] truncate">
                    {activeRoleMeta ? (language === 'ar' ? activeRoleMeta.labelAr : activeRoleMeta.labelEn) : (language === 'ar' ? 'د. طارق المنصور' : 'Dr. Tariq')}
                  </span>
                </button>
              </PopoverPrimitive.Trigger>
              <PopoverPrimitive.Portal>
                <PopoverPrimitive.Content align="end" sideOffset={6} className="z-50 w-72 rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-lg space-y-3">
                  <div className="border-b border-border pb-2.5">
                    <div className="text-sm font-semibold truncate">{language === 'ar' ? 'د. طارق المنصور' : 'Dr. Tariq Al-Mansoor'}</div>
                    <div className="text-xs text-muted-foreground truncate">{activeRoleMeta ? (language === 'ar' ? activeRoleMeta.labelAr : activeRoleMeta.labelEn) : 'Super Admin'}</div>
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground">{language === 'ar' ? 'الدور الفعّال (تطبيق الصلاحيات)' : 'Active Role (RBAC Enforced)'}</Label>
                    <NativeSelect
                      value={activeRole}
                      onChange={(e) => setActiveRole(e.target.value as SystemRole)}
                      className="h-8 text-xs"
                      data-testid="role-switcher"
                    >
                      {roleMatrix.map((item) => (
                        <option key={item.role} value={item.role}>{language === 'ar' ? item.labelAr : item.labelEn}</option>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5 pt-1 border-t border-border">
                    <Button variant="outline" size="sm" className="w-full justify-start" onClick={exportDataJson}>
                      <Download className="h-3.5 w-3.5" />
                      <span>{language === 'ar' ? 'تصدير نسخة احتياطية (JSON)' : 'Export Data Backup (JSON)'}</span>
                    </Button>
                    <Button variant="ghost" size="sm" className="w-full justify-start text-destructive" onClick={() => setConfirmResetOpen(true)}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{language === 'ar' ? 'استعادة البيانات الافتراضية' : 'Reset Default Data'}</span>
                    </Button>
                  </div>
                </PopoverPrimitive.Content>
              </PopoverPrimitive.Portal>
            </PopoverPrimitive.Root>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-6 py-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
      {commandOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 pt-[12vh] px-4 no-print" onClick={() => setCommandOpen(false)}>
          <div className="w-full max-w-lg rounded-lg border border-border bg-card shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <Command className="w-full">
              <div className="flex items-center border-b border-border px-3">
                <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                <Command.Input autoFocus placeholder={t.searchPlaceholder} className="h-11 w-full bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none" />
                <button type="button" onClick={() => setCommandOpen(false)} className="rounded p-1 text-muted-foreground hover:bg-muted cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="py-6 text-center text-sm text-muted-foreground">{t.commandEmpty}</Command.Empty>
                <Command.Group heading={t.commandTitle} className="text-[11px] font-medium text-muted-foreground px-2 py-1">
                  {visibleGroups.flatMap((g) => g.items).map(({ id, icon: Icon }) => (
                    <Command.Item key={id} value={`${t.nav[id]} ${id}`} onSelect={() => navigate(id)} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{t.nav[id]}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
                {canAccess('students') ? (
                  <Command.Group heading={t.nav.students} className="text-[11px] font-medium text-muted-foreground px-2 py-1 mt-1">
                    {students.slice(0, 5).map((s) => (
                      <Command.Item key={s.id} value={`${s.nameAr} ${s.nameEn} ${s.studentNo}`} onSelect={() => navigate('students')} className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-foreground cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground">
                        <span>{language === 'ar' ? s.nameAr : s.nameEn}</span>
                        <span dir="ltr" className="text-xs font-mono text-muted-foreground">{s.studentNo}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
              </Command.List>
            </Command>
          </div>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title={language === 'ar' ? 'استعادة البيانات الافتراضية' : 'Reset Default Data'}
        description={language === 'ar' ? 'سيتم استبدال جميع التعديلات المحفوظة محلياً ببيانات النظام الافتراضية. هل ترغب في المتابعة؟' : 'All locally saved changes will be replaced with default ERP data. Continue?'}
        confirmLabel={language === 'ar' ? 'استعادة البيانات' : 'Reset Data'}
        cancelLabel={t.cancel}
        onConfirm={resetDemoData}
      />
    </div>
  );
}
