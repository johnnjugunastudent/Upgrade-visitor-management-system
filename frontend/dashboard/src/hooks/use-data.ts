import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  DeliveryInput,
  DepartmentInput,
  LocationInput,
  OrganizationInput,
  PerformedByRole,
  UserInput,
  WalkInCheckinInput,
} from '@/types';

export const queryKeys = {
  organizations: ['organizations'] as const,
  locations: (orgId?: string) => ['locations', orgId ?? 'all'] as const,
  departments: (locationId?: string) => ['departments', locationId ?? 'all'] as const,
  users: (orgId?: string) => ['users', orgId ?? 'all'] as const,
  visits: (organizationId?: string, locationId?: string) =>
    ['visits', organizationId ?? 'all', locationId ?? 'all'] as const,
  deliveries: (organizationId?: string) => ['deliveries', organizationId ?? 'all'] as const,
  watchlist: (organizationId?: string) => ['watchlist', organizationId ?? 'all'] as const,
  approvals: (organizationId?: string) => ['approvals', organizationId ?? 'all'] as const,
  evacuation: (locationId: string) => ['evacuation', locationId] as const,
  auditLogs: (organizationId?: string) => ['audit-logs', organizationId ?? 'all'] as const,
};

/* ─── Organizations ───────────────────────────────────────────────── */

export function useOrganizations() {
  return useQuery({ queryKey: queryKeys.organizations, queryFn: () => api.organizations.list() });
}

export function useCreateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrganizationInput) => api.organizations.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.organizations }),
  });
}

export function useUpdateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: OrganizationInput }) =>
      api.organizations.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.organizations }),
  });
}

export function useDeleteOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.organizations.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.organizations }),
  });
}

/* ─── Locations ───────────────────────────────────────────────────── */

export function useLocations(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.locations(organizationId),
    queryFn: () => api.locations.list(organizationId),
  });
}

export function useCreateLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ organizationId, input }: { organizationId: string; input: LocationInput }) =>
      api.locations.create(organizationId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['locations'] }),
  });
}

export function useUpdateLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LocationInput }) =>
      api.locations.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['locations'] }),
  });
}

export function useDeleteLocation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.locations.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['locations'] });
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

/* ─── Departments ─────────────────────────────────────────────────── */

export function useDepartments(locationId?: string) {
  return useQuery({
    queryKey: queryKeys.departments(locationId),
    queryFn: () => api.departments.list(locationId),
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ locationId, input }: { locationId: string; input: DepartmentInput }) =>
      api.departments.create(locationId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['departments'] }),
  });
}

export function useUpdateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: DepartmentInput }) =>
      api.departments.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['departments'] }),
  });
}

export function useDeleteDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.departments.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

/* ─── Users ───────────────────────────────────────────────────────── */

export function useUsers(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.users(organizationId),
    queryFn: () => api.users.list(organizationId),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ organizationId, input }: { organizationId: string; input: UserInput }) =>
      api.users.create(organizationId, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UserInput }) => api.users.update(id, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.users.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

/* ─── Visits / Visitor log ────────────────────────────────────────── */

interface VisitQueryOptions {
  /** Poll interval in ms — used by the Front Desk live board (mock real-time). */
  refetchInterval?: number;
}

export function useVisits(
  organizationId?: string,
  locationId?: string,
  options?: VisitQueryOptions,
) {
  return useQuery({
    queryKey: queryKeys.visits(organizationId, locationId),
    queryFn: () => api.visits.list(organizationId, locationId),
    refetchInterval: options?.refetchInterval,
  });
}

/** Manual check-in/check-out. `performedByRole` is audit-tagged on the entry. */
export function useCheckInVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, performedByRole }: { id: string; performedByRole: PerformedByRole }) =>
      api.visits.checkIn(id, performedByRole),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}

export function useCheckOutVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, performedByRole }: { id: string; performedByRole: PerformedByRole }) =>
      api.visits.checkOut(id, performedByRole),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}

export function useCheckInWalkIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      input,
      performedByRole,
    }: {
      input: WalkInCheckinInput;
      performedByRole: PerformedByRole;
    }) => api.visits.checkInWalkIn(input, performedByRole),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['visits'] });
    },
  });
}

export function useUpdateVisitPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, performedByRole }: { id: string; performedByRole: PerformedByRole }) =>
      api.visits.updatePhoto(id, performedByRole),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}

/* ─── Front Desk: deliveries ──────────────────────────────────────── */

export function useDeliveries(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.deliveries(organizationId),
    queryFn: () => api.deliveries.list(organizationId),
  });
}

export function useLogDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      organizationId,
      locationId,
      input,
      performedByRole,
    }: {
      organizationId: string;
      locationId: string;
      input: DeliveryInput;
      performedByRole: PerformedByRole;
    }) => api.deliveries.log(organizationId, locationId, input, performedByRole),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['deliveries'] }),
  });
}

export function useConfirmPickup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, performedByRole }: { id: string; performedByRole: PerformedByRole }) =>
      api.deliveries.confirmPickup(id, performedByRole),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['deliveries'] }),
  });
}

/* ─── Front Desk: watchlist + approvals ───────────────────────────── */

export function useWatchlist(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.watchlist(organizationId),
    queryFn: () => api.watchlist.list(organizationId),
  });
}

export function useApprovals(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.approvals(organizationId),
    queryFn: () => api.approvals.list(organizationId),
  });
}

/* ─── Front Desk: evacuation list ─────────────────────────────────── */

export function useEvacuation(locationId: string) {
  return useQuery({
    queryKey: queryKeys.evacuation(locationId),
    queryFn: () => api.evacuation.get(locationId),
    enabled: !!locationId,
  });
}

/* ─── Front Desk: audit trail ─────────────────────────────────────── */

export function useAuditLogs(organizationId?: string) {
  return useQuery({
    queryKey: queryKeys.auditLogs(organizationId),
    queryFn: () => api.auditLogs.list(organizationId),
  });
}
