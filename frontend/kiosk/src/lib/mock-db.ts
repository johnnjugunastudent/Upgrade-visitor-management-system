import type {
  Branding,
  CheckinResult,
  Department,
  HostUser,
  Invite,
  KioskDevice,
  Location,
  Organization,
  Visit,
  VisitInput,
} from '@/types';

/**
 * Mock database — localStorage-backed with realistic seed data.
 *
 * Mirrors the future backend API surface for the kiosk (see README for the
 * REST contract). When the backend is live, flip VITE_USE_MOCK=false and
 * the HTTP client in api.ts takes over — nothing in the UI changes.
 */

const DB_KEY = 'vms-kiosk-db-v1';
const SEED_VERSION = 1;
const BADGE_EXPIRY_HOURS = 8;

interface DB {
  version: number;
  organizations: Organization[];
  locations: Location[];
  departments: Department[];
  hosts: HostUser[];
  invites: Invite[];
  visits: Visit[];
  device: KioskDevice;
}

const uid = () => crypto.randomUUID();

function seed(): DB {
  const now = Date.now();
  const H = 3_600_000;
  return {
    version: SEED_VERSION,
    organizations: [{ id: 'org-acme', name: 'Acme Corporation', slug: 'acme' }],
    locations: [
      {
        id: 'loc-hq',
        organizationId: 'org-acme',
        name: 'HQ',
        address: '1 Innovation Way, Nairobi',
        timezone: 'Africa/Nairobi',
        brandColor: '#6d28d9',
      },
    ],
    departments: [
      { id: 'dept-eng', locationId: 'loc-hq', name: 'Engineering', code: 'ENG', description: 'Product & platform engineering' },
      { id: 'dept-hr', locationId: 'loc-hq', name: 'Human Resources', code: 'HR', description: 'Recruitment, onboarding, benefits' },
      { id: 'dept-fin', locationId: 'loc-hq', name: 'Finance', code: 'FIN', description: 'Accounting, payroll, treasury' },
      { id: 'dept-it', locationId: 'loc-hq', name: 'IT Support', code: 'IT', description: 'Hardware, accounts, help desk' },
    ],
    hosts: [
      { id: 'usr-alice', departmentId: 'dept-eng', firstName: 'Alice', lastName: 'Johnson', email: 'alice@acme.com', title: 'Engineering Manager' },
      { id: 'usr-brian', departmentId: 'dept-eng', firstName: 'Brian', lastName: 'Mwangi', email: 'brian@acme.com', title: 'Senior Engineer' },
      { id: 'usr-carla', departmentId: 'dept-eng', firstName: 'Carla', lastName: 'Otieno', email: 'carla@acme.com', title: 'Product Designer' },
      { id: 'usr-david', departmentId: 'dept-hr', firstName: 'David', lastName: 'Kiplagat', email: 'david@acme.com', title: 'People Partner' },
      { id: 'usr-ema', departmentId: 'dept-hr', firstName: 'Ema', lastName: 'Wanjiru', email: 'ema@acme.com', title: 'Recruiter' },
      { id: 'usr-frank', departmentId: 'dept-fin', firstName: 'Frank', lastName: 'Ochieng', email: 'frank@acme.com', title: 'Finance Lead' },
      { id: 'usr-grace', departmentId: 'dept-it', firstName: 'Grace', lastName: 'Njeri', email: 'grace@acme.com', title: 'IT Support' },
    ],
    invites: [
      {
        id: 'inv-1',
        visitorEmail: 'jane.doe@example.com',
        visitorName: 'Jane Doe',
        company: 'Vertex Labs',
        departmentId: 'dept-eng',
        hostId: 'usr-alice',
        locationId: 'loc-hq',
        purpose: 'Interview',
        scheduledAt: new Date(now + 2 * H).toISOString(),
        status: 'PENDING',
      },
      {
        id: 'inv-2',
        visitorEmail: 'mike.ngugi@gmail.com',
        visitorName: 'Mike Ngugi',
        company: 'Nexa Systems',
        departmentId: 'dept-hr',
        hostId: null,
        locationId: 'loc-hq',
        purpose: 'Contractor onboarding',
        scheduledAt: new Date(now + 4 * H).toISOString(),
        status: 'PENDING',
      },
      {
        id: 'inv-3',
        visitorEmail: 'sarah.kim@outlook.com',
        visitorName: 'Sarah Kim',
        departmentId: 'dept-fin',
        hostId: null,
        locationId: 'loc-hq',
        purpose: 'Audit visit',
        scheduledAt: new Date(now + 6 * H).toISOString(),
        status: 'PENDING',
      },
    ],
    visits: [],
    device: { id: 'kiosk-lobby-1', label: 'Lobby iPad #1', locationId: 'loc-hq', token: 'demo-kiosk-token-9f2c' },
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return seed();
    const parsed = JSON.parse(raw) as DB;
    if (parsed.version !== SEED_VERSION) return seed();
    return parsed;
  } catch {
    return seed();
  }
}

function persist(db: DB) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function findInvite(email: string, locationId: string, db: DB): Invite | null {
  return (
    db.invites.find(
      (i) =>
        i.status === 'PENDING' &&
        i.locationId === locationId &&
        i.visitorEmail.toLowerCase() === email.trim().toLowerCase(),
    ) ?? null
  );
}

const mockDb = {
  getDevice(): KioskDevice {
    return load().device;
  },

  getBranding(locationId: string): Branding {
    const db = load();
    const location = db.locations.find((l) => l.id === locationId) ?? db.locations[0];
    const organization =
      db.organizations.find((o) => o.id === location.organizationId) ?? db.organizations[0];
    return { organization, location };
  },

  listDepartments(locationId: string): Department[] {
    return load().departments.filter((d) => d.locationId === locationId);
  },

  listHosts(departmentId: string): HostUser[] {
    return load().hosts.filter((h) => h.departmentId === departmentId);
  },

  matchInvite(email: string, locationId: string): Invite | null {
    return findInvite(email, locationId, load());
  },

  checkIn(input: VisitInput): CheckinResult {
    const db = load();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + BADGE_EXPIRY_HOURS * 3_600_000).toISOString();

    const matchedInvite = input.email ? findInvite(input.email, input.locationId, db) : null;

    const visit: Visit = {
      id: uid(),
      locationId: input.locationId,
      fullName: input.fullName,
      email: input.email,
      company: input.company,
      phone: input.phone,
      departmentId: input.departmentId ?? matchedInvite?.departmentId ?? null,
      hostId: input.hostId ?? matchedInvite?.hostId ?? null,
      purpose: input.purpose ?? matchedInvite?.purpose,
      status: 'CHECKED_IN',
      photoDataUrl: input.photoDataUrl ?? null,
      photoStatus: input.photoDataUrl ? 'captured' : 'placeholder',
      timeIn: now.toISOString(),
      expiresAt,
      createdAt: now.toISOString(),
    };

    db.visits.unshift(visit);

    if (matchedInvite) {
      const idx = db.invites.findIndex((i) => i.id === matchedInvite.id);
      if (idx >= 0) db.invites[idx] = { ...db.invites[idx], status: 'CONSUMED' };
    }

    let notifiedHosts: HostUser[] = [];
    if (visit.hostId) {
      const host = db.hosts.find((h) => h.id === visit.hostId);
      if (host) notifiedHosts = [host];
    } else if (visit.departmentId) {
      notifiedHosts = db.hosts.filter((h) => h.departmentId === visit.departmentId);
    }

    persist(db);
    return { visit, matchedInvite: matchedInvite ?? undefined, notifiedHosts };
  },

  recentVisits(count = 10): Visit[] {
    return load().visits.slice(0, count);
  },

  reset(): void {
    localStorage.removeItem(DB_KEY);
  },
};

export { mockDb };
