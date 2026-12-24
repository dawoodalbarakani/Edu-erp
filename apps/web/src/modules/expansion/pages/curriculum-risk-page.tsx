'use client';

import * as React from 'react';
import { PageHeader } from '@/components/ui/primitives';
import { useErp } from '@/components/erp/store';
import { CurriculumRiskTab } from '../curriculum-risk-tab';
import { useExpansion } from '../use-expansion-store';

export function CurriculumRiskPage() {
  const { language } = useErp();
  const isAr = language === 'ar';
  const {
    state,
    handleSelectFramework,
    handleSaveWeights,
    handleLogIntervention,
    handleToggleInterventionStatus,
  } = useExpansion();

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? 'المناهج والإنذار المبكر' : 'Curriculum & Risk'}
        subtitle={
          isAr
            ? 'أطر التقييم الدولية متعددة المناهج، ضبط أوزان الإنذار المبكر، ومتابعة خطط التدخل.'
            : 'Multi-curriculum grading frameworks, configurable early warning weights, and student intervention tracking.'
        }
      />

      <CurriculumRiskTab
        language={language}
        activeFramework={state.activeFramework}
        riskWeights={state.riskWeights}
        riskStudents={state.riskStudents}
        onSelectFramework={handleSelectFramework}
        onSaveWeights={handleSaveWeights}
        onLogIntervention={handleLogIntervention}
        onToggleInterventionStatus={handleToggleInterventionStatus}
      />
    </div>
  );
}
