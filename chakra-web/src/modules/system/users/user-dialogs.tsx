import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { authKeys } from '@/api/auth';
import { userKeys, usersApi } from '@/api/users';
import { MultiSelect, type MultiSelectOption } from '@/components/data-table/multi-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { applyApiValidationErrors, formatApiError } from '@/lib/utils';
import type { RoleDto, UserListItemDto } from '@/types/api';

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'At least 3 characters')
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, digits, ., _, and - allowed'),
  password: z.string().min(8, 'At least 8 characters').max(128),
  nickname: z.string().trim().min(1, 'Nickname is required').max(128),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional(),
  isSuperAdmin: z.boolean(),
  roleIds: z.array(z.number()),
});

const updateUserSchema = z.object({
  nickname: z.string().trim().min(1, 'Nickname is required').max(128),
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional(),
  isActive: z.boolean(),
  isSuperAdmin: z.boolean(),
});

export function CreateUserDialog({
  open,
  onOpenChange,
  roleOptions,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  roleOptions: MultiSelectOption<number>[];
}) {
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof createUserSchema>>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: '', password: '', nickname: '', email: '', isSuperAdmin: false, roleIds: [] },
  });

  React.useEffect(() => {
    if (!open) form.reset();
  }, [open, form]);

  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof createUserSchema>) =>
      usersApi.create({
        username: v.username,
        password: v.password,
        nickname: v.nickname,
        email: v.email || null,
        avatar: null,
        isSuperAdmin: v.isSuperAdmin,
        roleIds: v.roleIds,
      }),
    onSuccess: () => {
      toast.success('User created.');
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
    onError: (err) => {
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to create user.'));
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New User</DialogTitle>
          <DialogDescription>Provision an account and optionally assign initial roles.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Username</Label>
              <Input {...form.register('username')} placeholder="e.g. jane.doe" />
              {form.formState.errors.username && (
                <p className="text-xs text-destructive">{form.formState.errors.username.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Nickname</Label>
              <Input {...form.register('nickname')} placeholder="Jane Doe" />
              {form.formState.errors.nickname && (
                <p className="text-xs text-destructive">{form.formState.errors.nickname.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Initial Password</Label>
              <Input type="password" {...form.register('password')} placeholder="Min 8 characters" />
              {form.formState.errors.password && (
                <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Email (optional)</Label>
              <Input {...form.register('email')} placeholder="jane@company.com" />
              {form.formState.errors.email && (
                <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Roles</Label>
            <Controller
              control={form.control}
              name="roleIds"
              render={({ field }) => (
                <MultiSelect
                  options={roleOptions}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Select one or more roles..."
                />
              )}
            />
          </div>

          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">Super Administrator</div>
              <div className="text-[11px] text-muted-foreground">Grants wildcard access across all active modules.</div>
            </div>
            <Controller
              control={form.control}
              name="isSuperAdmin"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating...' : 'Create User'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditUserDialog({ user, onClose }: { user: UserListItemDto | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<z.infer<typeof updateUserSchema>>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { nickname: '', email: '', isActive: true, isSuperAdmin: false },
  });

  React.useEffect(() => {
    if (user) {
      form.reset({
        nickname: user.nickname,
        email: user.email ?? '',
        isActive: user.isActive,
        isSuperAdmin: Boolean(user.isSuperAdmin),
      });
    }
  }, [user, form]);

  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof updateUserSchema>) =>
      usersApi.update(user!.id, {
        nickname: v.nickname,
        email: v.email || null,
        avatar: user?.avatar ?? null,
        isActive: v.isActive,
        isSuperAdmin: v.isSuperAdmin,
      }),
    onSuccess: () => {
      toast.success('User updated.');
      onClose();
      queryClient.invalidateQueries({ queryKey: userKeys.all });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => {
      if (!applyApiValidationErrors(err, form.setError)) {
        toast.error(formatApiError(err, 'Failed to update user.'));
      }
    },
  });

  return (
    <Dialog open={Boolean(user)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>Username: @{user?.username}</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nickname</Label>
            <Input {...form.register('nickname')} />
            {form.formState.errors.nickname && (
              <p className="text-xs text-destructive">{form.formState.errors.nickname.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input {...form.register('email')} />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            )}
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">Account Active</div>
              <div className="text-[11px] text-muted-foreground">Disabling immediately invalidates JWT access.</div>
            </div>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </div>
          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">Super Administrator</div>
              <div className="text-[11px] text-muted-foreground">Elevated system-wide privileges.</div>
            </div>
            <Controller
              control={form.control}
              name="isSuperAdmin"
              render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AssignUserRolesDialog({
  user,
  roles,
  onClose,
}: {
  user: UserListItemDto | null;
  roles: RoleDto[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);

  const initializedForUserRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (!user) {
      initializedForUserRef.current = null;
      return;
    }
    if (initializedForUserRef.current === user.id) {
      return;
    }
    if (user.roleIds?.length) {
      setSelectedIds(user.roleIds);
      initializedForUserRef.current = user.id;
    } else if (roles.length > 0) {
      const codes = new Set(user.roles ?? user.roleCodes ?? []);
      setSelectedIds(roles.filter((r) => codes.has(r.code)).map((r) => r.id));
      initializedForUserRef.current = user.id;
    }
  }, [user, roles]);

  const options: MultiSelectOption<number>[] = React.useMemo(
    () => roles.map((r) => ({ value: r.id, label: r.name, description: r.code })),
    [roles],
  );

  const mutation = useMutation({
    mutationFn: () => usersApi.setRoles(user!.id, selectedIds),
    onSuccess: () => {
      toast.success('User roles updated.');
      onClose();
      queryClient.invalidateQueries({ queryKey: userKeys.all });
      queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (err) => toast.error(formatApiError(err, 'Failed to update roles.')),
  });

  return (
    <Dialog open={Boolean(user)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Roles</DialogTitle>
          <DialogDescription>Select roles granted to @{user?.username}.</DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <MultiSelect
            options={options}
            value={selectedIds}
            onChange={setSelectedIds}
            placeholder="Choose roles..."
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending ? 'Saving...' : 'Save Roles'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
