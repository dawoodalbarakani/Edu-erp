'use client';

import * as React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { DirectionProvider } from '@/components/ui/primitives';
import { AccessDeniedState } from '@/modules/auth/permission-gate';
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
import { TransfersLifecyclePage } from '@/modules/sis/components/transfers-lifecycle-page';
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
import { UnifiedObjectPageView } from './views/unified-object-page-view';
import { AnalyticalGradingView } from './views/analytical-grading-view';
import { EnterpriseExpansionView } from '@/modules/expansion/enterprise-expansion-view';
import { ExpansionProvider, resolveExpansionSectionFromTab } from '@/modules/expansion/use-expansion-store';
import { LiveTransportPage } from '@/modules/expansion/pages/live-transport-page';
import { TeacherCoverPage } from '@/modules/expansion/pages/teacher-cover-page';
import { ReadReceiptsPage } from '@/modules/expansion/pages/read-receipts-page';
import { CurriculumRiskPage } from '@/modules/expansion/pages/curriculum-risk-page';
import { IntegrationsConnectorsPage } from '@/modules/expansion/pages/integrations-connectors-page';
import { buildObjectDeepLinkSearch, parseObjectDeepLinkSearch, type ErpInspectableRef } from './views/object-page-adapters';

function resolvePathForState(
  section: NavSectionId,
  studentId: string | null,
  objectRef: ErpInspectableRef | null
): string {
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
    case 'sis_transfers':
      return '/sis/transfers';
    case 'exp_transport':
      return '/expansion/transport';
    case 'exp_cover':
      return '/expansion/cover';
    case 'exp_receipts':
      return '/expansion/receipts';
    case 'exp_curriculum':
      return '/expansion/curriculum';
    case 'exp_connectors':
      return '/expansion/connectors';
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
    case 'object_page':
      return `/object-page${buildObjectDeepLinkSearch(objectRef)}`;
    case 'analytics_grades':
      return '/analytics/grades';
    default:
      return `/${section}`;
  }
}

function parseRouteState(
  pathname: string,
  search = ''
): { section: NavSectionId; studentId: string | null; objectRef: ErpInspectableRef | null } | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { section: 'dashboard', studentId: null, objectRef: null };
  if (clean === '/sis/students') return { section: 'students', studentId: null, objectRef: null };
  if (clean.startsWith('/sis/students/')) {
    try {
      const id = decodeURIComponent(clean.slice('/sis/students/'.length));
      return { section: 'students', studentId: id || null, objectRef: null };
    } catch {
      // Treat malformed URL encoding as an unknown route; the router will return to the dashboard.
      return null;
    }
  }
  if (clean === '/sis/guardians') return { section: 'sis_guardians', studentId: null, objectRef: null };
  if (clean === '/sis/behavior') return { section: 'sis_behavior', studentId: null, objectRef: null };
  if (clean === '/sis/health') return { section: 'sis_health', studentId: null, objectRef: null };
  if (clean === '/sis/documents') return { section: 'sis_documents', studentId: null, objectRef: null };
  if (clean === '/sis/transfers') return { section: 'sis_transfers', studentId: null, objectRef: null };
  if (clean === '/expansion/transport') return { section: 'exp_transport', studentId: null, objectRef: null };
  if (clean === '/expansion/cover') return { section: 'exp_cover', studentId: null, objectRef: null };
  if (clean === '/expansion/receipts') return { section: 'exp_receipts', studentId: null, objectRef: null };
  if (clean === '/expansion/curriculum') return { section: 'exp_curriculum', studentId: null, objectRef: null };
  if (clean === '/expansion/connectors') return { section: 'exp_connectors', studentId: null, objectRef: null };
  if (clean === '/expansion') {
    const tab = new URLSearchParams(search).get('tab');
    return { section: resolveExpansionSectionFromTab(tab), studentId: null, objectRef: null };
  }
  if (clean === '/core/identity') return { section: 'core_identity', studentId: null, objectRef: null };
  if (clean === '/core/platform') return { section: 'core_platform', studentId: null, objectRef: null };
  if (clean === '/core/config') return { section: 'core_config', studentId: null, objectRef: null };
  if (clean === '/core/workflows') return { section: 'core_workflows', studentId: null, objectRef: null };
  if (clean === '/core/studio') return { section: 'core_studio', studentId: null, objectRef: null };
  if (clean === '/core/observability') return { section: 'core_observability', studentId: null, objectRef: null };
  if (clean === '/object-page') {
    return { section: 'object_page', studentId: null, objectRef: parseObjectDeepLinkSearch(search) };
  }
  if (clean === '/analytics/grades') {
    return { section: 'analytics_grades', studentId: null, objectRef: null };
  }

  const known: NavSectionId[] = [
    'dashboard', 'organization', 'admissions', 'students', 'academics',
    'attendance', 'exams', 'finance', 'hr', 'operations', 'communication', 'expansion',
    'exp_transport', 'exp_cover', 'exp_receipts', 'exp_curriculum', 'exp_connectors',
    'portals', 'reports', 'object_page', 'analytics_grades', 'settings',
  ];
  const seg = clean.slice(1) as NavSectionId;
  if (known.includes(seg)) return { section: seg, studentId: null, objectRef: null };
  return null;
}

function WorkspaceRouter() {
  const {
    activeSection, setActiveSection, selectedStudent360Id, setSelectedStudent360Id,
    inspectedObjectRef, setInspectedObjectRef,
    canAccess, language, activeRole, roleMatrix,
  } = useErp();
  const location = useLocation();
  const navigate = useNavigate();
  const fullLocation = `${location.pathname}${location.search}`;
  const lastLocationRef = React.useRef<string>(fullLocation);

  React.useEffect(() => {
    const parsed = parseRouteState(location.pathname, location.search);
    if (!parsed) return;
    if (lastLocationRef.current !== fullLocation) {
      lastLocationRef.current = fullLocation;
      if (parsed.section !== activeSection) setActiveSection(parsed.section);
      if (parsed.studentId !== selectedStudent360Id) setSelectedStudent360Id(parsed.studentId);
      if (JSON.stringify(parsed.objectRef) !== JSON.stringify(inspectedObjectRef)) {
        setInspectedObjectRef(parsed.objectRef);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  React.useEffect(() => {
    const targetPath = resolvePathForState(
      activeSection,
      activeSection === 'students' ? selectedStudent360Id : null,
      activeSection === 'object_page' ? inspectedObjectRef : null
    );
    if (fullLocation !== targetPath) {
      const replaceLegacy = location.pathname.replace(/\/+$/, '') === '/expansion';
      lastLocationRef.current = targetPath;
      navigate(targetPath, { replace: replaceLegacy });
    }
  }, [activeSection, fullLocation, inspectedObjectRef, location.pathname, navigate, selectedStudent360Id]);

  const isAllowed = canAccess(activeSection);
  const roleMeta = roleMatrix.find((r) => r.role === activeRole);

  const renderSection = () => {
    if (!isAllowed) {
      return (
        <AccessDeniedState
          language={language}
          roleLabel={language === 'ar' ? (roleMeta?.labelAr || activeRole) : (roleMeta?.labelEn || activeRole)}
          onReturn={() => setActiveSection('dashboard')}
        />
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
      case 'sis_transfers': return <TransfersLifecyclePage />;
      case 'academics': return <AcademicsView />;
      case 'attendance': return <AttendanceView />;
      case 'exams': return <ExamsView />;
      case 'finance': return <FinanceView />;
      case 'hr': return <HrView />;
      case 'operations': return <OperationsView />;
      case 'communication': return <CommunicationView />;
      case 'expansion': return <EnterpriseExpansionView />;
      case 'exp_transport': return <LiveTransportPage />;
      case 'exp_cover': return <TeacherCoverPage />;
      case 'exp_receipts': return <ReadReceiptsPage />;
      case 'exp_curriculum': return <CurriculumRiskPage />;
      case 'exp_connectors': return <IntegrationsConnectorsPage />;
      case 'core_identity': return <IdentityRbacPage />;
      case 'core_platform': return <PlatformRegistryPage />;
      case 'core_config': return <ConfigLocalizationPage />;
      case 'core_workflows': return <WorkflowsApprovalsPage />;
      case 'core_studio': return <StudioBatchIoPage />;
      case 'core_observability': return <ObservabilityPage />;
      case 'portals': return <PortalsView />;
      case 'reports': return <ReportsView />;
      case 'object_page': return <UnifiedObjectPageView />;
      case 'analytics_grades': return <AnalyticalGradingView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  return (
    <AppShell>
      <MotionConfig reducedMotion="user">
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={`${activeSection}-${selectedStudent360Id || 'list'}-${isAllowed}`}
            data-slot="workspace-motion-view"
            initial={{ opacity: 0, x: language === 'ar' ? -10 : 10, y: 4 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: language === 'ar' ? 8 : -8 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderSection()}
          </motion.div>
        </AnimatePresence>
      </MotionConfig>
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
                <ExpansionProvider>
                  <WorkspaceRouter />
                </ExpansionProvider>
              </SmartSchoolProvider>
            </SisProvider>
          </CoreProvider>
        </OperationConfirmProvider>
      </DirectionalShell>
    </ErpProvider>
  );
}
