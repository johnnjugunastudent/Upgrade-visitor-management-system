import * as React from 'react';
import { useOrganizations } from '@/hooks/use-data';

interface OrgContextValue {
  organizationId: string | null;
  setOrganizationId: (id: string | null) => void;
}

const OrgContext = React.createContext<OrgContextValue | undefined>(undefined);
const STORAGE_KEY = 'vms-dashboard-org';

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { data: orgs } = useOrganizations();
  const [organizationId, setOrganizationId] = React.useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY),
  );

  // Default to the first organization if none selected (or the selection is stale).
  React.useEffect(() => {
    if (orgs && orgs.length > 0 && (!organizationId || !orgs.some((o) => o.id === organizationId))) {
      setOrganizationId(orgs[0].id);
    }
  }, [orgs, organizationId]);

  const setOrg = React.useCallback((id: string | null) => {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
    setOrganizationId(id);
  }, []);

  const value = React.useMemo(
    () => ({ organizationId, setOrganizationId: setOrg }),
    [organizationId, setOrg],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  const ctx = React.useContext(OrgContext);
  if (!ctx) throw new Error('useOrg must be used within an OrgProvider');
  return ctx;
}
