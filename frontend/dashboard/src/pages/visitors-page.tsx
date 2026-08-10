import * as React from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import {
  useCheckInVisit,
  useCheckOutVisit,
  useDepartments,
  useLocations,
  useUsers,
  useVisits,
} from '@/hooks/use-data';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { roleToPerformedByRole, VISIT_STATUS_LABELS, type Visit, type VisitStatus } from '@/types';

const statusBadgeVariant: Record<VisitStatus, 'info' | 'success' | 'muted' | 'destructive'> = {
  EXPECTED: 'info',
  CHECKED_IN: 'success',
  CHECKED_OUT: 'muted',
  DENIED: 'destructive',
};

const ALL_STATUSES: VisitStatus[] = ['EXPECTED', 'CHECKED_IN', 'CHECKED_OUT', 'DENIED'];

function formatTime(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatDay(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function VisitorsPage() {
  const { user } = useAuth();
  const { organizationId } = useOrg();
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | VisitStatus>('ALL');
  const [locationFilter, setLocationFilter] = React.useState('ALL');
  const [actingId, setActingId] = React.useState<string | null>(null);

  const { data: visits, isLoading } = useVisits(
    organizationId ?? undefined,
    locationFilter === 'ALL' ? undefined : locationFilter,
  );
  const { data: locations } = useLocations(organizationId ?? undefined);
  const { data: departments } = useDepartments();
  const { data: users } = useUsers(organizationId ?? undefined);
  const checkInVisit = useCheckInVisit();
  const checkOutVisit = useCheckOutVisit();

  // Only resolve names within the selected org's locations (avoids leaking
  // other tenants' names into this org's table).
  const orgLocationIds = new Set((locations ?? []).map((l) => l.id));
  const deptName = (id: string | null) =>
    (departments ?? []).find((d) => d.id === id && orgLocationIds.has(d.locationId))?.name ?? '—';
  const hostName = (id: string | null) => {
    const u = (users ?? []).find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : '—';
  };

  const filtered = (visits ?? []).filter((v) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.fullName.toLowerCase().includes(q) ||
      v.company?.toLowerCase().includes(q) ||
      v.email.toLowerCase().includes(q) ||
      v.purpose?.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = {
    expected: visits?.filter((v) => v.status === 'EXPECTED').length ?? 0,
    checkedIn: visits?.filter((v) => v.status === 'CHECKED_IN').length ?? 0,
    total: visits?.length ?? 0,
  };

  const runAction = async (v: Visit, action: 'in' | 'out') => {
    if (actingId) return;
    setActingId(v.id);
    const performedByRole = user ? roleToPerformedByRole(user.role) : 'FRONT_DESK';
    try {
      if (action === 'in') {
        await checkInVisit.mutateAsync({ id: v.id, performedByRole });
        toast.success(`${v.fullName} checked in.`);
      } else {
        await checkOutVisit.mutateAsync({ id: v.id, performedByRole });
        toast.success(`${v.fullName} checked out.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visitors"
        description="The visitor log — search, filter, and manage check-ins from the front desk."
      />

      <Card>
        <CardHeader>
          <CardTitle>Visitor log</CardTitle>
          <CardDescription>
            Check visitors in when they arrive and out when they leave.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, company, email, or purpose…"
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'ALL' | VisitStatus)}
            >
              <SelectTrigger className="w-full lg:w-44">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                {ALL_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {VISIT_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={locationFilter}
              onValueChange={setLocationFilter}
              disabled={!locations || locations.length === 0}
            >
              <SelectTrigger className="w-full lg:w-48">
                <SelectValue placeholder="All locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All locations</SelectItem>
                {locations?.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status summary */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">{stats.checkedIn} in the building now</Badge>
            <Badge variant="info">{stats.expected} expected</Badge>
            <Badge variant="muted">{stats.total} total</Badge>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Visitor</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="hidden xl:table-cell">Host</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Arrived</TableHead>
                  <TableHead className="hidden lg:table-cell">Left</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!filtered || filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      {search || statusFilter !== 'ALL' || locationFilter !== 'ALL'
                        ? 'No visitors match your filters.'
                        : organizationId
                          ? 'No visitors yet. Check-ins made at the kiosk will appear here.'
                          : 'Select an organization to see its visitor log.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((v) => {
                    const pending = actingId === v.id;
                    return (
                      <TableRow key={v.id}>
                        <TableCell>
                          <p className="font-medium">{v.fullName}</p>
                          <p className="text-xs text-muted-foreground">
                            {v.company ? `${v.company} · ` : ''}
                            {v.purpose}
                          </p>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {deptName(v.departmentId)}
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground xl:table-cell">
                          {hostName(v.hostId)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusBadgeVariant[v.status]}>
                            {VISIT_STATUS_LABELS[v.status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="tabular-nums">{formatTime(v.timeIn)}</span>
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            {' '}
                            {v.timeIn ? formatDay(v.timeIn) : '—'}
                          </span>
                        </TableCell>
                        <TableCell className="hidden tabular-nums text-muted-foreground lg:table-cell">
                          {formatTime(v.timeOut)}
                        </TableCell>
                        <TableCell className="text-right">
                          {v.status === 'EXPECTED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-success hover:text-success"
                              disabled={pending}
                              onClick={() => runAction(v, 'in')}
                            >
                              {pending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <ArrowDownToLine className="h-4 w-4" />
                              )}
                              Check in
                            </Button>
                          )}
                          {v.status === 'CHECKED_IN' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={pending}
                              onClick={() => runAction(v, 'out')}
                            >
                              {pending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <ArrowUpFromLine className="h-4 w-4" />
                              )}
                              Check out
                            </Button>
                          )}
                          {(v.status === 'CHECKED_OUT' || v.status === 'DENIED') && (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
