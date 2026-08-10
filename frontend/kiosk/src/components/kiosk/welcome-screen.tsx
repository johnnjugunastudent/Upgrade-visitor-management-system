import * as React from 'react';
import { ArrowRight, ShieldCheck, UserPlus, Clock } from 'lucide-react';
import type { Branding } from '@/types';

export function WelcomeScreen({
  branding,
  onStart,
}: {
  branding?: Branding;
  onStart: () => void;
}) {
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const org = branding?.organization.name ?? 'Acme Corporation';
  const location = branding?.location.name ?? 'HQ';
  const brandColor = branding?.location.brandColor ?? '#6d28d9';

  const dateLabel = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const timeLabel = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center px-6 text-center"
      style={{
        background:
          'radial-gradient(1200px 600px at 50% -10%, rgba(109,40,217,0.25), transparent 60%), radial-gradient(800px 400px at 90% 110%, rgba(59,130,246,0.18), transparent 60%), #fafafa',
      }}
    >
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-lg" style={{ background: brandColor }}>
        <ShieldCheck className="h-8 w-8" />
      </div>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {org} — {location}
      </p>
      <h1 className="mt-3 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
        Welcome to {org.split(' ')[0]}
      </h1>
      <p className="mt-3 max-w-md text-lg text-muted-foreground">
        Please check in below so your host knows you've arrived.
      </p>

      <button
        onClick={onStart}
        className="mt-10 inline-flex h-20 items-center gap-4 rounded-2xl px-10 text-xl font-semibold text-white shadow-xl transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]"
        style={{ background: brandColor }}
      >
        <UserPlus className="h-8 w-8" />
        Tap to check in
        <ArrowRight className="h-7 w-7" />
      </button>

      <div className="mt-12 flex items-center gap-2 text-muted-foreground">
        <Clock className="h-4 w-4" />
        <span className="text-lg font-medium">{dateLabel}</span>
        <span className="mx-1">·</span>
        <span className="text-lg font-semibold tabular-nums">{timeLabel}</span>
      </div>
    </div>
  );
}
