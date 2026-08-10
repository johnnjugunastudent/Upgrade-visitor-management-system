import * as React from 'react';
import { Plus, Pencil, Trash2, Network, MoreHorizontal, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateDepartment,
  useDeleteDepartment,
  useDepartments,
  useUpdateDepartment,
  useUpdateUser,
  useLocations,
  useUsers,
} from '@/hooks/use-data';
import { useOrg } from '@/context/org-context';
import { PageHeader } from '@/components/layout/page-header';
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
import type { Department, DepartmentInput } from '@/types';

interface FormState {
  name: string;
  code: string;
  description: string;
}

const emptyForm: FormState = { name: '', code: '', description: '' };

function DeptFormDialog({
  open,
  onOpenChange,
  department,
  locationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: Department | null;
  locationId: string | null;
}) {
  const createDept = useCreateDepartment();
  const updateDept = useUpdateDepartment();
  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setForm(
        department
          ? {
              name: department.name,
              code: department.code,
              description: department.description,
            }
          : emptyForm,
      );
    }
  }, [open, department]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId && !department) {
      toast.error('Select a location first.');
      return;
    }
    setSubmitting(true);
    const input: DepartmentInput = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
    };
    try {
      if (department) {
        await updateDept.mutateAsync({ id: department.id, input });
        toast.success('Department updated.');
      } else {
        await createDept.mutateAsync({ locationId: locationId!, input });
        toast.success('Department created.');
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
          <DialogTitle>{department ? 'Edit department' : 'New department'}</DialogTitle>
          <DialogDescription>
            Visitors select a department when checking in; its hosts get notified.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dept-name">Name</Label>
            <Input
              id="dept-name"
              required
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  code: f.code || e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase(),
                }))
              }
              placeholder="Human Resources"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dept-code">Code</Label>
            <Input
              id="dept-code"
              required
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="HR"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dept-desc">Description</Label>
            <Input
              id="dept-desc"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Recruitment, onboarding, and employee relations"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : department ? 'Save changes' : 'Create department'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssignHostsDialog({
  department,
  onClose,
}: {
  department: Department;
  onClose: () => void;
}) {
  const { data: users, isLoading } = useUsers();
  const updateUser = useUpdateUser();
  const [selected, setSelected] = React.useState<string[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Hydrate selection from the current assignments exactly once, when the
  // dialog opens with users loaded. Refetches (e.g. mid-save invalidations)
  // must NOT clobber the user's in-progress toggles.
  React.useEffect(() => {
    if (!hydrated && users) {
      setSelected(users.filter((u) => u.departmentId === department.id).map((u) => u.id));
      setHydrated(true);
    }
  }, [users, hydrated, department.id]);

  const eligible = (users ?? []).filter(
    (u) =>
      u.role === 'HOST' ||
      u.role === 'DEPARTMENT_MANAGER' ||
      u.departmentId === department.id,
  );

  const toggle = (userId: string) => {
    setSelected((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const current = (users ?? []).filter((u) => u.departmentId === department.id);
    const toAdd = (users ?? []).filter((u) => selected.includes(u.id) && u.departmentId !== department.id);
    const toRemove = current.filter((u) => !selected.includes(u.id));
    try {
      const ops = [
        ...toAdd.map((u) =>
          updateUser.mutateAsync({ id: u.id, input: { ...u, departmentId: department.id } }),
        ),
        ...toRemove.map((u) =>
          updateUser.mutateAsync({ id: u.id, input: { ...u, departmentId: null } }),
        ),
      ];
      await Promise.all(ops);
      toast.success('Host assignments updated.');
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign hosts to {department.name}</DialogTitle>
          <DialogDescription>
            Hosts in this department are notified when a visitor checks in to it.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
          {isLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : eligible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No eligible staff yet. Create users with the Host role first.
            </p>
          ) : (
            eligible.map((u) => {
              const checked = selected.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => toggle(u.id)}
                  className={
                    checked
                      ? 'flex w-full items-center gap-3 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-left'
                      : 'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted/50'
                  }
                >
                  <span
                    className={
                      checked
                        ? 'flex h-4 w-4 items-center justify-center rounded border-primary bg-primary text-primary-foreground'
                        : 'flex h-4 w-4 items-center justify-center rounded border'
                    }
                  >
                    {checked ? '✓' : ''}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {u.firstName} {u.lastName}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save assignments'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DepartmentsPage() {
  const { organizationId } = useOrg();
  const { data: locations } = useLocations(organizationId ?? undefined);
  const [locationId, setLocationId] = React.useState<string | undefined>(undefined);
  const { data: departments, isLoading } = useDepartments(locationId);
  const deleteDept = useDeleteDepartment();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Department | null>(null);
  const [assigning, setAssigning] = React.useState<Department | null>(null);
  const { data: users } = useUsers(organizationId ?? undefined);

  // Default to the first location of the selected org; reset when the org
  // switches (locationId may point at another org's location).
  React.useEffect(() => {
    if (!locations || locations.length === 0) {
      setLocationId(undefined);
    } else if (!locationId || !locations.some((l) => l.id === locationId)) {
      setLocationId(locations[0].id);
    }
  }, [locations, locationId]);

  const hostCount = (dept: Department) =>
    (users ?? []).filter((u) => u.departmentId === dept.id).length;

  const handleDelete = async (dept: Department) => {
    if (!window.confirm(`Delete "${dept.name}"? Staff will be unassigned from this department.`)) {
      return;
    }
    try {
      await deleteDept.mutateAsync(dept.id);
      toast.success('Department deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const selectedLocationName = locations?.find((l) => l.id === locationId)?.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Visitors pick a department when checking in — its hosts get notified."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={locationId ?? ''}
              onValueChange={(v) => setLocationId(v || undefined)}
            >
              <SelectTrigger className="w-44 sm:w-56">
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
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
              disabled={!locationId}
              title={locationId ? undefined : 'Select a location first'}
            >
              <Plus className="h-4 w-4" />
              New department
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{selectedLocationName ?? 'Departments'}</CardTitle>
          <CardDescription>Manage the departments at this location and their host assignments.</CardDescription>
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
                  <TableHead>Department</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="hidden md:table-cell">Description</TableHead>
                  <TableHead>Hosts</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!departments || departments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      {locationId
                        ? 'No departments yet at this location.'
                        : 'Select a location to see its departments.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  departments.map((dept) => (
                    <TableRow key={dept.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Network className="h-4 w-4" />
                          </div>
                          <p className="font-medium">{dept.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{dept.code}</code>
                      </TableCell>
                      <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell">
                        {dept.description || '—'}
                      </TableCell>
                      <TableCell>
                        <button
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                          onClick={() => setAssigning(dept)}
                        >
                          <Users className="h-3.5 w-3.5" />
                          {hostCount(dept)}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="Actions">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setAssigning(dept)}>
                              <Users className="h-4 w-4" />
                              Assign hosts
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setEditing(dept);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => handleDelete(dept)}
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

      <DeptFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        department={editing}
        locationId={locationId ?? null}
      />

      {assigning ? (
        <AssignHostsDialog department={assigning} onClose={() => setAssigning(null)} />
      ) : null}
    </div>
  );
}
