import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi, authKeys } from '@/api/auth';
import { resolveModuleComponent } from '@/app/module-registry';
import { usePermission } from '@/components/auth/permission-guard';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/http';
import { formatApiError } from '@/lib/utils';
import { LoginPage } from '@/modules/auth/login-page';
import DashboardPage from '@/modules/dashboard/index';
import GenericReportViewerPage from '@/modules/reports/viewer';
import { useAuthStore } from '@/stores/auth-store';
import { MenuType, type MenuTreeNodeDto } from '@/types/api';

const ArticleEditorPage = React.lazy(() => import('@/modules/blog/articles/editor'));

function flattenPageMenus(nodes: MenuTreeNodeDto[]): MenuTreeNodeDto[] {
  const pages: MenuTreeNodeDto[] = [];
  const walk = (list: MenuTreeNodeDto[]) => {
    for (const n of list) {
      if (n.type === MenuType.Page && n.path && n.component) {
        pages.push(n);
      }
      if (n.children.length > 0) walk(n.children);
    }
  };
  walk(nodes);
  return pages;
}

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function RequirePermissionRoute({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { hasPermission } = usePermission();
  if (!hasPermission(permission)) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-lg font-semibold">Access denied</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          You do not have permission (<span className="font-mono">{permission}</span>) to view this page.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

function ProtectedShell() {
  const queryClient = useQueryClient();
  const { accessToken, profile, setProfile, clearSession } = useAuthStore();

  const meQuery = useQuery({
    queryKey: authKeys.me,
    queryFn: authApi.me,
    enabled: Boolean(accessToken),
    retry: 1,
  });

  React.useEffect(() => {
    if (meQuery.data) {
      setProfile(meQuery.data);
    }
  }, [meQuery.data, setProfile]);

  React.useEffect(() => {
    if (meQuery.isError && meQuery.error instanceof ApiError && meQuery.error.statusCode === 401) {
      clearSession();
      queryClient.clear();
    }
  }, [meQuery.isError, meQuery.error, clearSession, queryClient]);

  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }

  if (!profile && meQuery.isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!profile && meQuery.isError) {
    return (
      <div className="flex h-screen items-center justify-center bg-background px-4">
        <div className="max-w-sm space-y-3 text-center">
          <h2 className="text-base font-semibold">Unable to load session</h2>
          <p className="text-xs text-muted-foreground">
            {formatApiError(meQuery.error, 'Failed to fetch current user profile.')}
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button size="sm" onClick={() => meQuery.refetch()}>
              Retry
            </Button>
            <Button size="sm" variant="outline" onClick={clearSession}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <AppShell />;
}

export function AppRouter() {
  const profile = useAuthStore((s) => s.profile);
  const dynamicPages = React.useMemo(() => flattenPageMenus(profile?.menus ?? []), [profile?.menus]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* Dynamic routes mounted directly from backend /api/auth/me menus */}
          {dynamicPages.map((menu) => {
            const LazyComp = resolveModuleComponent(menu.component);
            if (!LazyComp || !menu.path) return null;
            const pageElement = (
              <React.Suspense fallback={<PageFallback />}>
                <LazyComp />
              </React.Suspense>
            );
            return (
              <Route
                key={menu.id}
                path={menu.path}
                element={
                  menu.permissionCode ? (
                    <RequirePermissionRoute permission={menu.permissionCode}>
                      {pageElement}
                    </RequirePermissionRoute>
                  ) : (
                    pageElement
                  )
                }
              />
            );
          })}

          <Route path="/reports/viewer" element={<GenericReportViewerPage />} />
          <Route
            path="/blog/articles/new"
            element={
              <RequirePermissionRoute permission="blog:article:manage">
                <React.Suspense fallback={<PageFallback />}>
                  <ArticleEditorPage />
                </React.Suspense>
              </RequirePermissionRoute>
            }
          />
          <Route
            path="/blog/articles/:id/edit"
            element={
              <RequirePermissionRoute permission="blog:article:manage">
                <React.Suspense fallback={<PageFallback />}>
                  <ArticleEditorPage />
                </React.Suspense>
              </RequirePermissionRoute>
            }
          />

          <Route
            path="*"
            element={
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <h2 className="text-lg font-semibold">Page not found</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  The requested route is not registered or its owning module is disabled.
                </p>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
