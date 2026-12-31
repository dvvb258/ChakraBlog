import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Copy, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { auditLogKeys, auditLogsApi } from '@/api/audit-logs';
import { DataTable } from '@/components/data-table/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { exportToCsv, formatApiError, formatDateTime, useDebouncedValue } from '@/lib/utils';
import type { AuditLogDto } from '@/types/api';

export default function AuditLogsPage() {
  const [action, setAction] = React.useState('');
  const [traceId, setTraceId] = React.useState('');
  const [userId, setUserId] = React.useState('');
  const debouncedAction = useDebouncedValue(action, 250);
  const debouncedTraceId = useDebouncedValue(traceId, 250);
  const debouncedUserId = useDebouncedValue(userId, 250);
  const [outcome, setOutcome] = React.useState<'all' | 'success' | 'failed'>('all');
  const [fromLocal, setFromLocal] = React.useState('');
  const [toLocal, setToLocal] = React.useState('');
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [detailId, setDetailId] = React.useState<number | null>(null);

  const trimmedUserId = debouncedUserId.trim();
  const hasInvalidUserId = userId.trim().length > 0 && !/^\d+$/.test(userId.trim());

  const params = React.useMemo(
    () => ({
      action: debouncedAction.trim() || undefined,
      traceId: debouncedTraceId.trim() || undefined,
      userId: trimmedUserId && /^\d+$/.test(trimmedUserId) ? Number(trimmedUserId) : undefined,
      isSuccess: outcome === 'all' ? undefined : outcome === 'success',
      fromUtc: fromLocal ? new Date(fromLocal).toISOString() : undefined,
      toUtc: toLocal ? new Date(toLocal).toISOString() : undefined,
      pageIndex,
      pageSize,
    }),
    [debouncedAction, debouncedTraceId, trimmedUserId, outcome, fromLocal, toLocal, pageIndex, pageSize],
  );

  const logsQuery = useQuery({
    queryKey: auditLogKeys.list(params),
    queryFn: () => auditLogsApi.list(params),
  });

  const detailQuery = useQuery({
    queryKey: auditLogKeys.detail(detailId ?? 0),
    queryFn: () => auditLogsApi.getById(detailId!),
    enabled: detailId !== null,
  });

  const resetFilters = () => {
    setAction('');
    setTraceId('');
    setUserId('');
    setOutcome('all');
    setFromLocal('');
    setToLocal('');
    setPageIndex(1);
  };

  const copyTrace = async (id?: string | null) => {
    if (!id) return;
    await navigator.clipboard.writeText(id);
    toast.success('Trace ID copied.');
  };

  const columns: ColumnDef<AuditLogDto, unknown>[] = React.useMemo(
    () => [
      {
        accessorKey: 'occurredAt',
        header: 'Timestamp',
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
            {formatDateTime(row.original.occurredAt)}
          </span>
        ),
      },
      {
        accessorKey: 'action',
        header: 'Action / Resource',
        cell: ({ row }) => (
          <div className="max-w-[170px]">
            <div className="font-mono text-xs font-medium text-foreground truncate" title={row.original.action}>
              {row.original.action}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground truncate" title={row.original.resource || undefined}>
              {row.original.resource || '—'}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'username',
        header: 'Actor',
        meta: { className: 'hidden xl:table-cell' },
        cell: ({ row }) => (
          <div className="text-xs">
            <div className="font-medium">{row.original.username || 'system'}</div>
            {row.original.ipAddress && <div className="font-mono text-[11px] text-muted-foreground">{row.original.ipAddress}</div>}
          </div>
        ),
      },
      {
        accessorKey: 'isSuccess',
        header: 'Outcome',
        cell: ({ row }) =>
          row.original.isSuccess ? (
            <Badge variant="default" className="whitespace-nowrap">Success</Badge>
          ) : (
            <Badge variant="destructive" className="whitespace-nowrap" title={row.original.errorCode || 'Failed'}>
              {row.original.errorCode || 'Failed'}
            </Badge>
          ),
      },
      {
        accessorKey: 'durationMs',
        header: 'Duration',
        meta: { className: 'hidden lg:table-cell' },
        cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.durationMs}ms</span>,
      },
      {
        accessorKey: 'traceId',
        header: 'Trace ID',
        meta: { className: 'hidden xl:table-cell' },
        cell: ({ row }) =>
          row.original.traceId ? (
            <button
              type="button"
              onClick={() => copyTrace(row.original.traceId)}
              title="Copy Trace ID"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground max-w-[92px] cursor-pointer"
            >
              <span className="truncate">{row.original.traceId}</span>
              <Copy className="h-3 w-3 shrink-0" />
            </button>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        meta: {
          headerClassName: 'sticky right-0 border-l border-border/50 bg-muted',
          cellClassName: 'sticky right-0 border-l border-border/50 bg-card',
        },
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" className="px-2" onClick={() => setDetailId(row.original.id)}>
              <Eye className="h-3.5 w-3.5" /> Inspect
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Audit Logs</h1>
        <p className="text-sm text-muted-foreground">
          Query command execution records and sanitized exception diagnostics.
        </p>
      </div>

      {/* Multi-Criteria Filter Panel */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPageIndex(1);
              }}
              placeholder="Filter action name..."
              className="pl-9"
            />
          </div>
          <Input
            value={traceId}
            onChange={(e) => {
              setTraceId(e.target.value);
              setPageIndex(1);
            }}
            placeholder="Exact Trace ID"
            className="font-mono text-xs"
          />
          <Input
            value={userId}
            onChange={(e) => {
              setUserId(e.target.value);
              setPageIndex(1);
            }}
            placeholder="User ID (numeric)"
          />
          <RadioGroup
            value={outcome}
            onValueChange={(v) => {
              setOutcome(v as typeof outcome);
              setPageIndex(1);
            }}
            className="flex h-10 items-center justify-around rounded-md border border-input px-3"
          >
            {[
              { v: 'all', l: 'All' },
              { v: 'success', l: 'Success' },
              { v: 'failed', l: 'Failed' },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-1.5 text-sm cursor-pointer">
                <RadioGroupItem value={o.v} />
                {o.l}
              </label>
            ))}
          </RadioGroup>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>From</span>
            <Input
              type="datetime-local"
              lang="en-US"
              aria-label="From date and time"
              value={fromLocal}
              onChange={(e) => {
                setFromLocal(e.target.value);
                setPageIndex(1);
              }}
              className="w-52 h-9 text-xs"
            />
            <span>To</span>
            <Input
              type="datetime-local"
              lang="en-US"
              aria-label="To date and time"
              value={toLocal}
              onChange={(e) => {
                setToLocal(e.target.value);
                setPageIndex(1);
              }}
              className="w-52 h-9 text-xs"
            />
          </div>
          <Button variant="outline" size="sm" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
          </Button>
        </div>
        {hasInvalidUserId && (
          <p className="text-xs text-destructive">User ID must be a positive numeric ID; filter ignored until valid.</p>
        )}
      </div>

      {logsQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
          {formatApiError(logsQuery.error, 'Failed to query audit logs.')}
        </div>
      )}

      <DataTable
        columns={columns}
        data={logsQuery.data?.items ?? []}
        total={logsQuery.data?.total ?? 0}
        pageIndex={pageIndex}
        pageSize={pageSize}
        onPageChange={setPageIndex}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPageIndex(1);
        }}
        isLoading={logsQuery.isLoading}
        selectable
        getRowId={(r) => String(r.id)}
        renderBatchActions={(rows) => (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              exportToCsv(
                rows.map((r) => ({
                  id: r.id,
                  occurredAt: r.occurredAt,
                  action: r.action,
                  username: r.username ?? '',
                  isSuccess: r.isSuccess,
                  errorCode: r.errorCode ?? '',
                  durationMs: r.durationMs,
                  traceId: r.traceId ?? '',
                })),
                [
                  { key: 'id', label: 'ID' },
                  { key: 'occurredAt', label: 'OccurredAt' },
                  { key: 'action', label: 'Action' },
                  { key: 'username', label: 'Username' },
                  { key: 'isSuccess', label: 'Success' },
                  { key: 'errorCode', label: 'ErrorCode' },
                  { key: 'durationMs', label: 'DurationMs' },
                  { key: 'traceId', label: 'TraceId' },
                ],
                'audit-logs-export.csv',
              );
              toast.success(`Exported ${rows.length} audit logs.`);
            }}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        )}
      />

      {/* Detail Slide-over Sheet */}
      <Sheet open={detailId !== null} onOpenChange={(o) => !o && setDetailId(null)}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Audit Record Detail</SheetTitle>
            <SheetDescription>Record ID: {detailId}</SheetDescription>
          </SheetHeader>

          {detailQuery.isLoading ? (
            <div className="space-y-3 pt-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailQuery.data ? (
            <div className="space-y-4 pt-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-border p-3">
                <div>
                  <div className="text-muted-foreground">Action</div>
                  <div className="font-mono font-medium mt-0.5 break-all">{detailQuery.data.action}</div>
                </div>
                <div>
                  <div className="text-muted-foreground">Outcome</div>
                  <div className="mt-0.5">
                    {detailQuery.data.isSuccess ? (
                      <Badge variant="default">Success</Badge>
                    ) : (
                      <Badge variant="destructive">{detailQuery.data.errorCode || 'Failed'}</Badge>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Actor</div>
                  <div className="font-medium mt-0.5">
                    {detailQuery.data.username || 'system'}{' '}
                    {detailQuery.data.userId ? `(#${detailQuery.data.userId})` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Client IP / Latency</div>
                  <div className="font-mono mt-0.5">
                    {detailQuery.data.ipAddress || '—'} · {detailQuery.data.durationMs}ms
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-muted-foreground">Resource</div>
                  <div className="font-mono mt-0.5 break-all">{detailQuery.data.resource || '—'}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-muted-foreground">Trace ID</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2 font-mono">
                    <span className="break-all">{detailQuery.data.traceId || '—'}</span>
                    {detailQuery.data.traceId && (
                      <Button variant="outline" size="sm" onClick={() => copyTrace(detailQuery.data.traceId)}>
                        <Copy className="h-3 w-3" /> Copy
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {detailQuery.data.errorMessage && (
                <div className="space-y-1">
                  <div className="font-medium text-destructive">Error Message</div>
                  <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 font-mono text-destructive break-words">
                    {detailQuery.data.errorMessage}
                  </div>
                </div>
              )}

              {detailQuery.data.requestPayload && (
                <div className="space-y-1">
                  <div className="font-medium text-foreground">Request Payload</div>
                  <pre className="overflow-x-auto rounded-md border border-border bg-muted/60 p-3 font-mono text-[11px]">
                    {detailQuery.data.requestPayload}
                  </pre>
                </div>
              )}

              {detailQuery.data.details && (
                <div className="space-y-1">
                  <div className="font-medium text-foreground">Sanitized Exception Stack</div>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-border bg-muted/60 p-3 font-mono text-[11px] leading-relaxed">
                    {detailQuery.data.details}
                  </pre>
                </div>
              )}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
