import { http } from '@/lib/http';
import type {
  GetSystemConfigsParams,
  PagedResult,
  SystemConfigDto,
  UpsertSystemConfigBody,
} from '@/types/api';

export const configKeys = {
  public: ['system', 'configs', 'public'] as const,
  all: ['system', 'configs'] as const,
  list: (params: GetSystemConfigsParams) => [...configKeys.all, 'list', params] as const,
};

export const configsApi = {
  getPublic: () => http.get<Record<string, string>>('/api/system/configs/public', undefined, { skipAuth: true }),
  list: (params: GetSystemConfigsParams) =>
    http.get<PagedResult<SystemConfigDto>>('/api/admin/system/configs', { ...params }),
  upsert: (key: string, body: UpsertSystemConfigBody) =>
    http.put<SystemConfigDto>(`/api/admin/system/configs/${encodeURIComponent(key)}`, body),
  remove: (key: string) =>
    http.delete(`/api/admin/system/configs/${encodeURIComponent(key)}`),
};
