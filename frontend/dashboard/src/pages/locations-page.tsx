import * as React from 'react';
import { Plus, Pencil, Trash2, MapPin, MoreHorizontal, Clock } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCreateLocation,
  useDeleteLocation,
  useLocations,
  useOrganizations,
  useUpdateLocation,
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
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Location, LocationInput } from '@/types';

const BRAND_COLORS = [
  '#4f46e5',
  '#0d9488',
  '#e11d48',
  '#d97706',
  '#16a34a',
  '#2563eb',
  '#9333ea',
  '#64748b',
];

interface FormState {
  name: string;
  address: string;
  timezone: string;
  brandColor: string;
}

const emptyForm: FormState = {
  name: '',
  address: '',
  timezone: 'America/Los_Angeles',
  brandColor: BRAND_COLORS[0],
};

function LocationFormDialog({
  open,
  onOpenChange,
  location,
  organizationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  location: Location | null;
  organizationId: string | null;
}) {
  const createLoc = useCreateLocation();
  const updateLoc = useUpdateLocation();
  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setForm(
        location
          ? {
              name: location.name,
              address: location.address,
              timezone: location.timezone,
              brandColor: location.brandColor,
            }
          : emptyForm,
      );
    }
  }, [open, location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId && !location) {
      toast.error('Select an organization first.');
      return;
    }
    setSubmitting(true);
    const input: LocationInput = {
      name: form.name.trim(),
      address: form.address.trim(),
      timezone: form.timezone,
      brandColor: form.brandColor,
    };
    try {
      if (location) {
        await updateLoc.mutateAsync({ id: location.id, input });
        toast.success('Location updated.');
      } else {
        await createLoc.mutateAsync({ organizationId: organizationId!, input });
        toast.success('Location created.');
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
          <DialogTitle>{location ? 'Edit location' : 'New location'}</DialogTitle>
          <DialogDescription>
            Each location can have its own branding and working hours.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="loc-name">Name</Label>
            <Input
              id="loc-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="HQ — Downtown"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loc-address">Address</Label>
            <Input
              id="loc-address"
              required
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="100 Market Street, San Francisco, CA"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loc-tz">Timezone</Label>
            <Input
              id="loc-tz"
              required
              value={form.timezone}
              onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
              placeholder="America/Los_Angeles"
            />
          </div>
          <div className="space-y-2">
            <Label>Brand color</Label>
            <div className="flex flex-wrap gap-2">
              {BRAND_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, brandColor: color }))}
                  className={
                    form.brandColor === color
                      ? 'h-8 w-8 rounded-full ring-2 ring-ring ring-offset-2'
                      : 'h-8 w-8 rounded-full ring-1 ring-border transition-transform hover:scale-110'
                  }
                  style={{ backgroundColor: color }}
                  aria-label={`Brand color ${color}`}
                />
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : location ? 'Save changes' : 'Create location'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LocationsPage() {
  const { organizationId } = useOrg();
  const { data: locations, isLoading } = useLocations(organizationId ?? undefined);
  const { data: orgs } = useOrganizations();
  const deleteLoc = useDeleteLocation();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Location | null>(null);

  const orgName = orgs?.find((o) => o.id === organizationId)?.name;

  const handleDelete = async (loc: Location) => {
    if (!window.confirm(`Delete "${loc.name}"? This removes its departments and any staff assigned to this location.`)) {
      return;
    }
    try {
      await deleteLoc.mutateAsync(loc.id);
      toast.success('Location deleted.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Locations"
        description={orgName ? `Physical sites belonging to ${orgName}.` : 'Physical sites for the selected organization.'}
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
            New location
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Locations</CardTitle>
          <CardDescription>Each location can have its own branding, departments, and hours.</CardDescription>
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
                  <TableHead>Location</TableHead>
                  <TableHead className="hidden md:table-cell">Address</TableHead>
                  <TableHead>Timezone</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!locations || locations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                      {organizationId
                        ? 'No locations yet. Create your first one.'
                        : 'Select an organization to see its locations.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  locations.map((loc) => (
                    <TableRow key={loc.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: loc.brandColor }}
                          >
                            <MapPin className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium">{loc.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {loc.address}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {loc.address}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          {loc.timezone}
                        </span>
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
                                setEditing(loc);
                                setDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => handleDelete(loc)}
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

      <LocationFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        location={editing}
        organizationId={organizationId}
      />
    </div>
  );
}
