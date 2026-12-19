'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from './app-shell';
import { ErpProvider, useErp } from './store';
import { DashboardView } from './views/dashboard-view';
import { OrganizationView } from './views/organization-view';
import { AdmissionsView } from './views/admissions-view';
import { StudentsView } from './views/students-view';
import { AcademicsView } from './views/academics-view';
import { AttendanceView } from './views/attendance-view';
import { ExamsView } from './views/exams-view';
import { FinanceView } from './views/finance-view';
import { HrView } from './views/hr-view';
import { OperationsView } from './views/operations-view';
import { CommunicationView } from './views/communication-view';
import { PortalsView } from './views/portals-view';
import { ReportsView } from './views/reports-view';
import { SettingsView } from './views/settings-view';

function WorkspaceRouter() {
  const { activeSection } = useErp();
  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard': return <DashboardView />;
      case 'organization': return <OrganizationView />;
      case 'admissions': return <AdmissionsView />;
      case 'students': return <StudentsView />;
      case 'academics': return <AcademicsView />;
      case 'attendance': return <AttendanceView />;
      case 'exams': return <ExamsView />;
      case 'finance': return <FinanceView />;
      case 'hr': return <HrView />;
      case 'operations': return <OperationsView />;
      case 'communication': return <CommunicationView />;
      case 'portals': return <PortalsView />;
      case 'reports': return <ReportsView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };
  return (
    <AppShell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={activeSection} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
          {renderSection()}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

export function ErpWorkspace() {
  return <ErpProvider><WorkspaceRouter /></ErpProvider>;
}
