import { Loader2, RefreshCw, Siren } from 'lucide-react';
import { useEvacuation } from '@/hooks/use-data';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

interface EvacuationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locationId: string;
  locationName?: string;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * Emergency evacuation list — "who's in the building right now", grouped by
 * department. Read access is granted to SECURITY and FRONT_DESK
 * (GET /api/locations/:id/evacuation) so receptionists can answer an
 * evacuation question when no Security Officer is on shift.
 */
export function EvacuationDialog({ open, onOpenChange, locationId, locationName }: EvacuationDialogProps) {
  const { data, isLoading, isFetching, refetch } = useEvacuation(open ? locationId : '');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Siren className="h-4 w-4 text-destructive" />
            Evacuation list
          </DialogTitle>
          <DialogDescription>
            Who's in the building right now at {locationName ?? 'this location'}. Staff-only
            read — available to Security and Front Desk.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : !data ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Select a location to load the evacuation list.
            </div>
          ) : data.totalCheckedIn === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No visitors are currently checked in at this location.
            </div>
          ) : (
            data.groups.map((group) => (
              <div key={group.departmentName} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold">{group.departmentName}</h4>
                  <Badge variant="muted">{group.visitors.length}</Badge>
                </div>
                <div className="divide-y divide-border rounded-lg border">
                  {group.visitors.map((v) => (
                    <div key={v.fullName} className="flex items-center justify-between px-3 py-2 text-sm">
                      <div>
                        <p className="font-medium">{v.fullName}</p>
                        <p className="text-xs text-muted-foreground">
                          {v.hostName ? `Host: ${v.hostName}` : 'No host assigned'}
                        </p>
                      </div>
                      <span className="tabular-nums text-xs text-muted-foreground">
                        {formatTime(v.checkedInAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <DialogFooter>
          <div className="flex w-full items-center justify-between">
            <Badge variant="destructive">
              {isLoading ? '…' : `${data?.totalCheckedIn ?? 0} in the building`}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Refresh
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
