import * as React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '@/context/auth-context';
import { AppShell } from '@/components/layout/app-shell';
import { LoginPage } from '@/pages/login-page';
import { OverviewPage } from '@/pages/overview-page';
import { OrganizationsPage } from '@/pages/organizations-page';
import { LocationsPage } from '@/pages/locations-page';
import { DepartmentsPage } from '@/pages/departments-page';
import { UsersPage } from '@/pages/users-page';
import { VisitorsPage } from '@/pages/visitors-page';
import { FrontDeskPage } from '@/pages/front-desk-page';
import { FrontDeskApprovalsPage } from '@/pages/front-desk-approvals-page';
import { FrontDeskDeliveriesPage } from '@/pages/front-desk-deliveries-page';
import type { Role } from '@/types';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

/**
 * Role gate: FRONT_DESK users get the purpose-built receptionist dashboard;
 * everyone else gets the admin dashboard. Admin-only pages (organizations,
 * locations, departments, users) are restricted to the ADMIN role.
 */
function RoleRoute({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return <Navigate to={user.role === 'FRONT_DESK' ? '/front-desk' : '/'} replace />;
  }
  return <>{children}</>;
}

/** Landing page depends on role — front desk goes straight to their board. */
function HomeEntry() {
  const { user } = useAuth();
  if (user?.role === 'FRONT_DESK') {
    return <Navigate to="/front-desk" replace />;
  }
  if (user?.role === 'ADMIN') {
    return <OverviewPage />;
  }
  // Hosts, department managers, and security officers land on the visitor log.
  return <Navigate to="/visitors" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<HomeEntry />} />

        {/* Front Desk (receptionist) dashboard */}
        <Route
          path="/front-desk"
          element={
            <RoleRoute roles={['FRONT_DESK']}>
              <FrontDeskPage />
            </RoleRoute>
          }
        />
        <Route
          path="/front-desk/approvals"
          element={
            <RoleRoute roles={['FRONT_DESK']}>
              <FrontDeskApprovalsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/front-desk/deliveries"
          element={
            <RoleRoute roles={['FRONT_DESK']}>
              <FrontDeskDeliveriesPage />
            </RoleRoute>
          }
        />

        {/* Admin / staff dashboard */}
        <Route
          path="/visitors"
          element={
            <RoleRoute roles={['ADMIN', 'HOST', 'DEPARTMENT_MANAGER', 'SECURITY']}>
              <VisitorsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/organizations"
          element={
            <RoleRoute roles={['ADMIN']}>
              <OrganizationsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/locations"
          element={
            <RoleRoute roles={['ADMIN']}>
              <LocationsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/departments"
          element={
            <RoleRoute roles={['ADMIN']}>
              <DepartmentsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/users"
          element={
            <RoleRoute roles={['ADMIN']}>
              <UsersPage />
            </RoleRoute>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
