import * as React from 'react';
import { Plus, Pencil, Trash2, MoreHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateUser,
  useDeleteUser,
  useUpdateUser,
  useUsers,
  useLocations,
  useDepartments,
} from '@/hooks/use-data';
import { useOrg } from '@/context/org-context';
import { PageHeader } from '@/components/layout/page-header';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ROLE_LABELS, type Role, type User, type UserInput } from '@/types';

const ROLES: Role[] = ['ADMIN', 'HOST', 'DEPARTMENT_MANAGER', 'FRONT_DESK', 'SECURITY'];

const roleBadgeVariant: Record<Role, 'default' | 'info' | 'success' | 'warning' | 'muted'> = {
  ADMIN: 'default',
  HOST: 'info',
  DEPARTMENT_MANAGER: 'success',
  FRONT_DESK: 'warning',
  SECURITY: 'muted',
};

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  locationId: string;
  departmentId: string;
  isActive: boolean;
}

function UserFormDialog({
  open,
  onOpenChange,
  user,
  organizationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
  organizationId: string | null;
}) {
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const { data: locations } = useLocations(organizationId ?? undefined);
  const { data: departments } = useDepartments();
  const [form, setForm] = React.useState<FormState>({
    firstName: '',
    lastName: '',
    email: '',
    role: 'HOST',
    locationId: '',
    departmentId: '',
    isActive: true,
  });
  const [submitting, setSubmitting] = React.useState(false);

  const locationDepartments = (departments ?? []).filter(
    (d) => d.locationId === form.locationId,
  );

  React.useEffect(() => {
    if (open) {
      setForm(
        user
          ? {
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              role: user.role,
              locationId: user.locationId,
              departmentId: user.departmentId ?? '',
              isActive: user.isActive,
            }
          : {
              firstName: '',
              lastName: '',
              email: '',
              role: 'HOST',
              locationId: locations?.[0]?.id ?? '',
              departmentId: '',
              isActive: true,
            },
      );
    }
  }, [open, user, locations]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) {
      toast.error('Select an organization first.');
      return;
    }
    setSubmitting(true);
    const input: UserInput = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      role: form.role,
      locationId: form.locationId,
      departmentId: form.departmentId || null,
      isActive: form.isActive,
    };
    try {
      if (user) {
        await updateUser.mutateAsync({ id: user.id, input });
        toast.success('User updated.');
      } else {
        await createUser.mutateAsync({ organizationId, input });
        toast.success('User created.');
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{user ? 'Edit user' : 'New user'}</DialogTitle>
          <DialogDescription>
            Staff accounts control who gets notified and what they can manage.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="user-first">First name</Label>
              <Input
                id="user-first"
                required
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="user-last">Last name</Label>
              <Input
                id="user-last"
                required
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="user-email">Email</Label>
            <Input
              id="user-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="name@company.com"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v as Role }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Location</Label>
            <Select
              value={form.locationId}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, locationId: v, departmentId: '' }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select location" />
              </SelectTrigger>
              <SelectContent>
                {locations?.map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Department</Label>
            <Select
              value={form.departmentId}
              onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v }))}
              disabled={!form.locationId}
            >
              <SelectTrigger>
                <SelectValue placeholder={form.locationId ? 'Select department' : 'Select a location first'} />
              </SelectTrigger>
              <SelectContent>
                {locationDepartments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : user ? 'Save changes' : 'Create user'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UsersPage() {
  const { organizationId } = useOrg();
  const { data: users, isLoading } = useUsers(organizationId ?? undefined);
  const { data: locations } = useLocations(organizationId ?? undefined);
  const { data: departments } = useDepartments();
  const deleteUser = useDeleteUser();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);

  const locName = (id: string) => locations?.find((l) => l.id === id)?.name ?? '—';
  // Only resolve names from departments within the selected org's locations
  // (avoids leaking other tenants' department names into this org's table).
  const orgLocationIds = new Set((locations ?? []).map((l) => l.id));
  const deptName = (id: string | null) =>
    (departments ?? []).find((d) => d.id === id && orgLocationIds.has(d.locationId))?.name ?? '—';

  const handleDelete = async (u: User) => {
    if (!window.confirm(`Delete ${u.firstName} ${u.lastName}? This cannot be undone.`)) {
      return;
    }
    try {
      await deleteUser.mutateAsync(u.id);
      toast.success('User deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Staff accounts, roles, and department assignments."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            disabled={!organizationId}
            title={organizationId ? undefined : 'Select an organization first'}
          >
            <Plus className="h-4 w-4" />
            New user
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>All staff</CardTitle>
          <CardDescription>Hosts are notified when visitors check in to their department.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="hidden lg:table-cell">Location</TableHead>
                  <TableHead className="hidden lg:table-cell">Department</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!users || users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      {organizationId
                        ? 'No users yet. Invite your first team member.'
                        : 'Select an organization to see its staff.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {initials(`${u.firstName} ${u.lastName}`)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{u.firstName} {u.lastName}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={roleBadgeVariant[u.role]}>{ROLE_LABELS[u.role]}</Badge>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {locName(u.locationId)}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {deptName(u.departmentId)}
                      </TableCell>
                      <TableCell>
                        {u.isActive ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="muted">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="Actions">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditing(u);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => handleDelete(u)}
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <UserFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        user={editing}
        organizationId={organizationId}
      />
    </div>
  );
}
