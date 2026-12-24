'use client';

import * as React from 'react';
import { useErp } from '@/components/erp/store';
import { LiveTransportPage } from './pages/live-transport-page';
import { TeacherCoverPage } from './pages/teacher-cover-page';
import { ReadReceiptsPage } from './pages/read-receipts-page';
import { CurriculumRiskPage } from './pages/curriculum-risk-page';
import { IntegrationsConnectorsPage } from './pages/integrations-connectors-page';
import { resolveExpansionSectionFromTab } from './use-expansion-store';

/**
 * Legacy dispatcher kept for backward compatibility with `/expansion` and `/expansion?tab=<key>` links.
 */
export function EnterpriseExpansionView() {
  const { setActiveSection } = useErp();

  const targetSection = React.useMemo(() => {
    if (typeof window === 'undefined') return 'exp_transport' as const;
    const param = new URLSearchParams(window.location.search).get('tab');
    return resolveExpansionSectionFromTab(param);
  }, []);

  React.useEffect(() => {
    setActiveSection(targetSection);
  }, [setActiveSection, targetSection]);

  switch (targetSection) {
    case 'exp_cover':
      return <TeacherCoverPage />;
    case 'exp_receipts':
      return <ReadReceiptsPage />;
    case 'exp_curriculum':
      return <CurriculumRiskPage />;
    case 'exp_connectors':
      return <IntegrationsConnectorsPage />;
    case 'exp_transport':
    default:
      return <LiveTransportPage />;
  }
}
