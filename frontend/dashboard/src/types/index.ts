export type Role =
  | 'ADMIN'
  | 'HOST'
  | 'DEPARTMENT_MANAGER'
  | 'FRONT_DESK'
  | 'SECURITY';

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  HOST: 'Host',
  DEPARTMENT_MANAGER: 'Department Manager',
  FRONT_DESK: 'Front Desk',
  SECURITY: 'Security Officer',
};

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface Location {
  id: string;
  organizationId: string;
  name: string;
  address: string;
  timezone: string;
  brandColor: string;
  createdAt: string;
}

export interface Department {
  id: string;
  locationId: string;
  name: string;
  code: string;
  description: string;
  createdAt: string;
}

export interface User {
  id: string;
  organizationId: string;
  locationId: string;
  departmentId: string | null;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export type OrganizationInput = Pick<Organization, 'name' | 'slug'>;
export type LocationInput = Pick<Location, 'name' | 'address' | 'timezone' | 'brandColor'>;
export type DepartmentInput = Pick<Department, 'name' | 'code' | 'description'>;
export type UserInput = Pick<
  User,
  'firstName' | 'lastName' | 'email' | 'role' | 'locationId' | 'departmentId' | 'isActive'
>;


export type VisitStatus = 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'DENIED';

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  EXPECTED: 'Expected',
  CHECKED_IN: 'Checked in',
  CHECKED_OUT: 'Checked out',
  DENIED: 'Denied',
};

export interface Visit {
  id: string;
  organizationId: string;
  locationId: string;
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  departmentId: string | null;
  hostId: string | null;
  purpose?: string;
  status: VisitStatus;
  photoStatus: 'captured' | 'placeholder' | 'added_later';
  timeIn?: string;
  timeOut?: string;
  expiresAt: string;
  createdAt: string;
}

/* ─── Front Desk dashboard ─────────────────────────────────────────── */

/**
 * Role that performed a visitor write. Every check-in / check-out audit
 * entry records this so a security review can filter specifically for
 * "Admin override" actions — a meaningfully different signal than a normal
 * Front Desk or kiosk (DEVICE) check-in. SYSTEM = automated jobs
 * (e.g. end-of-day auto-checkout).
 */
export type PerformedByRole = 'ADMIN' | 'FRONT_DESK' | 'DEVICE' | 'HOST' | 'SYSTEM';

export const PERFORMED_BY_ROLE_LABELS: Record<PerformedByRole, string> = {
  ADMIN: 'Admin',
  FRONT_DESK: 'Front Desk',
  DEVICE: 'Kiosk device',
  HOST: 'Host',
  SYSTEM: 'System',
};

/** Maps an in-app session role to the audit role tag used on write actions. */
export function roleToPerformedByRole(role: Role): PerformedByRole {
  switch (role) {
    case 'ADMIN':
      return 'ADMIN';
    case 'FRONT_DESK':
      return 'FRONT_DESK';
    case 'HOST':
    case 'DEPARTMENT_MANAGER':
      return 'HOST';
    case 'SECURITY':
      // Security staff don't normally perform visitor writes; if they do it
      // is staff-initiated, so tag it as a host-level manual action.
      return 'HOST';
  }
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  action: string;
  performedByUserId?: string | null;
  performedByRole: PerformedByRole;
  visitId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export type DeliveryStatus = 'PENDING_PICKUP' | 'PICKED_UP';

export interface Delivery {
  id: string;
  organizationId: string;
  locationId: string;
  carrier: string;
  recipientName: string;
  trackingNumber?: string;
  photoStatus: 'none' | 'captured';
  status: DeliveryStatus;
  deliveredAt: string;
  pickedUpAt?: string;
}

export type DeliveryInput = Pick<Delivery, 'carrier' | 'recipientName' | 'trackingNumber'> & {
  /** Whether a package-label photo was attached (mock-first). */
  photo?: boolean;
};

export interface WatchlistEntry {
  id: string;
  organizationId: string;
  name: string;
  email?: string;
  reason: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  flaggedAt: string;
  // "notify, don't block" — the visitor's own kiosk flow is never blocked.
  action: 'NOTIFY_ONLY';
}

export interface PendingApproval {
  id: string;
  organizationId: string;
  visitorName: string;
  email: string;
  company?: string;
  purpose: string;
  departmentName?: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
}

export interface EvacuationVisitor {
  fullName: string;
  departmentName: string;
  hostName?: string;
  checkedInAt: string;
}

export interface EvacuationGroup {
  departmentName: string;
  visitors: EvacuationVisitor[];
}

export interface EvacuationReport {
  locationId: string;
  generatedAt: string;
  groups: EvacuationGroup[];
  totalCheckedIn: number;
}

/** Manual walk-in check-in from the front desk — mirrors the kiosk flow. */
export interface WalkInCheckinInput {
  locationId: string;
  fullName: string;
  email?: string;
  company?: string;
  phone?: string;
  departmentId: string;
  hostId: string | null;
  purpose?: string;
}

export interface WalkInCheckinResult {
  visit: Visit;
  /** Which hosts were notified (specific host, or all hosts in the department). */
  routedHosts: string[];
  notifiedEveryoneInDepartment: boolean;
}
