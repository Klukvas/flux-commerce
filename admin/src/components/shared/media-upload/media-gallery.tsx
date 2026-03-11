'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { resolveMediaUrl } from '@/lib/utils/storage';

interface MediaItem {
  id: string;
  url: string;
  altText?: string | null;
  mimeType?: string;
}

interface MediaGalleryProps {
  items: MediaItem[];
  onDelete?: (id: string) => void;
  onSetPrimary?: (id: string) => void;
  onUpdateAltText?: (id: string, altText: string) => void;
  isDeleting?: string | null;
}

export function MediaGallery({
  items,
  onDelete,
  onSetPrimary,
  onUpdateAltText,
  isDeleting,
}: MediaGalleryProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  if (items.length === 0) return null;

  function startEdit(item: MediaItem) {
    setEditingId(item.id);
    setEditValue(item.altText ?? '');
  }

  function commitEdit(id: string) {
    if (onUpdateAltText && editingId === id) {
      onUpdateAltText(id, editValue);
    }
    setEditingId(null);
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {items.map((item, index) => {
        const isPrimary = index === 0;

        return (
          <div key={item.id} className="space-y-1">
            <div
              className={cn(
                'group relative aspect-square overflow-hidden rounded-lg border bg-muted',
                isPrimary && 'ring-2 ring-primary',
              )}
            >
              <Image
                src={resolveMediaUrl(item.url)}
                alt={item.altText ?? ''}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 50vw, 25vw"
              />

              {/* Primary badge */}
              {isPrimary && (
                <div className="absolute left-1.5 top-1.5">
                  <Star className="h-4 w-4 fill-primary text-primary drop-shadow" />
                </div>
              )}

              {/* Hover overlay with actions */}
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                {onSetPrimary && !isPrimary && (
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onSetPrimary(item.id)}
                    title="Set as primary"
                  >
                    <Star className="h-4 w-4" />
                  </Button>
                )}
                {onDelete && (
                  <Button
                    variant="destructive"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onDelete(item.id)}
                    disabled={isDeleting === item.id}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Inline alt text */}
            {onUpdateAltText && (
              editingId === item.id ? (
                <Input
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onBlur={() => commitEdit(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit(item.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  placeholder="Alt text..."
                  className="h-7 text-xs"
                  autoFocus
                />
              ) : (
                <button
                  type="button"
                  className="w-full text-left text-xs text-muted-foreground truncate hover:text-foreground transition-colors px-1"
                  onClick={() => startEdit(item)}
                >
                  {item.altText || 'Add alt text...'}
                </button>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
