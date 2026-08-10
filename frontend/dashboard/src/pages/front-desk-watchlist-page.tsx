import { ShieldAlert } from 'lucide-react';
import { useWatchlist } from '@/hooks/use-data';
import { useOrg } from '@/context/org-context';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { WatchlistEntry } from '@/types';

const severityVariant: Record<WatchlistEntry['severity'], 'destructive' | 'warning' | 'info'> = {
  HIGH: 'destructive',
  MEDIUM: 'warning',
  LOW: 'info',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Watchlist alerts — the "silent alert to security" from the Watchlist &
 * Security architecture decision. Staff-facing only: it never blocks the
 * visitor's own kiosk flow ("notify, don't block").
 */
export function FrontDeskWatchlistPage() {
  const { organizationId } = useOrg();
  const { data: entries, isLoading } = useWatchlist(organizationId ?? undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Watchlist alerts"
        description="Flagged names and emails — for the front desk and security to act on."
      />

      <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <p className="text-muted-foreground">
          Staff-facing alert only. Per the "notify, don't block" design, a flagged visitor's
          kiosk check-in is never interrupted — use this list to verify identity or contact
          security.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4 p-0">
          {isLoading ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden sm:table-cell">Email</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead className="hidden md:table-cell">Flagged</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!entries || entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No watchlist entries. Clear.
                    </TableCell>
                  </TableRow>
                ) : (
                  entries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.name}</TableCell>
                      <TableCell className="hidden text-muted-foreground sm:table-cell">
                        {e.email ?? '—'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{e.reason}</TableCell>
                      <TableCell>
                        <Badge variant={severityVariant[e.severity]}>{e.severity}</Badge>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {formatDate(e.flaggedAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
