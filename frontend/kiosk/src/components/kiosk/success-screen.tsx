
import { CheckCircle2, BellRing, Printer, RefreshCw, QrCode } from 'lucide-react';
import { useDepartments, useHosts } from '@/hooks/use-data';
import { BadgePreview } from '@/components/kiosk/badge-preview';
import { Button } from '@/components/ui/button';
import type { Branding, CheckinResult } from '@/types';

export function SuccessScreen({
  result,
  branding,
  onReset,
}: {
  result: CheckinResult;
  branding?: Branding;
  onReset: () => void;
}) {
  const { visit } = result;
  const { data: departments } = useDepartments(visit.locationId);
  const { data: hosts } = useHosts(visit.departmentId ?? null);

  const departmentName = departments?.find((d) => d.id === visit.departmentId)?.name;
  const host = visit.hostId
    ? (hosts?.find((h) => h.id === visit.hostId) ??
       result.notifiedHosts.find((h) => h.id === visit.hostId) ??
       null)
    : null;
  const hostName = host ? `${host.firstName} ${host.lastName}` : undefined;

  const notifiedLabel = hostName
    ? `${hostName}${host ? ` (${host.title ?? departmentName})` : ''}`
    : departmentName
      ? `All hosts in ${departmentName}`
      : 'Front desk';

  return (
    <div className="flex min-h-screen flex-col items-center px-6 py-10 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100">
        <CheckCircle2 className="h-11 w-11 text-emerald-600" />
      </div>
      <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
        You're checked in, {visit.fullName.split(' ')[0]}!
      </h1>
      <p className="mt-2 max-w-md text-lg text-muted-foreground">
        {result.matchedInvite
          ? 'Welcome back — we found your invitation and filled in the details for you.'
          : 'Your host has been notified and knows you have arrived.'}
      </p>

      <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary/10 px-5 py-2.5 text-sm font-semibold text-primary">
        <BellRing className="h-4 w-4" />
        Notified: {notifiedLabel}
      </div>

      <div className="mt-8">
        <BadgePreview
          visit={visit}
          orgName={branding?.organization.name}
          locationName={branding?.location.name}
          hostName={hostName}
          departmentName={departmentName}
        />
      </div>

      <p className="mt-5 flex max-w-md items-center justify-center gap-2 text-sm text-muted-foreground">
        <QrCode className="h-4 w-4 shrink-0" />
        Show this badge at reception — security scans the QR at the entrance. It expires at{' '}
        <span className="font-semibold text-foreground">
          {new Date(visit.expiresAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </span>
        .
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant="outline"
          size="lg"
          className="h-14 px-6 text-base"
          onClick={() => window.print()}
        >
          <Printer className="h-5 w-5" /> Print badge
        </Button>
        <Button size="lg" className="h-14 px-8 text-base" onClick={onReset}>
          <RefreshCw className="h-5 w-5" /> Check in another visitor
        </Button>
      </div>
    </div>
  );
}
