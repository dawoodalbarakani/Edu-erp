'use client';

import * as React from 'react';
import { Activity, Blocks, GitBranch, KeyRound, Printer, Settings, Sliders } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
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
  { id: 'core_identity', ar: 'المستخدمون', en: 'Identity', icon: KeyRound },
  { id: 'core_platform', ar: 'الوحدات', en: 'Modules', icon: Blocks },
  { id: 'core_config', ar: 'التكوين', en: 'Config', icon: Sliders },
  { id: 'core_workflows', ar: 'الاعتمادات', en: 'Workflows', icon: GitBranch },
  { id: 'core_studio', ar: 'الطباعة', en: 'Print', icon: Printer },
  { id: 'core_observability', ar: 'التدقيق', en: 'Audit', icon: Activity },
  { id: 'settings', ar: 'الإعدادات', en: 'Settings', icon: Settings },
];

export function CoreSubnav() {
  const { language, activeSection, setActiveSection } = useErp();
  const { approvalRequests } = useCore();
  const indicatorId = `core-subnav-${React.useId()}`;
  const pendingCount = React.useMemo(
    () => approvalRequests.filter((r) => r.status === 'pending').length,
    [approvalRequests]
  );

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label={language === 'ar' ? 'التنقل داخل نواة النظام' : 'Core platform navigation'}
        className="flex flex-nowrap items-center gap-4 sm:gap-6 overflow-x-auto border-b border-border mb-5 no-print"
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
                'group relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer',
                active
                  ? 'text-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0 transition-colors', active ? 'text-primary' : 'text-muted-foreground/80 group-hover:text-foreground')} />
              <span>{language === 'ar' ? ar : en}</span>
              {id === 'core_workflows' && pendingCount > 0 ? (
                <span className="tabular-nums text-[11px] text-primary font-semibold">({pendingCount})</span>
              ) : null}
              {active ? (
                <motion.div
                  aria-hidden="true"
                  layoutId={indicatorId}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-primary"
                />
              ) : null}
            </button>
          );
        })}
      </nav>
    </MotionConfig>
  );
}
