import { http } from '@/lib/http';
import type { CreateRoleBody, PermissionMetadata, RoleDto, UpdateRoleBody } from '@/types/api';

export const roleKeys = {
  all: ['system', 'roles'] as const,
  permissions: ['system', 'permissions'] as const,
};

export const rolesApi = {
  list: () => http.get<RoleDto[]>('/api/admin/system/roles'),
  create: (body: CreateRoleBody) =>
    http.post<RoleDto>('/api/admin/system/roles', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateRoleBody) => http.put<RoleDto>(`/api/admin/system/roles/${id}`, body),
  remove: (id: number) => http.delete(`/api/admin/system/roles/${id}`),
  assignPermissions: (id: number, permissionCodes: string[]) =>
    http.put<void>(`/api/admin/system/roles/${id}/permissions`, { permissionCodes }),
  assignMenus: (id: number, menuIds: number[]) =>
    http.put<void>(`/api/admin/system/roles/${id}/menus`, { menuIds }),
  listPermissions: () => http.get<PermissionMetadata[]>('/api/admin/system/permissions'),
};
