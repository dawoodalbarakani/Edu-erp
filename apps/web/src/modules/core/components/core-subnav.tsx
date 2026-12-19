'use client';

import * as React from 'react';
import { Activity, Blocks, GitBranch, KeyRound, Printer, Settings, Sliders } from 'lucide-react';
import type { NavSectionId } from '@manara/domain';
import { cn } from '@/lib/utils';
import { useErp } from '@/components/erp/store';
import { useCore } from '../hooks/use-core-store';

const CORE_TABS: Array<{
  id: NavSectionId;
  ar: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'core_identity', ar: 'المستخدمون والصلاحيات', en: 'Identity & RBAC', icon: KeyRound },
  { id: 'core_platform', ar: 'الوحدات والتسلسلات', en: 'Modules & Sequences', icon: Blocks },
  { id: 'core_config', ar: 'الإعدادات واللغات', en: 'Config & Languages', icon: Sliders },
  { id: 'core_workflows', ar: 'سير العمل والاعتمادات', en: 'Workflows & Approvals', icon: GitBranch },
  { id: 'core_studio', ar: 'الطباعة والاستيراد', en: 'Print & Batch IO', icon: Printer },
  { id: 'core_observability', ar: 'التدقيق والسجلات', en: 'Audit & Logs', icon: Activity },
  { id: 'settings', ar: 'التصميم والتخطيط', en: 'Layout & Theme', icon: Settings },
];

export function CoreSubnav() {
  const { language, activeSection, setActiveSection } = useErp();
  const { approvalRequests } = useCore();
  const pendingCount = React.useMemo(
    () => approvalRequests.filter((r) => r.status === 'pending').length,
    [approvalRequests]
  );

  return (
    <nav
      aria-label={language === 'ar' ? 'التنقل داخل نواة النظام' : 'Core platform navigation'}
      className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-border pb-px mb-5 no-print"
    >
      {CORE_TABS.map(({ id, ar, en, icon: Icon }) => {
        const active = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => setActiveSection(id)}
            className={cn(
              'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              active
                ? 'border-primary text-foreground font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{language === 'ar' ? ar : en}</span>
            {id === 'core_workflows' && pendingCount > 0 ? (
              <span className="tabular-nums text-[11px] text-primary font-semibold">({pendingCount})</span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
