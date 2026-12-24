import * as React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Compass,
  KeyRound,
  Layers,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { auditLogKeys, auditLogsApi } from '@/api/audit-logs';
import { usePermission } from '@/components/auth/permission-guard';
import { MenuIcon } from '@/components/layout/icon-resolver';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatApiError, formatDateTime } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';
import { MenuType, type MenuTreeNodeDto } from '@/types/api';

function collectQuickPages(nodes: MenuTreeNodeDto[]): MenuTreeNodeDto[] {
  const pages: MenuTreeNodeDto[] = [];
  const walk = (list: MenuTreeNodeDto[]) => {
    for (const n of list) {
      if (n.type === MenuType.Page && n.path) {
        pages.push(n);
      }
      if (n.children.length > 0) {
        walk(n.children);
      }
    }
  };
  walk(nodes);
  return pages;
}

export default function DashboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const { hasPermission } = usePermission();
  const canViewAudit = hasPermission('logging:audit:view');

  const quickPages = React.useMemo(() => collectQuickPages(profile?.menus ?? []), [profile?.menus]);

  const recentAuditQuery = useQuery({
    queryKey: auditLogKeys.list({ pageIndex: 1, pageSize: 8 }),
    queryFn: () => auditLogsApi.list({ pageIndex: 1, pageSize: 8 }),
    enabled: canViewAudit,
  });

  const auditItems = recentAuditQuery.data?.items ?? [];
  const successCount = auditItems.filter((item) => item.isSuccess).length;
  const failureCount = auditItems.length - successCount;
  const avgDurationMs =
    auditItems.length > 0
      ? Math.round(auditItems.reduce((sum, item) => sum + item.durationMs, 0) / auditItems.length)
      : 0;
  const successPct = auditItems.length > 0 ? Math.round((successCount / auditItems.length) * 100) : 100;

  return (
    <div className="space-y-5">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {profile?.user.nickname || profile?.user.username}
            </h1>
            {profile?.isSuperAdmin && <Badge variant="default">Super Admin</Badge>}
            <span className="font-mono text-xs text-muted-foreground">@{profile?.user.username}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {quickPages.length} authorized {quickPages.length === 1 ? 'page' : 'pages'} across{' '}
            {profile?.activeModules.length ?? 0} mounted modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profile?.activeModules.map((mod) => (
            <Badge key={mod} variant="outline" className="gap-1.5 font-mono text-[11px] bg-card">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {mod}
            </Badge>
          ))}
          {canViewAudit && (
            <Button size="sm" asChild>
              <Link to="/logging/audit-logs">
                Audit Logs <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* High-Density KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Modules</span>
            <Layers className="h-3.5 w-3.5 text-primary-subtle-foreground" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {profile?.activeModules.length ?? 0}
            </span>
            <span className="text-[11px] text-muted-foreground">Host mounted</span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Assigned Roles</span>
            <UserCheck className="h-3.5 w-3.5 text-primary-subtle-foreground" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {profile?.roles.length ?? 0}
            </span>
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {profile?.roles[0] ?? 'none'}
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Permissions</span>
            <ShieldCheck className="h-3.5 w-3.5 text-primary-subtle-foreground" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {profile?.isSuperAdmin ? 'All (*)' : (profile?.permissions.length ?? 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {profile?.isSuperAdmin ? 'Wildcard' : 'RBAC scoped'}
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>{canViewAudit ? 'Audit Events' : 'Accessible Pages'}</span>
            {canViewAudit ? (
              <Clock className="h-3.5 w-3.5 text-primary-subtle-foreground" />
            ) : (
              <Compass className="h-3.5 w-3.5 text-primary-subtle-foreground" />
            )}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {canViewAudit ? (recentAuditQuery.data?.total ?? '—') : quickPages.length}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {canViewAudit ? (auditItems.length > 0 ? `avg ${avgDurationMs}ms` : 'logging.audit_logs') : 'Dynamic routes'}
            </span>
          </div>
        </Card>
      </div>

      {/* Main Bento Split */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-4 flex flex-col">
          <CardHeader className="border-b border-border pb-3.5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-primary-subtle-foreground" />
              <CardTitle>Quick Access</CardTitle>
            </div>
            <CardDescription>Authorized workspace pages</CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            {quickPages.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">No navigation pages assigned.</div>
            ) : (
              <div className="divide-y divide-border">
                {quickPages.map((page) => (
                  <Link
                    key={page.id}
                    to={page.path!}
                    className="group flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors group-hover:border-primary/60 group-hover:bg-primary-subtle group-hover:text-primary-subtle-foreground">
                        <MenuIcon name={page.icon} className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-foreground truncate">{page.title}</div>
                        <div className="text-[11px] font-mono text-muted-foreground truncate">{page.path}</div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {canViewAudit ? (
          <Card className="min-w-0 lg:col-span-8 flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary-subtle-foreground" />
                  <CardTitle>Recent Audit Activity</CardTitle>
                </div>
                <CardDescription className="mt-1">
                  Latest command executions captured by logging.audit_logs
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/logging/audit-logs">View all</Link>
              </Button>
            </CardHeader>

            {auditItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 border-b border-border bg-muted/35 px-5 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-mono tabular-nums text-foreground">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  {successCount} OK
                </div>
                {failureCount > 0 && (
                  <div className="flex items-center gap-2 font-mono tabular-nums text-destructive">
                    <span className="h-2 w-2 rounded-full bg-destructive" />
                    {failureCount} Failed
                  </div>
                )}
                <div className="flex h-1.5 min-w-28 flex-1 overflow-hidden rounded-full bg-border">
                  <div className="h-full bg-success" style={{ width: `${successPct}%` }} />
                  {failureCount > 0 && (
                    <div className="h-full bg-destructive" style={{ width: `${100 - successPct}%` }} />
                  )}
                </div>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
                  {successPct}% pass · avg {avgDurationMs}ms
                </span>
              </div>
            )}

            <CardContent className="p-0 flex-1">
              {recentAuditQuery.isLoading ? (
                <div className="space-y-2 p-5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : recentAuditQuery.isError ? (
                <div className="m-5 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
                  {formatApiError(recentAuditQuery.error, 'Failed to load recent audit activity.')}
                </div>
              ) : auditItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">No audit activity recorded yet.</div>
              ) : (
                <div className="divide-y divide-border">
                  {auditItems.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-nowrap items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors hover:bg-muted/40"
                    >
                      <div className="flex flex-1 items-center gap-2.5 min-w-0">
                        {entry.isSuccess ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />
                        )}
                        <div
                          className="min-w-0 truncate"
                          title={entry.resource ? `${entry.action} ${entry.resource}` : entry.action}
                        >
                          <span className="font-mono font-medium text-foreground">{entry.action}</span>
                          {entry.resource && (
                            <span className="ml-2 font-mono text-[11px] text-muted-foreground">{entry.resource}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground shrink-0 tabular-nums">
                        <Badge variant="secondary" className="font-mono text-[11px] px-1.5 py-0">
                          {entry.username ?? 'system'}
                        </Badge>
                        <span className="w-12 text-right font-mono">{entry.durationMs}ms</span>
                        <span className="hidden xl:inline whitespace-nowrap text-right font-mono">
                          {formatDateTime(entry.occurredAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="min-w-0 lg:col-span-8">
            <CardHeader className="border-b border-border pb-3.5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary-subtle-foreground" />
                <CardTitle>Session &amp; Access Profile</CardTitle>
              </div>
              <CardDescription>Permissions active in your current session</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-1.5">
                {(profile?.permissions ?? []).length > 0 ? (
                  profile?.permissions.map((perm) => (
                    <Badge key={perm} variant="outline" className="font-mono text-[11px]">
                      {perm}
                    </Badge>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No explicit permissions assigned.</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
