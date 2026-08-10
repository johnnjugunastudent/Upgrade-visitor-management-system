import * as React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  Check,
  Clock,
  Loader2,
  ScrollText,
  Search,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import {
  useAuditLogs,
  useCheckInVisit,
  useCheckOutVisit,
  useDepartments,
  useLocations,
  useUsers,
  useVisits,
} from '@/hooks/use-data';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { PhotoDialog } from '@/components/front-desk/photo-dialog';
import { WalkInCheckinDialog } from '@/components/front-desk/walkin-checkin-dialog';
import { PERFORMED_BY_ROLE_LABELS, roleToPerformedByRole, type Visit } from '@/types';

type BoardTab = 'ALL' | 'EXPECTED' | 'CHECKED_IN' | 'OVERDUE' | 'CHECKED_OUT';

/** A checked-in visit is "overdue" past its expected checkout or unusually long. */
const OVERDUE_AFTER_MS = 4 * 3_600_000;

function isOverdue(v: Visit): boolean {
  if (v.status !== 'CHECKED_IN') return false;
  const now = Date.now();
  const pastExpiry = new Date(v.expiresAt).getTime() < now;
  const longVisit = v.timeIn ? now - new Date(v.timeIn).getTime() > OVERDUE_AFTER_MS : false;
  return pastExpiry || longVisit;
}

function formatTime(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  VISIT_CHECKED_IN: 'Checked in',
  VISIT_CHECKED_OUT: 'Checked out',
  VISIT_MANUAL_CHECKIN: 'Walk-in check-in',
  VISIT_PHOTO_ADDED: 'Photo added',
  DELIVERY_LOGGED: 'Package logged',
  DELIVERY_PICKED_UP: 'Pickup confirmed',
};

/**
 * Front Desk (receptionist) live visitor board — the primary/default screen
 * for the FRONT_DESK role. Expected / checked-in / overdue visitors update
 * in real time (mock: interval polling; production: Socket.IO events), with
 * a one-click check-out on every checked-in row and quick actions for photos.
 */
export function FrontDeskPage() {
  const { user } = useAuth();
  const { organizationId } = useOrg();
  const [search, setSearch] = React.useState('');
  const [tab, setTab] = React.useState<BoardTab>('ALL');
  const [locationFilter, setLocationFilter] = React.useState<string>(user?.locationId ?? 'ALL');
  const [walkInOpen, setWalkInOpen] = React.useState(false);
  const [photoVisit, setPhotoVisit] = React.useState<Visit | null>(null);
  const [actingId, setActingId] = React.useState<string | null>(null);

  const { data: visits, isLoading } = useVisits(
    organizationId ?? undefined,
    locationFilter === 'ALL' ? undefined : locationFilter,
    { refetchInterval: 10_000 }, // mock real-time — no manual refresh needed
  );
  const { data: locations } = useLocations(organizationId ?? undefined);
  const { data: departments } = useDepartments();
  const { data: users } = useUsers(organizationId ?? undefined);
  const { data: auditLogs } = useAuditLogs(organizationId ?? undefined);
  const checkInVisit = useCheckInVisit();
  const checkOutVisit = useCheckOutVisit();

  const performedByRole = user ? roleToPerformedByRole(user.role) : 'FRONT_DESK';

  // Only resolve names within the selected org's locations (no cross-tenant leaks).
  const orgLocationIds = new Set((locations ?? []).map((l) => l.id));
  const deptName = (id: string | null) =>
    (departments ?? []).find((d) => d.id === id && orgLocationIds.has(d.locationId))?.name ?? '—';
  const hostName = (id: string | null) => {
    const u = (users ?? []).find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : '—';
  };

  const expected = (visits ?? []).filter((v) => v.status === 'EXPECTED');
  const checkedIn = (visits ?? []).filter((v) => v.status === 'CHECKED_IN');
  const overdue = checkedIn.filter(isOverdue);
  const checkedOut = (visits ?? []).filter((v) => v.status === 'CHECKED_OUT');

  const rows = (visits ?? []).map((v) => ({ visit: v, overdue: isOverdue(v) }));
  const filtered = rows.filter(({ visit: v, overdue: o }) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.fullName.toLowerCase().includes(q) ||
      v.company?.toLowerCase().includes(q) ||
      v.email.toLowerCase().includes(q) ||
      v.purpose?.toLowerCase().includes(q);
    let matchesTab = true;
    if (tab === 'EXPECTED') matchesTab = v.status === 'EXPECTED';
    else if (tab === 'CHECKED_IN') matchesTab = v.status === 'CHECKED_IN' && !o;
    else if (tab === 'OVERDUE') matchesTab = o;
    else if (tab === 'CHECKED_OUT') matchesTab = v.status === 'CHECKED_OUT';
    return matchesSearch && matchesTab;
  });

  const TABS: { key: BoardTab; label: string; count: number }[] = [
    { key: 'ALL', label: 'All', count: (visits ?? []).length },
    { key: 'EXPECTED', label: 'Expected', count: expected.length },
    { key: 'CHECKED_IN', label: 'Checked in', count: checkedIn.length - overdue.length },
    { key: 'OVERDUE', label: 'Overdue', count: overdue.length },
    { key: 'CHECKED_OUT', label: 'Checked out', count: checkedOut.length },
  ];

  const runCheckIn = async (v: Visit) => {
    if (actingId) return;
    setActingId(v.id);
    try {
      await checkInVisit.mutateAsync({ id: v.id, performedByRole });
      toast.success(`${v.fullName} checked in.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-in failed.');
    } finally {
      setActingId(null);
    }
  };

  const runCheckOut = async (v: Visit) => {
    if (actingId) return;
    setActingId(v.id);
    try {
      await checkOutVisit.mutateAsync({ id: v.id, performedByRole });
      toast.success(`${v.fullName} checked out.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-out failed.');
    } finally {
      setActingId(null);
    }
  };

  const activeLocationId = locationFilter === 'ALL' ? (locations?.[0]?.id ?? '') : locationFilter;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live visitor board"
        description="Expected, checked-in, and overdue visitors — updated live."
        actions={
          <Button onClick={() => setWalkInOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Check in a visitor
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          {/* Live indicator + filters */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Live — auto-refreshing
            </div>
            <div className="flex flex-1 flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search visitors…"
                  className="pl-9"
                />
              </div>
              <Select
                value={locationFilter}
                onValueChange={setLocationFilter}
                disabled={!locations || locations.length === 0}
              >
                <SelectTrigger className="sm:w-56">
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
          </div>

          {/* Section tabs: Expected / Checked-in / Overdue */}
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                  tab === t.key
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border hover:bg-muted/60',
                )}
              >
                {t.label}
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-xs tabular-nums',
                    tab === t.key ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {t.count}
                </span>
              </button>
            ))}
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
                  <TableHead>Host / Department</TableHead>
                  <TableHead>Checked in</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Photo</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      {search
                        ? 'No visitors match your search.'
                        : tab === 'ALL'
                          ? 'No visitors at this location yet.'
                          : 'Nothing in this view right now.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map(({ visit: v, overdue: o }) => {
                    const pending = actingId === v.id;
                    return (
                      <TableRow key={v.id}>
                        <TableCell>
                          <p className="font-medium">{v.fullName}</p>
                          <p className="text-xs text-muted-foreground">
                            {v.company ? `${v.company} · ` : ''}
                            {v.purpose ?? 'No purpose recorded'}
                          </p>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          <p>{hostName(v.hostId)}</p>
                          <p className="text-xs">{deptName(v.departmentId)}</p>
                        </TableCell>
                        <TableCell>
                          <span className="tabular-nums">{formatTime(v.timeIn)}</span>
                        </TableCell>
                        <TableCell>
                          {v.status === 'CHECKED_IN' && o ? (
                            <Badge variant="warning">
                              <Clock className="h-3 w-3" />
                              Overdue
                            </Badge>
                          ) : v.status === 'CHECKED_IN' ? (
                            <Badge variant="success">Checked in</Badge>
                          ) : v.status === 'EXPECTED' ? (
                            <Badge variant="info">Expected</Badge>
                          ) : v.status === 'DENIED' ? (
                            <Badge variant="destructive">Denied</Badge>
                          ) : (
                            <Badge variant="muted">Checked out</Badge>
                          )}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {v.photoStatus === 'placeholder' && v.status !== 'DENIED' ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-primary"
                              onClick={() => setPhotoVisit(v)}
                            >
                              <Camera className="h-4 w-4" />
                              Add
                            </Button>
                          ) : (
                            <span className="flex items-center gap-1.5 text-xs text-success">
                              <Check className="h-3.5 w-3.5" />
                              On file
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {v.status === 'EXPECTED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-success hover:text-success"
                              disabled={pending}
                              onClick={() => void runCheckIn(v)}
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
                            <Button size="sm" disabled={pending} onClick={() => void runCheckOut(v)}>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ScrollText className="h-4 w-4 text-muted-foreground" />
            Recent activity
          </CardTitle>
          <CardDescription>
            Every check-in/check-out is audit-tagged with the role that performed it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {auditLogs && auditLogs.length > 0 ? (
            <ul className="divide-y divide-border">
              {auditLogs.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">
                      {AUDIT_ACTION_LABELS[a.action] ?? a.action}
                    </span>
                    <Badge variant="muted" className="shrink-0">
                      {PERFORMED_BY_ROLE_LABELS[a.performedByRole]}
                    </Badge>
                  </div>
                  <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                    {formatTime(a.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No activity yet — actions you take will appear here with their audit tag.
            </p>
          )}
        </CardContent>
      </Card>

      <WalkInCheckinDialog
        open={walkInOpen}
        onOpenChange={setWalkInOpen}
        locationId={activeLocationId}
      />
      <PhotoDialog
        visit={photoVisit}
        onOpenChange={(open) => {
          if (!open) setPhotoVisit(null);
        }}
      />
    </div>
  );
}
