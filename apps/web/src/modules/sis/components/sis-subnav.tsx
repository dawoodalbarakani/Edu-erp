'use client';

import * as React from 'react';
import { FileCheck2, GraduationCap, HeartPulse, ShieldAlert, Users } from 'lucide-react';
import type { NavSectionId } from '@manara/domain';
import { cn } from '@/lib/utils';
import { useErp } from '@/components/erp/store';

const SIS_TABS: Array<{
  id: NavSectionId;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'students', labelEn: 'Student Directory & 360', labelAr: 'دليل الطلاب وملف 360', icon: GraduationCap },
  { id: 'sis_guardians', labelEn: 'Guardians & Households', labelAr: 'أولياء الأمور والأسر', icon: Users },
  { id: 'sis_behavior', labelEn: 'Behavior & Counseling', labelAr: 'السلوك والإرشاد', icon: ShieldAlert },
  { id: 'sis_health', labelEn: 'Health & Clinic', labelAr: 'الصحة والعيادة', icon: HeartPulse },
  { id: 'sis_documents', labelEn: 'Docs, Transcripts & IDs', labelAr: 'الوثائق والشهادات والبطاقات', icon: FileCheck2 },
];

export function SisSubnav({ onNavigate }: { onNavigate?: (id: NavSectionId) => void }) {
  const { language, activeSection, setActiveSection, setSelectedStudent360Id } = useErp();

  return (
    <nav
      aria-label={language === 'ar' ? 'التنقل داخل شؤون الطلاب' : 'SIS navigation'}
      className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-border pb-px no-print"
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
              'inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              active
                ? 'border-primary text-foreground font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{language === 'ar' ? labelAr : labelEn}</span>
          </button>
        );
      })}
    </nav>
  );
}
