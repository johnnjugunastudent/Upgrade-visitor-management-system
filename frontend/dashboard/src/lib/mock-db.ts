import type {
  AuditLogEntry,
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
 * Mock database — localStorage-backed with a realistic seed.
 *
 * This mirrors the shape of the future backend API (see README §6 for the
 * REST contract). When the backend is ready, swap `api.ts` to the HTTP
 * client; nothing in the UI needs to change.
 *
 * Real-time note: the mock store has no Socket.IO layer. The dashboard
 * "live" board polls this store on an interval (see use-data.ts) — the
 * production swap replaces that with socket events (`visitor.checked_in`,
 * `visitor.checked_out`) from the backend.
 */

const DB_KEY = 'vms-dashboard-db-v1';
const SEED_VERSION = 3;

export interface DB {
  version: number;
  organizations: Organization[];
  locations: Location[];
  departments: Department[];
  users: User[];
  visits: Visit[];
  deliveries: Delivery[];
  watchlist: WatchlistEntry[];
  approvals: PendingApproval[];
  auditLogs: AuditLogEntry[];
}

const DAY = 24 * 60 * 60 * 1000;
const uid = () => crypto.randomUUID();
const iso = (offsetMs: number) => new Date(Date.now() - offsetMs).toISOString();

/**
 * Builds realistic seed visits referencing the given locations/departments
 * by index (with null fallbacks), so it can also backfill visits during the
 * v1 → v2 migration without wiping user-created data.
 */
function buildVisits(
  locations: Location[],
  departments: Department[],
  users: User[],
): Visit[] {
  const H = 3_600_000;
  const at = (daysAgo: number, hour: number, minute = 0): string => {
    const d = new Date(Date.now() - daysAgo * DAY);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const plusHours = (isoStr: string, hours: number): string =>
    new Date(new Date(isoStr).getTime() + hours * H).toISOString();

  const loc = (i: number): Location | undefined => locations[i] ?? locations[0];
  const dept = (i: number): string | null => departments[i]?.id ?? null;
  const host = (i: number): string | null => users[i]?.id ?? null;

  type Row = [
    li: number,
    di: number,
    hi: number | null,
    fullName: string,
    email: string,
    company: string | undefined,
    purpose: string,
    status: Visit['status'],
    timeIn: string | undefined,
    timeOut: string | undefined,
    createdAt: string,
  ];

  const rows: Row[] = [
    [0, 1, 2, 'Alex Rivera', 'alex@vertexlabs.io', 'Vertex Labs', 'Interview', 'EXPECTED', undefined, undefined, at(0, 0, 10)],
    [0, 2, null, 'Fatima Noor', 'fatima@nimbus.co', 'Nimbus Consulting', 'Finance review', 'EXPECTED', undefined, undefined, at(0, 0, 30)],
    [1, 3, 6, 'Grace Liu', 'grace@britewave.com', 'Britewave', 'Operations walkthrough', 'EXPECTED', undefined, undefined, at(0, 1, 5)],
    [0, 1, 3, 'Daniel Okafor', 'daniel@globexpartners.com', 'Globex Partners', 'Project sync', 'CHECKED_IN', at(0, 9, 14), undefined, at(0, 8, 40)],
    [0, 0, null, 'Maya Patel', 'maya@indigolabs.io', 'Indigo Labs', 'Onboarding training', 'CHECKED_IN', at(0, 9, 40), undefined, at(0, 8, 15)],
    [1, 3, null, 'Leo Fernandez', 'leo@freightly.example', 'Freightly', 'Package delivery', 'CHECKED_IN', at(0, 10, 5), undefined, at(0, 9, 55)],
    [0, 0, 2, 'Emma Wilson', 'emma@nexa.dev', 'Nexa', 'Interview', 'CHECKED_OUT', at(0, 8, 30), at(0, 10, 45), at(0, 7, 50)],
    [0, 1, 2, 'Noah Kim', 'noah@kore.solutions', 'Kore Solutions', 'Contractor kickoff', 'CHECKED_OUT', at(1, 9, 0), at(1, 11, 30), at(1, 8, 20)],
    [2, 4, 7, 'Ava Martinez', 'ava@solstice.com', 'Solstice', 'Partner meeting', 'CHECKED_OUT', at(1, 13, 0), at(1, 16, 10), at(1, 12, 40)],
    [0, 2, null, 'Liam Byrne', 'liam@cobalt.io', 'Cobalt', 'Audit', 'CHECKED_OUT', at(2, 9, 30), at(2, 12, 0), at(2, 9, 5)],
    [1, 3, null, 'Victor Stone', 'victor@unknown.example', undefined, 'Delivery', 'DENIED', undefined, undefined, at(1, 14, 20)],
  ];

  const visits: Visit[] = [];
  for (const [li, di, hi, fullName, email, company, purpose, status, timeIn, timeOut, createdAt] of rows) {
    const location = loc(li);
    if (!location) continue;
    visits.push({
      id: uid(),
      organizationId: location.organizationId,
      locationId: location.id,
      departmentId: dept(di),
      hostId: hi === null ? null : host(hi),
      fullName,
      email,
      company,
      purpose,
      status,
      photoStatus: 'placeholder',
      timeIn,
      timeOut,
      expiresAt: timeIn ? plusHours(timeIn, 8) : new Date().toISOString(),
      createdAt,
    });
  }
  return visits;
}

function buildDeliveries(organizations: Organization[], locations: Location[]): Delivery[] {
  const org1 = organizations[0];
  if (!org1) return [];
  const loc1 = locations[0];
  const loc2 = locations[1];
  const at = iso(3 * DAY);

  const row = (
    location: Location | undefined,
    carrier: string,
    recipientName: string,
    trackingNumber: string | undefined,
    status: Delivery['status'],
    pickedUpAt?: string,
  ): Delivery | null => {
    if (!location) return null;
    return {
      id: uid(),
      organizationId: org1.id,
      locationId: location.id,
      carrier,
      recipientName,
      trackingNumber,
      photoStatus: 'none',
      status,
      deliveredAt: at,
      pickedUpAt,
    };
  };

  return [
    row(loc1, 'FedEx', 'Priya Sharma', '1Z999AA10123456784', 'PENDING_PICKUP'),
    row(loc1, 'UPS', 'Tom Nguyen', '1Z12345E0205271688', 'PENDING_PICKUP'),
    row(loc2, 'DHL', 'Alice Johnson', undefined, 'PENDING_PICKUP'),
    row(loc1, 'USPS', 'Marcus Chen', '94001118992231974937', 'PICKED_UP', iso(1 * DAY)),
  ].filter((d): d is Delivery => d !== null);
}

function buildWatchlist(organizations: Organization[]): WatchlistEntry[] {
  const org1 = organizations[0];
  if (!org1) return [];
  const entry = (
    name: string,
    email: string | undefined,
    reason: string,
    severity: WatchlistEntry['severity'],
  ): WatchlistEntry => ({
    id: uid(),
    organizationId: org1.id,
    name,
    email,
    reason,
    severity,
    flaggedAt: iso(2 * DAY),
    action: 'NOTIFY_ONLY',
  });

  return [
    entry('Liam Byrne', 'liam@cobalt.io', 'Former contractor — active trespass notice.', 'HIGH'),
    entry('Victor Stone', 'victor@unknown.example', 'Suspected package theft — under security review.', 'MEDIUM'),
    entry('Jamie Fox', undefined, 'Flagged by HR — verify photo ID on arrival.', 'LOW'),
  ];
}

function buildApprovals(organizations: Organization[]): PendingApproval[] {
  const org1 = organizations[0];
  if (!org1) return [];
  const at = iso(2 * DAY);
  return [
    {
      id: uid(),
      organizationId: org1.id,
      visitorName: 'Omar Haddad',
      email: 'omar@haddad.example',
      company: 'Acme Vendors',
      purpose: 'Server room access',
      departmentName: 'Engineering',
      requestedAt: at,
      status: 'PENDING',
    },
    {
      id: uid(),
      organizationId: org1.id,
      visitorName: 'Ingrid Larsen',
      email: 'ingrid@larsen.example',
      purpose: 'Contractor onboarding',
      departmentName: 'Human Resources',
      requestedAt: iso(1 * DAY),
      status: 'PENDING',
    },
  ];
}

function seed(): DB {
  const org1: Organization = {
    id: uid(),
    name: 'Acme Corporation',
    slug: 'acme',
    createdAt: iso(90 * DAY),
  };
  const org2: Organization = {
    id: uid(),
    name: 'Globex Inc.',
    slug: 'globex',
    createdAt: iso(60 * DAY),
  };

  const loc1: Location = {
    id: uid(),
    organizationId: org1.id,
    name: 'HQ — Downtown',
    address: '100 Market Street, San Francisco, CA',
    timezone: 'America/Los_Angeles',
    brandColor: '#4f46e5',
    createdAt: iso(85 * DAY),
  };
  const loc2: Location = {
    id: uid(),
    organizationId: org1.id,
    name: 'Westside Campus',
    address: '42 Innovation Drive, Austin, TX',
    timezone: 'America/Chicago',
    brandColor: '#0d9488',
    createdAt: iso(55 * DAY),
  };
  const loc3: Location = {
    id: uid(),
    organizationId: org2.id,
    name: 'Global HQ',
    address: '1 Skyline Plaza, New York, NY',
    timezone: 'America/New_York',
    brandColor: '#e11d48',
    createdAt: iso(50 * DAY),
  };

  const dept = (locationId: string, name: string, code: string, description: string): Department => ({
    id: uid(),
    locationId,
    name,
    code,
    description,
    createdAt: iso(80 * DAY),
  });

  const departments: Department[] = [
    dept(loc1.id, 'Human Resources', 'HR', 'Recruitment, onboarding, and employee relations'),
    dept(loc1.id, 'Engineering', 'ENG', 'Product development and platform engineering'),
    dept(loc1.id, 'Finance', 'FIN', 'Accounting, payroll, and budgeting'),
    dept(loc2.id, 'Operations', 'OPS', 'Facilities, security, and visitor services'),
    dept(loc3.id, 'Sales', 'SAL', 'Account management and business development'),
  ];

  const user = (
    organizationId: string,
    locationId: string,
    departmentId: string | null,
    firstName: string,
    lastName: string,
    email: string,
    role: User['role'],
    offsetDays: number,
  ): User => ({
    id: uid(),
    organizationId,
    locationId,
    departmentId,
    firstName,
    lastName,
    email,
    role,
    isActive: true,
    createdAt: iso(offsetDays * DAY),
  });

  const users: User[] = [
    user(org1.id, loc1.id, departments[0].id, 'Alice', 'Johnson', 'alice@acme.com', 'ADMIN', 80),
    user(org1.id, loc1.id, departments[0].id, 'Marcus', 'Chen', 'marcus@acme.com', 'DEPARTMENT_MANAGER', 75),
    user(org1.id, loc1.id, departments[1].id, 'Priya', 'Sharma', 'priya@acme.com', 'HOST', 70),
    user(org1.id, loc1.id, departments[1].id, 'Tom', 'Nguyen', 'tom@acme.com', 'HOST', 45),
    user(org1.id, loc1.id, departments[2].id, 'Elena', 'Garcia', 'elena@acme.com', 'FRONT_DESK', 40),
    user(org1.id, loc2.id, departments[3].id, 'David', 'Kim', 'david@acme.com', 'SECURITY', 30),
    user(org1.id, loc2.id, departments[3].id, 'Sofia', 'Rossi', 'sofia@acme.com', 'HOST', 20),
    user(org2.id, loc3.id, departments[4].id, 'James', 'Wilson', 'james@globex.com', 'ADMIN', 35),
  ];

  const organizations = [org1, org2];
  const locations = [loc1, loc2, loc3];
  const visits: Visit[] = buildVisits(locations, departments, users);

  return {
    version: SEED_VERSION,
    organizations,
    locations,
    departments,
    users,
    visits,
    deliveries: buildDeliveries(organizations, locations),
    watchlist: buildWatchlist(organizations),
    approvals: buildApprovals(organizations),
    auditLogs: [],
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DB> & { version?: number };
      if (
        parsed.version === SEED_VERSION &&
        Array.isArray(parsed.organizations) &&
        Array.isArray(parsed.visits) &&
        Array.isArray(parsed.deliveries) &&
        Array.isArray(parsed.watchlist) &&
        Array.isArray(parsed.approvals) &&
        Array.isArray(parsed.auditLogs)
      ) {
        return parsed as DB;
      }
      // Migration v1/v2 → v3: keep user data, backfill new collections.
      if ((parsed.version === 1 || parsed.version === 2) && Array.isArray(parsed.organizations)) {
        const orgs = parsed.organizations;
        const migrated: DB = {
          version: SEED_VERSION,
          organizations: orgs,
          locations: parsed.locations ?? [],
          departments: parsed.departments ?? [],
          users: parsed.users ?? [],
          visits:
            parsed.version === 1
              ? buildVisits(parsed.locations ?? [], parsed.departments ?? [], parsed.users ?? [])
              : parsed.visits ?? [],
          deliveries: parsed.deliveries ?? buildDeliveries(orgs, parsed.locations ?? []),
          watchlist: parsed.watchlist ?? buildWatchlist(orgs),
          approvals: parsed.approvals ?? buildApprovals(orgs),
          auditLogs: parsed.auditLogs ?? [],
        };
        localStorage.setItem(DB_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // corrupted storage — reseed
  }
  const fresh = seed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

function persist(db: DB) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

const latency = () => new Promise<void>((resolve) => setTimeout(resolve, 250 + Math.random() * 350));

function appendAudit(db: DB, entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) {
  db.auditLogs.unshift({ id: uid(), createdAt: new Date().toISOString(), ...entry });
}

export const mockDb = {
  async listOrganizations(): Promise<Organization[]> {
    await latency();
    return [...load().organizations];
  },
  async createOrganization(input: OrganizationInput): Promise<Organization> {
    await latency();
    const db = load();
    if (db.organizations.some((o) => o.slug.toLowerCase() === input.slug.toLowerCase())) {
      throw new Error('An organization with that slug already exists.');
    }
    const org: Organization = { ...input, id: uid(), createdAt: new Date().toISOString() };
    db.organizations.push(org);
    persist(db);
    return org;
  },
  async updateOrganization(id: string, input: OrganizationInput): Promise<Organization> {
    await latency();
    const db = load();
    const idx = db.organizations.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error('Organization not found.');
    db.organizations[idx] = { ...db.organizations[idx], ...input };
    persist(db);
    return db.organizations[idx];
  },
  async deleteOrganization(id: string): Promise<void> {
    await latency();
    const db = load();
    db.organizations = db.organizations.filter((o) => o.id !== id);
    const locIds = db.locations.filter((l) => l.organizationId === id).map((l) => l.id);
    db.locations = db.locations.filter((l) => l.organizationId !== id);
    const deptIds = db.departments.filter((d) => locIds.includes(d.locationId)).map((d) => d.id);
    db.departments = db.departments.filter((d) => !locIds.includes(d.locationId));
    db.users = db.users.filter(
      (u) => u.organizationId !== id && !deptIds.includes(u.departmentId ?? ''),
    );
    persist(db);
  },

  async listLocations(organizationId?: string): Promise<Location[]> {
    await latency();
    const all = load().locations;
    return organizationId ? all.filter((l) => l.organizationId === organizationId) : [...all];
  },
  async createLocation(organizationId: string, input: LocationInput): Promise<Location> {
    await latency();
    const db = load();
    const loc: Location = { ...input, id: uid(), organizationId, createdAt: new Date().toISOString() };
    db.locations.push(loc);
    persist(db);
    return loc;
  },
  async updateLocation(id: string, input: LocationInput): Promise<Location> {
    await latency();
    const db = load();
    const idx = db.locations.findIndex((l) => l.id === id);
    if (idx === -1) throw new Error('Location not found.');
    db.locations[idx] = { ...db.locations[idx], ...input };
    persist(db);
    return db.locations[idx];
  },
  async deleteLocation(id: string): Promise<void> {
    await latency();
    const db = load();
    db.locations = db.locations.filter((l) => l.id !== id);
    const deptIds = db.departments.filter((d) => d.locationId === id).map((d) => d.id);
    db.departments = db.departments.filter((d) => d.locationId !== id);
    db.users = db.users.filter((u) => u.locationId !== id && !deptIds.includes(u.departmentId ?? ''));
    persist(db);
  },

  async listDepartments(locationId?: string): Promise<Department[]> {
    await latency();
    const all = load().departments;
    return locationId ? all.filter((d) => d.locationId === locationId) : [...all];
  },
  async createDepartment(locationId: string, input: DepartmentInput): Promise<Department> {
    await latency();
    const db = load();
    if (
      db.departments.some(
        (d) => d.locationId === locationId && d.code.toLowerCase() === input.code.toLowerCase(),
      )
    ) {
      throw new Error('A department with that code already exists in this location.');
    }
    const dept: Department = { ...input, id: uid(), locationId, createdAt: new Date().toISOString() };
    db.departments.push(dept);
    persist(db);
    return dept;
  },
  async updateDepartment(id: string, input: DepartmentInput): Promise<Department> {
    await latency();
    const db = load();
    const idx = db.departments.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error('Department not found.');
    db.departments[idx] = { ...db.departments[idx], ...input };
    persist(db);
    return db.departments[idx];
  },
  async deleteDepartment(id: string): Promise<void> {
    await latency();
    const db = load();
    db.departments = db.departments.filter((d) => d.id !== id);
    db.users = db.users.map((u) => (u.departmentId === id ? { ...u, departmentId: null } : u));
    persist(db);
  },

  async listUsers(organizationId?: string): Promise<User[]> {
    await latency();
    const all = load().users;
    return organizationId ? all.filter((u) => u.organizationId === organizationId) : [...all];
  },
  async createUser(organizationId: string, input: UserInput): Promise<User> {
    await latency();
    const db = load();
    if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
      throw new Error('A user with that email already exists.');
    }
    const newUser: User = { ...input, id: uid(), organizationId, createdAt: new Date().toISOString() };
    db.users.push(newUser);
    persist(db);
    return newUser;
  },
  async updateUser(id: string, input: UserInput): Promise<User> {
    await latency();
    const db = load();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error('User not found.');
    db.users[idx] = { ...db.users[idx], ...input };
    persist(db);
    return db.users[idx];
  },
  async deleteUser(id: string): Promise<void> {
    await latency();
    const db = load();
    db.users = db.users.filter((u) => u.id !== id);
    persist(db);
  },

  async listVisits(organizationId?: string, locationId?: string): Promise<Visit[]> {
    await latency();
    const db = load();
    let all = db.visits;
    // Tenant isolation: only visits at locations belonging to the org.
    if (organizationId) {
      const orgLocationIds = new Set(
        db.locations.filter((l) => l.organizationId === organizationId).map((l) => l.id),
      );
      all = all.filter((v) => orgLocationIds.has(v.locationId));
    }
    if (locationId) all = all.filter((v) => v.locationId === locationId);
    return [...all].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async checkInVisit(id: string, performedByRole: PerformedByRole = 'FRONT_DESK'): Promise<Visit> {
    await latency();
    const db = load();
    const idx = db.visits.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Visit not found.');
    if (db.visits[idx].status !== 'EXPECTED') {
      throw new Error('Only expected visitors can be checked in.');
    }
    const now = new Date();
    db.visits[idx] = {
      ...db.visits[idx],
      status: 'CHECKED_IN',
      timeIn: now.toISOString(),
      expiresAt: new Date(now.getTime() + 8 * 3_600_000).toISOString(),
    };
    appendAudit(db, {
      organizationId: db.visits[idx].organizationId,
      action: 'VISIT_CHECKED_IN',
      performedByRole,
      visitId: id,
    });
    persist(db);
    return db.visits[idx];
  },
  async checkOutVisit(id: string, performedByRole: PerformedByRole = 'FRONT_DESK'): Promise<Visit> {
    await latency();
    const db = load();
    const idx = db.visits.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Visit not found.');
    if (db.visits[idx].status !== 'CHECKED_IN') {
      throw new Error('Only checked-in visitors can be checked out.');
    }
    db.visits[idx] = {
      ...db.visits[idx],
      status: 'CHECKED_OUT',
      timeOut: new Date().toISOString(),
    };
    appendAudit(db, {
      organizationId: db.visits[idx].organizationId,
      action: 'VISIT_CHECKED_OUT',
      performedByRole,
      visitId: id,
    });
    persist(db);
    return db.visits[idx];
  },

  /* ─── Front Desk: manual walk-in check-in ───────────────────────── */

  /**
   * Manual check-in for walk-ins without kiosk access. Mirrors the kiosk
   * department→host routing: if a specific host is picked only they are
   * "notified"; otherwise all hosts in the department are. If the department
   * has no hosts, the front desk is notified (represented by an empty routed
   * list with notifiedEveryoneInDepartment = false).
   */
  async checkInWalkIn(
    input: WalkInCheckinInput,
    performedByRole: PerformedByRole = 'FRONT_DESK',
  ): Promise<WalkInCheckinResult> {
    await latency();
    const db = load();
    const location = db.locations.find((l) => l.id === input.locationId);
    if (!location) throw new Error('Location not found.');
    if (!db.departments.some((d) => d.id === input.departmentId && d.locationId === location.id)) {
      throw new Error('Department not found at this location.');
    }

    const now = new Date();
    const visit: Visit = {
      id: uid(),
      organizationId: location.organizationId,
      locationId: location.id,
      departmentId: input.departmentId,
      hostId: input.hostId,
      fullName: input.fullName.trim(),
      email: input.email?.trim() ?? '',
      company: input.company?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      purpose: input.purpose?.trim() || undefined,
      status: 'CHECKED_IN',
      photoStatus: 'placeholder',
      timeIn: now.toISOString(),
      timeOut: undefined,
      expiresAt: new Date(now.getTime() + 8 * 3_600_000).toISOString(),
      createdAt: now.toISOString(),
    };
    db.visits.push(visit);

    // Notification routing (mirrors kiosk): specific host → only them;
    // otherwise all HOST/DEPARTMENT_MANAGER staff in the department.
    const deptHosts = db.users.filter(
      (u) =>
        u.departmentId === input.departmentId &&
        u.isActive &&
        (u.role === 'HOST' || u.role === 'DEPARTMENT_MANAGER'),
    );
    const routedHosts =
      input.hostId !== null
        ? db.users.filter((u) => u.id === input.hostId).map((u) => `${u.firstName} ${u.lastName}`)
        : deptHosts.map((u) => `${u.firstName} ${u.lastName}`);

    appendAudit(db, {
      organizationId: location.organizationId,
      action: 'VISIT_MANUAL_CHECKIN',
      performedByRole,
      visitId: visit.id,
      metadata: {
        hostId: input.hostId,
        departmentId: input.departmentId,
        routedHosts: routedHosts.length,
      },
    });
    persist(db);
    return {
      visit,
      routedHosts,
      notifiedEveryoneInDepartment: input.hostId === null && routedHosts.length > 0,
    };
  },

  async updateVisitPhoto(
    id: string,
    performedByRole: PerformedByRole = 'FRONT_DESK',
  ): Promise<Visit> {
    await latency();
    const db = load();
    const idx = db.visits.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Visit not found.');
    db.visits[idx] = { ...db.visits[idx], photoStatus: 'added_later' };
    appendAudit(db, {
      organizationId: db.visits[idx].organizationId,
      action: 'VISIT_PHOTO_ADDED',
      performedByRole,
      visitId: id,
    });
    persist(db);
    return db.visits[idx];
  },

  /* ─── Front Desk: deliveries ────────────────────────────────────── */

  async listDeliveries(organizationId?: string): Promise<Delivery[]> {
    await latency();
    const db = load();
    const orgLocationIds = new Set(
      db.locations.filter((l) => !organizationId || l.organizationId === organizationId).map((l) => l.id),
    );
    return db.deliveries
      .filter((d) => orgLocationIds.has(d.locationId))
      .sort((a, b) => b.deliveredAt.localeCompare(a.deliveredAt));
  },
  async logDelivery(
    organizationId: string,
    locationId: string,
    input: DeliveryInput,
    performedByRole: PerformedByRole = 'FRONT_DESK',
  ): Promise<Delivery> {
    await latency();
    const db = load();
    const delivery: Delivery = {
      id: uid(),
      organizationId,
      locationId,
      carrier: input.carrier.trim(),
      recipientName: input.recipientName.trim(),
      trackingNumber: input.trackingNumber?.trim() || undefined,
      photoStatus: input.photo ? 'captured' : 'none',
      status: 'PENDING_PICKUP',
      deliveredAt: new Date().toISOString(),
    };
    db.deliveries.push(delivery);
    appendAudit(db, {
      organizationId,
      action: 'DELIVERY_LOGGED',
      performedByRole,
      metadata: { deliveryId: delivery.id, carrier: delivery.carrier, recipient: delivery.recipientName },
    });
    persist(db);
    return delivery;
  },
  async confirmPickup(
    id: string,
    performedByRole: PerformedByRole = 'FRONT_DESK',
  ): Promise<Delivery> {
    await latency();
    const db = load();
    const idx = db.deliveries.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error('Delivery not found.');
    if (db.deliveries[idx].status !== 'PENDING_PICKUP') {
      throw new Error('This package has already been picked up.');
    }
    db.deliveries[idx] = {
      ...db.deliveries[idx],
      status: 'PICKED_UP',
      pickedUpAt: new Date().toISOString(),
    };
    appendAudit(db, {
      organizationId: db.deliveries[idx].organizationId,
      action: 'DELIVERY_PICKED_UP',
      performedByRole,
      metadata: { deliveryId: id, recipient: db.deliveries[idx].recipientName },
    });
    persist(db);
    return db.deliveries[idx];
  },

  /* ─── Front Desk: watchlist + approvals ─────────────────────────── */

  async listWatchlist(organizationId?: string): Promise<WatchlistEntry[]> {
    await latency();
    const db = load();
    return (organizationId
      ? db.watchlist.filter((w) => w.organizationId === organizationId)
      : [...db.watchlist]
    ).sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt));
  },
  async listApprovals(organizationId?: string): Promise<PendingApproval[]> {
    await latency();
    const db = load();
    return (organizationId
      ? db.approvals.filter((a) => a.organizationId === organizationId)
      : [...db.approvals]
    ).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },

  /* ─── Front Desk: evacuation list ───────────────────────────────── */

  async getEvacuation(locationId: string): Promise<EvacuationReport> {
    await latency();
    const db = load();
    const location = db.locations.find((l) => l.id === locationId);
    if (!location) throw new Error('Location not found.');

    const checkedIn = db.visits.filter(
      (v) => v.locationId === locationId && v.status === 'CHECKED_IN',
    );
    const groups = new Map<string, EvacuationReport['groups'][number]>();
    for (const v of checkedIn) {
      const dept = db.departments.find((d) => d.id === v.departmentId);
      const name = dept?.name ?? 'Unassigned';
      if (!groups.has(name)) groups.set(name, { departmentName: name, visitors: [] });
      const host = v.hostId ? db.users.find((u) => u.id === v.hostId) : undefined;
      groups.get(name)!.visitors.push({
        fullName: v.fullName,
        departmentName: name,
        hostName: host ? `${host.firstName} ${host.lastName}` : undefined,
        checkedInAt: v.timeIn ?? '',
      });
    }
    return {
      locationId,
      generatedAt: new Date().toISOString(),
      groups: [...groups.values()],
      totalCheckedIn: checkedIn.length,
    };
  },

  /* ─── Front Desk: audit trail ───────────────────────────────────── */

  async listAuditLogs(organizationId?: string): Promise<AuditLogEntry[]> {
    await latency();
    const db = load();
    return (organizationId
      ? db.auditLogs.filter((a) => a.organizationId === organizationId)
      : [...db.auditLogs]
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
};
