import * as React from 'react';
import { Lock } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/ui/primitives';
import { useAuth } from './auth-provider';

export interface AccessDeniedStateProps {
  language: 'ar' | 'en';
  roleLabel?: string;
  title?: string;
  description?: string;
  onReturn?: () => void;
  returnLabel?: string;
}

export function AccessDeniedState({
  language,
  roleLabel,
  title,
  description,
  onReturn,
  returnLabel,
}: AccessDeniedStateProps) {
  const ar = language === 'ar';
  return (
    <Card className="max-w-lg mx-auto mt-8 sm:mt-12" data-testid="access-denied-state">
      <CardContent className="p-6 sm:p-8 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-foreground">
          {title || (ar ? 'الوصول مقيّد حسب الدور الوظيفي' : 'Access Restricted by Role Policy')}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {description ||
            (ar
              ? `الدور الحالي (${roleLabel || ''}) لا يملك صلاحية الوصول إلى هذه الوحدة.`
              : `Your current role (${roleLabel || ''}) does not have permission to access this module.`)}
        </p>
        {onReturn ? (
          <div className="pt-1">
            <Button size="sm" className="min-h-[44px] sm:min-h-[32px] px-4" onClick={onReturn}>
              {returnLabel || (ar ? 'العودة إلى لوحة القيادة' : 'Return to Dashboard')}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export interface PermissionGateProps {
  permissions: string | ReadonlyArray<string>;
  branchId?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function PermissionGate({
  permissions,
  branchId,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { hasPermission, canAccessBranch } = useAuth();
  const allowedPermission = hasPermission(permissions);
  const allowedBranch = branchId ? canAccessBranch(branchId) : true;
  if (!allowedPermission || !allowedBranch) return <>{fallback}</>;
  return <>{children}</>;
}
