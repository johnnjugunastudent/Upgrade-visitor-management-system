import * as React from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import { useCheckInWalkIn, useDepartments, useUsers } from '@/hooks/use-data';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { roleToPerformedByRole } from '@/types';

interface WalkInCheckinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locationId: string;
}

const EMPTY = {
  fullName: '',
  email: '',
  company: '',
  phone: '',
  departmentId: '',
  hostId: 'all',
  purpose: '',
};

/**
 * Manual check-in for walk-ins without kiosk access. Mirrors the kiosk
 * department → host routing (README Core Features §1 / INSTRUCTIONS §6.7):
 * a specific host gets the notification, otherwise all hosts in the
 * department do, and front desk is the fallback when none are assigned.
 */
export function WalkInCheckinDialog({ open, onOpenChange, locationId }: WalkInCheckinDialogProps) {
  const { user } = useAuth();
  const { organizationId } = useOrg();
  const { data: departments } = useDepartments(locationId);
  const { data: users } = useUsers(organizationId ?? undefined);
  const checkInWalkIn = useCheckInWalkIn();

  const [form, setForm] = React.useState(EMPTY);

  React.useEffect(() => {
    if (open) setForm(EMPTY);
  }, [open]);

  const hosts = (users ?? []).filter(
    (u) =>
      u.departmentId === form.departmentId &&
      u.isActive &&
      (u.role === 'HOST' || u.role === 'DEPARTMENT_MANAGER'),
  );

  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const canSubmit = !!form.fullName.trim() && !!form.departmentId && !checkInWalkIn.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      const result = await checkInWalkIn.mutateAsync({
        input: {
          locationId,
          fullName: form.fullName.trim(),
          email: form.email.trim() || undefined,
          company: form.company.trim() || undefined,
          phone: form.phone.trim() || undefined,
          departmentId: form.departmentId,
          hostId: form.hostId === 'all' ? null : form.hostId,
          purpose: form.purpose.trim() || undefined,
        },
        performedByRole: user ? roleToPerformedByRole(user.role) : 'FRONT_DESK',
      });
      const deptName = departments?.find((d) => d.id === form.departmentId)?.name ?? 'department';
      let route = 'No hosts assigned — front desk notified.';
      if (result.notifiedEveryoneInDepartment) route = `All hosts in ${deptName} notified.`;
      else if (result.routedHosts.length > 0) route = `Host notified: ${result.routedHosts.join(', ')}.`;
      toast.success(`${result.visit.fullName} checked in — ${route}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-primary" />
            Check in a visitor
          </DialogTitle>
          <DialogDescription>
            For walk-ins without kiosk access. Routing matches the kiosk — pick a
            department, then optionally a specific host.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="wci-name">Full name *</Label>
              <Input
                id="wci-name"
                autoFocus
                value={form.fullName}
                onChange={(e) => set('fullName', e.target.value)}
                placeholder="e.g. Jane Doe"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wci-email">Email</Label>
              <Input
                id="wci-email"
                type="email"
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wci-company">Company</Label>
              <Input
                id="wci-company"
                value={form.company}
                onChange={(e) => set('company', e.target.value)}
                placeholder="Their company"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wci-phone">Phone</Label>
              <Input
                id="wci-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Department *</Label>
            <Select
              value={form.departmentId || undefined}
              onValueChange={(v) => {
                set('departmentId', v);
                set('hostId', 'all');
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select department…" />
              </SelectTrigger>
              <SelectContent>
                {(departments ?? []).map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Host (optional)</Label>
            <Select
              value={form.hostId}
              onValueChange={(v) => set('hostId', v)}
              disabled={!form.departmentId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Notify the whole department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Notify the whole department</SelectItem>
                {hosts.map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.firstName} {h.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.departmentId && hosts.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No hosts assigned to this department — the front desk will be notified instead.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="wci-purpose">Purpose of visit</Label>
            <Input
              id="wci-purpose"
              value={form.purpose}
              onChange={(e) => set('purpose', e.target.value)}
              placeholder="e.g. Job interview"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={checkInWalkIn.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={!canSubmit}>
            {checkInWalkIn.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {checkInWalkIn.isPending ? 'Checking in…' : 'Check in'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
