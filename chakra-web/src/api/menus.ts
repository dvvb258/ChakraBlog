import { http } from '@/lib/http';
import type { CreateMenuBody, MenuAdminNodeDto, MenuDto, UpdateMenuBody } from '@/types/api';

export const menuKeys = {
  tree: ['system', 'menus', 'tree'] as const,
};

export const menusApi = {
  tree: () => http.get<MenuAdminNodeDto[]>('/api/admin/system/menus'),
  create: (body: CreateMenuBody) =>
    http.post<MenuDto>('/api/admin/system/menus', body, { idempotencyKey: crypto.randomUUID() }),
  update: (id: number, body: UpdateMenuBody) =>
    http.put<MenuDto>(`/api/admin/system/menus/${id}`, body),
  remove: (id: number) => http.delete(`/api/admin/system/menus/${id}`),
};
