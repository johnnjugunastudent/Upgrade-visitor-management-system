import { mockDb } from '@/lib/mock-db';
import type {
  AuditLogEntry,
  AuthSession,
  Delivery,
  DeliveryInput,
  Department,
  DepartmentInput,
  EvacuationReport,
  Location,
  LocationInput,
  Organization,
  OrganizationInput,
  PendingApproval,
  PerformedByRole,
  User,
  UserInput,
  Visit,
  WalkInCheckinInput,
  WalkInCheckinResult,
  WatchlistEntry,
} from '@/types';

/**
 * Data access layer — the ONLY module that knows whether data comes from
 * the mock store or the real backend.
 *
 * To switch to the live API once the backend is built:
 *   1. Set VITE_API_URL=http://localhost:4000/api in dashboard/.env
 *   2. Set VITE_USE_MOCK=false (or delete the flag) in dashboard/.env
 *   3. Implement the `httpApi` client below against the README §6 contract
 * The rest of the app is untouched — components only consume `api`.
 *
 * Real-time note: in mock mode the live visitor board polls this store on an
 * interval. Against the real backend, replace polling with Socket.IO events
 * (`visitor.checked_in`, `visitor.checked_out`, `delivery.logged`) —
 * the board should update without any manual refresh.
 */

export interface ApiClient {
  auth: {
    login(email: string, password: string): Promise<AuthSession>;
  };
  organizations: {
    list(): Promise<Organization[]>;
    create(input: OrganizationInput): Promise<Organization>;
    update(id: string, input: OrganizationInput): Promise<Organization>;
    remove(id: string): Promise<void>;
  };
  locations: {
    list(organizationId?: string): Promise<Location[]>;
    create(organizationId: string, input: LocationInput): Promise<Location>;
    update(id: string, input: LocationInput): Promise<Location>;
    remove(id: string): Promise<void>;
  };
  departments: {
    list(locationId?: string): Promise<Department[]>;
    create(locationId: string, input: DepartmentInput): Promise<Department>;
    update(id: string, input: DepartmentInput): Promise<Department>;
    remove(id: string): Promise<void>;
  };
  users: {
    list(organizationId?: string): Promise<User[]>;
    create(organizationId: string, input: UserInput): Promise<User>;
    update(id: string, input: UserInput): Promise<User>;
    remove(id: string): Promise<void>;
  };
  visits: {
    list(organizationId?: string, locationId?: string): Promise<Visit[]>;
    checkIn(id: string, performedByRole: PerformedByRole): Promise<Visit>;
    checkOut(id: string, performedByRole: PerformedByRole): Promise<Visit>;
    checkInWalkIn(input: WalkInCheckinInput, performedByRole: PerformedByRole): Promise<WalkInCheckinResult>;
    updatePhoto(id: string, performedByRole: PerformedByRole): Promise<Visit>;
  };
  deliveries: {
    list(organizationId?: string): Promise<Delivery[]>;
    log(organizationId: string, locationId: string, input: DeliveryInput, performedByRole: PerformedByRole): Promise<Delivery>;
    confirmPickup(id: string, performedByRole: PerformedByRole): Promise<Delivery>;
  };
  watchlist: {
    list(organizationId?: string): Promise<WatchlistEntry[]>;
  };
  approvals: {
    list(organizationId?: string): Promise<PendingApproval[]>;
  };
  evacuation: {
    get(locationId: string): Promise<EvacuationReport>;
  };
  auditLogs: {
    list(organizationId?: string): Promise<AuditLogEntry[]>;
  };
}

/* ─── Mock implementation ─────────────────────────────────────────── */

const AUTH_KEY = 'vms-dashboard-auth';

const mockApi: ApiClient = {
  auth: {
    async login(email: string, password: string): Promise<AuthSession> {
      // Demo auth: any seeded user with password "password" (case-insensitive email).
      await new Promise((r) => setTimeout(r, 400));
      const users = await mockDb.listUsers();
      const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!user || password !== 'password') {
        throw new Error('Invalid email or password.');
      }
      if (!user.isActive) {
        throw new Error('This account has been deactivated.');
      }
      const session: AuthSession = {
        token: `mock-jwt.${btoa(JSON.stringify({ sub: user.id, email: user.email, role: user.role }))}.demo`,
        user,
      };
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
      return session;
    },
  },
  organizations: {
    list: () => mockDb.listOrganizations(),
    create: (input) => mockDb.createOrganization(input),
    update: (id, input) => mockDb.updateOrganization(id, input),
    remove: (id) => mockDb.deleteOrganization(id),
  },
  locations: {
    list: (organizationId) => mockDb.listLocations(organizationId),
    create: (organizationId, input) => mockDb.createLocation(organizationId, input),
    update: (id, input) => mockDb.updateLocation(id, input),
    remove: (id) => mockDb.deleteLocation(id),
  },
  departments: {
    list: (locationId) => mockDb.listDepartments(locationId),
    create: (locationId, input) => mockDb.createDepartment(locationId, input),
    update: (id, input) => mockDb.updateDepartment(id, input),
    remove: (id) => mockDb.deleteDepartment(id),
  },
  users: {
    list: (organizationId) => mockDb.listUsers(organizationId),
    create: (organizationId, input) => mockDb.createUser(organizationId, input),
    update: (id, input) => mockDb.updateUser(id, input),
    remove: (id) => mockDb.deleteUser(id),
  },
  visits: {
    list: (organizationId, locationId) => mockDb.listVisits(organizationId, locationId),
    checkIn: (id, performedByRole) => mockDb.checkInVisit(id, performedByRole),
    checkOut: (id, performedByRole) => mockDb.checkOutVisit(id, performedByRole),
    checkInWalkIn: (input, performedByRole) => mockDb.checkInWalkIn(input, performedByRole),
    updatePhoto: (id, performedByRole) => mockDb.updateVisitPhoto(id, performedByRole),
  },
  deliveries: {
    list: (organizationId) => mockDb.listDeliveries(organizationId),
    log: (organizationId, locationId, input, performedByRole) =>
      mockDb.logDelivery(organizationId, locationId, input, performedByRole),
    confirmPickup: (id, performedByRole) => mockDb.confirmPickup(id, performedByRole),
  },
  watchlist: {
    list: (organizationId) => mockDb.listWatchlist(organizationId),
  },
  approvals: {
    list: (organizationId) => mockDb.listApprovals(organizationId),
  },
  evacuation: {
    get: (locationId) => mockDb.getEvacuation(locationId),
  },
  auditLogs: {
    list: (organizationId) => mockDb.listAuditLogs(organizationId),
  },
};

/* ─── HTTP implementation (drop-in when backend is live) ───────────── */

const useMock = (import.meta.env.VITE_USE_MOCK as string | undefined) !== 'false';
const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api';

// In live mode the acting role comes from the JWT on the server — the
// performedByRole argument exists for interface parity with the mock.
const httpApi: ApiClient = {
  auth: {
    async login(email: string, password: string): Promise<AuthSession> {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error('Invalid email or password.');
      const data = (await res.json()) as { accessToken: string; user: User };
      const session: AuthSession = { token: data.accessToken, user: data.user };
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
      return session;
    },
  },
  organizations: {
    list: () => httpGet('/organizations'),
    create: (input) => httpSend('POST', '/organizations', input),
    update: (id, input) => httpSend('PUT', `/organizations/${id}`, input),
    remove: (id) => httpSend('DELETE', `/organizations/${id}`),
  },
  locations: {
    list: (organizationId) => httpGet('/locations' + (organizationId ? `?organizationId=${organizationId}` : '')),
    create: (organizationId, input) => httpSend('POST', `/organizations/${organizationId}/locations`, input),
    update: (id, input) => httpSend('PUT', `/locations/${id}`, input),
    remove: (id) => httpSend('DELETE', `/locations/${id}`),
  },
  departments: {
    list: (locationId) => httpGet('/departments' + (locationId ? `?locationId=${locationId}` : '')),
    create: (locationId, input) => httpSend('POST', `/locations/${locationId}/departments`, input),
    update: (id, input) => httpSend('PUT', `/departments/${id}`, input),
    remove: (id) => httpSend('DELETE', `/departments/${id}`),
  },
  users: {
    list: (organizationId) => httpGet('/users' + (organizationId ? `?organizationId=${organizationId}` : '')),
    create: (organizationId, input) => httpSend('POST', `/organizations/${organizationId}/users`, input),
    update: (id, input) => httpSend('PUT', `/users/${id}`, input),
    remove: (id) => httpSend('DELETE', `/users/${id}`),
  },
  visits: {
    list: (organizationId, locationId) => {
      const params = new URLSearchParams();
      if (organizationId) params.set('organizationId', organizationId);
      if (locationId) params.set('locationId', locationId);
      const qs = params.toString();
      return httpGet('/visits' + (qs ? `?${qs}` : ''));
    },
    checkIn: (id) => httpSend('POST', `/visits/${id}/checkin`),
    checkOut: (id) => httpSend('POST', `/visits/${id}/checkout`),
    checkInWalkIn: (input) => httpSend('POST', '/visits/checkin', input),
    updatePhoto: (id) => httpSend('PUT', `/visits/${id}/photo`),
  },
  deliveries: {
    list: (organizationId) => httpGet('/deliveries' + (organizationId ? `?organizationId=${organizationId}` : '')),
    log: (organizationId, locationId, input) =>
      httpSend('POST', '/deliveries', { organizationId, locationId, ...input }),
    confirmPickup: (id) => httpSend('POST', `/deliveries/${id}/pickup`),
  },
  watchlist: {
    list: (organizationId) => httpGet('/watchlist' + (organizationId ? `?organizationId=${organizationId}` : '')),
  },
  approvals: {
    list: (organizationId) => httpGet('/approvals' + (organizationId ? `?organizationId=${organizationId}` : '')),
  },
  evacuation: {
    get: (locationId) => httpGet(`/locations/${locationId}/evacuation`),
  },
  auditLogs: {
    list: (organizationId) => httpGet('/audit-logs' + (organizationId ? `?organizationId=${organizationId}` : '')),
  },
};

async function httpGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

async function httpSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  // DELETE (and some PUTs) return 204 No Content — don't try to parse a body.
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function authHeaders(): Record<string, string> {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return {};
  try {
    const session = JSON.parse(raw) as AuthSession;
    return { Authorization: `Bearer ${session.token}` };
  } catch {
    return {};
  }
}

export function getStoredSession(): AuthSession | null {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function clearStoredSession() {
  localStorage.removeItem(AUTH_KEY);
}

export const api: ApiClient = useMock ? mockApi : httpApi;
