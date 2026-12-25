import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReportViewer } from '@/components/report/report-viewer';
import type { ReportFilters } from '@/types/report';

/**
 * Generic URL-driven report viewer page (e.g. `/reports/viewer?key=system.users&isActive=true`).
 */
export default function GenericReportViewerPage() {
  const [searchParams] = useSearchParams();
  const reportKey = searchParams.get('key')?.trim() || 'system.users';

  const filters = React.useMemo<ReportFilters>(() => {
    const result: ReportFilters = {};
    const reserved = new Set(['key', 'pageIndex', 'pageSize', 'all']);
    searchParams.forEach((value, key) => {
      if (!reserved.has(key)) {
        result[key] = value;
      }
    });
    return result;
  }, [searchParams]);

  return (
    <div className="space-y-4">
      <div className="report-no-print">
        <h1 className="text-2xl font-bold tracking-tight">Report Viewer</h1>
        <p className="text-sm text-muted-foreground">
          Unified HTML preview and backend QuestPDF export driven by report key{' '}
          <span className="font-mono text-foreground">{reportKey}</span>.
        </p>
      </div>

      <ReportViewer reportKey={reportKey} filters={filters} />
    </div>
  );
}
