'use client';

import * as React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Lock } from 'lucide-react';
import { Button, Card, CardContent, DirectionProvider } from '@/components/ui/primitives';
import type { NavSectionId, SystemRole } from '@/lib/erp/types';
import { CoreProvider } from '@/modules/core/hooks/use-core-store';
import { IdentityRbacPage } from '@/modules/core/components/identity-rbac-page';
import { PlatformRegistryPage } from '@/modules/core/components/platform-registry-page';
import { ConfigLocalizationPage } from '@/modules/core/components/config-localization-page';
import { WorkflowsApprovalsPage } from '@/modules/core/components/workflows-approvals-page';
import { StudioBatchIoPage } from '@/modules/core/components/studio-batch-io-page';
import { ObservabilityPage } from '@/modules/core/components/observability-page';
import { SisProvider } from '@/modules/sis/hooks/use-sis-store';
import { SmartSchoolProvider } from '@/modules/smart-school/use-smart-school-store';
import { GuardiansPage } from '@/modules/sis/components/guardians-page';
import { BehaviorPage } from '@/modules/sis/components/behavior-page';
import { HealthPage } from '@/modules/sis/components/health-page';
import { DocumentsPage } from '@/modules/sis/components/documents-page';
import { AppShell } from './app-shell';
import { ErpProvider, useErp } from './store';
import { OperationConfirmProvider } from './operation-confirm-context';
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

function resolvePathForState(section: NavSectionId, studentId: string | null): string {
  switch (section) {
    case 'dashboard':
      return '/';
    case 'students':
      return studentId ? `/sis/students/${encodeURIComponent(studentId)}` : '/sis/students';
    case 'sis_guardians':
      return '/sis/guardians';
    case 'sis_behavior':
      return '/sis/behavior';
    case 'sis_health':
      return '/sis/health';
    case 'sis_documents':
      return '/sis/documents';
    case 'core_identity':
      return '/core/identity';
    case 'core_platform':
      return '/core/platform';
    case 'core_config':
      return '/core/config';
    case 'core_workflows':
      return '/core/workflows';
    case 'core_studio':
      return '/core/studio';
    case 'core_observability':
      return '/core/observability';
    default:
      return `/${section}`;
  }
}

function parseRouteState(pathname: string): { section: NavSectionId; studentId: string | null } | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { section: 'dashboard', studentId: null };
  if (clean === '/sis/students') return { section: 'students', studentId: null };
  if (clean.startsWith('/sis/students/')) {
    try {
      const id = decodeURIComponent(clean.slice('/sis/students/'.length));
      return { section: 'students', studentId: id || null };
    } catch {
      // Treat malformed URL encoding as an unknown route; the router will return to the dashboard.
      return null;
    }
  }
  if (clean === '/sis/guardians') return { section: 'sis_guardians', studentId: null };
  if (clean === '/sis/behavior') return { section: 'sis_behavior', studentId: null };
  if (clean === '/sis/health') return { section: 'sis_health', studentId: null };
  if (clean === '/sis/documents') return { section: 'sis_documents', studentId: null };
  if (clean === '/core/identity') return { section: 'core_identity', studentId: null };
  if (clean === '/core/platform') return { section: 'core_platform', studentId: null };
  if (clean === '/core/config') return { section: 'core_config', studentId: null };
  if (clean === '/core/workflows') return { section: 'core_workflows', studentId: null };
  if (clean === '/core/studio') return { section: 'core_studio', studentId: null };
  if (clean === '/core/observability') return { section: 'core_observability', studentId: null };

  const known: NavSectionId[] = [
    'dashboard', 'organization', 'admissions', 'students', 'academics',
    'attendance', 'exams', 'finance', 'hr', 'operations', 'communication',
    'portals', 'reports', 'settings',
  ];
  const seg = clean.slice(1) as NavSectionId;
  if (known.includes(seg)) return { section: seg, studentId: null };
  return null;
}

function WorkspaceRouter() {
  const {
    activeSection, setActiveSection, selectedStudent360Id, setSelectedStudent360Id,
    canAccess, language, activeRole, roleMatrix,
  } = useErp();
  const location = useLocation();
  const navigate = useNavigate();
  const lastLocationRef = React.useRef<string>(location.pathname);

  React.useEffect(() => {
    const parsed = parseRouteState(location.pathname);
    if (!parsed) return;
    if (lastLocationRef.current !== location.pathname) {
      lastLocationRef.current = location.pathname;
      if (parsed.section !== activeSection) setActiveSection(parsed.section);
      if (parsed.studentId !== selectedStudent360Id) setSelectedStudent360Id(parsed.studentId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  React.useEffect(() => {
    const targetPath = resolvePathForState(activeSection, activeSection === 'students' ? selectedStudent360Id : null);
    if (location.pathname !== targetPath) {
      lastLocationRef.current = targetPath;
      navigate(targetPath, { replace: false });
    }
  }, [activeSection, location.pathname, navigate, selectedStudent360Id]);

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
      case 'sis_guardians': return <GuardiansPage />;
      case 'sis_behavior': return <BehaviorPage />;
      case 'sis_health': return <HealthPage />;
      case 'sis_documents': return <DocumentsPage />;
      case 'academics': return <AcademicsView />;
      case 'attendance': return <AttendanceView />;
      case 'exams': return <ExamsView />;
      case 'finance': return <FinanceView />;
      case 'hr': return <HrView />;
      case 'operations': return <OperationsView />;
      case 'communication': return <CommunicationView />;
      case 'core_identity': return <IdentityRbacPage />;
      case 'core_platform': return <PlatformRegistryPage />;
      case 'core_config': return <ConfigLocalizationPage />;
      case 'core_workflows': return <WorkflowsApprovalsPage />;
      case 'core_studio': return <StudioBatchIoPage />;
      case 'core_observability': return <ObservabilityPage />;
      case 'portals': return <PortalsView />;
      case 'reports': return <ReportsView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  return (
    <AppShell>
      <AnimatePresence initial={false}>
        <motion.div key={`${activeSection}-${selectedStudent360Id || 'list'}-${isAllowed}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.14, ease: 'easeOut' }}>
          {renderSection()}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

function DirectionalShell({ children }: { children: React.ReactNode }) {
  const { language } = useErp();
  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';

  React.useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir = dir;
    }
  }, [dir, language]);

  return (
    <DirectionProvider dir={dir}>
      <div dir={dir} data-direction={dir} className="min-h-screen">
        {children}
      </div>
    </DirectionProvider>
  );
}

export function ErpWorkspace({ initialRole }: { initialRole?: SystemRole } = {}) {
  return (
    <ErpProvider initialRole={initialRole}>
      <DirectionalShell>
        <OperationConfirmProvider>
          <CoreProvider>
            <SisProvider>
              <SmartSchoolProvider>
                <WorkspaceRouter />
              </SmartSchoolProvider>
            </SisProvider>
          </CoreProvider>
        </OperationConfirmProvider>
      </DirectionalShell>
    </ErpProvider>
  );
}
