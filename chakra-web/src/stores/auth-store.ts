import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CurrentUserProfileDto, LoginResponse } from '@/types/api';
import { DEFAULT_SITE_NAME } from '@/lib/theme';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  profile: CurrentUserProfileDto | null;
  publicConfigs: Record<string, string>;
  sidebarCollapsed: boolean;
  darkMode: boolean;

  setTokens: (tokens: Pick<LoginResponse, 'accessToken' | 'refreshToken'>) => void;
  setProfile: (profile: CurrentUserProfileDto | null) => void;
  setPublicConfigs: (configs: Record<string, string>) => void;
  toggleSidebar: () => void;
  setDarkMode: (dark: boolean) => void;
  clearSession: () => void;
  getSiteName: () => string;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      profile: null,
      publicConfigs: {},
      sidebarCollapsed: false,
      darkMode: false,

      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      setProfile: (profile) => set({ profile }),
      setPublicConfigs: (publicConfigs) => set({ publicConfigs }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setDarkMode: (darkMode) => set({ darkMode }),
      clearSession: () => set({ accessToken: null, refreshToken: null, profile: null }),
      getSiteName: () => get().publicConfigs['site.name']?.trim() || DEFAULT_SITE_NAME,
    }),
    {
      name: 'chakra-admin-session',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        sidebarCollapsed: state.sidebarCollapsed,
        darkMode: state.darkMode,
      }),
    },
  ),
);
