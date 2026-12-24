import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { configsApi } from '@/api/configs';
import { setColorMode } from '@/lib/theme';
import { useAuthStore } from '@/stores/auth-store';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const darkMode = useAuthStore((s) => s.darkMode);
  const publicConfigs = useAuthStore((s) => s.publicConfigs);
  const setPublicConfigs = useAuthStore((s) => s.setPublicConfigs);

  React.useEffect(() => {
    let cancelled = false;
    configsApi
      .getPublic()
      .then((pub) => {
        if (!cancelled) {
          setPublicConfigs(pub);
        }
      })
      .catch(() => {
        // Keep default brand tokens when public configs are temporarily unreachable.
      });

    return () => {
      cancelled = true;
    };
  }, [setPublicConfigs]);

  React.useEffect(() => {
    setColorMode(darkMode, publicConfigs);
  }, [darkMode, publicConfigs]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster position="bottom-right" richColors closeButton />
    </QueryClientProvider>
  );
}
