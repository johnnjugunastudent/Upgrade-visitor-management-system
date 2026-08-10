import * as React from 'react';
import { useBranding, useDevice } from '@/hooks/use-data';
import { WelcomeScreen } from '@/components/kiosk/welcome-screen';
import { CheckinFlow } from '@/components/kiosk/checkin-flow';
import { SuccessScreen } from '@/components/kiosk/success-screen';
import type { Branding, CheckinResult } from '@/types';

type Screen = 'welcome' | 'checkin' | 'success';

const IDLE_MS =
  (Number(import.meta.env.VITE_KIOSK_IDLE_TIMEOUT_SECONDS ?? 120) || 120) * 1000;

function KioskShell({ branding }: { branding?: Branding }) {
  const [screen, setScreen] = React.useState<Screen>('welcome');
  const [result, setResult] = React.useState<CheckinResult | null>(null);

  // Idle timeout — auto-reset to the welcome screen to protect visitor
  // privacy on shared kiosks. Any interaction pushes the timer out.
  React.useEffect(() => {
    let timer: number | undefined;
    const kick = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setScreen('welcome');
        setResult(null);
      }, IDLE_MS);
    };
    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'pointermove',
      'keydown',
      'touchstart',
    ];
    events.forEach((e) => window.addEventListener(e, kick, { passive: true }));
    kick();
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, kick));
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      {screen === 'welcome' && (
        <WelcomeScreen branding={branding} onStart={() => setScreen('checkin')} />
      )}
      {screen === 'checkin' && (
        <CheckinFlow
          locationId={branding?.location.id ?? 'loc-hq'}
          branding={branding}
          onCancel={() => setScreen('welcome')}
          onComplete={(r) => {
            setResult(r);
            setScreen('success');
          }}
        />
      )}
      {screen === 'success' && result && (
        <SuccessScreen
          result={result}
          branding={branding}
          onReset={() => {
            setResult(null);
            setScreen('welcome');
          }}
        />
      )}
    </div>
  );
}

function AppInner() {
  const { data: device } = useDevice();

  // Persist the provisioned device token so the HTTP client can sign
  // requests with X-Kiosk-Token when VITE_USE_MOCK=false.
  React.useEffect(() => {
    if (device?.token) {
      localStorage.setItem('vms-kiosk-token', device.token);
    }
  }, [device]);

  const locationId = React.useMemo(
    () =>
      (import.meta.env.VITE_KIOSK_LOCATION_ID as string | undefined) ??
      device?.locationId ??
      'loc-hq',
    [device],
  );
  const { data: branding } = useBranding(locationId);
  return <KioskShell branding={branding} />;
}

export function App() {
  return <AppInner />;
}
