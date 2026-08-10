import * as React from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/auth-context';
import { useUpdateVisitPhoto } from '@/hooks/use-data';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { roleToPerformedByRole, type Visit } from '@/types';

interface PhotoDialogProps {
  /** The visit to update — null closes the dialog. */
  visit: Visit | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Add/replace a visitor photo after check-in (wraps PUT /api/visits/:id/photo).
 * For visitors who skipped the photo step at the kiosk — the badge then shows
 * the photo with photoStatus "added_later" instead of the silhouette.
 */
export function PhotoDialog({ visit, onOpenChange }: PhotoDialogProps) {
  const { user } = useAuth();
  const updatePhoto = useUpdateVisitPhoto();
  const [preview, setPreview] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setPreview(null);
  }, [visit?.id]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!visit || !preview) return;
    try {
      await updatePhoto.mutateAsync({
        id: visit.id,
        performedByRole: user ? roleToPerformedByRole(user.role) : 'FRONT_DESK',
      });
      toast.success(`${visit.fullName}'s photo updated.`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Photo update failed.');
    }
  };

  const isReplace = visit?.photoStatus === 'captured';

  return (
    <Dialog open={!!visit} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            {isReplace ? 'Replace visitor photo' : 'Add visitor photo'}
          </DialogTitle>
          <DialogDescription>
            {visit
              ? `${visit.fullName} — ${isReplace ? 'the current photo will be replaced' : 'a photo is missing from their badge'}.`
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            {preview ? (
              <img
                src={preview}
                alt="Visitor photo preview"
                className="h-40 w-40 rounded-full border object-cover shadow-sm"
              />
            ) : (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-full border-2 border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Camera className="h-8 w-8" />
                <span className="text-xs font-medium">Choose a photo</span>
              </button>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="photo-file">Photo file</Label>
            <input
              id="photo-file"
              ref={inputRef}
              type="file"
              accept="image/*"
              className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary hover:file:bg-primary/20"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={updatePhoto.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={!preview || updatePhoto.isPending}>
            {updatePhoto.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            {updatePhoto.isPending ? 'Saving…' : 'Save photo'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
