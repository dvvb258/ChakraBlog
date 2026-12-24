import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Activity, Eye, EyeOff, Layers, LockKeyhole, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authApi, authKeys } from '@/api/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { applyApiValidationErrors, formatApiError } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth-store';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(64),
  password: z.string().min(1, 'Password is required').max(128),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const PILLARS = [
  {
    icon: Layers,
    title: 'Modular Monolith',
    description: 'Isolated business schemas with runtime menu and route discovery.',
  },
  {
    icon: ShieldCheck,
    title: 'Fine-Grained RBAC',
    description: 'Role, menu, and permission-code governance with escalation guards.',
  },
  {
    icon: Activity,
    title: 'Full Audit Traceability',
    description: 'Command execution telemetry and Trace ID diagnostics out of the box.',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setTokens, setProfile, clearSession, getSiteName } = useAuthStore();
  const siteName = getSiteName();
  const [showPassword, setShowPassword] = React.useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const loginMutation = useMutation({
    mutationFn: async (values: LoginFormValues) => {
      queryClient.clear();
      const loginResp = await authApi.login(values);
      setTokens({
        accessToken: loginResp.accessToken,
        refreshToken: loginResp.refreshToken,
      });
      try {
        const profile = await authApi.me();
        setProfile(profile);
        queryClient.setQueryData(authKeys.me, profile);
        return profile;
      } catch (err) {
        // Avoid leaving persisted tokens with a null profile when /api/auth/me fails.
        clearSession();
        throw err;
      }
    },
    onSuccess: () => {
      toast.success('Signed in successfully.');
      navigate('/dashboard', { replace: true });
    },
    onError: (err) => {
      const mapped = applyApiValidationErrors(err, form.setError);
      if (!mapped) {
        toast.error(formatApiError(err, 'Unable to sign in.'));
      }
    },
  });

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Left Brand & Architecture Showcase */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-border bg-sidebar bg-arch-grid p-10 xl:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-xs">
              {siteName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-foreground">{siteName}</div>
              <div className="text-xs text-muted-foreground">Administration Console</div>
            </div>
          </div>
        </div>

        <div className="space-y-6 my-auto py-8">
          <div className="space-y-3">
            <Badge variant="outline" className="bg-card font-mono text-xs">
              Control Plane
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground leading-tight">
              Unified workspace for identity, config, and audit control.
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
              Manage users, roles, dynamic navigation trees, white-label system settings, and execution telemetry from
              one cohesive console.
            </p>
          </div>

          <div className="space-y-3">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-border bg-card p-4 shadow-xs"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-subtle-foreground">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">{item.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{item.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-primary" />
          <span>{siteName} · Rotating JWT &amp; Single-Flight Session Guard</span>
        </div>
      </aside>

      {/* Right Sign-In Form */}
      <main className="col-span-12 lg:col-span-7 flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
                {siteName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="text-base font-semibold tracking-tight text-foreground">{siteName}</div>
                <div className="text-xs text-muted-foreground">Administration Console</div>
              </div>
            </div>
          </div>

          <Card className="shadow-sm">
            <CardHeader className="space-y-2 pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-subtle text-primary-subtle-foreground">
                <LockKeyhole className="h-5 w-5" />
              </div>
              <CardTitle className="text-xl font-semibold tracking-tight">Sign in to {siteName}</CardTitle>
              <CardDescription>Enter your account credentials to continue to the workspace.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit((values) => loginMutation.mutate(values))} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    autoComplete="username"
                    placeholder="Enter username"
                    {...form.register('username')}
                  />
                  {form.formState.errors.username && (
                    <p className="text-xs text-destructive">{form.formState.errors.username.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter password"
                      className="pr-10"
                      {...form.register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {form.formState.errors.password && (
                    <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="w-full mt-2" disabled={loginMutation.isPending}>
                  {loginMutation.isPending ? 'Signing in...' : 'Sign in'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
