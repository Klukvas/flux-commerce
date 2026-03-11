'use client';

import { useEffect, useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface PendingMediaItemProps {
  readonly file: File;
  readonly isPrimary: boolean;
  readonly onSetPrimary: () => void;
  readonly onDelete: () => void;
}

export function PendingMediaItem({
  file,
  isPrimary,
  onSetPrimary,
  onDelete,
}: PendingMediaItemProps) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-1">
      <div
        className={cn(
          'group relative aspect-square overflow-hidden rounded-lg border bg-muted',
          isPrimary && 'ring-2 ring-primary',
        )}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={file.name} className="h-full w-full object-cover" />
        )}

        {isPrimary && (
          <div className="absolute left-1.5 top-1.5">
            <Star className="h-4 w-4 fill-primary text-primary drop-shadow" />
          </div>
        )}

        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
          {!isPrimary && (
            <Button
              variant="secondary"
              size="icon"
              className="h-8 w-8"
              onClick={onSetPrimary}
              title="Set as primary"
            >
              <Star className="h-4 w-4" />
            </Button>
          )}
          <Button variant="destructive" size="icon" className="h-8 w-8" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="truncate px-1 text-xs text-muted-foreground">{file.name}</p>
    </div>
  );
}
