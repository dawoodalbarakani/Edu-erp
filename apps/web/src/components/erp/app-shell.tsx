'use client';

import * as React from 'react';
import { Command } from 'cmdk';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRightLeft, BarChart3, Bell, Blocks, BookOpen, Building2, Bus, CalendarCheck2, ChevronRight, Download,
  FileCheck2, FileText, GitBranch, Globe, GraduationCap, HeartPulse, KeyRound, Layers, LayoutDashboard, LogIn, Menu, MessageSquare,
  Moon, PanelLeftClose, PanelLeftOpen, Printer, RefreshCw, RotateCcw, Search, Settings, ShieldAlert, ShieldCheck, Sliders, Sun,
  UserCog, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import { erpApi, type NotificationDto } from '@manara/api-client';
import { Button, ConfirmDialog, Label, NativeSelect, StatusText } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { NavSectionId, SystemRole } from '@/lib/erp/types';
import { useCore } from '@/modules/core/hooks/use-core-store';
import { useErp } from './store';
import { useAuth } from '@/modules/auth/auth-provider';
import { AccountSecurityDialog } from '@/modules/auth/account-security-dialog';

type NavGroupKey = 'overview' | 'sis' | 'academics' | 'finance' | 'operations' | 'core' | 'portals';

const GROUP_ORDER: NavGroupKey[] = ['overview', 'sis', 'academics', 'finance', 'operations', 'core', 'portals'];

const SECTION_ICONS: Record<NavSectionId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  organization: Building2,
  students: GraduationCap,
  sis_guardians: Users,
  sis_behavior: ShieldAlert,
  sis_health: HeartPulse,
  sis_documents: FileCheck2,
  sis_transfers: ArrowRightLeft,
  admissions: UserPlus,
  academics: BookOpen,
  attendance: CalendarCheck2,
  exams: FileText,
  finance: Wallet,
  hr: Users,
  operations: Bus,
  communication: MessageSquare,
  core_identity: KeyRound,
  core_platform: Blocks,
  core_config: Sliders,
  core_workflows: GitBranch,
  core_studio: Printer,
  core_observability: Activity,
  portals: ShieldCheck,
  reports: BarChart3,
  object_page: Layers,
  analytics_grades: BarChart3,
  settings: Settings,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    language, setLanguage, t, theme, updateTheme, activeSection, setActiveSection,
    setSelectedStudent360Id, openStudent360,
    selectedBranchId, setSelectedBranchId, branches, students, commandOpen, setCommandOpen,
    activeRole, setActiveRole, canAccess, roleMatrix, alerts, readAlertIds, markAlertRead,
    markAllAlertsRead, exportDataJson, resetDemoData,
  } = useErp();

  const { navigation, isModuleEnabled, getTranslationOverride, approvalRequests } = useCore();
  const { user, isAuthenticated, logout } = useAuth();

  const routerNavigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [securityDialogOpen, setSecurityDialogOpen] = React.useState(false);
  const mobileMenuTriggerRef = React.useRef<HTMLButtonElement>(null);
  const lastCommandTriggerRef = React.useRef<HTMLElement | null>(null);
  const wasCommandOpenRef = React.useRef(false);
  const openCommandPalette = React.useCallback((trigger?: HTMLElement | null) => {
    lastCommandTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setCommandOpen(true);
  }, [setCommandOpen]);
  const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);
  const [liveNotifications, setLiveNotifications] = React.useState<NotificationDto[] | null>(null);
  const [notificationsLoading, setNotificationsLoading] = React.useState(false);
  const [notificationsSource, setNotificationsSource] = React.useState<'live' | 'fallback'>('fallback');

  const loadNotifications = React.useCallback(async () => {
    if (!isAuthenticated) {
      setLiveNotifications(null);
      setNotificationsSource('fallback');
      return;
    }
    setNotificationsLoading(true);
    try {
      const response = await erpApi.notifications.list();
      setLiveNotifications(Array.isArray(response.data) ? response.data : []);
      setNotificationsSource('live');
    } catch {
      setLiveNotifications(null);
      setNotificationsSource('fallback');
    } finally {
      setNotificationsLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void loadNotifications();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, loadNotifications]);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;

    const triggerEl = mobileMenuTriggerRef.current;
    const closeButton = document.querySelector<HTMLButtonElement>('#mobile-navigation [data-mobile-nav-close]');
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      triggerEl?.focus();
    };
  }, [mobileMenuOpen]);

  React.useEffect(() => {
    const handleCommandShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (commandOpen) setCommandOpen(false);
        else openCommandPalette();
        return;
      }
      if (event.key === 'Escape' && commandOpen) {
        event.preventDefault();
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', handleCommandShortcut);
    return () => window.removeEventListener('keydown', handleCommandShortcut);
  }, [commandOpen, openCommandPalette, setCommandOpen]);

  React.useEffect(() => {
    if (!commandOpen && wasCommandOpenRef.current) {
      lastCommandTriggerRef.current?.focus();
      lastCommandTriggerRef.current = null;
    }
    wasCommandOpenRef.current = commandOpen;
  }, [commandOpen]);

  const usingLiveNotifications = notificationsSource === 'live' && liveNotifications !== null;
  const unreadLiveNotifications = React.useMemo(
    () => (usingLiveNotifications ? liveNotifications.filter((item) => !item.readAt && item.status !== 'read') : []),
    [liveNotifications, usingLiveNotifications]
  );
  const unreadAlerts = alerts.filter((a) => !readAlertIds.includes(a.id));
  const unreadCount = usingLiveNotifications ? unreadLiveNotifications.length : unreadAlerts.length;

  const handleMarkLiveRead = React.useCallback(async (id: string) => {
    const readAt = new Date().toISOString();
    setLiveNotifications((prev) =>
      prev ? prev.map((item) => (item.id === id ? { ...item, readAt, status: 'read' } : item)) : prev
    );
    try {
      const response = await erpApi.notifications.markRead(id);
      if (response?.data) {
        setLiveNotifications((prev) =>
          prev ? prev.map((item) => (item.id === id ? response.data : item)) : prev
        );
      }
    } catch {
      // Revert only if needed? Keep optimistic fallback silent offline.
      void loadNotifications();
    }
  }, [loadNotifications]);

  const handleMarkAllRead = React.useCallback(async () => {
    if (!usingLiveNotifications) {
      markAllAlertsRead();
      return;
    }
    const pendingIds = unreadLiveNotifications.map((item) => item.id);
    if (pendingIds.length === 0) return;
    const readAt = new Date().toISOString();
    setLiveNotifications((prev) =>
      prev ? prev.map((item) => (pendingIds.includes(item.id) ? { ...item, readAt, status: 'read' } : item)) : prev
    );
    const results = await Promise.allSettled(pendingIds.map((id) => erpApi.notifications.markRead(id)));
    if (results.some((r) => r.status === 'rejected')) {
      void loadNotifications();
    }
  }, [loadNotifications, markAllAlertsRead, unreadLiveNotifications, usingLiveNotifications]);

  const pendingApprovals = approvalRequests.filter((r) => r.status === 'pending').length;
  const activeBranch = branches.find((b) => b.id === selectedBranchId);
  const activeRoleMeta = roleMatrix.find((r) => r.role === activeRole);

  const shellLayout = theme.shellLayout || 'classic-sidebar';
  const pageFrame = theme.pageFrame || 'fluid';
  const brandLabel = getTranslationOverride('brand', t.brand);

  const getSectionLabel = React.useCallback(
    (code: NavSectionId): string => {
      const navItem = navigation.find((n) => n.code === code);
      const fallback = t.nav[code];
      if (!navItem) return fallback;
      const liveLabel = language === 'ar' ? navItem.labelAr : navItem.labelEn;
      return liveLabel || fallback;
    },
    [language, navigation, t.nav]
  );

  const visibleGroups = React.useMemo(() => {
    const sorted = [...navigation].sort((a, b) => a.sortOrder - b.sortOrder);
    return GROUP_ORDER.map((groupKey) => ({
      groupKey,
      items: sorted
        .filter(
          (item) =>
            item.groupKey === groupKey &&
            item.isActive &&
            isModuleEnabled(item.moduleCode) &&
            canAccess(item.code)
        )
        .map((item) => ({
          id: item.code,
          icon: SECTION_ICONS[item.code] ?? LayoutDashboard,
          label: language === 'ar' ? item.labelAr : item.labelEn,
        })),
    })).filter((g) => g.items.length > 0);
  }, [canAccess, isModuleEnabled, language, navigation]);

  const activeGroupKey = React.useMemo(() => {
    const matched = visibleGroups.find((g) => g.items.some((i) => i.id === activeSection));
    return matched?.groupKey ?? visibleGroups[0]?.groupKey ?? 'overview';
  }, [activeSection, visibleGroups]);

  const activeGroupItems = React.useMemo(
    () => visibleGroups.find((g) => g.groupKey === activeGroupKey)?.items ?? [],
    [activeGroupKey, visibleGroups]
  );

  const navigate = (section: NavSectionId) => {
    setSelectedStudent360Id(null);
    setActiveSection(section);
    setMobileMenuOpen(false);
    lastCommandTriggerRef.current = null;
    setCommandOpen(false);
  };

  const renderSidebarNav = (collapsed: boolean, allowCollapseToggle: boolean) => (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-sidebar-border px-3.5 shrink-0">
        <button type="button" onClick={() => navigate('dashboard')} className="flex items-center gap-2.5 min-w-0 cursor-pointer">
          <img src={theme.logoUrl || '/images/manara-emblem.jpg'} alt="Manara Education Group" className="h-8 w-8 rounded-md object-cover border border-border shrink-0" />
          {!collapsed ? (
            <div className="flex flex-col text-start min-w-0">
              <span className="text-sm font-semibold text-foreground truncate">{brandLabel}</span>
              <span className="text-[11px] text-muted-foreground truncate">{language === 'ar' ? theme.orgNameAr : theme.orgNameEn}</span>
            </div>
          ) : null}
        </button>
        <button type="button" data-mobile-nav-close onClick={() => setMobileMenuOpen(false)} className="lg:hidden rounded-md p-2.5 text-muted-foreground hover:bg-muted cursor-pointer" aria-label={language === 'ar' ? 'إغلاق القائمة' : 'Close menu'}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav aria-label={language === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'} className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {visibleGroups.map((group) => (
          <div key={group.groupKey}>
            {!collapsed ? <div className="px-2.5 pb-1 text-[11px] font-medium text-muted-foreground/85">{t.navGroups[group.groupKey]}</div> : null}
            <div className="space-y-0.5">
              {group.items.map(({ id, icon: Icon, label }) => {
                const isActive = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigate(id)}
                    title={collapsed ? label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150 cursor-pointer',
                      collapsed && 'justify-center px-0 py-2',
                      isActive
                        ? 'bg-accent text-accent-foreground font-semibold'
                        : 'text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-foreground'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                      )}
                    />
                    {!collapsed ? (
                      <span className="truncate flex-1 text-start">{label}</span>
                    ) : null}
                    {!collapsed && id === 'core_workflows' && pendingApprovals > 0 ? (
                      <span className="text-[11px] font-semibold tabular-nums text-primary">{pendingApprovals}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="hidden lg:flex items-center justify-between border-t border-sidebar-border px-3 py-2.5 shrink-0">
        {!collapsed ? <span className="text-[11px] text-muted-foreground truncate">{activeBranch ? (language === 'ar' ? activeBranch.nameAr : activeBranch.nameEn) : t.allBranches}</span> : null}
        {allowCollapseToggle ? (
          <button type="button" onClick={() => updateTheme({ sidebarCollapsed: !theme.sidebarCollapsed })} className="rounded-md p-1.5 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors cursor-pointer" aria-label={language === 'ar' ? 'طي القائمة الجانبية' : 'Toggle sidebar'}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        ) : null}
      </div>
    </div>
  );

  const isSidebarVisible = shellLayout !== 'top-menubar';
  const isSidebarCollapsed = shellLayout === 'compact-rail' ? true : theme.sidebarCollapsed;

  const mainFrameClass =
    pageFrame === 'editorial'
      ? 'flex-1 px-5 sm:px-8 py-6 pb-24 md:pb-6 max-w-5xl w-full mx-auto lg:my-4 lg:rounded-xl lg:border lg:border-border lg:bg-card/50'
      : pageFrame === 'dense-grid'
        ? 'flex-1 px-3 sm:px-4 py-4 pb-24 md:pb-4 max-w-full w-full mx-auto'
        : 'flex-1 px-4 sm:px-6 py-6 pb-24 md:pb-6 max-w-[1440px] w-full mx-auto';

  return (
    <div className="min-h-screen flex bg-background text-foreground" data-shell-layout={shellLayout}>
      {isSidebarVisible ? (
        <aside className={cn('hidden lg:block shrink-0 border-e border-sidebar-border/90 sticky top-0 h-screen transition-[width] duration-200 no-print', isSidebarCollapsed ? 'w-16' : 'w-60')}>
          {renderSidebarNav(isSidebarCollapsed, shellLayout === 'classic-sidebar')}
        </aside>
      ) : null}

      {mobileMenuOpen ? (
        <div id="mobile-navigation" role="dialog" aria-modal="true" aria-label={language === 'ar' ? 'قائمة التنقل' : 'Navigation menu'} aria-hidden={!mobileMenuOpen} className={cn('fixed inset-0 z-50 lg:hidden no-print', mobileMenuOpen ? 'flex' : 'hidden')}>
          <div className="w-72 max-w-[85vw] h-full border-e border-sidebar-border shadow-xl">{renderSidebarNav(false, false)}</div>
          <div className="flex-1 bg-slate-950/45" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-border/80 bg-card/90 backdrop-blur-md no-print">
          <div className="h-14 px-3 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 sm:gap-3 min-w-0 flex-1">
              <button ref={mobileMenuTriggerRef} type="button" onClick={() => setMobileMenuOpen(true)} className="lg:hidden inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-md text-foreground hover:bg-muted cursor-pointer" aria-label={language === 'ar' ? 'فتح قائمة التنقل' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation">
                <Menu className="h-4 w-4" />
              </button>
              {shellLayout === 'top-menubar' ? (
                <button type="button" onClick={() => navigate('dashboard')} className="hidden lg:flex items-center gap-2 shrink-0 cursor-pointer me-1">
                  <img src={theme.logoUrl || '/images/manara-emblem.jpg'} alt="Manara Education Group" className="h-7 w-7 rounded-md object-cover border border-border shrink-0" />
                  <span className="text-sm font-semibold text-foreground">{brandLabel}</span>
                </button>
              ) : null}
              <div className="hidden md:flex items-center gap-1.5 text-sm min-w-0">
                {shellLayout !== 'top-menubar' ? <span className="text-muted-foreground truncate">{brandLabel}</span> : null}
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground rtl:rotate-180 shrink-0" />
                <span className="hidden lg:inline text-muted-foreground truncate">{t.navGroups[activeGroupKey]}</span>
                <ChevronRight className="hidden lg:inline h-3.5 w-3.5 text-muted-foreground rtl:rotate-180 shrink-0" />
                <span className="font-semibold text-foreground truncate">{getSectionLabel(activeSection)}</span>
              </div>
              <div className="min-w-0 flex-1 max-w-[162px] sm:flex-none sm:w-[190px]">
                <NativeSelect aria-label={t.branch} value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="h-[40px] sm:h-8 px-2 sm:px-3 text-[11px] sm:text-xs">
                  <option value="all">{t.allBranches}</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{language === 'ar' ? b.nameAr : b.nameEn}</option>)}
                </NativeSelect>
              </div>
            </div>
            <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
              <button type="button" onClick={(e) => openCommandPalette(e.currentTarget)} className="hidden xl:flex items-center gap-2 h-8 w-56 rounded-md border border-border bg-muted/45 px-2.5 text-xs text-muted-foreground hover:bg-muted/75 hover:text-foreground transition-colors cursor-pointer">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t.searchPlaceholder}</span>
              </button>
              <Button variant="ghost" size="icon" className="xl:hidden h-[40px] w-[40px] sm:h-8 sm:w-8" onClick={(e) => openCommandPalette(e.currentTarget)} aria-label={language === 'ar' ? 'بحث' : 'Search'}><Search className="h-4 w-4" /></Button>
              <Button variant="outline" size="sm" className="h-[40px] min-w-[40px] sm:h-8 px-1.5 sm:px-2.5 text-xs" onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')} data-testid="lang-switch">
                <Globe className="h-3.5 w-3.5" />
                <span>{t.languageSwitch}</span>
              </Button>
              <Button variant="ghost" size="icon" className="h-[40px] w-[40px] sm:h-8 sm:w-8" onClick={() => updateTheme({ mode: theme.mode === 'dark' ? 'light' : 'dark' })} aria-label={theme.mode === 'dark' ? t.lightMode : t.darkMode} data-testid="theme-toggle">
                {theme.mode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              <PopoverPrimitive.Root>
                <PopoverPrimitive.Trigger asChild>
                  <button type="button" className="relative inline-flex h-[40px] w-[40px] sm:h-8 sm:w-8 items-center justify-center rounded-md text-foreground hover:bg-muted transition-colors cursor-pointer" aria-label={t.notifications} data-testid="alerts-trigger">
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 ? <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-[2px] bg-destructive" /> : null}
                  </button>
                </PopoverPrimitive.Trigger>
                <PopoverPrimitive.Portal>
                  <PopoverPrimitive.Content onOpenAutoFocus={(e) => e.preventDefault()} align="end" sideOffset={6} className="z-50 w-80 sm:w-96 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg">
                    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
                      <span className="text-xs font-semibold truncate">
                        {language === 'ar' ? `مركز التنبيهات (${unreadCount})` : `Alert Center (${unreadCount})`}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {isAuthenticated ? (
                          <button
                            type="button"
                            onClick={() => void loadNotifications()}
                            disabled={notificationsLoading}
                            aria-label={language === 'ar' ? 'تحديث الإشعارات' : 'Refresh notifications'}
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={cn('h-3.5 w-3.5', notificationsLoading && 'animate-spin')} />
                          </button>
                        ) : null}
                        {unreadCount > 0 ? (
                          <button type="button" onClick={() => void handleMarkAllRead()} className="text-xs text-primary hover:underline cursor-pointer whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">{t.markAllRead}</button>
                        ) : null}
                      </div>
                    </div>
                    <div className="divide-y divide-border max-h-80 overflow-y-auto">
                      {usingLiveNotifications ? (
                        liveNotifications.length === 0 ? (
                          <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                            {language === 'ar' ? 'لا توجد إشعارات جديدة في حسابك' : 'No live notifications in your inbox.'}
                          </div>
                        ) : liveNotifications.map((item) => {
                          const isRead = Boolean(item.readAt) || item.status === 'read';
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => void handleMarkLiveRead(item.id)}
                              className={cn('w-full text-start px-4 py-3 text-xs hover:bg-muted/60 transition-colors flex items-start gap-2.5 cursor-pointer', !isRead && 'bg-accent/35')}
                            >
                              <Bell className={cn('h-3.5 w-3.5 shrink-0 mt-0.5', isRead ? 'text-muted-foreground' : 'text-primary')} />
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-foreground truncate">{language === 'ar' ? item.titleAr : item.titleEn}</div>
                                <div className="mt-0.5 text-[11px] text-muted-foreground text-start line-clamp-2">{item.body}</div>
                                <div dir="ltr" className="mt-1 text-[10px] font-mono text-muted-foreground text-start tabular-nums">
                                  {new Date(item.createdAt).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      ) : alerts.length === 0 ? (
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
                    <div className="border-t border-border px-4 py-2 flex items-center justify-between gap-2 bg-muted/25">
                      <StatusText
                        tone={usingLiveNotifications ? 'success' : 'neutral'}
                        label={
                          usingLiveNotifications
                            ? (language === 'ar' ? 'صندوق إشعارات مباشر' : 'Live notifications inbox')
                            : (language === 'ar' ? 'تنبيهات محلية (وضع عدم الاتصال)' : 'Local alerts (offline fallback)')
                        }
                      />
                    </div>
                  </PopoverPrimitive.Content>
                </PopoverPrimitive.Portal>
              </PopoverPrimitive.Root>
              <PopoverPrimitive.Root>
                <PopoverPrimitive.Trigger asChild>
                  <button type="button" aria-label={language === 'ar' ? 'قائمة الحساب والدور' : 'Account & role menu'} className="inline-flex h-[40px] w-[40px] sm:h-8 sm:w-auto items-center justify-center gap-2 rounded-md border border-border bg-card sm:ps-1.5 sm:pe-2.5 hover:bg-muted transition-colors cursor-pointer" data-testid="profile-menu-trigger">
                    <img src="/images/avatar-director.jpg" alt="Executive Director" className="h-6 w-6 rounded-full object-cover" />
                    <span className="hidden sm:inline text-xs font-medium text-foreground max-w-[120px] truncate">
                      {activeRoleMeta ? (language === 'ar' ? activeRoleMeta.labelAr : activeRoleMeta.labelEn) : (language === 'ar' ? 'د. طارق المنصور' : 'Dr. Tariq')}
                    </span>
                  </button>
                </PopoverPrimitive.Trigger>
                <PopoverPrimitive.Portal>
                  <PopoverPrimitive.Content align="end" sideOffset={6} className="z-50 w-72 rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-lg space-y-3">
                    <div className="border-b border-border pb-2.5">
                      <div className="text-sm font-semibold truncate">{user?.displayName ?? (language === 'ar' ? 'د. طارق المنصور' : 'Dr. Tariq Al-Mansoor')}</div>
                      <div className="text-xs text-muted-foreground truncate">{activeRoleMeta ? (language === 'ar' ? activeRoleMeta.labelAr : activeRoleMeta.labelEn) : 'Super Admin'}</div>
                    </div>
                    {!isAuthenticated ? (<div>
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
                    </div>) : null}
                    <div className="space-y-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-start"
                        onClick={() => setSecurityDialogOpen(true)}
                        data-testid="open-account-security"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        <span>{language === 'ar' ? 'الحساب والأمان' : 'Account & Security'}</span>
                      </Button>
                      {!isAuthenticated ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => routerNavigate('/login')}
                          data-testid="open-login-route"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          <span>{language === 'ar' ? 'صفحة تسجيل الدخول' : 'Sign in page'}</span>
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" className="w-full" onClick={() => void logout()}>
                          {language === 'ar' ? 'تسجيل الخروج' : 'Sign out'}
                        </Button>
                      )}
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
          </div>

          {shellLayout === 'top-menubar' ? (
            <div className="hidden lg:block border-t border-border bg-muted/25 px-5 py-1.5">
              <div className="flex items-center justify-between gap-4 overflow-x-auto">
                <div className="flex items-center gap-1 shrink-0">
                  {visibleGroups.map((g) => (
                    <button
                      key={g.groupKey}
                      type="button"
                      onClick={() => navigate(g.items[0].id)}
                      aria-pressed={activeGroupKey === g.groupKey}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors',
                        activeGroupKey === g.groupKey
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      {t.navGroups[g.groupKey]}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {activeGroupItems.map(({ id, icon: Icon, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => navigate(id)}
                      aria-current={activeSection === id ? 'page' : undefined}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs whitespace-nowrap cursor-pointer transition-colors',
                        activeSection === id
                          ? 'bg-accent text-accent-foreground font-medium'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </header>
        <main className={mainFrameClass}>{children}</main>
      </div>
      {commandOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 pt-[12vh] px-4 no-print" onClick={() => setCommandOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={t.searchPlaceholder} className="w-full max-w-lg rounded-lg border border-border bg-card shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <Command className="w-full">
              <div className="flex items-center border-b border-border px-3">
                <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                <Command.Input autoFocus placeholder={t.searchPlaceholder} className="h-11 w-full bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none" />
                <button type="button" onClick={() => setCommandOpen(false)} aria-label={language === 'ar' ? 'إغلاق البحث' : 'Close search'} className="rounded p-2 text-muted-foreground hover:bg-muted cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="py-6 text-center text-sm text-muted-foreground">{t.commandEmpty}</Command.Empty>
                <Command.Group heading={t.commandTitle} className="text-[11px] font-medium text-muted-foreground px-2 py-1">
                  {visibleGroups.flatMap((g) => g.items).map(({ id, icon: Icon, label }) => (
                    <Command.Item key={id} value={`${label} ${id}`} onSelect={() => navigate(id)} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
                {canAccess('students') ? (
                  <Command.Group heading={t.nav.students} className="text-[11px] font-medium text-muted-foreground px-2 py-1 mt-1">
                    {students.slice(0, 6).map((s) => (
                      <Command.Item
                        key={s.id}
                        value={`${s.nameAr} ${s.nameEn} ${s.studentNo}`}
                        onSelect={() => {
                          openStudent360(s.id);
                          setMobileMenuOpen(false);
                          lastCommandTriggerRef.current = null;
                          setCommandOpen(false);
                        }}
                        className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-foreground cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                      >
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
      <nav
        aria-label={language === 'ar' ? 'التنقل السريع للجوال' : 'Mobile quick navigation'}
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-5 h-16">
          {(
            [
              { id: 'dashboard', icon: LayoutDashboard, label: getSectionLabel('dashboard') },
              { id: 'students', icon: GraduationCap, label: getSectionLabel('students') },
              { id: 'admissions', icon: UserPlus, label: getSectionLabel('admissions') },
              { id: 'finance', icon: Wallet, label: getSectionLabel('finance') },
            ] as const
          )
            .filter((item) => canAccess(item.id))
            .map(({ id, icon: Icon, label }) => {
              const active = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 min-h-[48px] text-[10px] font-medium transition-colors cursor-pointer',
                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span className="truncate max-w-full px-1">{label}</span>
                </button>
              );
            })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label={language === 'ar' ? 'القائمة' : 'Menu'}
            className="flex flex-col items-center justify-center gap-1 min-h-[48px] text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <Menu className="h-4.5 w-4.5 shrink-0" />
            <span className="truncate max-w-full px-1">{language === 'ar' ? 'القائمة' : 'Menu'}</span>
          </button>
        </div>
      </nav>
      {securityDialogOpen ? (
        <AccountSecurityDialog
          open={securityDialogOpen}
          onOpenChange={setSecurityDialogOpen}
        />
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
