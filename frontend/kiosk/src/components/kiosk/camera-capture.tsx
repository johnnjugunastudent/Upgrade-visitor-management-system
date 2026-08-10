import * as React from 'react';
import { Camera, CameraOff, RefreshCw, Check, ImageOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CameraCapture({
  onCapture,
  onSkip,
}: {
  onCapture: (dataUrl: string) => void;
  onSkip: () => void;
}) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [starting, setStarting] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [captured, setCaptured] = React.useState<string | null>(null);

  React.useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch {
        if (!cancelled) setError('Camera unavailable on this device');
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setCaptured(canvas.toDataURL('image/jpeg', 0.85));
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  if (captured) {
    return (
      <div className="flex flex-col items-center gap-4">
        <img
          src={captured}
          alt="Captured headshot preview"
          className="h-44 w-44 rounded-full border-4 border-white object-cover shadow-xl ring-1 ring-black/10"
        />
        <div className="flex gap-3">
          <Button
            variant="outline"
            size="lg"
            className="h-14 px-6 text-base"
            onClick={() => setCaptured(null)}
          >
            <RefreshCw className="h-5 w-5" /> Retake
          </Button>
          <Button size="lg" className="h-14 px-6 text-base" onClick={() => onCapture(captured)}>
            <Check className="h-5 w-5" /> Use this photo
          </Button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <ImageOff className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="font-medium">{error}</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          That's fine — you can skip the photo and your badge will use a placeholder.
        </p>
        <Button variant="outline" size="lg" className="mt-2" onClick={onSkip}>
          Skip photo
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative overflow-hidden rounded-2xl ring-1 ring-black/10">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-64 w-full max-w-md object-cover"
        />
        {starting && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted">
            <Camera className="h-8 w-8 animate-pulse text-muted-foreground" />
          </div>
        )}
      </div>
      <div className="flex gap-3">
        <Button size="lg" className="h-14 px-8 text-base" onClick={capture}>
          <Camera className="h-5 w-5" /> Capture photo
        </Button>
        <Button variant="outline" size="lg" className="h-14 px-6 text-base" onClick={onSkip}>
          <CameraOff className="h-5 w-5" /> Skip
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Your photo is used on your badge and to help your host recognise you.
      </p>
    </div>
  );
}
