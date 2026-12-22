import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DirectionProvider } from '@/components/ui/primitives';
import { AuthProvider, useAuth } from './modules/auth/auth-provider';
import { BootstrapPage, ForgotPasswordPage, LoginPage } from './modules/auth/auth-pages';
import { ErpWorkspace } from './components/erp/erp-workspace';
import type { SystemRole } from '@/lib/erp/types';

function AuthenticatedRoutes() {
  const { required, user, loading, needsBootstrap } = useAuth();
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  const dir = ar ? 'rtl' : 'ltr';

  if (!required) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<BootstrapPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/*" element={<ErpWorkspace />} />
      </Routes>
    );
  }
  if (loading) {
    return (
      <DirectionProvider dir={dir}>
        <main dir={dir} data-direction={dir} className="min-h-screen grid place-items-center bg-background p-6">
          <div className="text-center space-y-1">
            <p className="text-sm font-medium text-foreground">
              {ar ? 'نظام منارة المدرسي ERP — مدعوم بمنصة ممكن' : 'Manara School ERP powered by Momken Platform'}
            </p>
            <p className="text-sm text-muted-foreground">
              {ar ? 'جارٍ استعادة الجلسة الآمنة…' : 'Restoring secure session…'}
            </p>
          </div>
        </main>
      </DirectionProvider>
    );
  }
  return (
    <Routes>
      <Route path="/login" element={needsBootstrap ? <Navigate to="/setup" replace /> : user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/setup" element={needsBootstrap && !user ? <BootstrapPage /> : <Navigate to={user ? '/' : '/login'} replace />} />
      <Route path="/forgot-password" element={user ? <Navigate to="/" replace /> : <ForgotPasswordPage />} />
      <Route path="/*" element={needsBootstrap ? <Navigate to="/setup" replace /> : user ? <ErpWorkspace initialRole={user.role as SystemRole} /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AuthProvider><AuthenticatedRoutes /></AuthProvider>;
}
