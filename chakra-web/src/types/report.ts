export const ReportOrientation = {
  Portrait: 1,
  Landscape: 2,
} as const;
export type ReportOrientationValue = (typeof ReportOrientation)[keyof typeof ReportOrientation];

export const ReportAlign = {
  Left: 1,
  Center: 2,
  Right: 3,
} as const;
export type ReportAlignValue = (typeof ReportAlign)[keyof typeof ReportAlign];

export const ReportColumnType = {
  Text: 1,
  Number: 2,
  DateTime: 3,
  Badge: 4,
} as const;
export type ReportColumnTypeValue = (typeof ReportColumnType)[keyof typeof ReportColumnType];

export interface ReportColumnDefinition {
  key: string;
  title: string;
  widthWeight: number;
  align: ReportAlignValue;
  dataType: ReportColumnTypeValue;
}

export interface ReportMetaItem {
  label: string;
  value: string;
}

export interface ReportSummaryItem {
  label: string;
  value: string;
}

export interface ReportDefinition {
  key: string;
  title: string;
  subtitle?: string | null;
  orientation: ReportOrientationValue;
  columns: ReportColumnDefinition[];
  footerNote?: string | null;
  preparedByLabel?: string | null;
  approvedByLabel?: string | null;
  badgeTones?: Record<string, string> | null;
}

export interface ReportDocument {
  definition: ReportDefinition;
  filterMeta: ReportMetaItem[];
  summaryItems: ReportSummaryItem[];
  rows: Record<string, string | null>[];
  columnTotals: Record<string, string>;
  totalRows: number;
  pageIndex: number;
  pageSize: number;
  isTruncated?: boolean;
  exportLimit?: number | null;
  generatedAtUtc: string;
}

export type ReportFilters = Record<string, string | number | boolean | null | undefined>;
