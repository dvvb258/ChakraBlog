import type { ReactNode } from 'react';
import { useAuthStore } from '@/stores/auth-store';

export function usePermission() {
  const profile = useAuthStore((s) => s.profile);

  const hasPermission = (permission?: string | string[]): boolean => {
    if (!permission) return true;
    if (!profile) return false;
    if (profile.isSuperAdmin || profile.permissions.includes('*')) return true;
    const required = Array.isArray(permission) ? permission : [permission];
    return required.some((code) => profile.permissions.includes(code));
  };

  return {
    hasPermission,
    isSuperAdmin: profile?.isSuperAdmin ?? false,
    permissions: profile?.permissions ?? [],
  };
}

interface CanProps {
  permission: string | string[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, fallback = null, children }: CanProps) {
  const { hasPermission } = usePermission();
  return hasPermission(permission) ? <>{children}</> : <>{fallback}</>;
}
