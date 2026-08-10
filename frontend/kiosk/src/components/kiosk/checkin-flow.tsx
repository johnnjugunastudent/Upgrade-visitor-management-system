import * as React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Home,
  Loader2,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useCheckIn,
  useDepartments,
  useHosts,
  useMatchInvite,
} from '@/hooks/use-data';
import { CameraCapture } from '@/components/kiosk/camera-capture';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Branding, CheckinResult, Invite } from '@/types';

type Step = 'name' | 'department' | 'host' | 'purpose' | 'photo';

interface Draft {
  fullName: string;
  email: string;
  company: string;
  phone: string;
  departmentId: string | null;
  hostId: string | null;
  purpose: string;
  photoDataUrl: string | null;
}

const STEPS: { key: Step; label: string }[] = [
  { key: 'name', label: 'Your details' },
  { key: 'department', label: 'Department' },
  { key: 'host', label: 'Host (optional)' },
  { key: 'purpose', label: 'Purpose' },
  { key: 'photo', label: 'Photo & finish' },
];

const PURPOSES = ['Meeting', 'Interview', 'Job application', 'Contractor', 'Delivery', 'Training'];

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

export function CheckinFlow({
  locationId,
  onCancel,
  onComplete,
}: {
  locationId: string;
  branding?: Branding;
  onCancel: () => void;
  onComplete: (result: CheckinResult) => void;
}) {
  const [step, setStep] = React.useState<Step>('name');
  const [draft, setDraft] = React.useState<Draft>({
    fullName: '',
    email: '',
    company: '',
    phone: '',
    departmentId: null,
    hostId: null,
    purpose: '',
    photoDataUrl: null,
  });
  const [matchedInvite, setMatchedInvite] = React.useState<Invite | null>(null);
  const [matchLoading, setMatchLoading] = React.useState(false);
  const [deptSearch, setDeptSearch] = React.useState('');
  const [customPurpose, setCustomPurpose] = React.useState('');

  const { data: departments, isLoading: deptLoading } = useDepartments(locationId);
  const { data: hosts } = useHosts(draft.departmentId);
  const matchInvite = useMatchInvite();
  const checkIn = useCheckIn();

  const stepIndex = STEPS.findIndex((s) => s.key === step);
  const isLast = step === 'photo';

  const filteredDepartments = (departments ?? []).filter((d) =>
    d.name.toLowerCase().includes(deptSearch.trim().toLowerCase()),
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const goBack = () => {
    if (stepIndex === 0) {
      onCancel();
    } else {
      setStep(STEPS[stepIndex - 1].key);
    }
  };

  const goNext = async () => {
    if (step === 'name') {
      if (!draft.fullName.trim()) {
        toast.error('Please enter your full name.');
        return;
      }
      if (draft.email.trim()) {
        setMatchLoading(true);
        try {
          const invite = await matchInvite.mutateAsync({
            email: draft.email.trim(),
            locationId,
          });
          if (invite) {
            setMatchedInvite(invite);
            setDraft((d) => ({
              ...d,
              fullName: d.fullName.trim() || invite.visitorName || '',
              company: d.company.trim() || invite.company || '',
              departmentId: d.departmentId ?? invite.departmentId ?? null,
              hostId: d.hostId ?? invite.hostId ?? null,
              purpose: d.purpose || invite.purpose || '',
            }));
          }
        } catch {
          // No match found — continue the flow normally.
        } finally {
          setMatchLoading(false);
        }
      }
      setStep('department');
      return;
    }

    if (step === 'department' && !draft.departmentId) {
      toast.error('Please pick the department you are visiting.');
      return;
    }

    if (step === 'purpose' && !draft.purpose.trim() && !customPurpose.trim()) {
      toast.error('Please tell us the purpose of your visit.');
      return;
    }

    setStep(STEPS[stepIndex + 1].key);
  };

  const handleSubmit = async () => {
    try {
      const result = await checkIn.mutateAsync({
        locationId,
        fullName: draft.fullName.trim(),
        email: draft.email.trim(),
        company: draft.company.trim() || undefined,
        phone: draft.phone.trim() || undefined,
        departmentId: draft.departmentId,
        hostId: draft.hostId,
        purpose: draft.purpose.trim() || customPurpose.trim() || undefined,
        photoDataUrl: draft.photoDataUrl,
      });
      onComplete(result);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Check-in failed. Please try again.');
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 pb-8 pt-5 sm:px-6">
      {/* Header */}
      <header className="flex items-center justify-between">
        <button
          onClick={onCancel}
          className="flex h-12 w-12 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Back to welcome screen"
        >
          <Home className="h-5 w-5" />
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold text-primary">
            Step {stepIndex + 1} of {STEPS.length} · {STEPS[stepIndex].label}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s.key}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIndex ? 'w-6 bg-primary' : i < stepIndex ? 'w-3 bg-primary/50' : 'w-3 bg-muted-foreground/25'
                }`}
              />
            ))}
          </div>
        </div>
        <div className="w-12" />
      </header>

      {/* Step content */}
      <main className="flex flex-1 flex-col justify-center py-8">
        {step === 'name' && (
          <div className="mx-auto w-full max-w-md space-y-5">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Who's checking in?</h2>
              <p className="mt-1 text-muted-foreground">
                Enter your details below. Your email lets us find any invitation waiting for you.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cf-name" className="text-base">
                Full name *
              </Label>
              <Input
                id="cf-name"
                autoFocus
                value={draft.fullName}
                onChange={(e) => set('fullName', e.target.value)}
                placeholder="e.g. Jane Doe"
                className="h-14 text-lg"
                onKeyDown={(e) => e.key === 'Enter' && void goNext()}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cf-email" className="text-base">Email (for your invitation)</Label>
              <Input
                id="cf-email"
                type="email"
                value={draft.email}
                onChange={(e) => {
                  set('email', e.target.value);
                  setMatchedInvite(null);
                }}
                placeholder="you@example.com"
                className="h-14 text-lg"
                onKeyDown={(e) => e.key === 'Enter' && void goNext()}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cf-company" className="text-base">Company</Label>
                <Input
                  id="cf-company"
                  value={draft.company}
                  onChange={(e) => set('company', e.target.value)}
                  placeholder="Your company"
                  className="h-14 text-lg"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cf-phone" className="text-base">Phone</Label>
                <Input
                  id="cf-phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  placeholder="Optional"
                  className="h-14 text-lg"
                />
              </div>
            </div>
          </div>
        )}

        {step === 'department' && (
          <div className="mx-auto w-full max-w-2xl space-y-4">
            {matchedInvite && (
              <div className="flex items-start gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="text-sm">
                  <p className="font-semibold text-primary">You have an invitation!</p>
                  <p className="mt-0.5 text-foreground/80">
                    We found a pending invite for {matchedInvite.visitorEmail} — your department and
                    host have been pre-filled. You can change anything below.
                  </p>
                </div>
              </div>
            )}
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Which department are you visiting?</h2>
              <p className="mt-1 text-muted-foreground">
                The hosts in that department will be notified.
              </p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                placeholder="Search departments…"
                className="h-14 pl-12 text-lg"
              />
            </div>
            {deptLoading ? (
              <p className="py-8 text-center text-muted-foreground">Loading departments…</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredDepartments.map((d) => {
                  const selected = draft.departmentId === d.id;
                  return (
                    <button
                      key={d.id}
                      onClick={() => {
                        set('departmentId', d.id);
                        set('hostId', null);
                      }}
                      className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all ${
                        selected
                          ? 'border-primary bg-primary/10 shadow-sm'
                          : 'border-border bg-card hover:border-primary/40'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Building2 className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-base font-semibold">{d.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{d.description}</span>
                      </span>
                      {selected && <Check className="ml-auto mt-1 h-5 w-5 shrink-0 text-primary" />}
                    </button>
                  );
                })}
                {filteredDepartments.length === 0 && (
                  <p className="col-span-full py-6 text-center text-muted-foreground">
                    No departments match “{deptSearch}”.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 'host' && (
          <div className="mx-auto w-full max-w-xl space-y-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Who are you visiting?</h2>
              <p className="mt-1 text-muted-foreground">
                Optional — pick a person, or notify the whole department.
              </p>
            </div>
            <button
              onClick={() => set('hostId', null)}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${
                draft.hostId === null
                  ? 'border-primary bg-primary/10 shadow-sm'
                  : 'border-border bg-card hover:border-primary/40'
              }`}
            >
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  draft.hostId === null ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                <Users className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold">Notify the whole department</span>
                <span className="block text-sm text-muted-foreground">
                  Everyone in {departments?.find((d) => d.id === draft.departmentId)?.name} gets the alert
                </span>
              </span>
              {draft.hostId === null && <Check className="ml-auto h-5 w-5 shrink-0 text-primary" />}
            </button>

            {(hosts ?? []).map((h) => {
              const selected = draft.hostId === h.id;
              return (
                <button
                  key={h.id}
                  onClick={() => set('hostId', h.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${
                    selected
                      ? 'border-primary bg-primary/10 shadow-sm'
                      : 'border-border bg-card hover:border-primary/40'
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {initials(`${h.firstName} ${h.lastName}`)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold">
                      {h.firstName} {h.lastName}
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">{h.title}</span>
                  </span>
                  {selected && <Check className="ml-auto h-5 w-5 shrink-0 text-primary" />}
                </button>
              );
            })}
            {(hosts ?? []).length === 0 && (
              <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No hosts are assigned to this department yet — the front desk will be notified instead.
              </p>
            )}
          </div>
        )}

        {step === 'purpose' && (
          <div className="mx-auto w-full max-w-xl space-y-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">What's the purpose of your visit?</h2>
              <p className="mt-1 text-muted-foreground">Pick a reason or type your own.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {PURPOSES.map((p) => {
                const selected = draft.purpose === p;
                return (
                  <button
                    key={p}
                    onClick={() => {
                      set('purpose', selected ? '' : p);
                      if (!selected) setCustomPurpose('');
                    }}
                    className={`flex h-16 items-center justify-center rounded-2xl border-2 px-4 text-base font-semibold transition-all ${
                      selected
                        ? 'border-primary bg-primary/10 text-primary shadow-sm'
                        : 'border-border bg-card hover:border-primary/40'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              <Label htmlFor="cf-purpose" className="text-base">Or tell us in your own words</Label>
              <Input
                id="cf-purpose"
                value={customPurpose}
                onChange={(e) => {
                  setCustomPurpose(e.target.value);
                  if (e.target.value) set('purpose', '');
                }}
                placeholder="e.g. Project kick-off"
                className="h-14 text-lg"
              />
            </div>
          </div>
        )}

        {step === 'photo' && (
          <div className="mx-auto w-full max-w-xl space-y-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">One last thing — your photo</h2>
              <p className="mt-1 text-muted-foreground">
                Used on your badge and to help your host recognise you. You can skip it.
              </p>
            </div>
            <CameraCapture
              onCapture={(dataUrl) => set('photoDataUrl', dataUrl)}
              onSkip={() => set('photoDataUrl', null)}
            />
            {draft.photoDataUrl && (
              <p className="flex items-center justify-center gap-2 text-sm font-medium text-emerald-600">
                <Check className="h-4 w-4" /> Photo captured — your badge will include it.
              </p>
            )}
          </div>
        )}
      </main>

      {/* Footer nav */}
      <footer className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="lg"
          className="h-14 px-6 text-base"
          onClick={goBack}
        >
          <ArrowLeft className="h-5 w-5" /> Back
        </Button>
        {isLast ? (
          <Button
            size="lg"
            className="h-14 px-8 text-base"
            onClick={handleSubmit}
            disabled={checkIn.isPending}
          >
            {checkIn.isPending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Check className="h-5 w-5" />
            )}
            {checkIn.isPending ? 'Checking in…' : 'Complete check-in'}
          </Button>
        ) : (
          <Button
            size="lg"
            className="h-14 px-8 text-base"
            onClick={() => void goNext()}
            disabled={matchLoading}
          >
            {matchLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
            Continue
          </Button>
        )}
      </footer>
    </div>
  );
}
