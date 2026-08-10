import * as React from 'react';
import QRCode from 'qrcode';
import { User } from 'lucide-react';
import type { Visit } from '@/types';

/**
 * Badge preview — implements the exact layout documented in README §9
 * (Badge Layout): header band → photo circle → name block → hairline
 * divider → detail rows → QR block.
 */
export function BadgePreview({
  visit,
  orgName,
  locationName,
  hostName,
  departmentName,
}: {
  visit: Visit;
  orgName?: string;
  locationName?: string;
  hostName?: string;
  departmentName?: string;
}) {
  const [qr, setQr] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    QRCode.toDataURL(visit.id, { width: 256, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (active) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [visit.id]);

  const header = [orgName, locationName].filter(Boolean).join(' — ').toUpperCase();
  const visiting = hostName ?? (departmentName ? `${departmentName} dept.` : '—');
  const visitDate = new Date(visit.timeIn ?? visit.createdAt).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const expires = new Date(visit.expiresAt).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="mx-auto w-[264px] rounded-[12px] bg-white px-5 py-5 text-center shadow-[0_2px_4px_rgba(0,0,0,0.1)] ring-1 ring-black/5"
      style={{ aspectRatio: '2.5 / 3.5' }}
      data-testid="badge-preview"
    >
      {/* Header band */}
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6b7280]">
        {header}
      </p>

      {/* Photo circle */}
      <div className="mx-auto mt-4 h-[72px] w-[72px] overflow-hidden rounded-full border border-[#d1d5db] bg-[#f3f4f6]">
        {visit.photoDataUrl ? (
          <img src={visit.photoDataUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
            <User className="h-9 w-9" />
          </div>
        )}
      </div>

      {/* Name block */}
      <p className="mt-3 truncate text-base font-bold text-[#111827]">{visit.fullName}</p>
      {visit.company ? (
        <p className="mt-0.5 truncate text-[13px] font-medium text-[#374151]">{visit.company}</p>
      ) : null}
      <p className="mt-0.5 text-[13px] text-[#6b7280]">Visitor</p>

      {/* Hairline divider */}
      <div className="mx-auto mt-3 h-px w-4/5 bg-[#e5e7eb]" />

      {/* Detail rows */}
      <dl className="mt-3 space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-6">
          <dt className="font-semibold text-[#6b7280]">Visiting</dt>
          <dd className="truncate text-right text-[#111827]">{visiting}</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="font-semibold text-[#6b7280]">Date</dt>
          <dd className="text-[#111827]">{visitDate}</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="font-semibold text-[#6b7280]">Expires</dt>
          <dd className="text-[#111827]">{expires}</dd>
        </div>
      </dl>

      {/* QR block */}
      <div className="mx-auto mt-3 h-[64px] w-[64px]">
        {qr ? (
          <img src={qr} alt="Visit QR code" className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded bg-white ring-1 ring-black/10">
            <User className="h-6 w-6 text-[#9ca3af]" />
          </div>
        )}
      </div>
    </div>
  );
}
