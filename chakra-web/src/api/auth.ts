import { http } from '@/lib/http';
import type { ChangePasswordBody, CurrentUserProfileDto, LoginBody, LoginResponse } from '@/types/api';

export const authKeys = {
  me: ['auth', 'me'] as const,
};

export const authApi = {
  login: (body: LoginBody) => http.post<LoginResponse>('/api/auth/login', body, { skipAuth: true }),
  logout: (refreshToken?: string | null) =>
    http.post<void>('/api/auth/logout', refreshToken ? { refreshToken } : {}),
  changePassword: (body: ChangePasswordBody) => http.post<void>('/api/auth/change-password', body),
  me: () => http.get<CurrentUserProfileDto>('/api/auth/me'),
};
