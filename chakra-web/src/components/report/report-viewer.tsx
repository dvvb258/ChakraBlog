import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { reportKeys, reportsApi } from '@/api/reports';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatApiError } from '@/lib/utils';
import {
  ReportAlign,
  ReportColumnType,
  ReportOrientation,
  type ReportAlignValue,
  type ReportFilters,
} from '@/types/report';

interface ReportViewerProps {
  reportKey: string;
  filters?: ReportFilters;
  showStandaloneLink?: boolean;
  className?: string;
}

function alignClass(align: ReportAlignValue): string {
  switch (align) {
    case ReportAlign.Center:
      return 'text-center';
    case ReportAlign.Right:
      return 'text-right';
    default:
      return 'text-left';
  }
}

const BADGE_TONE_STYLES: Record<string, React.CSSProperties> = {
  primary: { backgroundColor: '#E4EFF2', color: '#0C3D4A' },
  success: { backgroundColor: '#E7F5E4', color: '#1F6118' },
  warning: { backgroundColor: '#FFFAEB', color: '#B54708' },
  danger: { backgroundColor: '#FEF3F2', color: '#B42318' },
  neutral: { backgroundColor: '#EEF0F4', color: '#334155' },
};

function resolveBadgeStyle(
  value: string,
  badgeTones?: Record<string, string> | null,
): React.CSSProperties {
  if (!badgeTones) return BADGE_TONE_STYLES.neutral;
  const trimmed = value.trim();
  const direct = badgeTones[trimmed];
  if (direct) {
    return BADGE_TONE_STYLES[direct.trim().toLowerCase()] ?? BADGE_TONE_STYLES.neutral;
  }
  const lower = trimmed.toLowerCase();
  for (const [key, tone] of Object.entries(badgeTones)) {
    if (key.trim().toLowerCase() === lower) {
      return BADGE_TONE_STYLES[tone.trim().toLowerCase()] ?? BADGE_TONE_STYLES.neutral;
    }
  }
  return BADGE_TONE_STYLES.neutral;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtcTimestamp(raw: string, includeSeconds: boolean): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  const base = `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())} ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
  return includeSeconds ? `${base}:${pad2(date.getUTCSeconds())} UTC` : base;
}

function formatCellValue(raw: string | null | undefined, dataType: number): string {
  if (!raw || raw.length === 0) return '—';
  if (dataType === ReportColumnType.DateTime) {
    return formatUtcTimestamp(raw, false);
  }
  return raw;
}

export function ReportViewer({
  reportKey,
  filters = {},
  showStandaloneLink = false,
  className,
}: ReportViewerProps) {
  const [pageIndex, setPageIndex] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [fullMode, setFullMode] = React.useState(false);
  const [exportBusy, setExportBusy] = React.useState<'open-pdf' | 'download-pdf' | 'download-excel' | null>(null);

  const filterKey = JSON.stringify(filters);
  React.useEffect(() => {
    setPageIndex(1);
  }, [reportKey, filterKey]);

  const queryParams = React.useMemo(
    () =>
      fullMode
        ? { ...filters, pageIndex: 1, all: true }
        : { ...filters, pageIndex, pageSize, all: false },
    [filters, fullMode, pageIndex, pageSize],
  );

  const reportQuery = useQuery({
    queryKey: reportKeys.preview(reportKey, {
      ...queryParams,
      pageSize: fullMode ? 0 : pageSize,
    }),
    queryFn: () => reportsApi.preview(reportKey, queryParams),
    enabled: Boolean(reportKey),
  });

  const handleExportAction = async (mode: 'open-pdf' | 'download-pdf' | 'download-excel') => {
    // Open the tab synchronously inside the click handler so browsers do not pop-up block it after await.
    let previewWin: Window | null = null;
    if (mode === 'open-pdf') {
      previewWin = window.open('about:blank', '_blank');
      if (!previewWin) {
        toast.error('Pop-up blocked. Please allow pop-ups or use "Export PDF".');
        return;
      }
      previewWin.opener = null;
    }

    setExportBusy(mode);
    try {
      const isExcel = mode === 'download-excel';
      const file = isExcel
        ? await reportsApi.fetchExcelBlob(reportKey, filters)
        : await reportsApi.fetchPdfBlob(reportKey, filters);
      const url = URL.createObjectURL(file.blob);

      if (mode === 'open-pdf' && previewWin) {
        previewWin.location.replace(url);
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = file.filename || `${reportKey.replace(/\./g, '-')}.${isExcel ? 'xlsx' : 'pdf'}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success(isExcel ? 'Excel workbook generated.' : 'PDF generated by QuestPDF.');
      }
    } catch (err) {
      if (previewWin && !previewWin.closed) {
        previewWin.close();
      }
      toast.error(formatApiError(err, 'Failed to export report.'));
    } finally {
      setExportBusy(null);
    }
  };

  const openStandaloneUrl = () => {
    const search = new URLSearchParams();
    search.set('key', reportKey);
    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== null && v !== '') {
        search.set(k, String(v));
      }
    }
    window.open(`/reports/viewer?${search.toString()}`, '_blank', 'noopener,noreferrer');
  };

  const doc = reportQuery.data;
  const totalWeight = React.useMemo(
    () => (doc?.definition.columns ?? []).reduce((acc, col) => acc + Math.max(1, col.widthWeight), 0),
    [doc?.definition.columns],
  );
  const totalPages = doc && !fullMode ? Math.max(1, Math.ceil(doc.totalRows / doc.pageSize)) : 1;
  const isLandscape = doc?.definition.orientation === ReportOrientation.Landscape;
  const hasTotals = Boolean(doc && Object.keys(doc.columnTotals).length > 0);

  // Sync browser @page orientation with the active report definition.
  React.useEffect(() => {
    if (!doc) return;
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-report-page-orientation', 'true');
    styleEl.textContent = `@media print { @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 10mm; } }`;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, [doc, isLandscape]);

  return (
    <div className={cn('space-y-4', className)}>
      {/* Action Toolbar (hidden when printing) */}
      <div className="report-no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFullMode(false)}
              className={cn(
                'rounded px-2.5 py-1 font-medium transition-colors cursor-pointer',
                !fullMode ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Paginated View
            </button>
            <button
              type="button"
              onClick={() => setFullMode(true)}
              className={cn(
                'rounded px-2.5 py-1 font-medium transition-colors cursor-pointer',
                fullMode ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Print All Rows
            </button>
          </div>

          {doc && (
            <Badge variant="secondary" className="font-mono text-[11px]">
              {isLandscape ? 'A4 Landscape' : 'A4 Portrait'}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => reportQuery.refetch()}
            disabled={reportQuery.isFetching}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', reportQuery.isFetching && 'animate-spin')} />
            Refresh
          </Button>

          {showStandaloneLink && (
            <Button type="button" variant="outline" size="sm" onClick={openStandaloneUrl}>
              <ExternalLink className="h-3.5 w-3.5" />
              Standalone URL
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={reportQuery.isLoading || !doc}
          >
            <Printer className="h-3.5 w-3.5" />
            Browser Print
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExportAction('download-excel')}
            disabled={exportBusy !== null || reportQuery.isLoading}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {exportBusy === 'download-excel' ? 'Exporting...' : 'Export Excel'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleExportAction('open-pdf')}
            disabled={exportBusy !== null || reportQuery.isLoading}
          >
            <FileText className="h-3.5 w-3.5" />
            {exportBusy === 'open-pdf' ? 'Rendering...' : 'Preview PDF'}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => handleExportAction('download-pdf')}
            disabled={exportBusy !== null || reportQuery.isLoading}
          >
            <FileDown className="h-3.5 w-3.5" />
            {exportBusy === 'download-pdf' ? 'Exporting...' : 'Export PDF'}
          </Button>
        </div>
      </div>

      {reportQuery.isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive">
          {formatApiError(reportQuery.error, 'Failed to load report preview.')}
        </div>
      )}

      {/* A4 Paper Sheet */}
      <div
        className={cn(
          'report-sheet mx-auto rounded-lg border border-slate-200 bg-white p-6 text-slate-900 shadow-sm',
          isLandscape ? 'max-w-[1120px]' : 'max-w-[794px]',
        )}
      >
        {reportQuery.isLoading && !doc ? (
          <div className="space-y-4">
            <Skeleton className="h-7 w-72 bg-slate-200" />
            <Skeleton className="h-10 w-full bg-slate-100" />
            <Skeleton className="h-64 w-full bg-slate-100" />
          </div>
        ) : doc ? (
          <div className="space-y-4">
            {/* Report Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">{doc.definition.title}</h2>
                {doc.definition.subtitle && (
                  <p className="mt-0.5 text-xs text-slate-500">{doc.definition.subtitle}</p>
                )}
              </div>
              <div className="text-right text-[11px] text-slate-500 font-mono">
                <div>Report: {doc.definition.key}</div>
                <div>Generated: {formatUtcTimestamp(doc.generatedAtUtc, true)}</div>
              </div>
            </div>

            {/* Filter Metadata Bar */}
            {doc.filterMeta.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                {doc.filterMeta.map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    <span className="text-slate-500">{item.label}:</span>
                    <span className="font-semibold text-slate-800">{item.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Summary KPI Cards */}
            {doc.summaryItems.length > 0 && (
              <div
                className="grid gap-2.5"
                style={{ gridTemplateColumns: `repeat(auto-fit, minmax(140px, 1fr))` }}
              >
                {doc.summaryItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded border border-slate-200 bg-slate-50/80 px-3 py-2"
                  >
                    <div className="text-[11px] text-slate-500">{item.label}</div>
                    <div className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">{item.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Truncation Notice */}
            {doc.isTruncated && doc.exportLimit && (
              <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                Output capped at {doc.exportLimit} of {doc.totalRows} matching rows. Narrow your filters to view or export the complete dataset.
              </div>
            )}

            {/* Detail Table */}
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full border-collapse text-xs">
                <colgroup>
                  {doc.definition.columns.map((col) => (
                    <col
                      key={col.key}
                      style={{
                        width: totalWeight > 0 ? `${(Math.max(1, col.widthWeight) / totalWeight) * 100}%` : undefined,
                      }}
                    />
                  ))}
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100">
                    {doc.definition.columns.map((col) => (
                      <th
                        key={col.key}
                        className={cn(
                          'px-2.5 py-2 font-semibold text-slate-900',
                          alignClass(col.align),
                        )}
                      >
                        {col.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {doc.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, doc.definition.columns.length)}
                        className="border-b border-slate-200 py-10 text-center text-slate-400"
                      >
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    doc.rows.map((row, idx) => (
                      <tr
                        key={idx}
                        className={cn(
                          'border-b border-slate-200',
                          idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white',
                        )}
                      >
                        {doc.definition.columns.map((col) => {
                          const text = formatCellValue(row[col.key], col.dataType);
                          return (
                            <td
                              key={col.key}
                              className={cn(
                                'px-2.5 py-1.5 text-slate-800 align-middle break-words',
                                alignClass(col.align),
                                col.dataType === ReportColumnType.Number && 'tabular-nums',
                              )}
                            >
                              {col.dataType === ReportColumnType.Badge && text !== '—' ? (
                                <span
                                  style={resolveBadgeStyle(text, doc.definition.badgeTones)}
                                  className="inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                                >
                                  {text}
                                </span>
                              ) : (
                                text
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
                {hasTotals && (
                  <tfoot>
                    <tr className="border-y border-slate-400 bg-slate-100 font-semibold text-slate-900">
                      {doc.definition.columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            'px-2.5 py-2 break-words',
                            alignClass(col.align),
                            col.dataType === ReportColumnType.Number && 'tabular-nums',
                          )}
                        >
                          {doc.columnTotals[col.key] ?? ''}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Report Footer & Signature Block */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
              <div className="space-y-1">
                {doc.definition.footerNote && <div>{doc.definition.footerNote}</div>}
                <div className="flex flex-wrap gap-6">
                  {doc.definition.preparedByLabel && (
                    <span>{doc.definition.preparedByLabel}: ______________</span>
                  )}
                  {doc.definition.approvedByLabel && (
                    <span>{doc.definition.approvedByLabel}: ______________</span>
                  )}
                </div>
              </div>
              <div className="font-mono">
                {fullMode ? `Showing ${doc.rows.length} of ${doc.totalRows} rows` : `Page ${doc.pageIndex} / ${totalPages}`}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Screen Pagination Bar (hidden when printing or in full-dataset mode) */}
      {doc && !fullMode && (
        <div className="report-no-print flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div>
            Total <span className="font-medium text-foreground">{doc.totalRows}</span> record(s)
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setPageIndex(1);
              }}
            >
              <SelectTrigger className="h-8 w-[124px] px-3 text-xs whitespace-nowrap">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50, 100].map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2"
              disabled={pageIndex <= 1}
              onClick={() => setPageIndex((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="px-1 font-mono text-foreground">
              {pageIndex} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2"
              disabled={pageIndex >= totalPages}
              onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
