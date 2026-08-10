import * as React from 'react';
import { Camera, Loader2, Package, PackageCheck, PackagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import {
  useConfirmPickup,
  useDeliveries,
  useLocations,
  useLogDelivery,
} from '@/hooks/use-data';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { roleToPerformedByRole } from '@/types';

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Deliveries for the front desk: log a new package (carrier, recipient,
 * optional tracking) and confirm pending pickups.
 */
export function FrontDeskDeliveriesPage() {
  const { user } = useAuth();
  const { organizationId } = useOrg();
  const [locationId, setLocationId] = React.useState<string>(user?.locationId ?? '');
  const [carrier, setCarrier] = React.useState('');
  const [recipientName, setRecipientName] = React.useState('');
  const [trackingNumber, setTrackingNumber] = React.useState('');
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);

  const { data: locations } = useLocations(organizationId ?? undefined);
  const { data: deliveries, isLoading } = useDeliveries(organizationId ?? undefined);
  const logDelivery = useLogDelivery();
  const confirmPickup = useConfirmPickup();

  const performedByRole = user ? roleToPerformedByRole(user.role) : 'FRONT_DESK';
  const pending = (deliveries ?? []).filter((d) => d.status === 'PENDING_PICKUP');
  const pickedUp = (deliveries ?? []).filter((d) => d.status === 'PICKED_UP');

  const effectiveLocationId = locationId || locations?.[0]?.id;

  const handlePhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !effectiveLocationId) {
      toast.error('Select an organization and location first.');
      return;
    }
    if (!carrier.trim() || !recipientName.trim()) {
      toast.error('Carrier and recipient are required.');
      return;
    }
    try {
      await logDelivery.mutateAsync({
        organizationId,
        locationId: effectiveLocationId,
        input: {
          carrier: carrier.trim(),
          recipientName: recipientName.trim(),
          trackingNumber: trackingNumber.trim() || undefined,
          photo: !!photoPreview,
        },
        performedByRole,
      });
      toast.success(`Package from ${carrier.trim()} logged — recipient will be notified.`);
      setCarrier('');
      setRecipientName('');
      setTrackingNumber('');
      setPhotoPreview(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to log the package.');
    }
  };

  const handleConfirm = async (id: string, recipient: string) => {
    try {
      await confirmPickup.mutateAsync({ id, performedByRole });
      toast.success(`Pickup confirmed for ${recipient}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not confirm pickup.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deliveries"
        description="Log incoming packages and confirm pickups."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Pending pickups */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Pending pickups
            </CardTitle>
            <CardDescription>
              {pending.length} package{pending.length === 1 ? '' : 's'} waiting for their recipient.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : pending.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No pending pickups. Log the next package on the right.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Carrier</TableHead>
                    <TableHead className="hidden md:table-cell">Delivered</TableHead>
                    <TableHead className="hidden lg:table-cell">Tracking</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pending.map((d) => {
                    const acting = confirmPickup.isPending;
                    return (
                      <TableRow key={d.id}>
                        <TableCell>
                          <p className="font-medium">{d.recipientName}</p>
                          <p className="text-xs text-muted-foreground">{d.carrier}</p>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{d.carrier}</TableCell>
                        <TableCell className="hidden tabular-nums text-muted-foreground md:table-cell">
                          {formatTime(d.deliveredAt)}
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs text-muted-foreground lg:table-cell">
                          {d.trackingNumber ?? '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" disabled={acting} onClick={() => void handleConfirm(d.id, d.recipientName)}>
                            {acting ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <PackageCheck className="h-4 w-4" />
                            )}
                            Confirm pickup
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}

            {pickedUp.length > 0 && (
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="muted">{pickedUp.length} picked up recently</Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Log a package */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PackagePlus className="h-4 w-4 text-primary" />
              Log a package
            </CardTitle>
            <CardDescription>Carrier, recipient, and optional tracking number.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleLog(e)} className="space-y-4">
              <div className="space-y-2">
                <Label>Location</Label>
                <Select
                  value={effectiveLocationId}
                  onValueChange={setLocationId}
                  disabled={!locations || locations.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select location" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations?.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dlv-carrier">Carrier *</Label>
                <Input
                  id="dlv-carrier"
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  placeholder="e.g. FedEx, UPS, DHL"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dlv-recipient">Recipient *</Label>
                <Input
                  id="dlv-recipient"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Who is this for?"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dlv-tracking">Tracking number</Label>
                <Input
                  id="dlv-tracking"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-2">
                <Label>Package label photo</Label>
                <div className="flex items-center gap-3">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Package label preview"
                      className="h-14 w-14 rounded-md border object-cover"
                    />
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => photoInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" />
                    {photoPreview ? 'Replace photo' : 'Attach photo'}
                  </Button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhoto(e.target.files?.[0])}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={logDelivery.isPending}>
                {logDelivery.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <PackagePlus className="h-4 w-4" />
                )}
                {logDelivery.isPending ? 'Logging…' : 'Log package'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
