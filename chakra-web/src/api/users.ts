import { http } from '@/lib/http';
import type {
  CreateUserBody,
  GetUsersParams,
  PagedResult,
  UpdateUserBody,
  UserListItemDto,
  UserSummaryDto,
} from '@/types/api';

export const userKeys = {
  all: ['system', 'users'] as const,
  list: (params: GetUsersParams) => [...userKeys.all, 'list', params] as const,
};

export const usersApi = {
  list: (params: GetUsersParams) =>
    http.get<PagedResult<UserListItemDto>>('/api/admin/system/users', { ...params }),
  create: (body: CreateUserBody) =>
    http.post<UserSummaryDto>('/api/admin/system/users', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateUserBody) =>
    http.put<UserSummaryDto>(`/api/admin/system/users/${id}`, body),
  remove: (id: number) => http.delete(`/api/admin/system/users/${id}`),
  setRoles: (id: number, roleIds: number[]) =>
    http.put<void>(`/api/admin/system/users/${id}/roles`, { roleIds }),
};
