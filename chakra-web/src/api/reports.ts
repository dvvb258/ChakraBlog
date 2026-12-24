import { http } from '@/lib/http';
import type { ReportDocument, ReportFilters } from '@/types/report';

export const reportKeys = {
  preview: (reportKey: string, params: ReportFilters & { pageIndex: number; pageSize: number; all?: boolean }) =>
    ['reports', reportKey, 'preview', params] as const,
};

export const reportsApi = {
  preview: (
    reportKey: string,
    params: ReportFilters & { pageIndex?: number; pageSize?: number; all?: boolean },
  ) => http.get<ReportDocument>(`/api/reports/${encodeURIComponent(reportKey)}/preview`, params),

  fetchPdfBlob: (reportKey: string, filters: ReportFilters) =>
    http.getBlob(`/api/reports/${encodeURIComponent(reportKey)}/pdf`, filters),

  fetchExcelBlob: (reportKey: string, filters: ReportFilters) =>
    http.getBlob(`/api/reports/${encodeURIComponent(reportKey)}/excel`, filters),
};
