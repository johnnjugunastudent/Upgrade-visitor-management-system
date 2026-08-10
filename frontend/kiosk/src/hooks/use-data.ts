import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { VisitInput } from '@/types';

export const queryKeys = {
  device: ['kiosk', 'device'] as const,
  branding: (locationId: string) => ['kiosk', 'branding', locationId] as const,
  departments: (locationId: string) => ['kiosk', 'departments', locationId] as const,
  hosts: (departmentId: string) => ['kiosk', 'hosts', departmentId] as const,
};

export function useDevice() {
  return useQuery({ queryKey: queryKeys.device, queryFn: () => api.device.get() });
}

export function useBranding(locationId: string) {
  return useQuery({
    queryKey: queryKeys.branding(locationId),
    queryFn: () => api.branding.get(locationId),
    enabled: !!locationId,
  });
}

export function useDepartments(locationId: string) {
  return useQuery({
    queryKey: queryKeys.departments(locationId),
    queryFn: () => api.departments.list(locationId),
    enabled: !!locationId,
  });
}

export function useHosts(departmentId: string | null) {
  return useQuery({
    queryKey: queryKeys.hosts(departmentId ?? 'none'),
    queryFn: () => api.hosts.list(departmentId as string),
    enabled: !!departmentId,
  });
}

export function useMatchInvite() {
  return useMutation({
    mutationFn: ({ email, locationId }: { email: string; locationId: string }) =>
      api.invites.match(email, locationId),
  });
}

export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VisitInput) => api.visits.checkIn(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['kiosk'] });
    },
  });
}
