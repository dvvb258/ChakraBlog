import { http } from '@/lib/http';
import type { AuditLogDetailDto, AuditLogDto, GetAuditLogsParams, PagedResult } from '@/types/api';

export const auditLogKeys = {
  all: ['logging', 'audit-logs'] as const,
  list: (params: GetAuditLogsParams) => [...auditLogKeys.all, 'list', params] as const,
  detail: (id: number) => [...auditLogKeys.all, 'detail', id] as const,
};

export const auditLogsApi = {
  list: (params: GetAuditLogsParams) =>
    http.get<PagedResult<AuditLogDto>>('/api/admin/logging/audit-logs', { ...params }),
  getById: (id: number) => http.get<AuditLogDetailDto>(`/api/admin/logging/audit-logs/${id}`),
};
