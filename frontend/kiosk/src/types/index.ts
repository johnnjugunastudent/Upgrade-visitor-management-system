export interface Organization {
  id: string;
  name: string;
  slug: string;
}

export interface Location {
  id: string;
  organizationId: string;
  name: string;
  address?: string;
  timezone: string;
  brandColor?: string;
}

export interface Department {
  id: string;
  locationId: string;
  name: string;
  code: string;
  description?: string;
}

export interface HostUser {
  id: string;
  departmentId: string;
  firstName: string;
  lastName: string;
  email: string;
  title?: string;
}

export interface Invite {
  id: string;
  visitorEmail: string;
  visitorName?: string;
  company?: string;
  departmentId?: string | null;
  hostId?: string | null;
  locationId: string;
  purpose?: string;
  scheduledAt: string;
  status: 'PENDING' | 'CLAIMED' | 'CONSUMED' | 'EXPIRED';
}

export type VisitStatus = 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'DENIED';
export type PhotoStatus = 'captured' | 'placeholder';

export interface Visit {
  id: string;
  locationId: string;
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  departmentId?: string | null;
  hostId?: string | null;
  purpose?: string;
  status: VisitStatus;
  photoDataUrl?: string | null;
  photoStatus: PhotoStatus;
  timeIn?: string;
  timeOut?: string;
  expiresAt: string;
  createdAt: string;
}

export interface VisitInput {
  locationId: string;
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  departmentId?: string | null;
  hostId?: string | null;
  purpose?: string;
  photoDataUrl?: string | null;
}

export interface CheckinResult {
  visit: Visit;
  matchedInvite?: Invite;
  notifiedHosts: HostUser[];
}

export interface Branding {
  organization: Organization;
  location: Location;
}

export interface KioskDevice {
  id: string;
  label: string;
  locationId: string;
  token: string;
}
