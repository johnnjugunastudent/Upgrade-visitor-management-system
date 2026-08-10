import { mockDb } from '@/lib/mock-db';
import type {
  Branding,
  CheckinResult,
  Department,
  HostUser,
  Invite,
  KioskDevice,
  VisitInput,
} from '@/types';

/**
 * Kiosk data-access layer — the ONLY module that knows whether data comes
 * from the mock store or the real backend.
 *
 * To switch to the live API once the backend is built:
 *   1. Set VITE_USE_MOCK=false and VITE_API_URL in kiosk/.env
 *   2. The httpApi implementation below sends the kiosk device token
 *      (X-Kiosk-Token header) on every request — the backend validates it
 *      against the Device table before accepting writes.
 * The UI is untouched — components only consume `api`.
 */

export interface ApiClient {
  device: {
    get(): Promise<KioskDevice>;
  };
  branding: {
    get(locationId: string): Promise<Branding>;
  };
  departments: {
    list(locationId: string): Promise<Department[]>;
  };
  hosts: {
    list(departmentId: string): Promise<HostUser[]>;
  };
  invites: {
    match(email: string, locationId: string): Promise<Invite | null>;
  };
  visits: {
    checkIn(input: VisitInput): Promise<CheckinResult>;
  };
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ─── Mock implementation ─────────────────────────────────────────── */

const mockApi: ApiClient = {
  device: {
    async get() {
      await delay(120);
      return mockDb.getDevice();
    },
  },
  branding: {
    async get(locationId) {
      await delay(120);
      return mockDb.getBranding(locationId);
    },
  },
  departments: {
    async list(locationId) {
      await delay(150);
      return mockDb.listDepartments(locationId);
    },
  },
  hosts: {
    async list(departmentId) {
      await delay(120);
      return mockDb.listHosts(departmentId);
    },
  },
  invites: {
    async match(email, locationId) {
      await delay(250);
      return mockDb.matchInvite(email, locationId);
    },
  },
  visits: {
    async checkIn(input) {
      await delay(500);
      return mockDb.checkIn(input);
    },
  },
};

/* ─── HTTP implementation (drop-in when the backend is live) ───────── */

const useMock = (import.meta.env.VITE_USE_MOCK as string | undefined) !== 'false';
const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api';

function kioskHeaders(): Record<string, string> {
  const token = localStorage.getItem('vms-kiosk-token') ?? '';
  return token ? { 'X-Kiosk-Token': token } : {};
}

async function httpGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { headers: kioskHeaders() });
  if (res.status === 404) throw new Error('Not found');
  if (!res.ok) throw new Error(`Request failed (${res.status}).`);
  return res.json() as Promise<T>;
}

const httpApi: ApiClient = {
  device: {
    async get() {
      return httpGet<KioskDevice>('/kiosks/me');
    },
  },
  branding: {
    async get(locationId) {
      return httpGet<Branding>(`/locations/${locationId}/branding`);
    },
  },
  departments: {
    async list(locationId) {
      return httpGet<Department[]>(`/locations/${locationId}/departments`);
    },
  },
  hosts: {
    async list(departmentId) {
      return httpGet<HostUser[]>(`/departments/${departmentId}/hosts`);
    },
  },
  invites: {
    async match(email, locationId) {
      const res = await fetch(
        `${API_URL}/invites/match?email=${encodeURIComponent(email)}&locationId=${encodeURIComponent(locationId)}`,
        { headers: kioskHeaders() },
      );
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Invite match failed (${res.status}).`);
      return res.json() as Promise<Invite>;
    },
  },
  visits: {
    async checkIn(input) {
      const res = await fetch(`${API_URL}/visits/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...kioskHeaders() },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error(`Check-in failed (${res.status}).`);
      return res.json() as Promise<CheckinResult>;
    },
  },
};

export const api: ApiClient = useMock ? mockApi : httpApi;
