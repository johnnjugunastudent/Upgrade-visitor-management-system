import { ClipboardCheck } from 'lucide-react';
import { useApprovals } from '@/hooks/use-data';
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

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Pending approvals queue (Phase 5 approval workflow). Front desk gets
 * visibility even though they can't approve — so they can tell a waiting
 * visitor what's happening.
 */
export function FrontDeskApprovalsPage() {
  const { organizationId } = useOrg();
  const { data: approvals, isLoading } = useApprovals(organizationId ?? undefined);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pending approvals"
        description="Visits waiting on the approval workflow."
      />

      <div className="flex items-start gap-3 rounded-lg border border-info/30 bg-info/10 p-4 text-sm">
        <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-info" />
        <p className="text-muted-foreground">
          Read-only for front desk. Approvals are decided by admins — use this queue to keep a
          waiting visitor informed.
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
                  <TableHead>Visitor</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead className="hidden md:table-cell">Department</TableHead>
                  <TableHead>Requested</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!approvals || approvals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No pending approvals right now.
                    </TableCell>
                  </TableRow>
                ) : (
                  approvals.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <p className="font-medium">{a.visitorName}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.email}
                          {a.company ? ` · ${a.company}` : ''}
                        </p>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{a.purpose}</TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {a.departmentName ?? '—'}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {formatDate(a.requestedAt)}
                      </TableCell>
                      <TableCell>
                        {a.status === 'PENDING' ? (
                          <Badge variant="warning">Pending</Badge>
                        ) : a.status === 'APPROVED' ? (
                          <Badge variant="success">Approved</Badge>
                        ) : (
                          <Badge variant="destructive">Denied</Badge>
                        )}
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
