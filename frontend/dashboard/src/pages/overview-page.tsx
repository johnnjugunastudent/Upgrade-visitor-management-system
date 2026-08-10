import { Link } from 'react-router-dom';
import { Building2, MapPin, Network, Users, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import {
  useDepartments,
  useLocations,
  useOrganizations,
  useUsers,
} from '@/hooks/use-data';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ROLE_LABELS } from '@/types';

export function OverviewPage() {
  const { user } = useAuth();
  const { organizationId } = useOrg();
  const orgs = useOrganizations();
  const locations = useLocations(organizationId ?? undefined);
  const departments = useDepartments();
  const users = useUsers(organizationId ?? undefined);

  const loading = orgs.isLoading || locations.isLoading || users.isLoading;
  const orgName =
    orgs.data?.find((o) => o.id === organizationId)?.name ?? 'your organization';
  const orgLocationIds = new Set((locations.data ?? []).map((l) => l.id));
  const orgDepartmentCount = (departments.data ?? []).filter((d) =>
    orgLocationIds.has(d.locationId),
  ).length;

  const stats = [
    {
      label: 'Organizations',
      value: orgs.data?.length,
      icon: Building2,
      to: '/organizations',
      hint: 'Tenants on this deployment',
    },
    {
      label: 'Locations',
      value: locations.data?.length,
      icon: MapPin,
      to: '/locations',
      hint: orgName,
    },
    {
      label: 'Departments',
      value: orgDepartmentCount,
      icon: Network,
      to: '/departments',
      hint: 'Across all locations',
    },
    {
      label: 'Staff',
      value: users.data?.length,
      icon: Users,
      to: '/users',
      hint: 'Hosts, front desk & more',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.firstName ?? 'there'}`}
        description={`Here's what's happening across ${orgName}.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="group">
            <Card className="transition-colors group-hover:border-primary/40">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                <div className="mt-4">
                  {loading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <p className="text-3xl font-bold tabular-nums">{stat.value ?? '—'}</p>
                  )}
                  <p className="mt-1 text-sm font-medium">{stat.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{stat.hint}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Quick setup checklist</CardTitle>
            <CardDescription>
              The building blocks of your visitor management rollout.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: 'Create an organization', done: (orgs.data?.length ?? 0) > 0, to: '/organizations' },
              { label: 'Add locations with branding', done: (locations.data?.length ?? 0) > 0, to: '/locations' },
              { label: 'Set up departments', done: (departments.data?.length ?? 0) > 0, to: '/departments' },
              { label: 'Invite staff and assign roles', done: (users.data?.length ?? 0) > 0, to: '/users' },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="flex items-center justify-between rounded-lg border px-4 py-3 transition-colors hover:bg-muted/50"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={
                      item.done
                        ? 'flex h-5 w-5 items-center justify-center rounded-full bg-success/15 text-success'
                        : 'flex h-5 w-5 items-center justify-center rounded-full border text-muted-foreground'
                    }
                  >
                    {item.done ? '✓' : ''}
                  </span>
                  <span className="text-sm font-medium">{item.label}</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Your access
            </CardTitle>
            <CardDescription>Current session summary.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-muted-foreground">Name</p>
              <p className="font-medium">{user ? `${user.firstName} ${user.lastName}` : '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Email</p>
              <p className="font-medium">{user?.email ?? '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Role</p>
              <p className="font-medium">{user ? ROLE_LABELS[user.role] : '—'}</p>
            </div>
            <div className="pt-2">
              <Link to="/users">
                <Button variant="outline" className="w-full">
                  Manage staff
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
