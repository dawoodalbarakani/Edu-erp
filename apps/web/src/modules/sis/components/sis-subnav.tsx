'use client';

import * as React from 'react';
import { ArrowRightLeft, FileCheck2, GraduationCap, HeartPulse, ShieldAlert, Users } from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import type { NavSectionId } from '@manara/domain';
import { cn } from '@/lib/utils';
import { useErp } from '@/components/erp/store';

const SIS_TABS: Array<{
  id: NavSectionId;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'students', labelEn: 'Students', labelAr: 'الطلاب', icon: GraduationCap },
  { id: 'sis_guardians', labelEn: 'Guardians', labelAr: 'الأولياء', icon: Users },
  { id: 'sis_behavior', labelEn: 'Behavior', labelAr: 'السلوك', icon: ShieldAlert },
  { id: 'sis_health', labelEn: 'Health', labelAr: 'الصحة', icon: HeartPulse },
  { id: 'sis_documents', labelEn: 'Documents', labelAr: 'الوثائق', icon: FileCheck2 },
  { id: 'sis_transfers', labelEn: 'Transfers', labelAr: 'التنقلات', icon: ArrowRightLeft },
];

export function SisSubnav({ onNavigate }: { onNavigate?: (id: NavSectionId) => void }) {
  const { language, activeSection, setActiveSection, setSelectedStudent360Id } = useErp();
  const indicatorId = `sis-subnav-${React.useId()}`;

  return (
    <MotionConfig reducedMotion="user">
      <nav
        aria-label={language === 'ar' ? 'التنقل داخل شؤون الطلاب' : 'SIS navigation'}
        className="flex flex-nowrap items-center gap-4 sm:gap-6 overflow-x-auto border-b border-border mb-5 no-print"
      >
        {SIS_TABS.map(({ id, labelEn, labelAr, icon: Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setSelectedStudent360Id(null);
                setActiveSection(id);
                onNavigate?.(id);
              }}
              className={cn(
                'group relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer',
                active
                  ? 'text-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0 transition-colors', active ? 'text-primary' : 'text-muted-foreground/80 group-hover:text-foreground')} />
              <span>{language === 'ar' ? labelAr : labelEn}</span>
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
