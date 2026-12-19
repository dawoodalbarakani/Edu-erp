import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './modules/auth/auth-provider';
import { BootstrapPage, LoginPage } from './modules/auth/auth-pages';
import { ErpWorkspace } from './components/erp/erp-workspace';
import type { SystemRole } from './lib/erp/types';

function AuthenticatedRoutes() {
  const { required, user, loading, needsBootstrap, error } = useAuth();
  if (!required) return <Routes><Route path="/*" element={<ErpWorkspace />} /></Routes>;
  if (loading) {
    return <main className="min-h-screen grid place-items-center bg-background p-6"><p className="text-sm text-muted-foreground">Restoring secure session…</p></main>;
  }
  return (
    <Routes>
      <Route path="/login" element={needsBootstrap ? <Navigate to="/setup" replace /> : user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/setup" element={needsBootstrap && !user ? <BootstrapPage /> : <Navigate to={user ? '/' : '/login'} replace />} />
      <Route path="/*" element={needsBootstrap ? <Navigate to="/setup" replace /> : user ? <ErpWorkspace initialRole={user.role as SystemRole} /> : <Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AuthProvider><AuthenticatedRoutes /></AuthProvider>;
}
