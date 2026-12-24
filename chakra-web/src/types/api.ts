/**
 * Unified HTTP response envelope matching Chakra.BuildingBlocks.Core.Application.Results.ApiResult<T>
 */
export interface ApiResult<T> {
  code: number;
  errorCode?: string | null;
  message: string;
  data: T;
  traceId?: string | null;
  timestamp: string;
}

/**
 * Standardized pagination envelope matching PagedResult<T>
 */
export interface PagedResult<T> {
  items: T[];
  total: number;
  pageIndex: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/**
 * Matches Chakra.BuildingBlocks.Core.Abstractions.MenuType
 */
export const MenuType = {
  Directory: 1,
  Page: 2,
  Button: 3,
} as const;

export type MenuTypeValue = (typeof MenuType)[keyof typeof MenuType];

export const MenuTypeLabels: Record<MenuTypeValue, string> = {
  [MenuType.Directory]: 'Directory',
  [MenuType.Page]: 'Page',
  [MenuType.Button]: 'Button',
};

// -------------------- Auth & Profile --------------------

export interface UserSummaryDto {
  id: number;
  username: string;
  nickname: string;
  email?: string | null;
  avatar?: string | null;
  isActive: boolean;
}

export interface LoginBody {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: UserSummaryDto;
}

export interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

export interface MenuTreeNodeDto {
  id: number;
  code: string;
  title: string;
  type: MenuTypeValue;
  path?: string | null;
  component?: string | null;
  icon?: string | null;
  permissionCode?: string | null;
  sortOrder: number;
  children: MenuTreeNodeDto[];
}

export interface CurrentUserProfileDto {
  user: UserSummaryDto;
  isSuperAdmin: boolean;
  roles: string[];
  permissions: string[];
  menus: MenuTreeNodeDto[];
  activeModules: string[];
}

// -------------------- Users --------------------

export interface UserListItemDto extends UserSummaryDto {
  isSuperAdmin?: boolean;
  roleIds?: number[];
  roles?: string[];
  roleCodes?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface GetUsersParams {
  keyword?: string;
  isActive?: boolean;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateUserBody {
  username: string;
  password: string;
  nickname: string;
  email?: string | null;
  avatar?: string | null;
  isSuperAdmin: boolean;
  roleIds?: number[] | null;
}

export interface UpdateUserBody {
  nickname: string;
  email: string | null;
  avatar: string | null;
  isActive: boolean;
  isSuperAdmin: boolean;
}

export interface SetUserRolesBody {
  roleIds: number[];
}

// -------------------- Roles & Permissions --------------------

export interface RoleDto {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  permissionCodes?: string[];
  permissions?: string[];
  menuIds?: number[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateRoleBody {
  code: string;
  name: string;
  description?: string | null;
}

export interface UpdateRoleBody {
  name: string;
  description?: string | null;
}

export interface PermissionMetadata {
  code: string;
  name: string;
  module: string;
  description?: string | null;
}

// -------------------- Menus --------------------

export interface MenuDto {
  id: number;
  code: string;
  parentId?: number | null;
  title: string;
  type: MenuTypeValue;
  path?: string | null;
  component?: string | null;
  icon?: string | null;
  permissionCode?: string | null;
  sortOrder: number;
  isVisible: boolean;
}

export interface MenuAdminNodeDto extends MenuDto {
  children: MenuAdminNodeDto[];
}

export interface CreateMenuBody {
  code: string;
  parentId: number | null;
  title: string;
  type: MenuTypeValue;
  path?: string | null;
  component?: string | null;
  icon?: string | null;
  permissionCode?: string | null;
  sortOrder: number;
  isVisible: boolean;
}

export interface UpdateMenuBody {
  parentId: number | null;
  title: string;
  type: MenuTypeValue;
  path: string | null;
  component: string | null;
  icon: string | null;
  permissionCode: string | null;
  sortOrder: number;
  isVisible: boolean;
}

// -------------------- System Configs --------------------

export interface SystemConfigDto {
  id: number;
  key: string;
  value: string;
  group: string;
  description?: string | null;
  isPublic: boolean;
  version: number;
  updatedAt: string;
}

export interface GetSystemConfigsParams {
  group?: string;
  keyword?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface UpsertSystemConfigBody {
  value: string;
  group: string;
  description: string | null;
  isPublic: boolean;
  expectedVersion?: number | null;
}

// -------------------- Audit Logs --------------------

export interface AuditLogDto {
  id: number;
  traceId?: string | null;
  userId?: number | null;
  username?: string | null;
  action: string;
  resource?: string | null;
  isSuccess: boolean;
  errorCode?: string | null;
  errorMessage?: string | null;
  durationMs: number;
  ipAddress?: string | null;
  occurredAt: string;
}

export interface AuditLogDetailDto extends AuditLogDto {
  requestPayload?: string | null;
  details?: string | null;
}

export interface GetAuditLogsParams {
  userId?: number;
  action?: string;
  traceId?: string;
  isSuccess?: boolean;
  fromUtc?: string;
  toUtc?: string;
  pageIndex?: number;
  pageSize?: number;
}
