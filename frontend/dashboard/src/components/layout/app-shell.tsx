import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  CircleUserRound,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  MapPin,
  Network,
  Package,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/auth-context';
import { useOrg } from '@/context/org-context';
import { useOrganizations } from '@/hooks/use-data';
import {
  Avatar,
  AvatarFallback,
} from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ROLE_LABELS } from '@/types';

const ADMIN_NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/visitors', label: 'Visitors', icon: UserCheck, end: false },
  { to: '/organizations', label: 'Organizations', icon: Building2, end: false },
  { to: '/locations', label: 'Locations', icon: MapPin, end: false },
  { to: '/departments', label: 'Departments', icon: Network, end: false },
  { to: '/users', label: 'Users', icon: Users, end: false },
];

// Front Desk (receptionist) gets a purpose-built, simplified navigation —
// no analytics, integrations, or org/settings management.
const FRONT_DESK_NAV_ITEMS = [
  { to: '/front-desk', label: 'Live Board', icon: LayoutDashboard, end: true },
  { to: '/front-desk/approvals', label: 'Approvals', icon: ClipboardCheck, end: false },
  { to: '/front-desk/deliveries', label: 'Deliveries', icon: Package, end: false },
];

// Hosts, department managers, and security officers land on the visitor log
// and never see the admin-only pages (organizations/locations/departments/users).
const STAFF_NAV_ITEMS = [
  { to: '/visitors', label: 'Visitors', icon: UserCheck, end: false },
];

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { organizationId, setOrganizationId } = useOrg();
  const { data: orgs } = useOrganizations();
  const navigate = useNavigate();

  const isFrontDesk = user?.role === 'FRONT_DESK';
  const isAdmin = user?.role === 'ADMIN';
  const navItems = isFrontDesk
    ? FRONT_DESK_NAV_ITEMS
    : isAdmin
      ? ADMIN_NAV_ITEMS
      : STAFF_NAV_ITEMS;
  const displayName = user ? `${user.firstName} ${user.lastName}` : '';
  const roleLabel = user ? ROLE_LABELS[user.role] : '';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 flex w-16 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:w-60">
        <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-sm font-bold leading-tight">VMS Control</p>
            <p className="truncate text-[11px] text-sidebar-foreground/60">
              {isFrontDesk ? 'Front Desk' : 'Admin Dashboard'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                )
              }
            >
              <item.icon className="h-5 w-5 shrink-0" />
              <span className="hidden md:inline">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-sidebar-border p-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-sidebar-accent/60">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                    {user ? initials(displayName) : '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden min-w-0 flex-1 md:block">
                  <p className="truncate text-sm font-medium leading-tight">{displayName}</p>
                  <p className="truncate text-[11px] text-sidebar-foreground/60">{roleLabel}</p>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-56">
              <DropdownMenuLabel>
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs font-normal text-muted-foreground">{user?.email}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col pl-16 md:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CircleUserRound className="h-4 w-4" />
            <span className="hidden sm:inline">Signed in as</span>
            <span className="font-medium text-foreground">{displayName}</span>
          </div>
          <div className="flex items-center gap-3">
            <Select value={organizationId ?? undefined} onValueChange={(v) => setOrganizationId(v)}>
              <SelectTrigger className="h-8 w-44 text-xs sm:w-56 sm:text-sm">
                <SelectValue placeholder="Select organization" />
              </SelectTrigger>
              <SelectContent>
                {orgs?.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
