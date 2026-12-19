'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui/primitives';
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
  const { activeSection, setActiveSection, canAccess, language, activeRole, roleMatrix } = useErp();
  const isAllowed = canAccess(activeSection);
  const roleMeta = roleMatrix.find((r) => r.role === activeRole);

  const renderSection = () => {
    if (!isAllowed) {
      return (
        <Card className="max-w-lg mx-auto mt-12">
          <CardContent className="p-8 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-foreground">
              {language === 'ar' ? 'الوصول مقيّد حسب الدور الوظيفي' : 'Access Restricted by Role Policy'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {language === 'ar'
                ? `الدور الحالي (${roleMeta?.labelAr || activeRole}) لا يملك صلاحية الوصول إلى هذه الوحدة.`
                : `Your current role (${roleMeta?.labelEn || activeRole}) does not have permission to access this module.`}
            </p>
            <Button size="sm" onClick={() => setActiveSection('dashboard')}>
              {language === 'ar' ? 'العودة إلى لوحة القيادة' : 'Return to Dashboard'}
            </Button>
          </CardContent>
        </Card>
      );
    }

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
        <motion.div key={`${activeSection}-${isAllowed}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
          {renderSection()}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

export function ErpWorkspace() {
  return <ErpProvider><WorkspaceRouter /></ErpProvider>;
}
